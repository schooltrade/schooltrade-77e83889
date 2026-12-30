import { useEffect, useRef, type ReactNode } from "react";

/** Twelve rigid text slices follow a curved sheet; glyphs never stretch. */
export function PageTurn({ children, way, onEnd }: { children: ReactNode; way: string; onEnd: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const end = useRef(onEnd); end.current = onEnd;
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let frame = 0, start = 0;
    const right = way === "flip-next-rtl" || way === "flip-prev-ltr";
    const animate = (now: number) => {
      start ||= now;
      const t = Math.min(1, (now - start) / 800);
      const ease = t * t * (3 - 2 * t);
      const sign = right ? 1 : -1;
      const width = el.clientWidth;
      const bend = Math.sin(Math.PI * t) * 0.6;
      const base = ease * Math.PI;
      const strips = Array.from(el.children) as HTMLElement[];
      let x = 0, z = 0;
      for (let k = 0; k < strips.length; k++) {
        const i = right ? strips.length - 1 - k : k;
        const angle = base + bend * (k / strips.length - 0.25);
        const strip = strips[i];
        const left = right ? width - x - width / strips.length : x;
        strip.style.transform = `translate3d(${left}px,0,${z}px) rotateY(${sign * angle}rad)`;
        strip.style.transformOrigin = right ? "right center" : "left center";
        strip.style.setProperty("--sheet-shade", String(Math.sin(Math.PI * t) * (0.035 + k / strips.length * 0.06)));
        x += Math.cos(angle) * width / strips.length;
        z += Math.sin(angle) * width / strips.length;
      }
      if (t < 1) frame = requestAnimationFrame(animate);
      else end.current();
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [way]);
  return <div ref={root} className="paper-turn" data-testid="paper-turn" aria-hidden>
    {Array.from({ length: 12 }, (_, i) => <div key={i} className="paper-strip" style={{ width: `${100 / 12 + 0.03}%` }}>
      <div className="paper-strip-front"><div style={{ width: "1200%", marginLeft: `${-i * 100}%` }}>{children}</div></div>
      <div className="paper-strip-back" />
    </div>)}
  </div>;
}