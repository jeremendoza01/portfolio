import { useLayoutEffect, useRef } from 'react';
import { createScope, createTimeline, stagger, svg } from 'animejs';
import { observeOnce, safeMotionPath, safeRevertScope } from '../../lib/animeKit';
import { prefersReducedMotion } from '../../lib/motion';

const TICKS = [0, 0.25, 0.5, 0.75, 1];

/**
 * Trazo hairline de firma bajo los encabezados de sección: se dibuja una sola vez al entrar
 * en vista (svg.createDrawable) con un destello recorriendo el trazo (svg.createMotionPath).
 * Se superpone al border-b existente; no altera el layout.
 */
export default function SectionSignature() {
  const svgRef = useRef(null);

  useLayoutEffect(() => {
    const el = svgRef.current;
    const host = el?.parentElement;
    if (!el || !host) return undefined;

    const line = el.querySelector('[data-sig-line]');
    const ticks = Array.from(el.querySelectorAll('[data-sig-tick]'));
    const spark = el.querySelector('[data-sig-spark]');
    const reduced = prefersReducedMotion();
    let disposed = false;
    let tl = null;

    const layout = (width) => {
      el.setAttribute('viewBox', `0 0 ${width} 6`);
      line.setAttribute('d', `M0 3 H${width}`);
      ticks.forEach((t, i) => {
        const x = Math.min(width - 0.5, Math.max(0.5, TICKS[i] * width));
        t.setAttribute('d', `M${x} 0.5 V5.5`);
      });
    };

    let width = host.clientWidth || 800;
    layout(width);

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            if (disposed) return;
            const w = host.clientWidth;
            if (w && Math.abs(w - width) > 1) {
              width = w;
              layout(w);
            }
          })
        : null;
    ro?.observe(host);

    if (reduced) {
      el.style.opacity = '1';
      spark?.setAttribute('opacity', '0');
      return () => {
        disposed = true;
        ro?.disconnect();
      };
    }

    let scope = null;
    let stopObserve = () => {};

    scope = createScope({ root: el }).add((self) => {
      const [lineDraw] = svg.createDrawable(line);
      lineDraw.setAttribute('draw', '0 0');
      ticks.forEach((t) => t.setAttribute('opacity', '0'));
      el.style.opacity = '1';

      stopObserve = observeOnce(
        host,
        () => {
          if (disposed || !line.isConnected) return;
          const motion = safeMotionPath(line);
          self.execute(() => {
            tl = createTimeline({ defaults: { ease: 'inOutQuart' } })
              .add(lineDraw, { draw: ['0 0', '0 1'], duration: 1100 })
              .add(ticks, { opacity: [0, 0.65], duration: 420, delay: stagger(120) }, 240);
            if (motion && spark?.isConnected) {
              tl.add(
                spark,
                {
                  ...motion,
                  opacity: [0, 1, 1, 0],
                  duration: 1500,
                  ease: 'inOutSine',
                },
                180
              );
            }
          });
        },
        { threshold: 0.8, rootMargin: '0px 0px -8% 0px' }
      );
    });

    return () => {
      disposed = true;
      stopObserve();
      ro?.disconnect();
      safeRevertScope(scope, [tl]);
    };
  }, []);

  return (
    <svg
      ref={svgRef}
      aria-hidden="true"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-x-0 -bottom-[3.5px] h-[6px] w-full overflow-visible"
      style={{ opacity: 0 }}
    >
      <path data-sig-line d="M0 3 H800" fill="none" stroke="var(--acc)" strokeWidth="1" strokeOpacity="0.55" />
      {TICKS.map((t) => (
        <path key={t} data-sig-tick d="M0 0.5 V5.5" fill="none" stroke="var(--acc)" strokeWidth="1" />
      ))}
      <circle
        data-sig-spark
        cx="0"
        cy="0"
        r="2.2"
        fill="var(--acc)"
        opacity="0"
        style={{ filter: 'drop-shadow(0 0 4px var(--acc))' }}
      />
    </svg>
  );
}
