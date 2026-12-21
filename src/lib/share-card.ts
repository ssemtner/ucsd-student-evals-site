// Builds the shareable "report card" image (1200×630 SVG → PNG) entirely in the browser.

import type { ClassResult, TranscriptSummary } from "./transcript";
import { difficultyTier, ordinal } from "./transcript";

const W = 1200;
const H = 630;
const FONT = `-apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Helvetica, Arial, sans-serif`;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const f2 = (x: number | null | undefined) => (x == null ? "—" : x.toFixed(2));
const pct = (x: number | null | undefined) => (x == null ? "—" : `${Math.round(x * 100)}%`);

export type ShareOptions = { showGpa: boolean; name?: string };

// Palette tuned for the dark card (same hues as the site's dark theme).
const C = {
  ink: "#ffffff",
  ink2: "#b9c8de",
  ink3: "#7f93b3",
  line: "rgba(255,255,255,0.10)",
  glass: "rgba(255,255,255,0.055)",
  good: "#4fd1a1",
  warn: "#f2a46b",
  brand: "#4ea4dc",
  grades: ["#3f9ddb", "#8cc5ec", "#5b6678", "#f0a18c", "#e66767", "#a69cf0", "#6d60d9"],
  gradeInk: ["#fff", "#0b1730", "#fff", "#0b1730", "#fff", "#0b1730", "#fff"],
};
const GRADE_LABELS = ["A", "B", "C", "D", "F", "P", "NP"];

/** A horizontal stacked bar (one whole split into grade buckets) with inline labels that fit. */
function stackedBar(x: number, y: number, w: number, h: number, values: number[]) {
  const total = values.reduce((a, b) => a + b, 0);
  if (!total) return "";
  const gap = 4;
  const parts = values.map((v, i) => ({ v, i })).filter((p) => p.v / total >= 0.004);
  const usable = w - gap * (parts.length - 1);
  let cx = x;
  return parts
    .map(({ v, i }) => {
      const pw = Math.max(4, (v / total) * usable);
      const label = `${GRADE_LABELS[i]} ${Math.round((v / total) * 100)}%`;
      const short = GRADE_LABELS[i];
      const text =
        pw > label.length * 9.5 + 20
          ? label
          : pw > short.length * 10 + 14
            ? short
            : "";
      const out = `<rect x="${cx.toFixed(1)}" y="${y}" width="${pw.toFixed(1)}" height="${h}" rx="9" fill="${C.grades[i]}"/>${
        text
          ? `<text x="${(cx + 14).toFixed(1)}" y="${y + h / 2 + 6}" font-size="17" font-weight="700" fill="${C.gradeInk[i]}">${text}</text>`
          : ""
      }`;
      cx += pw + gap;
      return out;
    })
    .join("");
}

/** Dots for every class on a 0–100 percentile track, stacked so they never overlap. */
function percentileStrip(x: number, y: number, w: number, values: number[], maxHeight: number) {
  const sorted = [...values].sort((a, b) => a - b);
  // Stack dots into rows without overlap; shrink the dots until the tallest stack fits.
  const layout = (r: number) => {
    const rows: number[][] = [];
    const placed = sorted.map((v) => {
      const px = x + v * w;
      let row = rows.findIndex((xs) => xs.every((o) => Math.abs(o - px) >= r * 2 + 2));
      if (row === -1) row = rows.push([]) - 1;
      rows[row].push(px);
      return { v, px, row };
    });
    return { placed, height: rows.length * (r * 2 + 2) };
  };
  let r = 8;
  let l = layout(r);
  while (l.height > maxHeight && r > 3.5) l = layout((r -= 0.5));
  const dots = l.placed.map(
    ({ v, px, row }) =>
      `<circle cx="${px.toFixed(1)}" cy="${(y - row * (r * 2 + 2)).toFixed(1)}" r="${r}" fill="${v >= 0.5 ? C.good : C.warn}" stroke="#0e2141" stroke-width="${r > 5 ? 2 : 1.5}"/>`,
  );
  return `
    <line x1="${x}" x2="${x + w}" y1="${y + 18}" y2="${y + 18}" stroke="${C.line}" stroke-width="2"/>
    <line x1="${x + w / 2}" x2="${x + w / 2}" y1="${y + 10}" y2="${y + 26}" stroke="${C.ink3}" stroke-width="2"/>
    ${dots.join("")}
    <text x="${x}" y="${y + 46}" font-size="15" fill="${C.ink3}">bottom of class</text>
    <text x="${x + w / 2}" y="${y + 46}" font-size="15" fill="${C.ink3}" text-anchor="middle">median</text>
    <text x="${x + w}" y="${y + 46}" font-size="15" fill="${C.ink3}" text-anchor="end">top of class</text>`;
}

