import { useEffect, useRef } from 'react';
import { ScrollTrigger, prefersReducedMotion } from '../../lib/motion';
import { loadLottie } from '../../lib/lottieLoader';

/**
 * Figura vectorial Lottie controlada cuadro a cuadro por el scroll (`anim.goToAndStop(frame, true)`),
 * sincronizada con el `ScrollTrigger` ya acoplado a `Lenis` (cero conflictos de smooth scroll).
 * Si `prefersReducedMotion()` está activo renderiza directamente el frame final ensamblado.
 */
export default function LottieScrubFigure({
  animationData,
  triggerRef = null,
  start = 'top 86%',
  end = 'bottom 38%',
  scrub = 0.4,
  inheritColor = false,
  preserveAspectRatio = 'xMidYMid meet',
  className = '',
  style,
  'aria-label': ariaLabel,
}) {
  const hostRef = useRef(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !animationData) return undefined;

    let cancelled = false;
    let anim = null;
    let st = null;
    const reduced = prefersReducedMotion();

    loadLottie()
      .then((lottie) => {
        if (cancelled || !hostRef.current) return;

        host.replaceChildren();
        anim = lottie.loadAnimation({
          container: host,
          renderer: 'svg',
          loop: false,
          autoplay: false,
          animationData,
          rendererSettings: {
            className: inheritColor ? 'lottie-accent lottie-inherit' : 'lottie-accent',
            progressiveLoad: true,
            hideOnTransparent: true,
            preserveAspectRatio,
          },
        });

        const lastFrame = Math.max(0, (anim.totalFrames || 1) - 1);

        if (reduced) {
          anim.goToAndStop(lastFrame, true);
          return;
        }

        anim.goToAndStop(0, true);
        const triggerEl = triggerRef?.current || host;

        st = ScrollTrigger.create({
          trigger: triggerEl,
          start,
          end,
          scrub,
          onUpdate: (self) => {
            if (!anim) return;
            const frame = Math.min(lastFrame, Math.max(0, self.progress * lastFrame));
            anim.goToAndStop(frame, true);
          },
        });

        // Posición inicial coherente si la página carga ya scrolleada
        if (st.progress > 0) {
          anim.goToAndStop(st.progress * lastFrame, true);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      try {
        st?.kill();
      } catch {
        // noop
      }
      st = null;
      if (anim) {
        try {
          anim.destroy();
        } catch {
          // noop
        }
        anim = null;
      }
      host.replaceChildren();
    };
  }, [animationData, triggerRef, start, end, scrub, inheritColor, preserveAspectRatio]);

  return (
    <span
      ref={hostRef}
      role={ariaLabel ? 'img' : undefined}
      aria-label={ariaLabel}
      aria-hidden={ariaLabel ? undefined : true}
      className={`inline-block shrink-0 ${className}`}
      style={style}
    />
  );
}
