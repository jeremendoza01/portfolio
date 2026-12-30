import { useLayoutEffect, useMemo, useRef } from 'react';
import { animate, createScope, stagger, svg } from 'animejs';
import { observeOnce, safeMotionPath, safeRevertScope } from '../../lib/animeKit';
import { prefersReducedMotion } from '../../lib/motion';

/**
 * Topografía viva (evolución de TopoSvg): las curvas de nivel se trazan al entrar en vista y,
 * al hacer hover sobre la tarjeta, un pulso recorre una curva guía y los anillos ondulan en cascada.
 * No toca el transform de la tarjeta (el tilt 3D de GSAP queda intacto).
 */
export default function TopoLive() {
  const rootRef = useRef(null);
  const dotRef = useRef(null);

  const paths = useMemo(() => {
    const ring = (cx, cy, r0, k, amp) => {
      let d = '';
      for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.14) {
        const r =
          r0 +
          Math.sin(a * 3 + k * 0.6) * amp +
          Math.sin(a * 5 - k * 0.9) * amp * 0.6 +
          Math.cos(a * 2 + k) * amp * 0.4;
        d += `${d ? 'L' : 'M'}${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r * 0.8).toFixed(1)}`;
      }
      return `${d}Z`;
    };
    const g1 = Array.from({ length: 13 }, (_, idx) => ring(170, 95, (idx + 1) * 11, idx + 1, 2 + (idx + 1) * 0.55));
    const g2 = Array.from({ length: 6 }, (_, idx) => ring(40, 185, (idx + 1) * 12, idx + 4, 2 + (idx + 1) * 0.5));
    return { g1, g2 };
  }, []);

  // useLayoutEffect: oculta el trazo antes del primer paint y limpia antes de desmontar el SVG
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const reduced = prefersReducedMotion();
    const card = root.closest('.pcard');
    const rings = Array.from(root.querySelectorAll('[data-ring]'));
    const guide = root.querySelector('[data-guide]');
    const dot = dotRef.current;
    let disposed = false;
    let drawAnim = null;
    let hoverDotAnim = null;
    let hoverRingAnim = null;
    let stopObserve = () => {};
    const cleanups = [];

    const scope = createScope({ root }).add((self) => {
      const drawables = svg.createDrawable(Array.from(root.querySelectorAll('[data-draw]')));

      if (!reduced) drawables.forEach((d) => d.setAttribute('draw', '0 0'));

      stopObserve = observeOnce(
        root,
        () => {
          if (disposed || reduced || !root.isConnected) return;
          self.execute(() => {
            drawAnim = animate(drawables, {
              draw: ['0 0', '0 1'],
              duration: 1500,
              delay: stagger(70),
              ease: 'inOutQuad',
            });
          });
        },
        { threshold: 0.25 }
      );

      self.add('hover', () => {
        if (disposed || reduced || !guide?.isConnected || !dot?.isConnected) return;
        const motion = safeMotionPath(guide);
        if (motion) {
          hoverDotAnim?.cancel();
          hoverDotAnim = animate(dot, {
            ...motion,
            opacity: [0, 1, 1, 0],
            duration: 1700,
            ease: 'inOutSine',
          });
        }
        hoverRingAnim?.cancel();
        hoverRingAnim = animate(rings, {
          scale: [1, 1.035, 1],
          duration: 900,
          delay: stagger(55, { from: 'center' }),
          ease: 'inOutSine',
        });
      });

      if (card && !reduced) {
        let last = 0;
        const onEnter = () => {
          if (disposed) return;
          const t = performance.now();
          if (t - last < 1200) return;
          last = t;
          self.methods.hover();
        };
        card.addEventListener('pointerenter', onEnter);
        cleanups.push(() => card.removeEventListener('pointerenter', onEnter));
      }
    });

    return () => {
      disposed = true;
      stopObserve();
      cleanups.forEach((fn) => fn());
      safeRevertScope(scope, [drawAnim, hoverDotAnim, hoverRingAnim]);
    };
  }, []);

  return (
    <svg ref={rootRef} viewBox="0 0 300 200" preserveAspectRatio="xMidYMid slice" className="block h-full w-full" aria-hidden="true">
      <g className="topo-g">
        {paths.g1.map((d, i) => (
          <path
            key={i}
            data-draw
            data-ring
            d={d}
            fill="none"
            stroke={i % 3 === 2 ? 'rgba(255,255,255,.25)' : 'rgba(var(--acc-rgb),.5)'}
            strokeWidth="1"
            style={{ transformOrigin: '170px 95px', transformBox: 'view-box' }}
          />
        ))}
        {/* Curva guía invisible sobre la que viaja el pulso */}
        <path data-guide d={paths.g1[8]} fill="none" stroke="none" />
        <circle
          ref={dotRef}
          cx="0"
          cy="0"
          r="3.2"
          fill="var(--acc)"
          opacity="0"
          style={{ filter: 'drop-shadow(0 0 5px var(--acc))' }}
        />
      </g>
      <g>
        {paths.g2.map((d, i) => (
          <path key={i} data-draw d={d} fill="none" stroke="rgba(var(--acc-rgb),.4)" strokeWidth="1" />
        ))}
      </g>
      <circle cx="170" cy="95" r="3" fill="var(--acc)" />
    </svg>
  );
}
