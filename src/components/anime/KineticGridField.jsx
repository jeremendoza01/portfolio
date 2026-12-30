import { forwardRef, useImperativeHandle, useLayoutEffect, useMemo, useRef } from 'react';
import { animate, createScope, stagger } from 'animejs';
import { safeRevertScope } from '../../lib/animeKit';
import { prefersReducedMotion } from '../../lib/motion';

const COLS = 12;
const ROWS = 4;
const GAP = 11;
const CAT_ROW = { lang: 0, fw: 1, db: 2, tool: 3 };
const CAT_COLOR = {
  lang: 'var(--c-lang)',
  fw: 'var(--c-fw)',
  db: 'var(--c-db)',
  tool: 'var(--c-tool)',
};

/**
 * Celosía 12×4 de micro-rombos encapsulada en `createScope({ root })`.
 * `ripple(fx, cat)` propaga una onda elástica 2D desde la posición proporcional de la tecla
 * (fx 0..1) y la fila de su categoría, teñida con su color (`--c-lang`, `--c-fw`, `--c-db`, `--c-tool`).
 */
const KineticGridField = forwardRef(function KineticGridField({ className = '' }, ref) {
  const svgRef = useRef(null);
  const nodesRef = useRef([]);
  const scopeRef = useRef(null);
  const resetTimer = useRef(0);

  const cells = useMemo(
    () =>
      Array.from({ length: COLS * ROWS }, (_, i) => ({
        i,
        x: (i % COLS) * GAP + GAP / 2,
        y: Math.floor(i / COLS) * GAP + GAP / 2,
      })),
    []
  );

  useLayoutEffect(() => {
    const el = svgRef.current;
    if (!el) return undefined;
    let disposed = false;
    let rippleAnim = null;

    const scope = createScope({ root: el }).add((self) => {
      self.add('ripple', (fx = 0.5, cat = 'lang') => {
        if (disposed || !el.isConnected) return;
        const nodes = nodesRef.current.filter(Boolean);
        if (!nodes.length || prefersReducedMotion()) return;

        const col = Math.max(0, Math.min(COLS - 1, Math.round(fx * (COLS - 1))));
        const row = CAT_ROW[cat] ?? 1;
        const origin = row * COLS + col;

        el.style.color = CAT_COLOR[cat] || 'var(--acc)';
        clearTimeout(resetTimer.current);
        resetTimer.current = setTimeout(() => {
          if (!disposed && svgRef.current) svgRef.current.style.color = 'var(--acc)';
        }, 900);

        rippleAnim?.cancel();
        rippleAnim = animate(nodes, {
          scale: [
            { to: 2.35, duration: 130, ease: 'outQuad' },
            { to: 1, duration: 720, ease: 'outElastic(1, .6)' },
          ],
          opacity: [
            { to: 1, duration: 110 },
            { to: 0.26, duration: 760, ease: 'outQuad' },
          ],
          delay: stagger(42, { grid: [COLS, ROWS], from: origin }),
        });
      });
    });

    scopeRef.current = scope;

    return () => {
      disposed = true;
      clearTimeout(resetTimer.current);
      safeRevertScope(scope, [rippleAnim]);
      scopeRef.current = null;
    };
  }, []);

  useImperativeHandle(ref, () => ({
    ripple(fx = 0.5, cat = 'lang') {
      scopeRef.current?.methods?.ripple?.(fx, cat);
    },
  }));

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${COLS * GAP} ${ROWS * GAP}`}
      aria-hidden="true"
      className={`pointer-events-none ${className}`}
      style={{ color: 'var(--acc)', transition: 'color .5s ease' }}
    >
      {cells.map((c) => (
        <path
          key={c.i}
          ref={(el) => {
            nodesRef.current[c.i] = el;
          }}
          d={`M${c.x} ${c.y - 2.1}L${c.x + 2.1} ${c.y}L${c.x} ${c.y + 2.1}L${c.x - 2.1} ${c.y}Z`}
          fill="currentColor"
          opacity="0.26"
          style={{ transformOrigin: `${c.x}px ${c.y}px`, transformBox: 'view-box' }}
        />
      ))}
    </svg>
  );
});

export default KineticGridField;
