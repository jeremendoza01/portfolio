import { useCallback, useEffect, useRef, useState } from 'react';
import { audioRig } from '../audio/audioRig';
import { HERO_CHORDS } from '../data/portfolioData';

const CAM_OPTS = [
  { id: 'isometric', code: '01', label: 'Isométrica' },
  { id: 'zenith', code: '02', label: 'Cenital' },
  { id: 'low', code: '03', label: 'Rasante' },
  { id: 'orbital', code: '04', label: 'Orbital' },
];

const ANIM_MODES = [
  { id: 'chladni', label: 'Chladni' },
  { id: 'automata', label: 'Autómata' },
  { id: 'lissajous', label: 'Lissajous' },
  { id: 'interference', label: 'Moiré' },
];

const CHORD_MODES = [
  [5, 3],
  [4, 3],
  [6, 3],
  [6, 4],
  [5, 2],
  [7, 4],
  [6, 5],
];

const BEAT_MODES = [
  [3, 2],
  [5, 3],
  [4, 2],
  [6, 4],
  [5, 4],
  [7, 3],
];

// 8 pads tocables con click o teclado (A S D F G H J K)
const PADS = [
  { key: 'a', keyLabel: 'A', name: 'Bombo', sub: 'Graves', kind: 'kick', mode: [3, 2] },
  { key: 's', keyLabel: 'S', name: 'Acorde', sub: 'Armonía', kind: 'chord', mode: [5, 3] },
  { key: 'd', keyLabel: 'D', name: 'G3', sub: 'Sol', kind: 'note', midi: 55, mode: [4, 3] },
  { key: 'f', keyLabel: 'F', name: 'A3', sub: 'La', kind: 'note', midi: 57, mode: [5, 2] },
  { key: 'g', keyLabel: 'G', name: 'B3', sub: 'Si', kind: 'note', midi: 59, mode: [6, 3] },
  { key: 'h', keyLabel: 'H', name: 'D4', sub: 'Re', kind: 'note', midi: 62, mode: [6, 4] },
  { key: 'j', keyLabel: 'J', name: 'E4', sub: 'Mi', kind: 'note', midi: 64, mode: [7, 3] },
  { key: 'k', keyLabel: 'K', name: 'F#4', sub: 'Fa#', kind: 'note', midi: 66, mode: [7, 4] },
];

