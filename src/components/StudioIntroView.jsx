import { useCallback, useEffect, useRef, useState } from 'react';
import { gsap, prefersReducedMotion } from '../lib/motion';
import { audioRig } from '../audio/audioRig';
import { ALBUMS, ARTIST } from '../data/music';

const PIN_ITEMS = [
  { id: 'pc', code: '01', label: 'Proyectos & Código', shortLabel: 'Proyectos', sub: 'Bajar al portfolio', primary: true },
  { id: 'audio', code: '02', label: 'Audio Lab 3D', shortLabel: 'Audio Lab', sub: 'Ondas & Beat Maker', primary: true },
  { id: 'music', code: '03', label: 'Música · JAM JDK', shortLabel: 'Música', sub: 'Discos & Spotify', primary: false },
  { id: 'chimuelo', code: '04', label: 'Chimuelo', shortLabel: 'Chimuelo', sub: 'Acariciar 🐾', primary: false },
];

export default function StudioIntroView({
  accentHex,
  onScrollToSection,
  onEnterAudioLab,
  onToast,
}) {
  const sectionRef = useRef(null);
  const mountRef = useRef(null);
  const sceneRef = useRef(null);
  const footerRef = useRef(null);
  const pinRefs = useRef({});
  const chordStepRef = useRef(0);
  const leavingRef = useRef(false);
  const leaveTimerRef = useRef(0);
  const triggerHotspotRef = useRef(null);

  const [hovered, setHovered] = useState({ id: null, label: '' });
  const [leavingToLab, setLeavingToLab] = useState(false);
  const [webglFallback, setWebglFallback] = useState(false);

  useEffect(() => {
    leavingRef.current = false;
    return () => {
      clearTimeout(leaveTimerRef.current);
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.setAccent(accentHex);
  }, [accentHex]);

  // GSAP: entrada escalonada del HUD inferior + parallax sutil al scrollear fuera del Estudio 3D
  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    const sec = sectionRef.current;
    const footer = footerRef.current;
    if (!sec || !footer) return undefined;

    const ctx = gsap.context(() => {
      gsap.from('[data-studio-stagger]', {
        y: 22,
        opacity: 0,
        duration: 0.78,
        stagger: 0.08,
        ease: 'power3.out',
        delay: 0.2,
        clearProps: 'transform,opacity',
      });

      gsap.to(footer, {
        y: -44,
        opacity: 0.12,
        ease: 'none',
        scrollTrigger: {
          trigger: sec,
          start: 'top top',
          end: 'bottom top',
          scrub: true,
        },
      });
    }, sec);

    return () => ctx.revert();
  }, []);

  // Pausa Three.js automáticamente cuando el usuario scrollea fuera del Estudio 3D (0% GPU ociosa)
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        sceneRef.current?.setVisible(entry.isIntersecting);
      },
      { threshold: 0.04 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const triggerHotspot = useCallback(
    (id, meta = {}) => {
      if (leavingRef.current) return;

      if (id === 'pc') {
        if (audioRig.enabled) audioRig.pluck(329.63, 1.2, 0.5, { acoustic: true });
        onScrollToSection?.('proyectos');
        return;
      }

      if (id === 'audio') {
        leavingRef.current = true;
        setLeavingToLab(true);
        sceneRef.current?.focusOn('audio');
        try {
          if (!audioRig.enabled) audioRig.setEnabled(true);
          audioRig.ensure();
          audioRig.pluck(164.81, 1.5, 0.72, { acoustic: false });
        } catch {
          // Garantiza abrir el Audio Lab incluso si el audio falla
        }
        clearTimeout(leaveTimerRef.current);
        leaveTimerRef.current = setTimeout(() => onEnterAudioLab?.(), 480);
        return;
      }

      if (id === 'music' || id === 'covers') {
        const alb = typeof meta.coverIndex === 'number' ? ALBUMS[meta.coverIndex] : null;
        if (alb) onToast?.(`abriendo ${alb.title} · JAM JDK`);
        if (audioRig.enabled) audioRig.pluck(246.94, 1.3, 0.5, { acoustic: true });
        onScrollToSection?.('musica');
        return;
      }

      if (id === 'acustica') {
        const chordName = audioRig.strumAcousticChord(chordStepRef.current++);
        onToast?.(`acústica roja · acorde ${chordName} 🎸`);
        return;
      }

      if (id === 'poster') {
        const band = meta.label || 'Rock Argentino';
        audioRig.playBandSignature(band);
        onToast?.(`🤘 ${band} · Rock Argentino`);
        return;
      }

      if (id === 'mate') {
        sceneRef.current?.pulseMate();
        if (audioRig.enabled) audioRig.pluck(293.66, 1.0, 0.4, { acoustic: true });
        onToast?.('mate cebado a 80°C · Villa Mercedes, San Luis 🧉');
        return;
      }

      if (id === 'yarn') {
        onToast?.('Chimuelo sigue el ovillo con la mirada 🧶');
        return;
      }

      if (id === 'chimuelo' && meta.fromPin) {
        sceneRef.current?.petCat();
      }
    },
    [onEnterAudioLab, onScrollToSection, onToast]
  );

  triggerHotspotRef.current = triggerHotspot;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let cancelled = false;
    let cleanup = null;

    import('../three/StudioRoomScene')
      .then(({ StudioRoomScene }) => {
        if (cancelled || !mountRef.current) return;
        const reduced = prefersReducedMotion();

        let scene;
        try {
          scene = new StudioRoomScene({
            container: mount,
            accentHex,
            reducedMotion: reduced,
            onSelectHotspot: (id, meta) => triggerHotspotRef.current?.(id, meta),
            onHoverHotspot: (id, label) => {
              setHovered({ id, label });
            },
            onCatPet: () => {
              audioRig.purr(2.0);
              onToast?.('Chimuelo ronronea feliz 🐾');
            },
            onUpdateAnchors: (coords) => {
              PIN_ITEMS.forEach((item) => {
                const el = pinRefs.current[item.id];
                const c = coords[item.id];
                if (!el || !c) return;
                el.style.transform = `translate3d(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px, 0)`;
                el.style.opacity = c.visible ? '1' : '0';
              });
            },
          });
        } catch {
          setWebglFallback(true);
          return;
        }

        scene.setTelemetryGetter(() => audioRig.getTelemetry());
        sceneRef.current = scene;

        const onResize = () => scene.resize();
        window.addEventListener('resize', onResize);
        const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
        ro?.observe(mount);

        const isUi = (t) => Boolean(t?.closest('button, a, [data-studio-ui]'));
        const onMove = (e) => {
          if (isUi(e.target)) return;
          scene.handlePointerMove(e.clientX, e.clientY, mount.getBoundingClientRect(), e.pointerType);
        };
        const onDown = (e) => {
          if (isUi(e.target)) return;
          scene.handlePointerDown(e.clientX, e.clientY, e.pointerType);
        };
        const onUp = (e) => {
          if (isUi(e.target)) {
            scene.drag.active = false;
            return;
          }
          scene.handlePointerUp(e.clientX, e.clientY, mount.getBoundingClientRect());
        };
        const onCancel = () => scene.handlePointerCancel();
        const onLeave = () => scene.handlePointerLeave();

        mount.addEventListener('pointermove', onMove, { passive: true });
        mount.addEventListener('pointerdown', onDown);
        mount.addEventListener('pointerleave', onLeave);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onCancel);

        cleanup = () => {
          ro?.disconnect();
          window.removeEventListener('resize', onResize);
          mount.removeEventListener('pointermove', onMove);
          mount.removeEventListener('pointerdown', onDown);
          mount.removeEventListener('pointerleave', onLeave);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onCancel);
          scene.dispose();
          sceneRef.current = null;
        };
      })
      .catch(() => {
        if (!cancelled) setWebglFallback(true);
      });

    return () => {
      cancelled = true;
      cleanup?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section
      id="inicio"
      data-state="0"
      ref={sectionRef}
      className={`relative h-dvh min-h-[580px] w-full select-none overflow-hidden bg-[#06070a] transition-opacity duration-500 ${
        leavingToLab ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {/* Escena Three.js del Estudio (pan-y deja scrollear la página en vertical sin trabarse en móvil) */}
      <div ref={mountRef} className="absolute inset-0 z-[1] touch-pan-y cursor-grab active:cursor-grabbing" />

      {/* Respaldo elegante si el dispositivo no soporta WebGL o está sin aceleración 3D */}
      {webglFallback && (
        <div className="pointer-events-none absolute inset-0 z-[2] grid place-items-center bg-[radial-gradient(circle_at_50%_40%,rgba(var(--acc-rgb),0.12),#06070a_65%)] px-6 text-center">
          <div className="max-w-md rounded-2xl border border-white/10 bg-[#0c0d13]/85 px-6 py-5 backdrop-blur-md">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.14em]" style={{ color: 'var(--acc)' }}>
              ● modo ligero activo
            </span>
            <p className="mt-2 font-display text-lg font-bold text-[#ecebe6]">
              Vista 3D no disponible en este navegador
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#8d8d97]">
              Podés recorrer el portfolio completo, escuchar música y probar el stack normalmente.
            </p>
          </div>
        </div>
      )}

      {/* Viñeta cinematográfica + scrim inferior para legibilidad del pie */}
      <div
        className="pointer-events-none absolute inset-0 z-[2]"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, transparent 44%, rgba(4, 5, 8, 0.72) 100%), linear-gradient(to top, rgba(6, 7, 10, 0.88) 0%, rgba(6, 7, 10, 0.25) 26%, transparent 48%)',
        }}
        aria-hidden="true"
      />

      {/* Pines HUD finos anclados en 3D */}
      <div className="pointer-events-none absolute inset-0 z-[3] overflow-hidden">
        {PIN_ITEMS.map((item) => {
          const active = hovered.id === item.id;
          return (
            <div
              key={item.id}
              ref={(el) => {
                pinRefs.current[item.id] = el;
              }}
              style={{ left: 0, top: 0, opacity: 0 }}
              className="absolute -translate-x-1/2 -translate-y-1/2 will-change-transform"
            >
              <button
                type="button"
                data-studio-ui
                data-cursor={item.id === 'chimuelo' ? 'acariciar' : 'explorar'}
                onPointerEnter={() => setHovered({ id: item.id, label: item.label })}
                onPointerLeave={() => setHovered({ id: null, label: '' })}
                onClick={() => triggerHotspot(item.id, { fromPin: true })}
                className={`pointer-events-auto flex items-center gap-1.5 rounded-full border px-2 py-1 font-mono text-[10px] backdrop-blur-md transition-all duration-300 sm:gap-2 sm:px-3 sm:py-1.5 sm:text-[11px] ${
                  active
                    ? 'scale-105 border-[var(--acc)] bg-[#0c0e14]/95 text-[#ecebe6] shadow-[0_8px_28px_rgba(0,0,0,0.7)]'
                    : item.primary
                    ? 'border-white/20 bg-[#0a0c11]/80 text-[#ecebe6] hover:border-[var(--acc)]'
                    : 'border-white/12 bg-[#0a0c11]/65 text-[#b6b8c4] hover:border-white/30 hover:text-[#ecebe6]'
                }`}
              >
                <span
                  className="grid h-4 w-4 place-items-center rounded-full text-[8.5px] font-bold sm:text-[9px]"
                  style={
                    active || item.primary
                      ? { background: 'var(--acc)', color: '#000' }
                      : { background: 'rgba(255,255,255,0.12)', color: '#ecebe6' }
                  }
                >
                  {item.code}
                </span>
                <span className="whitespace-nowrap font-medium sm:hidden">{item.shortLabel}</span>
                <span className="hidden whitespace-nowrap font-medium sm:inline">{item.label}</span>
                <span className="hidden whitespace-nowrap border-l border-white/10 pl-2 text-[10px] text-[#8d8d97] md:inline">
                  {item.sub}
                </span>
              </button>
            </div>
          );
        })}
      </div>

      {/* Tooltip contextual sutil para objetos interactivos (pósters, guitarras, discos, ovillo, mate) */}
      {hovered.id && !PIN_ITEMS.some((p) => p.id === hovered.id) && (
        <div className="pointer-events-none absolute left-1/2 top-20 z-[5] -translate-x-1/2 rounded-full border border-white/15 bg-[#0a0c12]/90 px-4 py-1.5 font-mono text-[11px] text-[#ecebe6] shadow-xl backdrop-blur-md">
          <span style={{ color: 'var(--acc)' }}>●</span>{' '}
          {hovered.label ||
            (hovered.id === 'acustica'
              ? 'Guitarra acústica · click para rasguear'
              : hovered.id === 'poster'
              ? 'Rock Argentino · click para sonar'
              : hovered.id === 'mate'
              ? 'Mate · click para cebar'
              : hovered.id === 'yarn'
              ? 'Ovillo de Chimuelo · click para empujar'
              : hovered.id)}
        </div>
      )}

      {/* PIE HUD: Identidad + Accesos rápidos + Scroll */}
      <footer
        ref={footerRef}
        data-studio-ui
        className="pointer-events-none absolute inset-x-0 bottom-0 z-[4] flex flex-wrap items-end justify-between gap-2.5 px-[var(--pad)] pb-[calc(4.75rem+env(safe-area-inset-bottom))] pt-8 will-change-transform sm:gap-4 sm:pb-20 lg:pb-6"
      >
        <div className="max-w-lg">
          <p data-studio-stagger className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#9a9daa] sm:text-[10.5px] sm:tracking-[0.16em]">
            <span style={{ color: 'var(--acc)' }}>●</span> Jeremías Mendoza · Dev Full Stack &amp; {ARTIST.name}
          </p>
          <h1 data-studio-stagger className="mt-0.5 font-display text-[clamp(22px,6vw,38px)] font-extrabold leading-[1.06] tracking-[-0.025em] text-[#ecebe6] sm:mt-1">
            Bienvenido a mi estudio.
          </h1>
          <p data-studio-stagger className="mt-1 text-[12px] leading-relaxed text-[#a0a3b1] sm:mt-1.5 sm:text-[13px]">
            <span className="sm:hidden">Deslizá en horizontal para mirar o tocá los objetos y a Chimuelo.</span>
            <span className="hidden sm:inline">
              Arrastrá para mirar el cuarto o tocá las <b className="font-medium text-[#ecebe6]">guitarras</b>, los{' '}
              <b className="font-medium text-[#ecebe6]">pósters</b>, los{' '}
              <b className="font-medium text-[#ecebe6]">discos</b> o acariciá a{' '}
              <b className="font-medium text-[#ecebe6]">Chimuelo</b>.
            </span>
          </p>
        </div>

        <div data-studio-stagger className="pointer-events-auto flex flex-wrap items-center gap-1.5 font-mono text-[10.5px] sm:gap-2 sm:text-[11px]">
          <button
            type="button"
            onClick={() => triggerHotspot('audio')}
            data-cursor="audio lab"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0b0d13]/85 px-3 py-1.5 text-[#ecebe6] backdrop-blur-md transition-colors hover:border-[var(--acc)] hover:text-[var(--acc)] sm:px-3.5 sm:py-2"
          >
            <i className="bx bx-pulse text-xs" style={{ color: 'var(--acc)' }} />
            <span>Audio Lab 3D</span>
          </button>

          <button
            type="button"
            onClick={() => onScrollToSection?.('musica')}
            data-cursor="música"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-[#0b0d13]/85 px-3 py-1.5 text-[#c8cad4] backdrop-blur-md transition-colors hover:border-[#1ed760] hover:text-[#1ed760] sm:px-3.5 sm:py-2"
          >
            <i className="bx bxl-spotify text-xs text-[#1ed760]" />
            <span>JAM JDK</span>
          </button>

          <a
            href="#sobre-mi"
            data-cursor="bajar"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0b0d13]/85 px-3 py-1.5 font-semibold text-[#ecebe6] backdrop-blur-md transition-colors hover:border-[var(--acc)] hover:text-[var(--acc)] sm:px-3.5 sm:py-2"
          >
            <span className="sm:hidden">Portfolio</span>
            <span className="hidden sm:inline">Explorar portfolio</span>
            <i className="bx bx-down-arrow-alt text-sm" style={{ color: 'var(--acc)' }} />
          </a>
        </div>
      </footer>
    </section>
  );
}
