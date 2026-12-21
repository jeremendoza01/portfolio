import { useEffect, useRef } from 'react';
import { getLenis, gsap, prefersReducedMotion } from '../lib/motion';

const ROW_1 = 'React ✦ Tailwind CSS ✦ JavaScript ✦ TypeScript ✦ Node.js ✦ Express ✦ Python ✦ C ✦ Java ✦ PostgreSQL ✦ MongoDB ✦ MySQL ✦ Docker ✦ Git ✦ ';
const ROW_2 = 'código limpio ◎ rock argentino & guitarras ◎ construir ◎ desplegar ◎ iterar ◎ código limpio ◎ rock argentino & guitarras ◎ construir ◎ ';

export default function Marquee() {
  const row1Ref = useRef(null);
  const row2Ref = useRef(null);

  useEffect(() => {
    if (prefersReducedMotion()) return undefined;

    const rows = [
      { el: row1Ref.current, dir: 1, x: 0, w: 1 },
      { el: row2Ref.current, dir: -1, x: 0, w: 1 },
    ];

    const skewTo1 = row1Ref.current ? gsap.quickTo(row1Ref.current, 'skewX', { duration: 0.35, ease: 'power3.out' }) : null;
    const skewTo2 = row2Ref.current ? gsap.quickTo(row2Ref.current, 'skewX', { duration: 0.35, ease: 'power3.out' }) : null;

    const measure = () => {
      rows.forEach((r) => {
        if (r.el?.firstElementChild) r.w = r.el.firstElementChild.offsetWidth || 1;
      });
    };
    measure();
    window.addEventListener('resize', measure);
    document.fonts?.ready.then(measure);

    let lastY = window.scrollY;
    let smoothedVel = 0;

    const tick = (_, deltaTime) => {
      const dtScale = Math.min(2.5, (deltaTime || 16.67) / 16.67);
      const lenis = getLenis();
      const rawVel = lenis ? lenis.velocity : window.scrollY - lastY;
      lastY = window.scrollY;

      smoothedVel += (rawVel - smoothedVel) * 0.16;
      const skew = Math.max(-10, Math.min(10, -smoothedVel * 0.18));
      skewTo1?.(skew);
      skewTo2?.(skew * -0.75);

      rows.forEach((r) => {
        if (!r.el) return;
        r.x -= (1 + Math.min(8, Math.abs(smoothedVel) * 0.25)) * r.dir * dtScale;
        if (r.x <= -r.w) r.x += r.w;
        if (r.x > 0) r.x -= r.w;
        gsap.set(r.el, { x: r.x });
      });
    };

    gsap.ticker.add(tick);

    return () => {
      gsap.ticker.remove(tick);
      window.removeEventListener('resize', measure);
    };
  }, []);

  return (
    <div className="relative z-[3] flex flex-col gap-1.5 overflow-hidden border-y border-white/10 bg-[#0a0a0c] py-5" aria-hidden="true">
      <div ref={row1Ref} className="flex whitespace-nowrap will-change-transform">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex-none pr-[0.4em] font-display text-[clamp(28px,4.5vw,56px)] font-bold tracking-[-0.02em]">
            {ROW_1}
          </div>
        ))}
      </div>
      <div ref={row2Ref} className="flex whitespace-nowrap will-change-transform">
        {[0, 1, 2].map((i) => (
          <div key={i} className="marquee-outline flex-none pr-[0.4em] font-display text-[clamp(28px,4.5vw,56px)] font-bold tracking-[-0.02em]">
            {ROW_2}
          </div>
        ))}
      </div>
    </div>
  );
}
