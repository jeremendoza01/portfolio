import { useLayoutEffect, useMemo, useRef } from 'react';
import { animate, createScope, createTimeline, stagger, svg } from 'animejs';
import { buildConstellation } from '../../lib/animeShapes';
import { observeVisible, safeRevertScope } from '../../lib/animeKit';
import { prefersReducedMotion } from '../../lib/motion';

const W = 360;
const H = 30;
const COUNT = 14;

/**
 * Constelación nodal ligada al avance de la carrera: los nodos encendidos representan la
 * proporción de materias aprobadas. Las conexiones se trazan al entrar en vista y los nodos
 * laten en cascada (pausa automática fuera de pantalla).
 */
export default function AcademicConstellation({ approved = 0, total = 1 }) {
  const rootRef = useRef(null);
  const { nodes, edges } = useMemo(() => buildConstellation(COUNT, W, H), []);
  const lit = Math.max(1, Math.round((approved / Math.max(1, total)) * COUNT));

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const reduced = prefersReducedMotion();
    if (reduced) return undefined;

    const edgeEls = Array.from(root.querySelectorAll('[data-edge]'));
    const nodeEls = Array.from(root.querySelectorAll('[data-node]'));
    const litEls = nodeEls.slice(0, lit);
    let disposed = false;
    let introTl = null;
    let beat = null;
    let drawn = false;
    let stopVis = () => {};

    const scope = createScope({ root }).add((self) => {
      const drawables = svg.createDrawable(edgeEls);
      drawables.forEach((d) => d.setAttribute('draw', '0 0'));
      nodeEls.forEach((n) => {
        n.style.opacity = '0';
      });

      stopVis = observeVisible(
        root,
        (visible) => {
          if (disposed || !root.isConnected) return;
          if (visible && !drawn) {
            drawn = true;
            self.execute(() => {
              introTl = createTimeline({ defaults: { ease: 'inOutQuad' } })
                .add(drawables, { draw: ['0 0', '0 1'], duration: 700, delay: stagger(70) })
                .add(
                  nodeEls,
                  { opacity: [0, 1], scale: [0, 1], duration: 420, delay: stagger(45), ease: 'outBack' },
                  150
                )
                .call(() => {
                  if (disposed || !root.isConnected) return;
                  self.execute(() => {
                    beat = animate(litEls, {
                      scale: [1, 1.9, 1],
                      duration: 900,
                      delay: stagger(110),
                      loop: true,
                      loopDelay: 2600,
                      ease: 'inOutSine',
                    });
                  });
                });
            });
            return;
          }
          if (beat) {
            if (visible) beat.play();
            else beat.pause();
          }
        },
        { threshold: 0.3 }
      );
    });

    return () => {
      disposed = true;
      stopVis();
      safeRevertScope(scope, [introTl, beat]);
    };
  }, [lit]);

  return (
    <svg
      ref={rootRef}
      viewBox={`0 0 ${W} ${H}`}
      aria-hidden="true"
      className="pointer-events-none mt-3.5 block h-[30px] w-full overflow-visible"
      preserveAspectRatio="xMinYMid meet"
    >
      {edges.map((e, i) => (
        <path
          key={i}
          data-edge
          d={e.d}
          fill="none"
          strokeLinecap="round"
          strokeWidth={e.skip ? 0.7 : 1}
          stroke={e.from < lit - 1 ? 'rgba(var(--acc-rgb),.6)' : 'rgba(255,255,255,.16)'}
        />
      ))}
      {nodes.map(([x, y], i) => (
        <circle
          key={i}
          data-node
          cx={x}
          cy={y}
          r={i < lit ? 3 : 2.4}
          fill={i < lit ? 'var(--acc)' : '#111116'}
          stroke={i < lit ? 'var(--acc)' : 'rgba(255,255,255,.28)'}
          strokeWidth="1"
          style={{ transformOrigin: `${x}px ${y}px`, transformBox: 'view-box' }}
        />
      ))}
    </svg>
  );
}
