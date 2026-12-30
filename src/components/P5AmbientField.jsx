import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../lib/motion';
import { loadP5 } from '../lib/p5Loader';

function hexToRgb(hex) {
  const clean = (hex || '#c8ff2e').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (!Number.isFinite(num)) return [200, 255, 46];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export default function P5AmbientField({ accentHex = '#c8ff2e' }) {
  const mountRef = useRef(null);
  const accentRef = useRef(hexToRgb(accentHex));

  useEffect(() => {
    accentRef.current = hexToRgb(accentHex);
  }, [accentHex]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return undefined;

    const reduced = prefersReducedMotion();
    let cancelled = false;
    let started = false;
    let instance = null;
    let ro = null;
    let visIo = null;
    let loadIo = null;
    let visible = false;
    const pointer = { x: -9999, y: -9999 };

    const syncLoop = () => {
      if (!instance) return;
      if (visible && !reduced && !document.hidden) instance.loop();
      else instance.noLoop();
    };

    const onPointerMove = (e) => {
      if (!visible || e.pointerType === 'touch') return;
      const r = mount.getBoundingClientRect();
      pointer.x = e.clientX - r.left;
      pointer.y = e.clientY - r.top;
    };
    const onPointerLeave = () => {
      pointer.x = -9999;
      pointer.y = -9999;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave);
    document.addEventListener('visibilitychange', syncLoop);

    const boot = () => {
      if (started || cancelled) return;
      started = true;
      loadIo?.disconnect();
      loadIo = null;

      loadP5()
        .then((P5) => {
          if (cancelled || !mountRef.current) return;
          mount.innerHTML = '';

      const sketch = (p) => {
        const drawGrid = (t) => {
          p.clear();
          const [ar, ag, ab] = accentRef.current;
          const gap = p.width < 640 ? 44 : 52;
          const cols = Math.ceil(p.width / gap) + 1;
          const rows = Math.ceil(p.height / gap) + 1;

          p.noStroke();
          for (let iy = 0; iy < rows; iy++) {
            for (let ix = 0; ix < cols; ix++) {
              const bx = ix * gap;
              const by = iy * gap;
              const wave = Math.sin(ix * 0.38 + t * 0.85) * Math.cos(iy * 0.35 + t * 0.65);

              const dx = bx - pointer.x;
              const dy = by - pointer.y;
              const dist = Math.hypot(dx, dy);
              const pull = dist < 230 ? (1 - dist / 230) : 0;

              const ox = pull > 0 && dist > 1 ? (dx / dist) * pull * 13 : 0;
              const oy = pull > 0 && dist > 1 ? (dy / dist) * pull * 13 : 0;

              const r = 1.45 + Math.max(0, wave) * 0.85 + pull * 2.6;
              const alpha = 30 + Math.max(0, wave) * 26 + pull * 195;

              if (pull > 0.1) p.fill(ar, ag, ab, alpha);
              else p.fill(236, 235, 230, alpha);

              p.circle(bx + ox, by + oy, r * 2);
            }
          }
        };

        p.setup = () => {
          const w = Math.max(240, mount.clientWidth || window.innerWidth);
          const h = Math.max(240, mount.clientHeight || window.innerHeight);
          p.pixelDensity(1);
          p.createCanvas(w, h);
          if (reduced) {
            drawGrid(0);
            p.noLoop();
          }
        };

        p.draw = () => {
          drawGrid(p.millis() * 0.001);
        };
      };

      instance = new P5(sketch, mount);

      visIo = new IntersectionObserver(
        ([entry]) => {
          visible = Boolean(entry?.isIntersecting);
          syncLoop();
        },
        { threshold: 0.02 }
      );
      visIo.observe(mount);

      if (typeof ResizeObserver !== 'undefined') {
        ro = new ResizeObserver(() => {
          if (!instance || !mountRef.current) return;
          const w = Math.max(240, mountRef.current.clientWidth || window.innerWidth);
          const h = Math.max(240, mountRef.current.clientHeight || window.innerHeight);
          instance.resizeCanvas(w, h);
          if (reduced) instance.redraw();
        });
        ro.observe(mount);
      }
      })
      .catch(() => {
        started = false;
      });
    };

    // No descargar ni parsear p5.js (~1.2 MB) hasta que el usuario se acerque a Contacto
    if (typeof IntersectionObserver !== 'undefined') {
      loadIo = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) boot();
        },
        { rootMargin: '450px 0px' }
      );
      loadIo.observe(mount);
    } else {
      boot();
    }

    return () => {
      cancelled = true;
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', syncLoop);
      ro?.disconnect();
      visIo?.disconnect();
      loadIo?.disconnect();
      instance?.remove();
    };
  }, []);

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      style={{
        maskImage: 'linear-gradient(to bottom, transparent 0%, black 12%, black 100%)',
        WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, black 12%, black 100%)',
      }}
      className="pointer-events-none absolute inset-y-0 left-1/2 z-0 w-screen -translate-x-1/2 overflow-hidden opacity-95"
    />
  );
}
