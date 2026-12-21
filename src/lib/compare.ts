// URL format for the compare page: /compare?c=cse-101,cse-100:1457
// Each item is a course slug, optionally narrowed to one instructor id.

export const MAX_ITEMS = 4;

export type CompareItem = { slug: string; instructor?: number };

export function parseItems(raw?: string): CompareItem[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean)
    .map((p) => {
      const [slug, ins] = p.split(":");
      const id = Number(ins);
      return { slug, instructor: ins && Number.isInteger(id) ? id : undefined };
    });
}

export const serializeItems = (items: CompareItem[]) =>
  items.map((i) => (i.instructor ? `${i.slug}:${i.instructor}` : i.slug)).join(",");

export const compareHref = (items: CompareItem[]) => (items.length ? `/compare?c=${serializeItems(items)}` : "/compare");
