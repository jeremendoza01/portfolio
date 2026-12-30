import { useLayoutEffect, useRef } from 'react';
import { animate, createDraggable, createScope, spring, svg } from 'animejs';
import { POLY_MODELS } from '../../lib/animeShapes';
import { isFinePointer, observeVisible, safeMorphTo, safeMotionPath, safeRevertScope } from '../../lib/animeKit';
import { prefersReducedMotion } from '../../lib/motion';
import { audioRig } from '../../audio/audioRig';

const CENTER = { transformOrigin: '32px 32px', transformBox: 'view-box' };

/**
 * Escultura vectorial 2.5D: contorno morfable + retícula interna + nodo trazador (motion path).
 * Click o arrastre elástico para ciclar entre Icosaedro → Cubo → Estrella geodésica → Lissajous.
 * Si el sonido está activo modula sutilmente escala y brillo con la energía FFT de audioRig.
 */
export default function KineticPolyhedron({ className = '', onModelChange }) {
  const btnRef = useRef(null);
  const outlineRef = useRef(null);
  const scratchRef = useRef(null);
  const rootRef = useRef(null);
  const audioRef = useRef(null);
  const tracerRef = useRef(null);
  const latticeRefs = useRef([]);
  const scopeRef = useRef(null);
  const idxRef = useRef(0);
  const movedRef = useRef(false);
  const onModelChangeRef = useRef(onModelChange);
  onModelChangeRef.current = onModelChange;

  // useLayoutEffect: cancela motionPath ANTES de que React remueva el SVG del DOM
  useLayoutEffect(() => {
    const btn = btnRef.current;
    if (!btn) return undefined;
    const reduced = prefersReducedMotion();
    const lattices = latticeRefs.current.filter(Boolean);
    let disposed = false;
    let tracerAnim = null;
    let morphAnim = null;
    let visible = true;
    let raf = 0;
    let level = 0;
    let lastT = 0;
    let stopVis = () => {};
    let unsubAudio = () => {};

    const setLabel = (i) => {
      const label = POLY_MODELS[i].label;
      btn.setAttribute('aria-label', `Modelo geométrico ${label}. Click o arrastrá para cambiar`);
      btn.title = `${label} · click o arrastrá`;
    };
    setLabel(0);

    const scope = createScope({ root: btn }).add((self) => {
      const drawables = svg.createDrawable(lattices);

      const startTracer = () => {
        tracerAnim?.cancel();
        tracerAnim = null;
        if (disposed || reduced || !outlineRef.current?.isConnected || !tracerRef.current?.isConnected) return;
        const motion = safeMotionPath(outlineRef.current);
        if (!motion) return;
        self.execute(() => {
          tracerAnim = animate(tracerRef.current, {
            ...motion,
            duration: 6800,
            ease: 'linear',
            loop: true,
          });
        });
        if (!visible || document.hidden) tracerAnim?.pause();
      };

      self.add('cycle', () => {
        if (disposed || !outlineRef.current?.isConnected || !scratchRef.current?.isConnected) return;
        const next = (idxRef.current + 1) % POLY_MODELS.length;
        idxRef.current = next;
        setLabel(next);
        const model = POLY_MODELS[next];
        onModelChangeRef.current?.(model);

        if (reduced) {
          outlineRef.current.setAttribute('d', model.outline);
          lattices.forEach((l, i) => {
            l.style.opacity = i === next ? '0.75' : '0';
          });
          return;
        }

        scratchRef.current.setAttribute('d', model.outline);
        morphAnim?.cancel();
        morphAnim = animate(outlineRef.current, {
          d: safeMorphTo(scratchRef.current, 2.2),
          duration: 900,
          ease: 'inOutExpo',
          onComplete: () => {
            if (!disposed) startTracer();
          },
        });

        // Retículas: la anterior se desvanece, la nueva se traza
        lattices.forEach((l, i) => {
          if (i === next) {
            animate(l, { opacity: [0, 0.75], duration: 500, delay: 260, ease: 'outQuad' });
            animate(drawables[i], { draw: ['0 0', '0 1'], duration: 900, delay: 260, ease: 'inOutQuart' });
          } else {
            animate(l, { opacity: 0, duration: 320, ease: 'outQuad' });
          }
        });

        // Rotación amortiguada tipo resorte
        if (rootRef.current?.isConnected) {
          animate(rootRef.current, {
            rotate: [-38, 0],
            scale: [0.88, 1],
            duration: 1100,
            ease: spring({ bounce: 0.5, duration: 900 }),
          });
        }
      });

      startTracer();

      if (!reduced && isFinePointer()) {
        createDraggable(btn, {
          container: [-16, 16, 16, -16],
          containerFriction: 0.7,
          snap: [0],
          releaseEase: spring({ stiffness: 150, damping: 9, mass: 1 }),
          cursor: false,
          onGrab: () => {
            movedRef.current = false;
          },
          onDrag: () => {
            movedRef.current = true;
          },
          onRelease: () => {
            if (!disposed && movedRef.current) self.methods.cycle();
          },
        });
      }
    });
    scopeRef.current = scope;

    // Modulación ligera por audio (solo si el sonido está activo y el sello es visible)
    const resetAudioVisuals = () => {
      if (audioRef.current) audioRef.current.style.transform = '';
      lattices.forEach((l, i) => {
        if (i === idxRef.current) l.style.opacity = '0.75';
      });
      tracerRef.current?.setAttribute('r', '1.9');
    };

    const tick = (t) => {
      if (disposed) return;
      raf = requestAnimationFrame(tick);
      if (t - lastT < 34) return;
      lastT = t;
      const tel = audioRig.getTelemetry();
      const target = Math.min(1, tel.bass * 0.8 + tel.rms * 0.35);
      level += (target - level) * 0.3;
      if (audioRef.current) audioRef.current.style.transform = `scale(${(1 + level * 0.1).toFixed(3)})`;
      const active = lattices[idxRef.current];
      if (active) active.style.opacity = String(Math.min(1, 0.55 + level * 0.45).toFixed(2));
      tracerRef.current?.setAttribute('r', (1.9 + level * 1.6).toFixed(2));
    };

    const syncAudio = () => {
      if (disposed) return;
      const want = !reduced && visible && audioRig.enabled && !document.hidden;
      if (want && !raf) raf = requestAnimationFrame(tick);
      else if (!want && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
        level = 0;
        resetAudioVisuals();
      }
    };

    const syncVisibility = () => {
      if (disposed) return;
      if (tracerAnim) {
        if (visible && !document.hidden) tracerAnim.play();
        else tracerAnim.pause();
      }
      syncAudio();
    };

    unsubAudio = audioRig.subscribe(syncAudio);
    document.addEventListener('visibilitychange', syncVisibility);
    stopVis = observeVisible(
      btn,
      (v) => {
        visible = v;
        syncVisibility();
      },
      { threshold: 0.05, rootMargin: '60px' }
    );
    syncAudio();

    return () => {
      disposed = true;
      stopVis();
      unsubAudio();
      document.removeEventListener('visibilitychange', syncVisibility);
      if (raf) cancelAnimationFrame(raf);
      safeRevertScope(scope, [tracerAnim, morphAnim]);
      scopeRef.current = null;
    };
  }, []);

  const onClick = () => {
    // Si el gesto fue un arrastre, el ciclo ya se disparó al soltar
    if (movedRef.current) {
      movedRef.current = false;
      return;
    }
    scopeRef.current?.methods?.cycle?.();
  };

  return (
    <button
      ref={btnRef}
      type="button"
      onClick={onClick}
      data-cursor="hover"
      className={`touch-manipulation select-none ${className}`}
    >
      <svg viewBox="0 0 64 64" className="block h-full w-full overflow-visible" aria-hidden="true">
        <defs>
          <path ref={scratchRef} d={POLY_MODELS[0].outline} />
        </defs>

        {/* Esquinas de plano técnico */}
        <path
          d="M4 12V4h8M52 4h8v8M60 52v8h-8M12 60H4v-8"
          fill="none"
          stroke="var(--acc)"
          strokeWidth="1"
          strokeOpacity="0.55"
        />

        <g ref={audioRef} style={CENTER}>
          <g ref={rootRef} style={CENTER}>
            {POLY_MODELS.map((m, i) => (
              <path
                key={m.id}
                ref={(el) => {
                  latticeRefs.current[i] = el;
                }}
                d={m.lattice}
                fill="none"
                stroke="var(--acc)"
                strokeWidth="0.8"
                strokeLinejoin="round"
                style={{ opacity: i === 0 ? 0.75 : 0 }}
              />
            ))}
            <path
              ref={outlineRef}
              d={POLY_MODELS[0].outline}
              fill="rgba(var(--acc-rgb), 0.07)"
              stroke="var(--acc)"
              strokeWidth="1.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <circle
              ref={tracerRef}
              cx="0"
              cy="0"
              r="1.9"
              fill="var(--acc)"
              style={{ filter: 'drop-shadow(0 0 3px var(--acc))', transform: 'translate(32px, 9px)' }}
            />
          </g>
        </g>
      </svg>
    </button>
  );
}