export function renderShareSvg(summary: TranscriptSummary, results: ClassResult[], opts: ShareOptions) {
  const s = summary;
  const P = 64;
  const tier = s.harderThan != null ? difficultyTier(s.harderThan).label : "—";
  const terms = s.terms;
  const range = terms.length ? `${shortName(terms[0].name)} – ${shortName(terms.at(-1)!.name)}` : "";
  const classCount = s.totalCount || s.count;
  const units = Math.round(s.totalUnits || s.units);
  const gpa = s.overallGpa ?? s.gpa;
  const best = s.highlights.best;
  const aced = s.highlights.toughestAced;

  // ---- hero (left)
  const heroLabel = opts.showGpa ? "GPA" : "AVERAGE PERCENTILE IN MY CLASSES";
  const heroValue = opts.showGpa ? f2(gpa) : s.percentile != null ? ordinal(s.percentile) : "—";
  const pillText =
    opts.showGpa && s.delta != null
      ? `${s.delta >= 0 ? "+" : "−"}${Math.abs(s.delta).toFixed(2)} vs. the typical student in my classes`
      : `Above the class average in ${s.beat} of ${s.letterCount} classes`;
  const pillGood = opts.showGpa ? (s.delta ?? 0) >= 0 : s.beat * 2 >= s.letterCount;
  // ~8.6px per character at 17px semibold in the system UI font.
  const pillW = Math.round(pillText.length * 8.6 + 44);

  // ---- right panel
  const RX = 660;
  const RW = W - P - RX;
  const panel = opts.showGpa
    ? `
    <text x="${RX}" y="196" font-size="15" font-weight="700" fill="${C.ink3}" letter-spacing="1.6">MY GRADES VS. MY CLASSMATES</text>
    <text x="${RX}" y="242" font-size="18" font-weight="600" fill="${C.ink}">Me</text>
    ${stackedBar(RX, 254, RW, 46, s.mine)}
    <text x="${RX}" y="342" font-size="18" font-weight="600" fill="${C.ink2}">Typical student, same classes</text>
    ${stackedBar(RX, 354, RW, 46, s.typicalMix)}`
    : `
    <text x="${RX}" y="196" font-size="15" font-weight="700" fill="${C.ink3}" letter-spacing="1.6">WHERE I FINISHED IN EACH CLASS</text>
    ${percentileStrip(RX + 10, 340, RW - 20, results.filter((r) => r.percentile != null).map((r) => r.percentile!), 118)}`;

  // ---- stat tiles (bottom)
  const tiles: [string, string][] = [
    opts.showGpa
      ? [s.percentile != null ? `${ordinal(s.percentile)} pct` : "—", "average standing among classmates"]
      : [best ? best.code : "—", best?.percentile != null ? `best class · ${ordinal(best.percentile)} percentile` : "best class"],
    [tier, s.harderThan != null ? `schedule · harder than ${pct(s.harderThan)} of UCSD` : "schedule difficulty"],
    [s.avgHours != null ? `${s.avgHours.toFixed(1)} hrs` : "—", "per class each week, outside lecture"],
  ];
  const TY = 442;
  const TH = 112;
  const gap = 20;
  const TW = (W - P * 2 - gap * 2) / 3;
  const tileSvg = tiles
    .map(([v, l], i) => {
      const x = P + i * (TW + gap);
      return `<rect x="${x}" y="${TY}" width="${TW}" height="${TH}" rx="20" fill="${C.glass}" stroke="${C.line}"/>
      <text x="${x + 26}" y="${TY + 54}" font-size="36" font-weight="800" fill="${C.ink}" letter-spacing="-0.8">${esc(v)}</text>
      <text x="${x + 26}" y="${TY + 86}" font-size="16" fill="${C.ink2}">${esc(l)}</text>`;
    })
    .join("");

  const footLeft = aced
    ? `Toughest A: ${aced.code} (class average ${f2(aced.classGpa)})`
    : best && best.percentile != null
      ? `Best showing: ${best.code} (${ordinal(best.percentile)} percentile)`
      : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family='${FONT}'>
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0a1630"/>
      <stop offset="1" stop-color="#0f2547"/>
    </linearGradient>
    <radialGradient id="g1" cx="0.92" cy="0.02" r="0.62">
      <stop offset="0" stop-color="#1f7fc4" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#1f7fc4" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="g2" cx="0.02" cy="1" r="0.55">
      <stop offset="0" stop-color="#1baf7a" stop-opacity="0.20"/>
      <stop offset="1" stop-color="#1baf7a" stop-opacity="0"/>
    </radialGradient>
    <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M40 0H0V40" fill="none" stroke="#ffffff" stroke-opacity="0.035"/>
    </pattern>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <rect width="${W}" height="${H}" fill="url(#grid)"/>
  <rect width="${W}" height="${H}" fill="url(#g1)"/>
  <rect width="${W}" height="${H}" fill="url(#g2)"/>

  <g transform="translate(${P} 52)">
    <rect width="36" height="36" rx="9" fill="#ffffff" fill-opacity="0.12"/>
    <rect x="8" y="19" width="5" height="9" rx="1.8" fill="#8cc5ec"/>
    <rect x="15.5" y="13" width="5" height="15" rx="1.8" fill="#ffffff"/>
    <rect x="23" y="8" width="5" height="20" rx="1.8" fill="#3fb6ef"/>
    <text x="50" y="24" font-size="15" font-weight="700" fill="${C.ink}" letter-spacing="1.8">${esc(
      (opts.name ? `${opts.name.toUpperCase()}’S ` : "MY ") + "UCSD REPORT CARD",
    )}</text>
  </g>
  <text x="${W - P}" y="76" text-anchor="end" font-size="16" fill="${C.ink2}">${esc(
    [range, `${classCount} classes`, `${units} units`].filter(Boolean).join("  ·  "),
  )}</text>

  <text x="${P}" y="168" font-size="15" font-weight="700" fill="${C.ink3}" letter-spacing="1.6">${heroLabel}</text>
  <text x="${P - 6}" y="${opts.showGpa ? 318 : 306}" font-size="${opts.showGpa ? 168 : 132}" font-weight="800" fill="${C.ink}" letter-spacing="-7">${esc(heroValue)}</text>
  <rect x="${P}" y="346" width="${pillW}" height="40" rx="20" fill="${pillGood ? C.good : C.warn}" fill-opacity="0.14" stroke="${pillGood ? C.good : C.warn}" stroke-opacity="0.45"/>
  <text x="${P + 22}" y="372" font-size="17" font-weight="600" fill="${pillGood ? C.good : C.warn}">${esc(pillText)}</text>

  ${panel}
  ${tileSvg}

  <text x="${P}" y="${H - 34}" font-size="15" fill="${C.ink3}">${esc(footLeft)}</text>
  <text x="${W - P}" y="${H - 34}" text-anchor="end" font-size="15" fill="${C.ink3}">Triton Evals · from UCSD Student Evaluations of Teaching</text>
</svg>`;
}

/** "Summer Session II 2025" -> "SS2 '25", "Fall 2023" -> "Fall '23" */
function shortName(name: string) {
  return name
    .replace("Summer Session II", "SS2")
    .replace("Summer Session I", "SS1")
    .replace(/ (\d{2})(\d{2})$/, " ’$2");
}

/** Rasterize the SVG card to a PNG blob at 2× for crisp sharing. */
export function svgToPng(svg: string, scale = 2): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = W * scale;
      canvas.height = H * scale;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("Canvas unavailable"));
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0, W, H);
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG export failed"))), "image/png");
    };
    img.onerror = () => reject(new Error("Could not render card"));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

