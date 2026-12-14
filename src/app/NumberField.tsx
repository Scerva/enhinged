import { useMemo, useRef } from "react";

const COLS = 16;
const ROWS = 7;

/** A field of slowly drifting digits. Digits near the pointer swell, the way bad numbers do. */
export function NumberField() {
  const ref = useRef<HTMLDivElement>(null);
  const cells = useMemo(
    () =>
      Array.from({ length: COLS * ROWS }, (_, i) => ({
        d: Math.floor(Math.random() * 10),
        delay: -Math.random() * 6,
        dur: 4 + Math.random() * 4,
        key: i,
      })),
    [],
  );
  /** Desktop only: on touch screens the field stays calm. */
  const fine =
    typeof window !== "undefined" &&
    window.matchMedia?.("(hover: hover) and (pointer: fine)").matches;
  const onMove = (e: React.PointerEvent) => {
    const box = ref.current;
    if (!box || !fine || e.pointerType !== "mouse") return;
    for (const el of box.children as HTMLCollectionOf<HTMLElement>) {
      const c = el.getBoundingClientRect();
      const d = Math.hypot(
        c.left + c.width / 2 - e.clientX,
        c.top + c.height / 2 - e.clientY,
      );
      // Smooth falloff over about 110 px: full size under the cursor, back to rest at the edge.
      const t = Math.max(0, 1 - d / 110);
      el.style.setProperty("--near", (t * t * (3 - 2 * t)).toFixed(3));
    }
  };
  const onLeave = () => {
    for (const el of (ref.current?.children ??
      []) as HTMLCollectionOf<HTMLElement>)
      el.style.setProperty("--near", "0");
  };
  return (
    <div
      className="numbers"
      ref={ref}
      aria-hidden
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      style={{ gridTemplateColumns: `repeat(${COLS}, 1fr)` }}
    >
      {cells.map((c) => (
        <span
          key={c.key}
          style={{
            animationDelay: `${c.delay}s`,
            animationDuration: `${c.dur}s`,
          }}
        >
          {c.d}
        </span>
      ))}
    </div>
  );
}
