import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../lib/motion';

export default function CustomCursor() {
  const wrapRef = useRef(null);
  const dotRef = useRef(null);
  const planeRef = useRef(null);
  const flameRef = useRef(null);

  useEffect(() => {
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (!fine) return undefined;

    const reduced = prefersReducedMotion();
    const mouse = { x: -100, y: -100 };
    let seen = false;
    let raf = 0;
    let angle = -0.5;
    let bank = 0;
    let px = mouse.x;
    let py = mouse.y;

    const showCursor = () => {
      document.body.classList.add('has-cursor');
      if (dotRef.current) dotRef.current.style.opacity = '1';
    };

    const hideCursor = (restoreNative = false) => {
      if (dotRef.current) dotRef.current.style.opacity = '0';
      if (restoreNative) document.body.classList.remove('has-cursor');
    };

    const startLoop = () => {
      if (raf || document.hidden || !seen) return;
      raf = requestAnimationFrame(loop);
    };

    const stopLoop = () => {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };

    const loop = (time) => {
      raf = 0;
      if (document.hidden) return;

      const vx = mouse.x - px;
      const vy = mouse.y - py;
      px = mouse.x;
      py = mouse.y;
      const speed = Math.hypot(vx, vy);

      if (speed > 1.2) {
        const target = Math.atan2(vy, vx);
        let diff = target - angle;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        angle += diff * 0.18;
        bank += (Math.max(-1, Math.min(1, diff * 1.6)) - bank) * 0.15;
      } else {
        bank *= 0.92;
      }

      const bob = reduced ? 0 : Math.sin(time / 520) * 1.6;
      if (flameRef.current) {
        if (reduced) {
          flameRef.current.style.transform = 'scaleX(0.45)';
        } else {
          const flick = 0.85 + Math.sin(time / 55) * 0.15;
          const len = (0.45 + Math.min(1, speed / 14) * 1.1) * flick;
          flameRef.current.style.transform = `scaleX(${len})`;
        }
      }
      if (planeRef.current) {
        planeRef.current.style.transform = reduced
          ? `rotate(${angle}rad)`
          : `translateY(${bob}px) rotate(${angle}rad) scaleY(${1 - Math.abs(bank) * 0.22}) skewX(${bank * -14}deg)`;
      }
      if (dotRef.current) dotRef.current.style.transform = `translate(${mouse.x}px, ${mouse.y}px)`;

      raf = requestAnimationFrame(loop);
    };

    const onMove = (e) => {
      // En laptops 2-en-1 táctiles oculta la nave al usar el dedo y restaura el comportamiento táctil
      if (e.pointerType === 'touch') {
        seen = false;
        stopLoop();
        hideCursor(true);
        return;
      }
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      if (!seen) {
        px = mouse.x;
        py = mouse.y;
        seen = true;
        showCursor();
        startLoop();
      }
    };

    const onOver = (e) => {
      const wrap = wrapRef.current;
      if (!wrap) return;
      const t = e.target instanceof Element ? e.target.closest('[data-cursor], a, button, .rig-key') : null;
      wrap.classList.toggle('hover', Boolean(t));
    };

    const onLeave = () => {
      hideCursor(false);
    };

    const onEnter = () => {
      if (seen) showCursor();
    };

    const onVisChange = () => {
      if (document.hidden) stopLoop();
      else startLoop();
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerover', onOver);
    document.addEventListener('pointerleave', onLeave);
    document.addEventListener('pointerenter', onEnter);
    document.addEventListener('visibilitychange', onVisChange);

    return () => {
      stopLoop();
      document.body.classList.remove('has-cursor');
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerover', onOver);
      document.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('pointerenter', onEnter);
      document.removeEventListener('visibilitychange', onVisChange);
    };
  }, []);

  return (
    <div ref={wrapRef} className="cursor-wrap" aria-hidden="true">
      <div ref={dotRef} className="cursor-dot" style={{ opacity: 0 }}>
        <svg ref={planeRef} className="cursor-plane" viewBox="0 0 28 24" width="28" height="24">
          <g ref={flameRef} className="cursor-flame">
            <path d="M7 9.2 0 12l7 2.8z" fill="#ffb347" fillOpacity="0.9" />
            <path d="M7 10.6 3 12l4 1.4z" fill="#fff3c4" />
          </g>
          <path d="M9 8 4 3l2 6.4zM9 16l-5 5 2-6.4z" fill="var(--acc)" fillOpacity="0.75" />
          <path d="M6 9.4h6l9.5 1.6c1.6.3 1.6 1.7 0 2L12 14.6H6z" fill="var(--acc)" fillOpacity="0.95" />
          <path d="M6 12h15.5c1.6-.3 1.6-.3 0 0L12 14.6H6z" fill="#000" fillOpacity="0.18" />
          <ellipse cx="15" cy="11.7" rx="3" ry="1.5" fill="#e8f6ff" fillOpacity="0.9" />
        </svg>
      </div>
    </div>
  );
}
