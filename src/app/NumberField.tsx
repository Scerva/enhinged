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
  const onMove = (e: React.PointerEvent) => {
    const box = ref.current;
    if (!box) return;
    const r = box.getBoundingClientRect();
    for (const el of box.children as HTMLCollectionOf<HTMLElement>) {
      const c = el.getBoundingClientRect();
      const dist =
        Math.hypot(
          c.left + c.width / 2 - e.clientX,
          c.top + c.height / 2 - e.clientY,
        ) / Math.max(r.width, 1);
      el.style.setProperty("--near", String(Math.max(0, 1 - dist * 6)));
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