const BEAT_PRESETS = {
  groove1: {
    label: 'Groove 1',
    bpm: 104,
    grid: [
      [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0], // Bombo
      [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1], // Tambor
      [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0], // Hi-Hat
    ],
  },
  groove2: {
    label: 'Groove 2',
    bpm: 118,
    grid: [
      [1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 1, 0],
      [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    ],
  },
  pulse: {
    label: 'Pulse',
    bpm: 94,
    grid: [
      [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1],
    ],
  },
};

const ROW_LABELS = [
  { name: 'Bombo', band: 'Graves' },
  { name: 'Tambor', band: 'Medios' },
  { name: 'Hi-Hat', band: 'Agudos' },
];

const cloneGrid = (grid) => grid.map((row) => [...row]);
const emptyGrid = () => Array.from({ length: 3 }, () => Array(16).fill(0));

const fmtTime = (sec) => {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
};

export default function AudioLabView({
  accentHex = '#c8ff2e',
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

  const [rigState, setRigState] = useState(() => audioRig.getState());
  const [cameraMode, setCameraMode] = useState('isometric');
  const [animMode, setAnimMode] = useState('chladni');
  const [cineMode, setCineMode] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [tab, setTab] = useState('play'); // 'play' | 'beat' | 'source'
  const [chordIdx, setChordIdx] = useState(0);
  const chordIdxRef = useRef(0);
  chordIdxRef.current = chordIdx;

  const [activePad, setActivePad] = useState(null);
  const [dragOver, setDragOver] = useState(false);

  // Beat Maker 3x16
  const [beatPlaying, setBeatPlaying] = useState(false);
  const [beatBpm, setBeatBpm] = useState(BEAT_PRESETS.groove1.bpm);
  const [beatGrid, setBeatGrid] = useState(() => cloneGrid(BEAT_PRESETS.groove1.grid));
  const [beatStep, setBeatStep] = useState(-1);
  const beatGridRef = useRef(beatGrid);
  const beatBpmRef = useRef(beatBpm);
  beatGridRef.current = beatGrid;
  beatBpmRef.current = beatBpm;

  // Progreso de pista local
  const [trackPos, setTrackPos] = useState({ currentTime: 0, duration: 0 });

  useEffect(() => audioRig.subscribe(setRigState), []);

  useEffect(() => {
    sceneRef.current?.setAccent(accentHex);
  }, [accentHex]);

  // Limpiar audio de fondo si desmonta
  useEffect(
    () => () => {
      audioRig.stopBackgroundAudio();
      audioRig.stopMic();
    },
    [],
  );

  // Inicializar escena experimental Three.js (chunk lazy separado)
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return undefined;

    let cancelled = false;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false;

    import('../three/CymaticAudioScene').then(({ CymaticAudioScene }) => {
      if (cancelled || !mountRef.current) return;

      const scene = new CymaticAudioScene({
        container: mount,
        accentHex,
        reducedMotion: reduced,
        cameraMode: 'isometric',
        animMode: 'chladni',
        onCoreClick: () => {
          audioRig.wake();
          audioRig.ensureSamples();
          const nextIdx = (chordIdxRef.current + 1) % HERO_CHORDS.length;
          chordIdxRef.current = nextIdx;
          setChordIdx(nextIdx);
          audioRig.strumChord(nextIdx);
          const mode = CHORD_MODES[nextIdx % CHORD_MODES.length];
          scene.setChladniMode(mode[0], mode[1]);
        },
      });

      scene.setTelemetryGetter(() => audioRig.getTelemetry());
      scene.setWaveGetter(() => audioRig.wave());
      sceneRef.current = scene;
    });

    return () => {
      cancelled = true;
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Polling suave de duración/progreso si hay pista cargada
  useEffect(() => {
    if (!rigState.trackName) return undefined;
    const id = setInterval(() => {
      setTrackPos(audioRig.getTrackProgress());
    }, 250);
    return () => clearInterval(id);
  }, [rigState.trackName]);

  // Motor del Beat Maker 3x16 sincronizado con Web Audio y las ondas del continuum
  useEffect(() => {
    if (!beatPlaying) {
      setBeatStep(-1);
      return undefined;
    }
    audioRig.ensure();
    audioRig.ensureSamples();

    let stepIdx = 0;
    let timer = null;
    let cancelled = false;

    const tick = () => {
      if (cancelled) return;
      const g = beatGridRef.current;
      const bpm = beatBpmRef.current;
      const stepMs = (60000 / bpm) * 0.25; // semicorchea

      const s = stepIdx % 16;
      setBeatStep(s);

      if (g[0][s]) {
        audioRig.playKick(0.88, false);
        const mode = BEAT_MODES[stepIdx % BEAT_MODES.length];
        sceneRef.current?.triggerPulse(1.0, mode, [0, 0]);
      }
      if (g[1][s]) {
        audioRig.playSnare(0.66, false);
        const mode = BEAT_MODES[(stepIdx + 2) % BEAT_MODES.length];
        sceneRef.current?.triggerPulse(0.72, g[0][s] ? null : mode, [Math.sin(s) * 1.8, Math.cos(s) * 1.8]);
      }
      if (g[2][s]) {
        audioRig.playHiHat(s % 4 === 0 ? 0.24 : 0.15, false);
      }

      stepIdx++;
      timer = setTimeout(tick, stepMs);
    };

    tick();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [beatPlaying]);

  const handleSelectCamera = useCallback((camId) => {
    setCameraMode(camId);
    sceneRef.current?.setCameraMode(camId);
  }, []);

  const handleSelectAnimMode = useCallback((modeId) => {
    setAnimMode(modeId);
    sceneRef.current?.setAnimMode(modeId);
    sceneRef.current?.triggerPulse(0.85, null, [0, 0]);
  }, []);

  const toggleCine = useCallback(() => {
    setCineMode((prev) => {
      const next = !prev;
      sceneRef.current?.setCinematicMode(next);
      return next;
    });
  }, []);

  const handleSelectChord = useCallback((idx) => {
    setChordIdx(idx);
    audioRig.wake();
    audioRig.ensureSamples();
    audioRig.strumChord(idx);
    const mode = CHORD_MODES[idx % CHORD_MODES.length];
    sceneRef.current?.triggerPulse(0.95, mode, [0, 0]);
  }, []);

  const triggerPad = useCallback((pad) => {
    audioRig.wake();
    audioRig.ensureSamples();

    if (pad.kind === 'kick') {
      audioRig.playKick(0.9, false);
      sceneRef.current?.triggerPulse(1.0, pad.mode, [0, 0]);
    } else if (pad.kind === 'chord') {
      const idx = chordIdxRef.current;
      audioRig.strumChord(idx);
      sceneRef.current?.triggerPulse(0.92, CHORD_MODES[idx % CHORD_MODES.length], [0, 0]);
    } else {
      audioRig.note(pad.midi, 0.85, 0.88);
      sceneRef.current?.triggerPulse(0.75, pad.mode, [0, 0]);
    }

    setActivePad(pad.key);
    setTimeout(() => setActivePad((prev) => (prev === pad.key ? null : prev)), 170);
  }, []);

  const handleFile = useCallback(
    async (file) => {
      if (!file) return;
      if (beatPlaying) setBeatPlaying(false);
      const ok = await audioRig.loadAudioFile(file);
      if (ok) {
        onToast?.(`reproduciendo ${file.name} — continuum acústico en vivo`);
      } else {
        onToast?.('no se pudo reproducir el archivo (probá MP3, WAV u OGG)');
      }
    },
    [beatPlaying, onToast],
  );

  const handleToggleMic = useCallback(async () => {
    const res = await audioRig.toggleMic();
    if (!res.ok) {
      onToast?.(res.error || 'no se pudo activar el micrófono');
    } else {
      onToast?.(res.active ? 'micrófono en vivo conectado' : 'micrófono desconectado');
    }
  }, [onToast]);

  // Atajos de teclado: Esc (volver), C (Modo Cine), 1-4 (4 Vistas), A-K (Pads)
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const k = e.key.toLowerCase();

      if (e.key === 'Escape') {
        if (cineMode) toggleCine();
        else onBackToStudio?.();
        return;
      }
      if (k === 'c') {
        toggleCine();
        return;
      }
      if (k === '1' || k === '2' || k === '3' || k === '4') {
        const idx = Number(k) - 1;
        if (CAM_OPTS[idx]) handleSelectCamera(CAM_OPTS[idx].id);
        return;
      }
      const pad = PADS.find((p) => p.key === k);
      if (pad) {
        e.preventDefault();
        triggerPad(pad);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cineMode, handleSelectCamera, onBackToStudio, toggleCine, triggerPad]);

  const toggleCell = (row, col) => {
    setBeatGrid((prev) => {
      const next = cloneGrid(prev);
      next[row][col] = next[row][col] ? 0 : 1;
      return next;
    });
  };

  const applyPreset = (key) => {
    const preset = BEAT_PRESETS[key];
    if (!preset) return;
    setBeatGrid(cloneGrid(preset.grid));
    setBeatBpm(preset.bpm);
    if (!beatPlaying) setBeatPlaying(true);
  };

  const activeChord = HERO_CHORDS[chordIdx % HERO_CHORDS.length];

  return (
    <section
      aria-label="Audio Lab 3D — Física, Ondas y Sistemas"
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        const file = e.dataTransfer?.files?.[0];
        if (file) handleFile(file);
      }}
      className="relative h-screen w-full overflow-hidden bg-[#06070a] text-[#ecebe6] select-none"
    >
      {/* Canvas 3D */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing" />

      {/* Dropzone visual al arrastrar MP3/WAV */}
      {dragOver && (
        <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center border-2 border-dashed border-[var(--acc)] bg-black/65 backdrop-blur-sm">
          <div className="rounded-2xl border border-white/15 bg-[#0b0d12]/90 px-6 py-4 text-center">
            <div className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--acc)]">
              Soltá tu audio acá
            </div>
            <div className="mt-1 text-sm text-white/80">
              Las ondas de superficie y el monolito armónico seguirán tu tema en tiempo real
            </div>
          </div>
        </div>
      )}

      {/* HUD Superior limpio: Navegación · Modos Físicos · Controles de Escena */}
      {!cineMode ? (
        <header className="pointer-events-none absolute left-0 right-0 top-0 z-20 flex flex-wrap items-center justify-between gap-2 px-4 pt-4 sm:px-6">
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={onBackToStudio}
              className="rounded-full border border-white/12 bg-[#0b0d13]/80 px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-white/85 backdrop-blur-md transition hover:border-[var(--acc)] hover:text-[var(--acc)]"
            >
              ← Estudio 3D
            </button>
            <button
              type="button"
              onClick={onGoToPortfolio}
              className="hidden rounded-full border border-white/10 bg-[#0b0d13]/70 px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-white/65 backdrop-blur-md transition hover:border-white/30 hover:text-white sm:inline-flex"
            >
              Proyectos
            </button>
          </div>

          {/* 4 Modos Experimentales centrados */}
          <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-white/12 bg-[#0b0d13]/82 p-1 backdrop-blur-md">
            {ANIM_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => handleSelectAnimMode(m.id)}
                className={`rounded-full px-3 py-1 font-mono text-[10.5px] uppercase tracking-[0.1em] transition ${
                  animMode === m.id
                    ? 'bg-[var(--acc)] text-black font-bold'
                    : 'text-white/65 hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Color · Modo Cine · Audio */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-2">
            {onCycleAccent && (
              <button
                type="button"
                onClick={onCycleAccent}
                title="Cambiar acento quirúrgico"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-[#0b0d13]/80 px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-white/80 backdrop-blur-md transition hover:border-[var(--acc)]"
              >
                <span className="h-2 w-2 rounded-full" style={{ background: 'var(--acc)' }} />
                <span className="hidden xl:inline">Color</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleCine}
              title="Modo Cinematográfico (tecla C)"
              className="rounded-full border border-white/12 bg-[#0b0d13]/80 px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-white/80 backdrop-blur-md transition hover:border-white/35 hover:text-white"
            >
              Modo Cine
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              className={`rounded-full border px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] backdrop-blur-md transition ${
                soundEnabled
                  ? 'border-[var(--acc)] bg-[var(--acc)]/15 text-[var(--acc)]'
                  : 'border-white/12 bg-[#0b0d13]/80 text-white/70 hover:text-white'
              }`}
            >
              {soundEnabled ? 'Audio ON' : 'Audio OFF'}
            </button>
          </div>
        </header>
      ) : (
        <div className="pointer-events-auto absolute right-4 top-4 z-30 flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-full border border-white/12 bg-[#0b0d13]/75 p-1 backdrop-blur-md">
            {CAM_OPTS.map((cam) => (
              <button
                key={cam.id}
                type="button"
                onClick={() => handleSelectCamera(cam.id)}
                className={`rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] transition ${
                  cameraMode === cam.id ? 'bg-[var(--acc)] text-black font-bold' : 'text-white/60 hover:text-white'
                }`}
              >
                {cam.code} · {cam.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={toggleCine}
            className="rounded-full border border-white/20 bg-[#0b0d13]/85 px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-white backdrop-blur-md transition hover:border-white/45"
          >
            Salir Cine (C)
          </button>
        </div>
      )}

      {/* Dock inferior interactivo y colapsable */}
      {!cineMode && (
        <div className="pointer-events-none absolute bottom-4 left-0 right-0 z-20 flex justify-center px-3 sm:px-6">
          <div className="pointer-events-auto w-full max-w-5xl rounded-2xl border border-white/10 bg-[#080a0f]/82 p-3 shadow-2xl backdrop-blur-xl sm:p-3.5">
            {/* Cabecera del dock: Pestañas + 4 Vistas + Colapsar */}
            <div
              className={`flex flex-wrap items-center justify-between gap-2 ${
                dockOpen ? 'mb-3 border-b border-white/10 pb-2.5' : ''
              }`}
            >
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'play', label: 'Pads & Acordes' },
                  { id: 'beat', label: 'Beat Maker' },
                  { id: 'source', label: 'Pista & Mic' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setTab(t.id);
                      if (!dockOpen) setDockOpen(true);
                    }}
                    className={`rounded-full px-3.5 py-1 font-mono text-[11px] uppercase tracking-[0.12em] transition ${
                      dockOpen && tab === t.id
                        ? 'bg-[#ecebe6] text-black font-semibold'
                        : 'bg-white/5 text-white/70 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* 4 Vistas: 01 · Isométrica | 02 · Cenital | 03 · Rasante | 04 · Orbital */}
                <div className="flex flex-wrap items-center gap-1 rounded-full border border-white/10 bg-black/40 p-1">
                  {CAM_OPTS.map((cam) => (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => handleSelectCamera(cam.id)}
                      className={`rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em] transition ${
                        cameraMode === cam.id
                          ? 'bg-[var(--acc)] text-black font-bold'
                          : 'text-white/65 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {cam.code} · {cam.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setDockOpen((v) => !v)}
                  title={dockOpen ? 'Minimizar controles' : 'Expandir controles'}
                  className="rounded-full border border-white/12 bg-white/5 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-white/70 transition hover:border-white/30 hover:text-white"
                >
                  {dockOpen ? 'Ocultar' : 'Controles'}
                </button>
              </div>
            </div>

            {/* TAB 1: PADS & ACORDES */}
            {dockOpen && tab === 'play' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-white/60">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 text-white/50">Acorde:</span>
                    {HERO_CHORDS.map((ch, idx) => (
                      <button
                        key={ch.name}
                        type="button"
                        onClick={() => handleSelectChord(idx)}
                        className={`rounded-full px-2.5 py-0.5 transition ${
                          chordIdx === idx
                            ? 'bg-[var(--acc)] text-black font-bold'
                            : 'bg-white/5 text-white/70 hover:bg-white/12 hover:text-white'
                        }`}
                      >
                        {ch.name}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => audioRig.setMode('guitar')}
                      className={`rounded-full px-2.5 py-0.5 transition ${
                        rigState.mode === 'guitar'
                          ? 'bg-white/18 text-white'
                          : 'bg-white/5 text-white/55 hover:text-white'
                      }`}
                    >
                      Eléctrica
                    </button>
                    <button
                      type="button"
                      onClick={() => audioRig.setMode('acoustic')}
                      className={`rounded-full px-2.5 py-0.5 transition ${
                        rigState.mode === 'acoustic'
                          ? 'bg-white/18 text-white'
                          : 'bg-white/5 text-white/55 hover:text-white'
                      }`}
                    >
                      Acústica
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                  {PADS.map((pad) => {
                    const lit = activePad === pad.key;
                    const displayTitle = pad.kind === 'chord' ? activeChord.name : pad.name;
                    return (
                      <button
                        key={pad.key}
                        type="button"
                        onClick={() => triggerPad(pad)}
                        className={`group flex flex-col items-start justify-between rounded-xl border p-2.5 text-left transition-all ${
                          lit
                            ? 'scale-[0.97] border-[var(--acc)] bg-[var(--acc)]/20 shadow-lg'
                            : 'border-white/10 bg-white/[0.03] hover:border-white/30 hover:bg-white/[0.07]'
                        }`}
                      >
                        <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white/80">
                          {pad.keyLabel}
                        </span>
                        <div className="mt-1.5">
                          <div className="text-xs font-semibold text-white">{displayTitle}</div>
                          <div className="font-mono text-[10px] text-white/50">{pad.sub}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 2: BEAT MAKER 3x16 */}
            {dockOpen && tab === 'beat' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setBeatPlaying((v) => !v)}
                      className={`rounded-full px-4 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] transition ${
                        beatPlaying
                          ? 'bg-[var(--acc)] text-black'
                          : 'bg-white/12 text-white hover:bg-white/20'
                      }`}
                    >
                      {beatPlaying ? '■ Pausar Beat' : '▶ Reproducir Beat'}
                    </button>

                    {Object.entries(BEAT_PRESETS).map(([key, preset]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => applyPreset(key)}
                        className="rounded-full border border-white/12 bg-white/5 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-white/75 hover:border-white/30 hover:text-white"
                      >
                        {preset.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setBeatGrid(emptyGrid())}
                      className="rounded-full border border-white/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-white/50 hover:text-white"
                    >
                      Limpiar
                    </button>
                  </div>

                  <label className="flex items-center gap-2 font-mono text-[11px] text-white/75">
                    <span>{beatBpm} BPM</span>
                    <input
                      type="range"
                      min={75}
                      max={150}
                      value={beatBpm}
                      onChange={(e) => setBeatBpm(Number(e.target.value))}
                      className="h-1.5 w-24 accent-[var(--acc)]"
                    />
                  </label>
                </div>

                <div className="space-y-1.5 overflow-x-auto pb-1">
                  {beatGrid.map((row, rIdx) => (
                    <div key={ROW_LABELS[rIdx].name} className="flex min-w-[540px] items-center gap-2">
                      <div className="w-24 shrink-0 font-mono text-[10px] text-white/70">
                        <span className="font-semibold text-white">{ROW_LABELS[rIdx].name}</span>{' '}
                        <span className="text-white/40">· {ROW_LABELS[rIdx].band}</span>
                      </div>
                      <div className="grid flex-1 grid-cols-16 gap-1">
                        {row.map((on, cIdx) => {
                          const isCurrent = beatStep === cIdx;
                          const beatGroup = cIdx % 4 === 0;
                          return (
                            <button
                              key={cIdx}
                              type="button"
                              onClick={() => toggleCell(rIdx, cIdx)}
                              aria-label={`${ROW_LABELS[rIdx].name} paso ${cIdx + 1}`}
                              className={`h-6 rounded transition ${
                                on
                                  ? isCurrent
                                    ? 'bg-white shadow-[0_0_12px_rgba(255,255,255,0.75)]'
                                    : 'bg-[var(--acc)]/85 hover:bg-[var(--acc)]'
                                  : isCurrent
                                    ? 'border border-white/45 bg-white/15'
                                    : beatGroup
                                      ? 'bg-white/10 hover:bg-white/18'
                                      : 'bg-white/[0.04] hover:bg-white/12'
                              }`}
                            />
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 3: PISTA LOCAL Y MICRÓFONO */}
            {dockOpen && tab === 'source' && (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFile(f);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-full border border-white/20 bg-white/10 px-4 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-white hover:border-white/40 hover:bg-white/15"
                  >
                    Cargar MP3 / WAV
                  </button>

                  {rigState.trackName && (
                    <button
                      type="button"
                      onClick={() => {
                        if (beatPlaying) setBeatPlaying(false);
                        audioRig.toggleTrack();
                      }}
                      className="rounded-full bg-[var(--acc)] px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-black"
                    >
                      {rigState.trackPlaying ? '■ Pausar Pista' : '▶ Reproducir Pista'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleToggleMic}
                    className={`rounded-full border px-4 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] transition ${
                      rigState.micActive
                        ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                        : 'border-white/15 bg-white/5 text-white/75 hover:border-white/35 hover:text-white'
                    }`}
                  >
                    {rigState.micActive ? '● Micrófono Activo' : 'Usar Micrófono'}
                  </button>
                </div>

                {rigState.trackName ? (
                  <div className="flex flex-1 items-center gap-3 sm:max-w-md">
                    <span className="max-w-[140px] truncate font-mono text-[11px] text-white/80">
                      {rigState.trackName}
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.002}
                      value={trackPos.duration > 0 ? trackPos.currentTime / trackPos.duration : 0}
                      onChange={(e) => audioRig.seekTrack(Number(e.target.value))}
                      className="h-1.5 flex-1 accent-[var(--acc)]"
                    />
                    <span className="font-mono text-[10px] text-white/60">
                      {fmtTime(trackPos.currentTime)} / {fmtTime(trackPos.duration)}
                    </span>
                  </div>
                ) : (
                  <div className="font-mono text-[11px] text-white/50">
                    Click en las ondas para generar interferencia en ese punto, arrastrá para orbitar o soltá un MP3/WAV.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
