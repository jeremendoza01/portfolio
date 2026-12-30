import { useEffect, useLayoutEffect, useRef } from 'react';
import { animate, createDraggable, createScope, spring } from 'animejs';
import { EMBLEM_SHAPES } from '../../lib/animeShapes';
import { isFinePointer, safeMorphTo, safeMotionPath, safeRevertScope } from '../../lib/animeKit';
import { prefersReducedMotion } from '../../lib/motion';
import { audioRig } from '../../audio/audioRig';

/**
 * Emblema morfogeométrico vivo: marco + órbita fina + figura interna que morfea (svg.morphTo)
 * entre 7 siluetas según la sección activa. En escritorio se puede arrastrar y vuelve con resorte.
 */
export default function MorphTrackEmblem({ activeIdx = 0 }) {
  const wrapRef = useRef(null);
  const figRef = useRef(null);
  const scratchRef = useRef(null);
  const frameRef = useRef(null);
  const pulseRef = useRef(null);
  const orbitDotRef = useRef(null);
  const orbitPathRef = useRef(null);
  const scopeRef = useRef(null);
  const movedRef = useRef(false);
  const currentRef = useRef(activeIdx);
  const initialIdx = useRef(activeIdx).current;

  // useLayoutEffect: la limpieza corre ANTES de que React desmonte los nodos SVG del documento
  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return undefined;
    const reduced = prefersReducedMotion();
    let disposed = false;
    let morphAnim = null;
    let frameAnim = null;
    let pulseAnim = null;
    let visibilityHandler = null;
    let orbitAnim = null;

    const scope = createScope({ root: wrap }).add((self) => {
      // Morph entre siluetas (se llama desde el efecto de activeIdx)
      self.add('morph', (shapeIdx) => {
        if (disposed) return;
        const fig = figRef.current;
        const scratch = scratchRef.current;
        if (!fig || !scratch || !fig.isConnected || !scratch.isConnected) return;
        const target = EMBLEM_SHAPES[shapeIdx] || EMBLEM_SHAPES[0];
        if (reduced) {
          fig.setAttribute('d', target.d);
          return;
        }
        morphAnim?.cancel();
        frameAnim?.cancel();
        scratch.setAttribute('d', target.d);
        morphAnim = animate(fig, {
          d: safeMorphTo(scratch, 2.4),
          duration: 760,
          ease: 'inOutCubic',
        });
        if (frameRef.current?.isConnected) {
          frameAnim = animate(frameRef.current, {
            scale: [1, 1.07, 1],
            duration: 620,
            ease: 'outQuad',
          });
        }
      });

      // Pulso luminoso con var(--acc) al soltar el emblema
      self.add('pulse', () => {
        if (disposed || !pulseRef.current?.isConnected) return;
        pulseAnim?.cancel();
        pulseAnim = animate(pulseRef.current, {
          scale: [1, 1.55],
          opacity: [0.85, 0],
          duration: 700,
          ease: 'outCubic',
        });
        if (audioRig.enabled) {
          audioRig.triggerFreq(659.25, 0.45, 0.28, { silentVisual: true });
        }
      });

      // Órbita fina: punto recorriendo una elipse (se pausa si la pestaña está oculta)
      if (!reduced && orbitPathRef.current && orbitDotRef.current) {
        const motion = safeMotionPath(orbitPathRef.current);
        if (motion) {
          orbitAnim = animate(orbitDotRef.current, {
            ...motion,
            duration: 7200,
            ease: 'linear',
            loop: true,
          });
          visibilityHandler = () => {
            if (disposed || !orbitAnim) return;
            if (document.hidden) orbitAnim.pause();
            else orbitAnim.play();
          };
          document.addEventListener('visibilitychange', visibilityHandler);
        }
      }

      // Arrastre elástico (solo desktop con puntero fino)
      if (!reduced && isFinePointer()) {
        createDraggable(wrap, {
          container: [-13, 13, 13, -13],
          containerFriction: 0.7,
          snap: [0],
          releaseEase: spring({ stiffness: 170, damping: 9, mass: 1 }),
          cursor: false,
          onGrab: () => {
            movedRef.current = false;
          },
          onDrag: () => {
            movedRef.current = true;
          },
          onRelease: () => {
            if (!disposed && movedRef.current) self.methods.pulse();
          },
        });
      }
    });

    scopeRef.current = scope;

    return () => {
      disposed = true;
      if (visibilityHandler) document.removeEventListener('visibilitychange', visibilityHandler);
      safeRevertScope(scope, [orbitAnim, morphAnim, frameAnim, pulseAnim]);
      scopeRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (activeIdx === currentRef.current) return;
    currentRef.current = activeIdx;
    scopeRef.current?.methods?.morph?.(activeIdx);
  }, [activeIdx]);

  // Evita navegar al "#inicio" cuando el gesto fue un arrastre
  const suppressDragClick = (e) => {
    if (!movedRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    movedRef.current = false;
  };

  return (
    <span
      ref={wrapRef}
      onClickCapture={suppressDragClick}
      className="relative inline-block h-[38px] w-[38px] flex-none touch-manipulation"
    >
      <svg
        viewBox="0 0 48 48"
        className="block h-full w-full overflow-visible transition-transform duration-700 group-hover:rotate-[360deg]"
        aria-hidden="true"
      >
        <defs>
          <path ref={scratchRef} d={EMBLEM_SHAPES[initialIdx]?.d || EMBLEM_SHAPES[0].d} />
        </defs>

        {/* Marco exterior (hairline) */}
        <g ref={frameRef} style={{ transformOrigin: '24px 24px', transformBox: 'view-box' }}>
          <circle cx="24" cy="24" r="21" fill="none" stroke="var(--acc)" strokeWidth="1.6" />
          <circle cx="24" cy="24" r="17" fill="none" stroke="var(--acc)" strokeWidth="0.8" opacity="0.5" />
        </g>
        <circle
          ref={pulseRef}
          cx="24"
          cy="24"
          r="21"
          fill="none"
          stroke="var(--acc)"
          strokeWidth="1.2"
          opacity="0"
          style={{ transformOrigin: '24px 24px', transformBox: 'view-box' }}
        />

        {/* Órbita fina con satélite */}
        <g transform="rotate(-28 24 24)">
          <ellipse ref={orbitPathRef} cx="24" cy="24" rx="20.5" ry="7.5" fill="none" stroke="var(--acc)" strokeWidth="0.6" opacity="0.38" />
          <circle ref={orbitDotRef} cx="0" cy="0" r="1.7" fill="var(--acc)" style={reducedDotStyle} />
        </g>

        {/* Figura interna morfable */}
        <path
          ref={figRef}
          d={EMBLEM_SHAPES[initialIdx]?.d || EMBLEM_SHAPES[0].d}
          fill="rgba(var(--acc-rgb), 0.08)"
          stroke="var(--acc)"
          strokeWidth="1.3"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

// Posición estática del satélite si hay movimiento reducido (sin loop)
const reducedDotStyle = { transform: 'translate(44.5px, 24px)' };
