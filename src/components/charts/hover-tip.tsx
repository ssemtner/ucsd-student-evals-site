"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

/**
 * One floating tooltip for every chart on the page. Marks call `show(event, content)`
 * on pointer move and `hide()` on leave; the tip follows the cursor and flips at edges.
 */
type TipApi = {
  show: (e: { clientX: number; clientY: number }, content: React.ReactNode) => void;
  hide: () => void;
};

const TipContext = createContext<TipApi>({ show: () => {}, hide: () => {} });

export function HoverTipProvider({ children }: { children: React.ReactNode }) {
  const [content, setContent] = useState<React.ReactNode>(null);
  const [visible, setVisible] = useState(false);
  const pos = useRef({ x: 0, y: 0 });
  const el = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const place = useCallback(() => {
    const node = el.current;
    if (!node) return;
    const { x, y } = pos.current;
    const r = node.getBoundingClientRect();
    let left = x + 16;
    let top = y + 16;
    if (left + r.width > window.innerWidth - 8) left = x - r.width - 16;
    if (top + r.height > window.innerHeight - 8) top = y - r.height - 16;
    node.style.transform = `translate3d(${Math.max(8, left)}px, ${Math.max(8, top)}px, 0)`;
  }, []);

  useLayoutEffect(place, [content, place]);

  const api = useRef<TipApi>({
    show: (e, c) => {
      pos.current = { x: e.clientX, y: e.clientY };
      setContent(c);
      setVisible(true);
      place();
    },
    hide: () => setVisible(false),
  });

  useEffect(() => {
    const off = () => setVisible(false);
    window.addEventListener("scroll", off, { passive: true });
    return () => window.removeEventListener("scroll", off);
  }, []);

  return (
    <TipContext.Provider value={api.current}>
      {children}
      {mounted &&
        createPortal(
          <div
            ref={el}
            role="tooltip"
            className={cn(
              "pointer-events-none fixed top-0 left-0 z-[100] min-w-44 max-w-80 rounded-xl border bg-popover/95 px-3 py-2.5 text-xs text-popover-foreground shadow-xl shadow-black/10 backdrop-blur transition-opacity duration-75",
              visible ? "opacity-100" : "opacity-0",
            )}
          >
            {content}
          </div>,
          document.body,
        )}
    </TipContext.Provider>
  );
}

export const useHoverTip = () => useContext(TipContext);

/** Spread onto any element to give it a hover tooltip. */
export function useTipProps() {
  const tip = useHoverTip();
  return useCallback(
    (content: () => React.ReactNode) => ({
      onPointerMove: (e: React.PointerEvent) => tip.show(e, content()),
      onPointerLeave: () => tip.hide(),
    }),
    [tip],
  );
}

// ---------------------------------------------------------------------------
// Tooltip content building blocks

export function TipTitle({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="mb-1.5">
      <div className="text-[13px] font-semibold leading-tight">{children}</div>
      {sub && <div className="mt-0.5 text-muted-foreground">{sub}</div>}
    </div>
  );
}

export function TipRow({
  color,
  label,
  value,
  sub,
  strong,
}: {
  color?: string;
  label: React.ReactNode;
  value: React.ReactNode;
  sub?: React.ReactNode;
  strong?: boolean;
}) {
  return (
    <div className="flex items-center gap-2 py-0.5">
      {color && <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: color }} />}
      <span className={cn("text-muted-foreground", strong && "text-foreground font-medium")}>{label}</span>
      <span className="ml-auto pl-4 font-medium tabular text-foreground">{value}</span>
      {sub != null && <span className="w-12 text-right text-muted-foreground tabular">{sub}</span>}
    </div>
  );
}

export function TipDivider() {
  return <div className="my-1.5 h-px bg-border" />;
}
