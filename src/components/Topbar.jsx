import { useEffect, useRef, useState } from 'react';
import { SECTIONS } from '../data/portfolioData';
import { audioRig } from '../audio/audioRig';
import MorphTrackEmblem from './anime/MorphTrackEmblem';
import LottieFigure from './lottie/LottieFigure';
import signalEq from '../assets/lottie/signal-eq.json';

export default function Topbar({
  activeIdx,
  scrolled,
  soundEnabled,
  onToggleSound,
  onOpenTerminal,
  onCycleAccent,
  onOpenStudio,
  onOpenAudioLab,
}) {
  const current = SECTIONS[activeIdx] || SECTIONS[0];
  const soundLottieRef = useRef(null);
  const soundInitRef = useRef(false);
  const [audioSpeed, setAudioSpeed] = useState(1.05);

  // Ajusta la velocidad del ecualizador Lottie según la actividad de audioRig
  useEffect(
    () =>
      audioRig.subscribe(({ sysActive, micActive, trackPlaying }) => {
        setAudioSpeed(sysActive || micActive || trackPlaying ? 1.45 : 1.05);
      }),
    []
  );

  // Transición limpia por segmentos entre estado silenciado (0) y ecualizador activo (24–84)
  useEffect(() => {
    if (!soundInitRef.current) {
      soundInitRef.current = true;
      return;
    }
    const inst = soundLottieRef.current;
    if (!inst) return;
    inst.setDirection(1);
    if (soundEnabled) {
      inst.playSegments(
        [
          [0, 24],
          [24, 84],
        ],
        true
      );
    } else {
      inst.playSegments([24, 0], true);
    }
  }, [soundEnabled]);

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-[700] flex items-center justify-between gap-2 px-[var(--pad)] transition-all duration-300 sm:gap-5 lg:grid lg:grid-cols-[1fr_auto_1fr] ${
          scrolled
            ? 'border-b border-white/10 bg-[#0a0a0c]/85 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] backdrop-blur-xl'
            : 'bg-gradient-to-b from-[#06070a]/80 via-[#06070a]/30 to-transparent pb-3 pt-[max(0.85rem,env(safe-area-inset-top))] sm:py-4'
        }`}
      >
        <a href="#inicio" className="group flex items-center gap-2.5 lg:justify-self-start" data-cursor="inicio" aria-label="Inicio">
          <MorphTrackEmblem activeIdx={activeIdx} />
          <span className="hidden font-mono text-[15px] font-bold sm:inline">
            jere<span style={{ color: 'var(--acc)' }}>.</span>dev
          </span>
        </a>

        <div
          className="hidden items-center gap-3 rounded-full border border-white/10 bg-white/[0.02] px-3.5 py-1.5 font-mono text-xs text-[#8d8d97] lg:flex lg:justify-self-center"
          aria-live="polite"
        >
          <span>
            TRACK <b style={{ color: 'var(--acc)' }}>{current.num}</b>
            <span className="opacity-50">/07</span>
          </span>
          <span className="border-l border-white/10 pl-3 text-[#ecebe6]">{current.label}</span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 lg:justify-self-end">
          <button
            type="button"
            onClick={onOpenStudio}
            data-cursor="estudio 3d"
            className="hidden items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-[11px] font-medium transition-colors sm:inline-flex"
            style={
              activeIdx === 0
                ? { borderColor: 'var(--acc)', background: 'rgba(var(--acc-rgb), 0.12)', color: 'var(--acc)' }
                : { borderColor: 'rgba(255,255,255,0.12)', background: 'rgba(255,255,255,0.03)', color: '#ecebe6' }
            }
          >
            <i className="bx bx-cube-alt text-sm" style={{ color: 'var(--acc)' }} />
            <span>Estudio 3D</span>
          </button>
          <button
            type="button"
            onClick={onOpenAudioLab}
            data-cursor="audio lab"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-1.5 font-mono text-[10.5px] font-medium text-[#ecebe6] transition-colors hover:border-[var(--acc)] hover:text-[var(--acc)] sm:px-3 sm:text-[11px]"
          >
            <LottieFigure
              animationData={signalEq}
              segments={[24, 84]}
              loop
              autoplay={soundEnabled}
              playOnHover={!soundEnabled}
              speed={soundEnabled ? audioSpeed : 1}
              staticFrame={40}
              className="h-[16px] w-[16px]"
            />
            <span>Audio Lab</span>
          </button>
          <span className="mr-1 hidden items-center gap-2 rounded-full border border-white/10 px-3 py-1.5 font-mono text-[11px] text-[#8d8d97] 2xl:inline-flex">
            <i className="pulse-dot h-[7px] w-[7px] rounded-full" style={{ background: 'var(--acc)' }} />
            abierto a oportunidades
          </span>
          <button
            type="button"
            onClick={onToggleSound}
            data-cursor="sonido"
            aria-label={soundEnabled ? 'Silenciar sonido' : 'Activar sonido'}
            aria-pressed={soundEnabled}
            className="grid h-9 w-9 place-items-center rounded-full border text-base transition-all duration-300 sm:h-[38px] sm:w-[38px] sm:text-lg"
            style={
              soundEnabled
                ? { background: 'var(--acc)', color: '#000', borderColor: 'var(--acc)' }
                : { borderColor: 'var(--line)', color: '#ecebe6' }
            }
          >
            <LottieFigure
              ref={soundLottieRef}
              animationData={signalEq}
              loop={soundEnabled}
              autoplay={soundEnabled}
              segments={soundEnabled ? [24, 84] : null}
              speed={audioSpeed}
              staticFrame={soundEnabled ? 46 : 0}
              inheritColor
              className="h-[20px] w-[20px]"
            />
          </button>
          <button
            type="button"
            onClick={onOpenTerminal}
            data-cursor="terminal"
            aria-label="Abrir terminal"
            className="grid h-9 w-9 place-items-center rounded-full border border-white/10 text-base transition-colors hover:border-[var(--acc)] hover:text-[var(--acc)] sm:h-[38px] sm:w-[38px] sm:text-lg"
          >
            <i className="bx bx-terminal" />
          </button>
          <button
            type="button"
            onClick={onCycleAccent}
            data-cursor="color"
            aria-label="Cambiar color de acento"
            className="grid h-9 w-9 place-items-center rounded-full border border-white/10 text-base transition-colors hover:border-[var(--acc)] hover:text-[var(--acc)] sm:h-[38px] sm:w-[38px] sm:text-lg"
          >
            <i className="bx bx-palette" />
          </button>
        </div>
      </header>

      {/* Navegación lateral en desktop / barra inferior en mobile */}
      <nav
        aria-label="Secciones"
        className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 z-[600] max-w-[calc(100vw-1.25rem)] -translate-x-1/2 rounded-full border border-white/10 bg-[#111116]/90 px-2.5 py-1.5 shadow-2xl backdrop-blur-xl sm:px-3.5 sm:py-2 lg:bottom-auto lg:left-auto lg:right-[calc(var(--pad)*0.45)] lg:top-1/2 lg:max-w-none lg:translate-x-0 lg:-translate-y-1/2 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none lg:backdrop-blur-none"
      >
        <ol className="flex flex-row gap-1.5 sm:gap-3 lg:flex-col lg:gap-[18px]">
          {SECTIONS.map((s, idx) => {
            const active = idx === activeIdx;
            return (
              <li key={s.id} className="relative">
                <a href={`#${s.id}`} aria-label={s.label} className="group relative flex items-center justify-center">
                  <span
                    className="grid h-7 w-7 place-items-center rounded-full border font-mono text-[10px] font-medium transition-all duration-300 lg:h-[30px] lg:w-[30px]"
                    style={
                      active
                        ? {
                            background: 'var(--acc)',
                            borderColor: 'var(--acc)',
                            color: '#000',
                            boxShadow: '0 0 20px rgba(var(--acc-rgb), 0.4)',
                          }
                        : {
                            background: 'var(--bg)',
                            borderColor: 'var(--line-2)',
                            color: 'var(--mute)',
                          }
                    }
                  >
                    {s.num}
                  </span>
                  <span className="pointer-events-none absolute right-[calc(100%+12px)] hidden translate-x-2 whitespace-nowrap rounded-full border border-white/10 bg-[#17171e] px-2.5 py-1 font-mono text-[11px] font-medium text-[#ecebe6] opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100 lg:block">
                    {s.label}
                  </span>
                </a>
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}
