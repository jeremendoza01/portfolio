import { useCallback, useEffect, useRef, useState } from 'react';
import { audioRig } from '../audio/audioRig';
import { RIFFS } from '../data/riffs';

const HOTSPOT_ITEMS = [
  {
    id: 'pc',
    code: '01',
    label: 'Portfolio & Código',
    sub: 'Entrar al portfolio',
    icon: 'bx-desktop',
    primary: true,
  },
  {
    id: 'audio',
    code: '02',
    label: 'Audio Lab 3D',
    sub: 'Abrir pantalla sónica',
    icon: 'bx-equalizer',
    primary: true,
  },
  {
    id: 'vinyls',
    code: '03',
    label: 'Vinilos Rock',
    sub: 'Sonar riff en el estudio',
    icon: 'bx-disc',
    primary: false,
  },
  {
    id: 'mate',
    code: '04',
    label: 'Mate · 80°C',
    sub: 'Villa Mercedes, SL',
    icon: 'bx-coffee-togo',
    primary: false,
  },
];

export default function StudioIntroView({
  accentHex,
  soundEnabled,
  onToggleSound,
  onCycleAccent,
  onOpenTerminal,
  onEnterPortfolio,
  onEnterAudioLab,
  onToast,
}) {
  const mountRef = useRef(null);
  const sceneRef = useRef(null);
  const pinRefs = useRef({});
  const riffIdxRef = useRef(0);

  const [hoveredId, setHoveredId] = useState(null);
  const [transitioningTo, setTransitioningTo] = useState(null);
  const [playingRiffName, setPlayingRiffName] = useState('');

  useEffect(() => {
    const unsub = audioRig.subscribe((st) => {
      if (!st.riffPlayingId) {
        setPlayingRiffName('');
      } else {
        const found = RIFFS.find((r) => r.id === st.riffPlayingId);
        setPlayingRiffName(found ? `${found.name} · ${found.artist}` : '');
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    sceneRef.current?.setAccent(accentHex);
  }, [accentHex]);

  const triggerAction = useCallback(
    (id) => {
      if (transitioningTo) return;

      if (id === 'pc') {
        setTransitioningTo('portfolio');
        sceneRef.current?.focusAndTrigger('pc');
        if (audioRig.enabled) audioRig.synthNote(76, 0.25, 0.45);
        setTimeout(() => {
          onEnterPortfolio?.();
        }, 560);
        return;
      }

      if (id === 'audio') {
        setTransitioningTo('audiolab');
        sceneRef.current?.focusAndTrigger('audio');
        if (!audioRig.enabled) audioRig.setEnabled(true);
        audioRig.pluck(164.81, 1.3, 0.65);
        setTimeout(() => {
          onEnterAudioLab?.();
        }, 560);
        return;
      }

      if (id === 'vinyls') {
        const riff = RIFFS[riffIdxRef.current % RIFFS.length];
        if (audioRig.riffPlayingId === riff.id) {
          audioRig.stopHeroRiff();
          riffIdxRef.current = (riffIdxRef.current + 1) % RIFFS.length;
          const nextRiff = RIFFS[riffIdxRef.current];
          audioRig.playHeroRiff(nextRiff.id);
          onToast?.(`vinilo en monitores: ${nextRiff.name} · ${nextRiff.artist}`);
        } else {
          audioRig.playHeroRiff(riff.id);
          onToast?.(`vinilo en monitores: ${riff.name} · ${riff.artist}`);
        }
        return;
      }

      if (id === 'mate') {
        sceneRef.current?.pulseMate();
        if (audioRig.enabled) audioRig.pluck(293.66, 0.9, 0.4);
        onToast?.('mate cebado a 80°C · listo para codear 🧉');
      }
    },
    [onEnterAudioLab, onEnterPortfolio, onToast, transitioningTo]
  );

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let cancelled = false;
    let cleanup = null;

    import('../three/StudioRoomScene').then(({ StudioRoomScene }) => {
      if (cancelled) return;
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      const scene = new StudioRoomScene({
        container: mount,
        accentHex,
        reducedMotion: reduced,
        onSelectHotspot: (id) => triggerAction(id),
        onHoverHotspot: (id) => {
          setHoveredId(id);
          if (id === 'audio' && audioRig.enabled && !audioRig.riffPlayingId && !audioRig.droneActive) {
            audioRig.pluck(246.94, 1.0, 0.25);
          }
        },
        onUpdateAnchors: (coords) => {
          HOTSPOT_ITEMS.forEach((item) => {
            const el = pinRefs.current[item.id];
            const c = coords[item.id];
            if (!el || !c) return;
            el.style.transform = `translate3d(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px, 0)`;
            el.style.opacity = c.visible ? '1' : '0';
          });
        },
      });

      scene.setTelemetryGetter(() => audioRig.getTelemetry());
      sceneRef.current = scene;

      const onResize = () => scene.resize();
      window.addEventListener('resize', onResize);

      const isUi = (t) => Boolean(t?.closest('button, a, [data-studio-ui]'));

      const onMove = (e) => {
        if (isUi(e.target)) return;
        scene.handlePointerMove(e.clientX, e.clientY, mount.getBoundingClientRect());
      };
      const onDown = (e) => {
        if (isUi(e.target)) return;
        scene.handlePointerDown(e.clientX, e.clientY);
      };
      const onUp = (e) => {
        if (isUi(e.target)) {
          scene.drag.active = false;
          return;
        }
        scene.handlePointerUp(e.clientX, e.clientY, mount.getBoundingClientRect());
      };

      mount.addEventListener('pointermove', onMove, { passive: true });
      mount.addEventListener('pointerdown', onDown);
      window.addEventListener('pointerup', onUp);

      cleanup = () => {
        window.removeEventListener('resize', onResize);
        mount.removeEventListener('pointermove', onMove);
        mount.removeEventListener('pointerdown', onDown);
        window.removeEventListener('pointerup', onUp);
        scene.dispose();
        sceneRef.current = null;
      };
    });

    return () => {
      cancelled = true;
      cleanup?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [triggerAction]);

  return (
    <div
      className={`relative h-svh w-full select-none overflow-hidden bg-[#07080b] transition-opacity duration-500 ${
        transitioningTo ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {/* Escena Three.js del Estudio Dev & Música */}
      <div ref={mountRef} className="absolute inset-0 z-[1] cursor-grab active:cursor-grabbing" />

      {/* Viñeta arquitectónica sutil (sin scanlines ni neón exagerado) */}
      <div
        className="pointer-events-none absolute inset-0 z-[2]"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, transparent 45%, rgba(5, 6, 9, 0.72) 100%)',
        }}
        aria-hidden="true"
      />

      {/* Pines HUD minimalistas finos anclados en tiempo real a las coordenadas 3D de cada objeto */}
      <div className="pointer-events-none absolute inset-0 z-[3] overflow-hidden">
        {HOTSPOT_ITEMS.map((item) => {
          const active = hoveredId === item.id;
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
                data-cursor="entrar"
                onPointerEnter={() => setHoveredId(item.id)}
                onPointerLeave={() => setHoveredId(null)}
                onClick={() => triggerAction(item.id)}
                className={`pointer-events-auto group flex items-center gap-2.5 rounded-full border px-3 py-1.5 font-mono text-[11px] backdrop-blur-md transition-all duration-300 ${
                  active
                    ? 'scale-105 border-[var(--acc)] bg-[#0c0e14]/95 text-[#ecebe6] shadow-[0_8px_28px_rgba(0,0,0,0.65)]'
                    : item.primary
                    ? 'border-white/20 bg-[#0a0c11]/80 text-[#ecebe6] hover:border-[var(--acc)]'
                    : 'border-white/12 bg-[#0a0c11]/65 text-[#a0a3b1] hover:border-white/30 hover:text-[#ecebe6]'
                }`}
              >
                <span
                  className="grid h-4 w-4 place-items-center rounded-full text-[9px] font-bold transition-colors"
                  style={
                    active || item.primary
                      ? { background: 'var(--acc)', color: '#000' }
                      : { background: 'rgba(255,255,255,0.1)', color: '#ecebe6' }
                  }
                >
                  {item.code}
                </span>
                <span className="whitespace-nowrap font-medium tracking-[0.02em]">{item.label}</span>
                <span
                  className={`hidden whitespace-nowrap border-l border-white/10 pl-2 text-[10px] text-[#8d8d97] transition-all sm:inline ${
                    active ? 'opacity-100' : 'opacity-70'
                  }`}
                >
                  {item.sub}
                </span>
              </button>
            </div>
          );
        })}
      </div>

      {/* BARRA SUPERIOR HUD FINA */}
      <header
        data-studio-ui
        className="relative z-[4] flex items-center justify-between gap-4 px-[var(--pad)] py-4"
      >
        <div className="flex items-center gap-3">
          <svg viewBox="0 0 48 48" className="h-9 w-9 flex-none" aria-hidden="true">
            <circle cx="24" cy="24" r="21" fill="none" stroke="var(--acc)" strokeWidth="1.75" />
            <circle cx="24" cy="24" r="17" fill="none" stroke="var(--acc)" strokeWidth="0.9" opacity="0.55" />
            <text x="24" y="29.5" textAnchor="middle" fill="var(--acc)" className="font-mono text-[14px] font-bold">
              JM
            </text>
          </svg>
          <div className="flex flex-col">
            <span className="font-mono text-sm font-bold tracking-[-0.01em] text-[#ecebe6]">
              jere<span style={{ color: 'var(--acc)' }}>.</span>dev
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8d8d97]">
              estudio 3d · villa mercedes, ar
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {playingRiffName && (
            <button
              type="button"
              onClick={() => audioRig.stopHeroRiff()}
              data-cursor="detener"
              className="hidden items-center gap-2 rounded-full border border-white/12 bg-[#0c0e14]/80 px-3 py-1.5 font-mono text-[11px] text-[#ecebe6] backdrop-blur-md md:inline-flex"
            >
              <span className="h-1.5 w-1.5 animate-pulse rounded-full" style={{ background: 'var(--acc)' }} />
              <span className="max-w-[180px] truncate">{playingRiffName}</span>
              <i className="bx bx-stop text-sm text-[#8d8d97]" />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleSound}
            data-cursor="sonido"
            aria-label={soundEnabled ? 'Silenciar sonido' : 'Activar sonido'}
            className="grid h-9 w-9 place-items-center rounded-full border text-base backdrop-blur-md transition-colors"
            style={
              soundEnabled
                ? { background: 'var(--acc)', borderColor: 'var(--acc)', color: '#000' }
                : { borderColor: 'rgba(255,255,255,0.12)', background: 'rgba(12,14,20,0.7)', color: '#ecebe6' }
            }
          >
            <i className={`bx ${soundEnabled ? 'bx-volume-full' : 'bx-volume-mute'}`} />
          </button>

          <button
            type="button"
            onClick={onCycleAccent}
            data-cursor="color"
            aria-label="Cambiar acento"
            className="grid h-9 w-9 place-items-center rounded-full border border-white/12 bg-[#0c0e14]/70 text-base text-[#ecebe6] backdrop-blur-md transition-colors hover:border-[var(--acc)] hover:text-[var(--acc)]"
          >
            <i className="bx bx-palette" />
          </button>

          <button
            type="button"
            onClick={onOpenTerminal}
            data-cursor="terminal"
            aria-label="Abrir terminal"
            className="hidden h-9 w-9 place-items-center rounded-full border border-white/12 bg-[#0c0e14]/70 text-base text-[#ecebe6] backdrop-blur-md transition-colors hover:border-[var(--acc)] hover:text-[var(--acc)] sm:grid"
          >
            <i className="bx bx-terminal" />
          </button>

          <button
            type="button"
            onClick={() => triggerAction('audio')}
            data-cursor="audio lab"
            className="hidden items-center gap-1.5 rounded-full border border-white/15 bg-[#0c0e14]/80 px-4 py-2 font-mono text-xs font-medium text-[#ecebe6] backdrop-blur-md transition-colors hover:border-[var(--acc)] hover:text-[var(--acc)] md:inline-flex"
          >
            <i className="bx bx-equalizer text-sm" style={{ color: 'var(--acc)' }} />
            <span>Audio Lab</span>
          </button>

          <button
            type="button"
            onClick={() => triggerAction('pc')}
            data-cursor="portfolio"
            className="btn-sweep btn-sweep-primary inline-flex items-center gap-1.5 rounded-full px-4 py-2 font-mono text-xs font-bold"
          >
            <span>Portfolio</span>
            <i className="bx bx-right-arrow-alt text-base" />
          </button>
        </div>
      </header>

      {/* PIE MINIMALISTA DE BIENVENIDA & NAVEGACIÓN RÁPIDA */}
      <footer
        data-studio-ui
        className="pointer-events-none absolute inset-x-0 bottom-0 z-[4] flex flex-wrap items-end justify-between gap-4 px-[var(--pad)] pb-6 pt-12"
      >
        <div className="max-w-md">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#8d8d97]">
            <span style={{ color: 'var(--acc)' }}>●</span> Jeremías Adriel Mendoza · Full Stack Developer
          </p>
          <h1 className="mt-1 font-display text-[clamp(22px,2.8vw,36px)] font-bold leading-[1.08] tracking-[-0.02em] text-[#ecebe6]">
            Bienvenido a mi estudio.
          </h1>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#9598a6]">
            Tocá el <b className="font-medium text-[#ecebe6]">monitor</b> para explorar mis proyectos y CV, o la{' '}
            <b className="font-medium text-[#ecebe6]">guitarra y amplificador</b> para abrir el laboratorio sónico 3D.
          </p>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-2 font-mono text-[11px]">
          <span className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-[#0b0d13]/75 px-3 py-1.5 text-[#8d8d97] backdrop-blur-md lg:inline-flex">
            <i className="bx bx-move-horizontal text-sm" style={{ color: 'var(--acc)' }} />
            arrastrá para rotar la cámara
          </span>

          <button
            type="button"
            onClick={() => triggerAction('audio')}
            data-cursor="audio lab"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0b0d13]/85 px-3.5 py-1.5 text-[#ecebe6] backdrop-blur-md transition-colors hover:border-[var(--acc)] hover:text-[var(--acc)] md:hidden"
          >
            <i className="bx bx-equalizer" style={{ color: 'var(--acc)' }} />
            <span>Audio Lab 3D</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTransitioningTo('proyectos');
              sceneRef.current?.focusAndTrigger('pc');
              setTimeout(() => onEnterPortfolio?.('proyectos'), 480);
            }}
            data-cursor="proyectos"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-[#0b0d13]/80 px-3.5 py-1.5 text-[#c8cad4] backdrop-blur-md transition-colors hover:border-[var(--acc)] hover:text-[var(--acc)]"
          >
            <span>03 · Proyectos</span>
          </button>

          <a
            href="./assets/CV-Jeremias-Mendoza.pdf"
            download
            data-cursor="cv"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-[#0b0d13]/80 px-3.5 py-1.5 text-[#c8cad4] backdrop-blur-md transition-colors hover:border-[var(--acc)] hover:text-[var(--acc)]"
          >
            <i className="bx bx-download text-xs" />
            <span>CV.pdf</span>
          </a>
        </div>
      </footer>
    </div>
  );
}
