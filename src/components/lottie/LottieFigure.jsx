import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { loadLottie } from '../../lib/lottieLoader';
import { observeVisible } from '../../lib/animeKit';
import { prefersReducedMotion } from '../../lib/motion';

/**
 * Wrapper reutilizable para secuencias Lottie SVG (`lottie_light`).
 * - Theming dinámico automático con `currentColor` / `var(--acc)` (`.lottie-accent`).
 * - Autopausa fuera del viewport (`IntersectionObserver`) y con pestaña oculta.
 * - Fallback accesible al frame estático final cuando `prefersReducedMotion()` está activo.
 * - Compatible con StrictMode de React 19 (limpieza determinista con `anim.destroy()`).
 */
const LottieFigure = forwardRef(function LottieFigure(
  {
    animationData,
    loop = true,
    autoplay = true,
    playOnHover = false,
    hoverSegments = null,
    segments = null,
    direction = 1,
    speed = 1,
    staticFrame = null,
    active = true,
    inheritColor = false,
    preserveAspectRatio = 'xMidYMid meet',
    className = '',
    style,
    'aria-label': ariaLabel,
  },
  ref
) {
  const hostRef = useRef(null);
  const animRef = useRef(null);
  const visibleRef = useRef(true);
  const hoveredRef = useRef(false);
  const activeRef = useRef(active);
  const propsRef = useRef({ loop, autoplay, playOnHover, hoverSegments, segments, direction, speed, staticFrame });

  activeRef.current = active;
  propsRef.current = { loop, autoplay, playOnHover, hoverSegments, segments, direction, speed, staticFrame };

  useImperativeHandle(ref, () => ({
    get instance() {
      return animRef.current;
    },
    playSegments(segs, forceFlag = true) {
      const anim = animRef.current;
      if (!anim) return;
      if (prefersReducedMotion()) {
        const end = Array.isArray(segs?.[0]) ? segs[segs.length - 1][1] : segs?.[1] ?? anim.totalFrames - 1;
        anim.goToAndStop(Math.max(0, end), true);
        return;
      }
      anim.playSegments(segs, forceFlag);
    },
    setDirection(dir) {
      animRef.current?.setDirection(dir);
    },
    setSpeed(spd) {
      animRef.current?.setSpeed(spd);
    },
    goToAndStop(frame, isFrame = true) {
      animRef.current?.goToAndStop(frame, isFrame);
    },
    goToAndPlay(frame, isFrame = true) {
      const anim = animRef.current;
      if (!anim) return;
      if (prefersReducedMotion()) {
        anim.goToAndStop(Math.max(0, anim.totalFrames - 1), true);
        return;
      }
      anim.goToAndPlay(frame, isFrame);
    },
    play() {
      if (!prefersReducedMotion()) animRef.current?.play();
    },
    pause() {
      animRef.current?.pause();
    },
  }));

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !animationData) return undefined;

    let cancelled = false;
    let stopVis = () => {};
    const reduced = prefersReducedMotion();

    const syncPlayback = () => {
      const anim = animRef.current;
      if (!anim) return;
      if (reduced) {
        const target =
          propsRef.current.staticFrame ?? Math.max(0, Math.floor((anim.totalFrames || 1) - 1));
        anim.goToAndStop(target, true);
        return;
      }
      const canRun = visibleRef.current && activeRef.current && !document.hidden;
      const wantsPlay = propsRef.current.playOnHover ? hoveredRef.current : propsRef.current.autoplay;
      if (canRun && wantsPlay) anim.play();
      else anim.pause();
    };

    const onVisChange = () => syncPlayback();
    document.addEventListener('visibilitychange', onVisChange);

    loadLottie()
      .then((lottie) => {
        if (cancelled || !hostRef.current) return;

        host.replaceChildren();
        const anim = lottie.loadAnimation({
          container: host,
          renderer: 'svg',
          loop: Boolean(propsRef.current.loop),
          autoplay: false,
          animationData,
          rendererSettings: {
            className: inheritColor ? 'lottie-accent lottie-inherit' : 'lottie-accent',
            progressiveLoad: true,
            hideOnTransparent: true,
            preserveAspectRatio,
          },
        });

        animRef.current = anim;
        anim.setSpeed(propsRef.current.speed || 1);
        anim.setDirection(propsRef.current.direction || 1);

        if (reduced) {
          const target =
            propsRef.current.staticFrame ?? Math.max(0, Math.floor((anim.totalFrames || 1) - 1));
          anim.goToAndStop(target, true);
        } else if (propsRef.current.segments && propsRef.current.autoplay && !propsRef.current.playOnHover) {
          anim.playSegments(propsRef.current.segments, true);
          if (!visibleRef.current || !activeRef.current || document.hidden) anim.pause();
        } else if (propsRef.current.playOnHover) {
          const restFrame = propsRef.current.staticFrame ?? 0;
          anim.goToAndStop(restFrame, true);
        } else if (propsRef.current.autoplay) {
          syncPlayback();
        } else {
          const restFrame = propsRef.current.staticFrame ?? 0;
          anim.goToAndStop(restFrame, true);
        }
      })
      .catch(() => {});

    stopVis = observeVisible(
      host,
      (v) => {
        visibleRef.current = v;
        syncPlayback();
      },
      { threshold: 0.02, rootMargin: '80px' }
    );

    return () => {
      cancelled = true;
      stopVis();
      document.removeEventListener('visibilitychange', onVisChange);
      if (animRef.current) {
        try {
          animRef.current.destroy();
        } catch {
          // noop
        }
        animRef.current = null;
      }
      host.replaceChildren();
    };
  }, [animationData, inheritColor, preserveAspectRatio]);

  // Sincronización dinámica de velocidad, dirección, loop y visibilidad activa
  useEffect(() => {
    const anim = animRef.current;
    if (!anim) return;
    anim.loop = Boolean(loop);
    anim.setSpeed(speed || 1);
    anim.setDirection(direction || 1);
    if (prefersReducedMotion()) return;
    const canRun = visibleRef.current && active && !document.hidden;
    if (!canRun) {
      anim.pause();
      return;
    }
    if (playOnHover) {
      if (hoveredRef.current) anim.play();
    } else if (autoplay && !segments) {
      anim.play();
    }
  }, [loop, speed, direction, active, autoplay, playOnHover, segments]);

  // Reproducción de segmentos declarativos al cambiar `segments`
  const segKey = Array.isArray(segments) ? JSON.stringify(segments) : '';
  useEffect(() => {
    const anim = animRef.current;
    if (!anim || !segments) return;
    if (prefersReducedMotion()) {
      const end = Array.isArray(segments[0]) ? segments[segments.length - 1][1] : segments[1];
      anim.goToAndStop(Math.max(0, end ?? 0), true);
      return;
    }
    anim.playSegments(segments, true);
    if (!visibleRef.current || !active || document.hidden) anim.pause();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [segKey, active]);

  const onPointerEnter = () => {
    if (!playOnHover || prefersReducedMotion()) return;
    hoveredRef.current = true;
    const anim = animRef.current;
    if (!anim || !visibleRef.current || !active) return;
    if (hoverSegments) anim.playSegments(hoverSegments, true);
    else {
      anim.setDirection(1);
      anim.play();
    }
  };

  const onPointerLeave = () => {
    if (!playOnHover || prefersReducedMotion()) return;
    hoveredRef.current = false;
    const anim = animRef.current;
    if (!anim) return;
    if (segments) anim.playSegments(segments, true);
    else anim.pause();
  };

  return (
    <span
      ref={hostRef}
      role={ariaLabel ? 'img' : undefined}
      aria-label={ariaLabel}
      aria-hidden={ariaLabel ? undefined : true}
      onPointerEnter={playOnHover ? onPointerEnter : undefined}
      onPointerLeave={playOnHover ? onPointerLeave : undefined}
      className={`inline-block shrink-0 ${className}`}
      style={style}
    />
  );
});

export default LottieFigure;
