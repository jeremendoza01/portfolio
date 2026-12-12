import { useCallback, useEffect, useRef, useState } from 'react';
import { audioRig } from '../audio/audioRig';
import { HERO_CHORDS } from '../data/portfolioData';
import { RIFFS } from '../data/riffs';

const STRINGS_META = [
  { label: 'e', note: 'E4', freqIdx: 5 },
  { label: 'B', note: 'B3', freqIdx: 4 },
  { label: 'G', note: 'G3', freqIdx: 3 },
  { label: 'D', note: 'D3', freqIdx: 2 },
  { label: 'A', note: 'A2', freqIdx: 1 },
  { label: 'E', note: 'E2', freqIdx: 0 },
];

const CAM_OPTS = [
  { id: 'isometric', label: '01 · ISOMÉTRICA' },
  { id: 'zenith', label: '02 · CENITAL' },
  { id: 'macro', label: '03 · RASANTE' },
];

export default function AudioLabView({
  accentHex,
  soundEnabled,
  onToggleSound,
  onCycleAccent,
  onBackToStudio,
  onGoToPortfolio,
  onToast,
}) {
  const mountRef = useRef(null);
  const sceneRef = useRef(null);
  const fileInputRef = useRef(null);

  const noteElRef = useRef(null);
  const freqElRef = useRef(null);
  const dbElRef = useRef(null);
  const meterRefs = useRef([]);

  const [chordIdx, setChordIdx] = useState(0);
  const [camMode, setCamMode] = useState('isometric');
  const [chladniLabel, setChladniLabel] = useState('M(5, 3)');
  const [selectedRiffIdx, setSelectedRiffIdx] = useState(0);
  const [rigState, setRigState] = useState(() => audioRig.getState());

  const chordIdxRef = useRef(0);
  chordIdxRef.current = chordIdx;

  useEffect(() => {
    const unsubState = audioRig.subscribe((st) => setRigState(st));
    const unsubChord = audioRig.onChordChange(({ chordIdx: nextIdx }) => {
      setChordIdx(nextIdx);
    });
    return () => {
      unsubState();
      unsubChord();
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.setAccent(accentHex);
  }, [accentHex]);

  const playString = useCallback((sIdx, vel = 0.82, u = 0.5, force = false) => {
    if (force && !audioRig.enabled) audioRig.setEnabled(true);
    const meta = STRINGS_META[sIdx];
    if (!meta) return;
    if (audioRig.enabled) {
      const freq = HERO_CHORDS[chordIdxRef.current].freqs[meta.freqIdx];
      audioRig.triggerFreq(freq, 1.8, vel, { stringIdx: sIdx, xRatio: u, silentVisual: true });
    }
  }, []);

  const strumChord = useCallback(
    (nextIdxOverride = null) => {
      if (!audioRig.enabled) audioRig.setEnabled(true);
      const targetIdx =
        typeof nextIdxOverride === 'number' ? nextIdxOverride : (chordIdxRef.current + 1) % HERO_CHORDS.length;
      setChordIdx(targetIdx);
      chordIdxRef.current = targetIdx;
      const chord = HERO_CHORDS[targetIdx];

      [5, 4, 3, 2, 1, 0].forEach((sIdx, step) => {
        setTimeout(() => {
          const u = 0.3 + step * 0.08;
          sceneRef.current?.exciteString(sIdx, 0.85, u);
          const freq = chord.freqs[STRINGS_META[sIdx].freqIdx];
          audioRig.triggerFreq(freq, 1.85, 0.76, { stringIdx: sIdx, xRatio: u, silentVisual: true });
        }, step * 40);
      });
    },
    []
  );

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let cancelled = false;
    let cleanup = null;

    import('../three/CymaticAudioScene').then(({ CymaticAudioScene }) => {
      if (cancelled) return;
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      const scene = new CymaticAudioScene({
        container: mount,
        accentHex,
        reducedMotion: reduced,
        onModeReadout: (lbl) => setChladniLabel(lbl),
        onUserPluck: (sIdx, vel, u) => {
          playString(sIdx, vel, u, true);
        },
      });
      sceneRef.current = scene;

      let tick = 0;
      scene.setTelemetryGetter(() => {
        const tel = audioRig.getTelemetry();
        tick++;
        if (tick % 2 === 0) {
          if (noteElRef.current) noteElRef.current.textContent = tel.note;
          if (freqElRef.current) {
            freqElRef.current.textContent = tel.peakFreq > 0 ? `${tel.peakFreq.toFixed(1)} Hz` : '0.0 Hz';
          }
          if (dbElRef.current) {
            dbElRef.current.textContent = tel.db > -59 ? `${tel.db.toFixed(0)} dB` : '-∞ dB';
          }
          for (let i = 0; i < 6; i++) {
            const el = meterRefs.current[i];
            if (el) {
              const e = scene.stringEnergies[i] || 0;
              el.style.transform = `scaleY(${Math.max(0.1, e).toFixed(3)})`;
            }
          }
        }
        return tel;
      });

      const unsubStrings = audioRig.onStringTrigger(({ stringIdx, velocity, xRatio }) => {
        scene.exciteString(stringIdx, velocity, xRatio);
      });

      const onResize = () => scene.resize();
      window.addEventListener('resize', onResize);

      const isUi = (t) => Boolean(t?.closest('button, a, input, [data-lab-ui]'));

      const onMove = (e) => {
        if (isUi(e.target)) return;
        scene.handlePointerMove(e.clientX, e.clientY, mount.getBoundingClientRect());
      };
      const onDown = (e) => {
        if (isUi(e.target)) return;
        scene.handlePointerDown(e.clientX, e.clientY, mount.getBoundingClientRect());
      };
      const onUp = () => scene.handlePointerUp();
      const onLeave = () => scene.handlePointerLeave();

      mount.addEventListener('pointermove', onMove, { passive: true });
      mount.addEventListener('pointerdown', onDown);
      mount.addEventListener('pointerleave', onLeave);
      window.addEventListener('pointerup', onUp);

      cleanup = () => {
        unsubStrings();
        window.removeEventListener('resize', onResize);
        mount.removeEventListener('pointermove', onMove);
        mount.removeEventListener('pointerdown', onDown);
        mount.removeEventListener('pointerleave', onLeave);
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
  }, [playString]);

  const currentRiff = RIFFS[selectedRiffIdx] || RIFFS[0];
  const isRiffPlaying = rigState.riffPlayingId === currentRiff.id;

  const handleToggleDrone = () => {
    const active = audioRig.toggleDrone();
    onToast?.(active ? 'secuencia generativa activa' : 'secuencia detenida');
  };

  const handleToggleRiff = () => {
    const res = audioRig.playHeroRiff(currentRiff.id);
    onToast?.(res ? `riff: ${res.name} · ${res.artist}` : 'riff detenido');
  };

  const handleNextRiff = () => {
    const nxt = (selectedRiffIdx + 1) % RIFFS.length;
    setSelectedRiffIdx(nxt);
    if (rigState.riffPlayingId) {
      audioRig.stopHeroRiff();
      audioRig.playHeroRiff(RIFFS[nxt].id);
    }
  };

  const handleToggleMic = async () => {
    const res = await audioRig.toggleMic();
    if (!res.ok) {
      onToast?.(res.error || 'micrófono no disponible');
      return;
    }
    onToast?.(res.active ? 'micrófono conectado al resonador cimático' : 'micrófono desconectado');
  };

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ok = await audioRig.loadAudioFile(file);
    onToast?.(ok ? `pista activa: ${file.name}` : `pista cargada: ${file.name}`);
    e.target.value = '';
  };

  const handleTrackBtn = async () => {
    if (rigState.trackName) {
      await audioRig.toggleTrack();
    } else {
      fileInputRef.current?.click();
    }
  };

  return (
    <div className="relative flex h-svh w-full select-none flex-col justify-between overflow-hidden bg-[#07080b] px-[var(--pad)] py-4">
      {/* Canvas Three.js de Cimática Chladni 3D */}
      <div ref={mountRef} className="absolute inset-0 z-[1] cursor-crosshair" />

      {/* Encabezado HUD Minimalista Fino */}
      <header
        data-lab-ui
        className="relative z-[3] flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] pb-3.5 font-mono text-xs"
      >
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBackToStudio}
            data-cursor="estudio"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0c0e14]/85 px-3.5 py-1.5 text-[11.5px] font-medium text-[#ecebe6] backdrop-blur-md transition-colors hover:border-[var(--acc)] hover:text-[var(--acc)]"
          >
            <i className="bx bx-left-arrow-alt text-base" />
            <span>Estudio 3D</span>
          </button>

          <div className="hidden items-center gap-2 pl-2 text-[11px] text-[#8d8d97] sm:flex">
            <span className="text-[#ecebe6]">CYMATIC // FIELD-01</span>
            <span>·</span>
            <span style={{ color: 'var(--acc)' }}>{chladniLabel}</span>
            <span className="hidden md:inline">· {rigState.activeSource}</span>
          </div>
        </div>

        {/* Telemetría acústica fina */}
        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-3 rounded-full border border-white/10 bg-[#0b0d13]/80 px-3.5 py-1.5 text-[11px] backdrop-blur-md md:inline-flex">
            <span className="text-[#8d8d97]">PITCH</span>
            <b ref={noteElRef} className="w-6 text-center" style={{ color: 'var(--acc)' }}>
              —
            </b>
            <span ref={freqElRef} className="w-[62px] text-right text-[#ecebe6]">
              0.0 Hz
            </span>
            <span ref={dbElRef} className="w-[46px] text-right text-[#8d8d97]">
              -∞ dB
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleSound}
            data-cursor="sonido"
            aria-label="Alternar sonido"
            className="grid h-8 w-8 place-items-center rounded-full border text-base transition-colors"
            style={
              soundEnabled
                ? { background: 'var(--acc)', borderColor: 'var(--acc)', color: '#000' }
                : { borderColor: 'rgba(255,255,255,0.12)', color: '#ecebe6' }
            }
          >
            <i className={`bx ${soundEnabled ? 'bx-volume-full' : 'bx-volume-mute'}`} />
          </button>

          <button
            type="button"
            onClick={onCycleAccent}
            data-cursor="color"
            aria-label="Cambiar acento"
            className="grid h-8 w-8 place-items-center rounded-full border border-white/12 text-base text-[#ecebe6] transition-colors hover:border-[var(--acc)] hover:text-[var(--acc)]"
          >
            <i className="bx bx-palette" />
          </button>

          <button
            type="button"
            onClick={onGoToPortfolio}
            data-cursor="portfolio"
            className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#0c0e14]/85 px-3.5 py-1.5 text-[11.5px] font-medium text-[#ecebe6] backdrop-blur-md transition-colors hover:border-[var(--acc)] hover:text-[var(--acc)]"
          >
            <span>Portfolio</span>
            <i className="bx bx-right-arrow-alt text-base" />
          </button>
        </div>
      </header>

      {/* Indicación lateral muy sutil */}
      <div className="pointer-events-none relative z-[2] my-auto hidden flex-col gap-1 font-mono text-[10.5px] text-[#7c8091] lg:flex">
        <span>+ PASÁ EL CURSOR SOBRE LAS 6 CUERDAS TENSADAS</span>
        <span>+ ARRASTRÁ EN EL ESPACIO PARA ORBITAR EL CAMPO CHLADNI</span>
      </div>

      {/* Consola Inferior Minimalista (estilo instrumento de precisión) */}
      <footer
        data-lab-ui
        className="relative z-[3] flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-white/10 bg-[#0a0c12]/85 px-4 py-3 font-mono text-[11px] backdrop-blur-xl"
      >
        {/* Selector de Acordes + 6 Cuerdas */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => strumChord()}
            data-cursor="acorde"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.03] px-3 py-1.5 font-bold text-[#ecebe6] transition-colors hover:border-[var(--acc)] hover:text-[var(--acc)]"
          >
            <i className="bx bx-music text-xs" style={{ color: 'var(--acc)' }} />
            <span>{HERO_CHORDS[chordIdx]?.name}</span>
          </button>

          <div className="flex items-center gap-1">
            {[5, 4, 3, 2, 1, 0].map((sIdx) => {
              const s = STRINGS_META[sIdx];
              return (
                <button
                  key={s.label}
                  type="button"
                  data-cursor={s.note}
                  onClick={() => {
                    sceneRef.current?.exciteString(sIdx, 0.88, 0.5);
                    playString(sIdx, 0.88, 0.5, true);
                  }}
                  className="relative flex h-7 w-6 items-center justify-center overflow-hidden rounded border border-white/10 bg-[#06070a] text-[10.5px] font-bold text-[#ecebe6] transition-colors hover:border-[var(--acc)]"
                >
                  <span
                    ref={(el) => {
                      meterRefs.current[sIdx] = el;
                    }}
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-full origin-bottom"
                    style={{ background: 'rgba(var(--acc-rgb), 0.38)', transform: 'scaleY(0.1)' }}
                  />
                  <span className="relative z-[1]">{s.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Fuentes de Audio */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleToggleDrone}
            data-cursor="synth"
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-semibold transition-colors"
            style={
              rigState.droneActive
                ? { background: 'var(--acc)', borderColor: 'var(--acc)', color: '#000' }
                : { borderColor: 'rgba(255,255,255,0.12)', color: '#ecebe6' }
            }
          >
            <i className={`bx ${rigState.droneActive ? 'bx-stop' : 'bx-pulse'} text-sm`} />
            <span>PULSE SYNTH</span>
          </button>

          <div className="inline-flex items-center overflow-hidden rounded-lg border border-white/12">
            <button
              type="button"
              onClick={handleToggleRiff}
              data-cursor="riff"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 font-semibold transition-colors"
              style={isRiffPlaying ? { background: 'var(--acc)', color: '#000' } : { color: '#ecebe6' }}
            >
              <i className={`bx ${isRiffPlaying ? 'bx-stop' : 'bx-play'} text-sm`} />
              <span className="max-w-[115px] truncate">{currentRiff.name}</span>
            </button>
            <button
              type="button"
              onClick={handleNextRiff}
              data-cursor="siguiente"
              aria-label="Siguiente riff"
              className="border-l border-white/12 px-2 py-1.5 text-[#8d8d97] hover:text-[var(--acc)]"
            >
              <i className="bx bx-skip-next text-sm" />
            </button>
          </div>

          <input ref={fileInputRef} type="file" accept="audio/*" onChange={handleFile} className="hidden" />
          <div className="inline-flex items-center overflow-hidden rounded-lg border border-white/12">
            <button
              type="button"
              onClick={handleTrackBtn}
              data-cursor="pista"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 font-semibold transition-colors"
              style={rigState.trackPlaying ? { background: 'var(--acc)', color: '#000' } : { color: '#ecebe6' }}
            >
              <i className={`bx ${rigState.trackPlaying ? 'bx-pause' : 'bx-headphone'} text-sm`} />
              <span className="max-w-[90px] truncate">{rigState.trackName || 'MP3/WAV'}</span>
            </button>
            {rigState.trackName && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                data-cursor="cargar"
                aria-label="Cambiar pista"
                className="border-l border-white/12 px-2 py-1.5 text-[#8d8d97] hover:text-[var(--acc)]"
              >
                <i className="bx bx-folder-open text-xs" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleToggleMic}
            data-cursor="mic"
            className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-semibold transition-colors"
            style={
              rigState.micActive
                ? { background: '#ff4d4d', borderColor: '#ff4d4d', color: '#000' }
                : { borderColor: 'rgba(255,255,255,0.12)', color: '#ecebe6' }
            }
          >
            <i className={`bx ${rigState.micActive ? 'bxs-microphone' : 'bx-microphone'} text-sm`} />
            <span>MIC</span>
          </button>

          <button
            type="button"
            onClick={() => audioRig.setMode(rigState.mode === 'guitar' ? 'synth' : 'guitar')}
            data-cursor="tono"
            className="rounded-lg border border-white/12 px-2.5 py-1.5 text-[10.5px] uppercase text-[#8d8d97] hover:border-[var(--acc)] hover:text-[#ecebe6]"
          >
            {rigState.mode === 'guitar' ? 'GTR' : 'SYN'}
          </button>
        </div>

        {/* Cámaras del Resonador */}
        <div className="flex items-center gap-1">
          {CAM_OPTS.map((c) => {
            const on = camMode === c.id;
            return (
              <button
                key={c.id}
                type="button"
                data-cursor="óptica"
                onClick={() => {
                  setCamMode(c.id);
                  sceneRef.current?.setCameraMode(c.id);
                }}
                className="rounded-lg border px-2.5 py-1.5 text-[10.5px] font-medium transition-colors"
                style={
                  on
                    ? { borderColor: 'var(--acc)', color: 'var(--acc)', background: 'rgba(var(--acc-rgb), 0.12)' }
                    : { borderColor: 'transparent', color: '#8d8d97' }
                }
              >
                {c.label}
              </button>
            );
          })}
        </div>
      </footer>
    </div>
  );
}
