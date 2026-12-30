import { useLayoutEffect, useMemo, useRef } from 'react';
import { animate, createScope, stagger, svg } from 'animejs';
import { MICRO_SCHEMAS, schemaEdgePath } from '../../lib/animeShapes';
import { observeOnce, safeMotionPath, safeRevertScope } from '../../lib/animeKit';
import { prefersReducedMotion } from '../../lib/motion';

/**
 * Micro-esquema vectorial técnico (árbol jerárquico / árbol binario AVL) para tarjetas destacadas.
 * Se traza en vivo al entrar en vista; al hacer hover sobre la tarjeta un pulso recorre el camino
 * raíz → hoja y los nodos responden en onda.
 */
export default function MicroSchema({ variant = 'hierarchy', className = '' }) {
  const rootRef = useRef(null);
  const dotRef = useRef(null);
  const schema = MICRO_SCHEMAS[variant] || MICRO_SCHEMAS.hierarchy;

  const edges = useMemo(() => schema.edges.map((e) => schemaEdgePath(schema, e)), [schema]);
  // Camino guía continuo raíz → hoja más profunda para el pulso
  const guide = useMemo(() => {
    const chain = variant === 'avl' ? [0, 1, 4] : [0, 1, 3, 7];
    return chain
      .map((n, i) => `${i ? 'L' : 'M'}${schema.nodes[n][0]} ${schema.nodes[n][1]}`)
      .join(' ');
  }, [schema, variant]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const reduced = prefersReducedMotion();
    const card = root.closest('.pcard');
    const nodes = Array.from(root.querySelectorAll('[data-node]'));
    const guideEl = root.querySelector('[data-guide]');
    const dot = dotRef.current;
    let disposed = false;
    let drawEdgeAnim = null;
    let drawNodeAnim = null;
    let hoverDotAnim = null;
    let hoverNodeAnim = null;
    let stopObserve = () => {};
    const cleanups = [];

    const scope = createScope({ root }).add((self) => {
      const drawables = svg.createDrawable(Array.from(root.querySelectorAll('[data-edge]')));

      if (!reduced) {
        drawables.forEach((d) => d.setAttribute('draw', '0 0'));
        nodes.forEach((n) => {
          n.style.opacity = '0';
        });
      }

      stopObserve = observeOnce(
        root,
        () => {
          if (disposed || reduced || !root.isConnected) return;
          self.execute(() => {
            drawEdgeAnim = animate(drawables, { draw: ['0 0', '0 1'], duration: 900, delay: stagger(110), ease: 'inOutQuad' });
            drawNodeAnim = animate(nodes, {
              opacity: [0, 1],
              scale: [0, 1],
              duration: 520,
              delay: stagger(90, { start: 200 }),
              ease: 'outBack',
            });
          });
        },
        { threshold: 0.4 }
      );

      self.add('hover', () => {
        if (disposed || reduced || !guideEl?.isConnected || !dot?.isConnected) return;
        const motion = safeMotionPath(guideEl);
        if (motion) {
          hoverDotAnim?.cancel();
          hoverDotAnim = animate(dot, {
            ...motion,
            opacity: [0, 1, 1, 0],
            duration: 1300,
            ease: 'inOutSine',
          });
        }
        hoverNodeAnim?.cancel();
        hoverNodeAnim = animate(nodes, {
          scale: [1, 1.7, 1],
          duration: 650,
          delay: stagger(70),
          ease: 'inOutSine',
        });
      });

      if (card && !reduced) {
        let last = 0;
        const onEnter = () => {
          if (disposed) return;
          const t = performance.now();
          if (t - last < 1400) return;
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
      safeRevertScope(scope, [drawEdgeAnim, drawNodeAnim, hoverDotAnim, hoverNodeAnim]);
    };
  }, []);

  return (
    <svg
      ref={rootRef}
      viewBox={`0 0 ${schema.w} ${schema.h}`}
      aria-hidden="true"
      className={`pointer-events-none overflow-visible ${className}`}
    >
      {edges.map((d, i) => (
        <path key={i} data-edge d={d} fill="none" stroke="rgba(var(--acc-rgb),.55)" strokeWidth="1" strokeLinecap="round" />
      ))}
      <path data-guide d={guide} fill="none" stroke="none" />
      {schema.nodes.map(([x, y], i) => (
        <circle
          key={i}
          data-node
          cx={x}
          cy={y}
          r={i === 0 ? 3 : 2.2}
          fill={i === 0 ? 'var(--acc)' : '#111116'}
          stroke="var(--acc)"
          strokeWidth="1"
          style={{ transformOrigin: `${x}px ${y}px`, transformBox: 'view-box' }}
        />
      ))}
      <circle ref={dotRef} cx="0" cy="0" r="2.4" fill="var(--acc)" opacity="0" style={{ filter: 'drop-shadow(0 0 4px var(--acc))' }} />
    </svg>
  );
}
