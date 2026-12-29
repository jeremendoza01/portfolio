import { useCallback, useEffect, useRef, useState } from 'react';
import { audioRig } from '../audio/audioRig';
import { AudioMotionDsp } from '../audio/audioMotionDsp';
import AudioMotionWave from './AudioMotionWave';
import InteractiveSectionBg from './InteractiveSectionBg';

const CAM_OPTS = [
  { id: 'isometric', code: '01', label: 'Isométrica', short: 'Iso' },
  { id: 'zenith', code: '02', label: 'Cenital', short: 'Cen' },
  { id: 'low', code: '03', label: 'Rasante', short: 'Ras' },
  { id: 'orbital', code: '04', label: 'Orbital', short: 'Orb' },
];

const ANIM_MODES = [
  { id: 'chladni', label: 'Chladni' },
  { id: 'automata', label: 'Autómata' },
  { id: 'lissajous', label: 'Lissajous' },
  { id: 'interference', label: 'Moiré' },
  { id: 'waves', label: 'Ondas' },
];

const BEAT_MODES = [
  [3, 2],
  [5, 3],
  [4, 2],
  [6, 4],
  [5, 4],
  [7, 3],
];

// Valores de grilla: 0 = silencio | 1 = golpe principal | 2 = ghost note (bombo/tambor) o hi-hat abierto
const BEAT_PRESETS = {
  boombap: {
    label: 'Boom Bap',
    bpm: 90,
    swing: 0.28, // ~57% MPC swing clásico de los 90s
    tightKick: false,
    grid: [
      [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 2, 0], // Bombo
      [0, 0, 0, 0, 1, 0, 0, 0, 0, 2, 0, 0, 1, 0, 0, 2], // Tambor (+ ghosts)
      [1, 0, 1, 0, 1, 0, 2, 0, 1, 0, 1, 0, 1, 0, 2, 1], // Hi-Hat (2 = abierto)
    ],
  },
  funky: {
    label: 'Funky Drummer',
    bpm: 102,
    swing: 0.18, // Breakbeat clásico de James Brown / Clyde Stubblefield
    tightKick: true,
    grid: [
      [1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0],
      [0, 0, 0, 0, 1, 0, 0, 2, 0, 2, 0, 2, 1, 0, 0, 2],
      [1, 1, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 2, 1, 1],
    ],
  },
  house: {
    label: 'Prog House',
    bpm: 122,
    swing: 0.14, // 4-on-the-floor con open hats bombeando a contratiempo
    tightKick: true,
    grid: [
      [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      [0, 0, 0, 0, 1, 0, 0, 2, 0, 0, 0, 0, 1, 0, 0, 2],
      [1, 0, 2, 0, 1, 0, 2, 1, 1, 0, 2, 0, 1, 0, 2, 1],
    ],
  },
  levee: {
    label: 'Levee Rock',
    bpm: 108,
    swing: 0.08, // Inspirado en When the Levee Breaks (Led Zeppelin / break clásico)
    tightKick: false,
    grid: [
      [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 0],
      [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 2],
      [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 2, 0],
    ],
  },
  amen: {
    label: 'Amen DnB',
    bpm: 162,
    swing: 0, // Clásico Amen Break / 2-step Drum & Bass
    tightKick: true,
    grid: [
      [1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 1, 0, 0, 2, 0, 2, 0, 0, 1, 0, 0, 2],
      [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 2, 0],
    ],
  },
};

const REACTIVITY_PRESETS = [
  { id: 'balanced', label: 'Equilibrada', short: 'Eq', value: 0.72 },
  { id: 'subtle', label: 'Sutil', short: 'Sut', value: 0.45 },
  { id: 'dynamic', label: 'Dinámica', short: 'Din', value: 1.0 },
];

const SWING_STEPS = [0, 0.14, 0.28, 0.42];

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
  const canCaptureSystem = audioRig.supportsSystemAudio();
  const [cameraMode, setCameraMode] = useState('isometric');
  const [animMode, setAnimMode] = useState('chladni');
  const [reactIdx, setReactIdx] = useState(0);
  const [waveOverlay, setWaveOverlay] = useState(false);
  const [cineMode, setCineMode] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [tab, setTab] = useState('beat'); // 'beat' | 'source'
  const [dragOver, setDragOver] = useState(false);

  // Beat Maker 3x16 con swing MPC, ghost notes y open hi-hat
  const [beatPlaying, setBeatPlaying] = useState(false);
  const [activePreset, setActivePreset] = useState('boombap');
  const [beatBpm, setBeatBpm] = useState(BEAT_PRESETS.boombap.bpm);
  const [beatSwing, setBeatSwing] = useState(BEAT_PRESETS.boombap.swing);
  const [beatGrid, setBeatGrid] = useState(() => cloneGrid(BEAT_PRESETS.boombap.grid));
  const [beatStep, setBeatStep] = useState(-1);
  const beatGridRef = useRef(beatGrid);
  const beatBpmRef = useRef(beatBpm);
  const beatSwingRef = useRef(beatSwing);
  const activePresetRef = useRef(activePreset);
  beatGridRef.current = beatGrid;
  beatBpmRef.current = beatBpm;
  beatSwingRef.current = beatSwing;
  activePresetRef.current = activePreset;

  // Progreso de pista local
  const [trackPos, setTrackPos] = useState({ currentTime: 0, duration: 0 });

  useEffect(() => audioRig.subscribe(setRigState), []);

  const reactivity = REACTIVITY_PRESETS[reactIdx] || REACTIVITY_PRESETS[0];

  useEffect(() => {
    sceneRef.current?.setAccent(accentHex);
  }, [accentHex]);

  useEffect(() => {
    sceneRef.current?.setReactivity(reactivity.value);
  }, [reactivity.value]);

  const cycleReactivity = useCallback(() => {
    setReactIdx((prev) => {
      const next = (prev + 1) % REACTIVITY_PRESETS.length;
      onToast?.(`reactividad 3D: ${REACTIVITY_PRESETS[next].label}`);
      return next;
    });
  }, [onToast]);

  // Limpiar audio de fondo si desmonta
  useEffect(
    () => () => {
      audioRig.stopBackgroundAudio();
      audioRig.stopMic();
      audioRig.stopSystemAudio();
    },
    [],
  );

  // Inicializar escena experimental Three.js + motor DSP headless de audioMotion-analyzer
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return undefined;

    let cancelled = false;
    let ro = null;
    const dsp = new AudioMotionDsp();
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false;

    import('../three/CymaticAudioScene').then(({ CymaticAudioScene }) => {
      if (cancelled || !mountRef.current) return;

      const scene = new CymaticAudioScene({
        container: mount,
        accentHex,
        reducedMotion: reduced,
        cameraMode: 'isometric',
        animMode: 'chladni',
      });

      scene.setReactivity(REACTIVITY_PRESETS[reactIdx]?.value ?? 0.72);
      scene.setTelemetryGetter((now) => dsp.sample(now));
      scene.setWaveGetter(() => audioRig.wave());
      sceneRef.current = scene;

      if (typeof ResizeObserver !== 'undefined') {
        ro = new ResizeObserver(() => scene.resize());
        ro.observe(mount);
      }
    });

    return () => {
      cancelled = true;
      ro?.disconnect();
      dsp.dispose();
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

  // Motor del Beat Maker 3x16 con swing MPC, dinámicas y reloj compensado sin drift
  useEffect(() => {
    if (!beatPlaying) {
      setBeatStep(-1);
      return undefined;
    }
    if (!audioRig.enabled) audioRig.setEnabled(true);
    if (audioRig.sysActive) audioRig.stopSystemAudio();
    audioRig.ensure();
    audioRig.ensureSamples();

    let stepIdx = 0;
    let timer = null;
    let cancelled = false;
    let nextTime = performance.now();

    const tick = () => {
      if (cancelled) return;
      const g = beatGridRef.current;
      const bpm = beatBpmRef.current;
      const swing = beatSwingRef.current;
      const presetMeta = BEAT_PRESETS[activePresetRef.current];
      const tightKick = Boolean(presetMeta?.tightKick);
      const baseStepMs = (60000 / bpm) * 0.25; // semicorchea

      const s = stepIdx % 16;
      setBeatStep(s);

      const kickVal = g[0][s];
      const snareVal = g[1][s];
      const hatVal = g[2][s];

      if (kickVal) {
        const isGhost = kickVal === 2;
        const vel = isGhost ? 0.52 : s === 0 ? 0.96 : 0.88;
        audioRig.playKick(vel, tightKick);
        const mode = BEAT_MODES[stepIdx % BEAT_MODES.length];
        sceneRef.current?.triggerPulse(isGhost ? 0.55 : 1.0, isGhost ? null : mode, [0, 0]);
      }
      if (snareVal) {
        const isGhost = snareVal === 2;
        const vel = isGhost ? 0.28 : 0.76;
        audioRig.playSnare(vel, false, isGhost);
        if (!isGhost) {
          const mode = BEAT_MODES[(stepIdx + 2) % BEAT_MODES.length];
          sceneRef.current?.triggerPulse(0.76, kickVal ? null : mode, [Math.sin(s) * 1.8, Math.cos(s) * 1.8], 'snare');
        }
      }
      if (hatVal) {
        const isOpen = hatVal === 2;
        const accentVel = isOpen ? 0.25 : s % 4 === 0 ? 0.24 : s % 2 === 0 ? 0.18 : 0.11;
        audioRig.playHiHat(accentVel, isOpen);
      }

      // Swing MPC: los pasos pares duran más y los impares menos (mantiene el BPM exacto)
      const stepDuration = s % 2 === 0 ? baseStepMs * (1 + swing * 0.5) : baseStepMs * (1 - swing * 0.5);
      stepIdx++;
      nextTime += stepDuration;
      const waitMs = Math.max(12, nextTime - performance.now());
      timer = setTimeout(tick, waitMs);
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
    if (modeId === 'waves') {
      audioRig.ensure();
      return;
    }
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
    if (!rigState.micActive && beatPlaying) setBeatPlaying(false);
    const res = await audioRig.toggleMic();
    if (!res.ok) {
      onToast?.(res.error || 'no se pudo activar el micrófono');
    } else {
      onToast?.(res.active ? 'micrófono en vivo conectado' : 'micrófono desconectado');
    }
  }, [beatPlaying, onToast, rigState.micActive]);

  const handleToggleSystemAudio = useCallback(async () => {
    if (!rigState.sysActive && beatPlaying) setBeatPlaying(false);
    const res = await audioRig.toggleSystemAudio();
    if (!res.ok) {
      if (!res.cancelled && res.error) onToast?.(res.error);
    } else if (res.active) {
      onToast?.(`capturando ${res.label} — ondas en vivo`);
    } else {
      onToast?.('captura de audio detenida');
    }
  }, [beatPlaying, onToast, rigState.sysActive]);

  // Atajos de teclado: Esc (volver), C (Modo Cine), 1-4 (4 Vistas)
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
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cineMode, handleSelectCamera, onBackToStudio, toggleCine]);

  const toggleCell = (row, col, accentToggle = false) => {
    setBeatGrid((prev) => {
      const next = cloneGrid(prev);
      if (accentToggle) {
        next[row][col] = next[row][col] === 2 ? 0 : 2;
      } else {
        next[row][col] = next[row][col] ? 0 : 1;
      }
      return next;
    });
  };

  const applyPreset = (key) => {
    const preset = BEAT_PRESETS[key];
    if (!preset) return;
    setActivePreset(key);
    setBeatGrid(cloneGrid(preset.grid));
    setBeatBpm(preset.bpm);
    setBeatSwing(preset.swing);
    if (!beatPlaying) setBeatPlaying(true);
  };

  const cycleSwing = () => {
    const idx = SWING_STEPS.findIndex((v) => Math.abs(v - beatSwing) < 0.04);
    const next = SWING_STEPS[(idx + 1) % SWING_STEPS.length];
    setBeatSwing(next);
  };

  const isWavesMode = animMode === 'waves';
  const showWaveCanvas = isWavesMode || waveOverlay;
  const hasLiveAudio = beatPlaying || rigState.trackPlaying || rigState.micActive || rigState.sysActive;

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
      className="relative h-dvh w-full overflow-hidden bg-[#06070a] text-[#ecebe6] select-none"
    >
      {/* Canvas 3D (touch-none habilita orbitar y pinch-to-zoom sin arrastrar la pantalla) */}
      <div
        ref={mountRef}
        className={`absolute inset-0 h-full w-full touch-none transition-opacity duration-500 ${
          isWavesMode ? 'pointer-events-none opacity-15' : 'cursor-grab opacity-100 active:cursor-grabbing'
        }`}
      />

      {/* Campo estelar interactivo de fondo en modo Ondas */}
      <InteractiveSectionBg
        variant="starfield"
        accentHex={accentHex}
        active={isWavesMode}
        fullBleed={false}
        className={`z-[5] transition-opacity duration-500 ${isWavesMode ? 'opacity-100' : 'opacity-0'}`}
      />

      {/* Visualizador fluido de ondas con audioMotion-analyzer (capa overlay en 3D o vista completa en modo Ondas) */}
      <div
        className={`pointer-events-none absolute inset-x-0 z-10 transition-opacity duration-300 ${
          isWavesMode
            ? `inset-y-0 px-3 pt-20 sm:px-10 sm:pt-24 ${
                cineMode ? 'pb-10' : dockOpen ? 'pb-[46dvh] sm:pb-56' : 'pb-20 sm:pb-24'
              }`
            : `bottom-0 h-36 sm:h-44 ${showWaveCanvas ? 'opacity-90' : 'opacity-0'}`
        }`}
      >
        {isWavesMode && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 72% 55% at 50% 60%, rgba(var(--acc-rgb), 0.12) 0%, transparent 72%)',
            }}
          />
        )}
        <div className="relative h-full w-full">
          <AudioMotionWave
            accentHex={accentHex}
            variant={isWavesMode ? 'lab' : 'overlay'}
            active={showWaveCanvas}
            className="h-full w-full"
          />
          {isWavesMode && !hasLiveAudio && (
            <div className="pointer-events-none absolute inset-x-4 bottom-3 flex justify-center">
              <span className="rounded-full border border-white/10 bg-[#0b0d13]/80 px-3.5 py-1.5 font-mono text-[10.5px] text-white/65 backdrop-blur-md">
                Reproducí el Beat Maker, cargá un MP3/WAV o activá el Micrófono para ver el espectro en vivo
              </span>
            </div>
          )}
        </div>
      </div>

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
        <header className="pointer-events-none absolute left-0 right-0 top-0 z-20 flex flex-wrap items-center justify-between gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6 sm:pt-4">
          <div className="pointer-events-auto order-1 flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onBackToStudio}
              className="rounded-full border border-white/12 bg-[#0b0d13]/85 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-white/85 backdrop-blur-md transition hover:border-[var(--acc)] hover:text-[var(--acc)] sm:px-3.5 sm:text-[11px] sm:tracking-[0.14em]"
            >
              ← Estudio<span className="hidden sm:inline"> 3D</span>
            </button>
            <button
              type="button"
              onClick={onGoToPortfolio}
              className="hidden rounded-full border border-white/10 bg-[#0b0d13]/70 px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-white/65 backdrop-blur-md transition hover:border-white/30 hover:text-white sm:inline-flex"
            >
              Proyectos
            </button>
          </div>

          {/* 4 Modos Experimentales centrados (fila única deslizable en móvil) */}
          <div className="pointer-events-none order-3 flex w-full justify-center lg:order-2 lg:w-auto">
            <div className="pointer-events-auto no-scrollbar flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-white/12 bg-[#0b0d13]/85 p-1 backdrop-blur-md sm:gap-1">
              {ANIM_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleSelectAnimMode(m.id)}
                  className={`whitespace-nowrap rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] transition sm:px-3 sm:text-[10.5px] sm:tracking-[0.1em] ${
                    animMode === m.id
                      ? 'bg-[var(--acc)] font-bold text-black'
                      : 'text-white/65 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Reactividad · Capa Ondas · Color · Modo Cine · Audio */}
          <div className="pointer-events-auto order-2 flex items-center gap-1.5 sm:gap-2 lg:order-3">
            {!isWavesMode && (
              <button
                type="button"
                onClick={cycleReactivity}
                title="Ajustar intensidad con la que la música mueve la figura 3D y las ondas"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--acc)]/45 bg-[var(--acc)]/10 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--acc)] backdrop-blur-md transition hover:bg-[var(--acc)]/20 sm:px-3 sm:text-[11px] sm:tracking-[0.12em]"
              >
                <span className="sm:hidden">⚡ {reactivity.short}</span>
                <span className="hidden sm:inline">⚡ {reactivity.label}</span>
              </button>
            )}

            {!isWavesMode && (
              <button
                type="button"
                onClick={() => {
                  audioRig.ensure();
                  setWaveOverlay((v) => !v);
                }}
                title="Mostrar u ocultar capa 2D de ondas de audioMotion sobre la escena 3D"
                className={`hidden rounded-full border px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] backdrop-blur-md transition xl:inline-flex sm:px-3 sm:text-[11px] sm:tracking-[0.12em] ${
                  waveOverlay
                    ? 'border-[var(--acc)]/55 bg-[var(--acc)]/12 text-[var(--acc)]'
                    : 'border-white/12 bg-[#0b0d13]/85 text-white/60 hover:text-white'
                }`}
              >
                Espectro 2D
              </button>
            )}

            {onCycleAccent && (
              <button
                type="button"
                onClick={onCycleAccent}
                title="Cambiar acento quirúrgico"
                aria-label="Cambiar color"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-[#0b0d13]/85 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-white/80 backdrop-blur-md transition hover:border-[var(--acc)] sm:px-3 sm:text-[11px] sm:tracking-[0.12em]"
              >
                <span className="h-2.5 w-2.5 rounded-full sm:h-2 sm:w-2" style={{ background: 'var(--acc)' }} />
                <span className="hidden xl:inline">Color</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleCine}
              title="Modo Cinematográfico (tecla C)"
              className="rounded-full border border-white/12 bg-[#0b0d13]/85 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-white/80 backdrop-blur-md transition hover:border-white/35 hover:text-white sm:px-3 sm:text-[11px] sm:tracking-[0.12em]"
            >
              <span className="sm:hidden">Cine</span>
              <span className="hidden sm:inline">Modo Cine</span>
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              className={`rounded-full border px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] backdrop-blur-md transition sm:px-3 sm:text-[11px] sm:tracking-[0.12em] ${
                soundEnabled
                  ? 'border-[var(--acc)] bg-[var(--acc)]/15 text-[var(--acc)]'
                  : 'border-white/12 bg-[#0b0d13]/85 text-white/70 hover:text-white'
              }`}
            >
              <span className="sm:hidden">{soundEnabled ? 'ON' : 'OFF'}</span>
              <span className="hidden sm:inline">{soundEnabled ? 'Audio ON' : 'Audio OFF'}</span>
            </button>
          </div>
        </header>
      ) : (
        <div className="pointer-events-none absolute inset-x-2.5 top-[max(0.75rem,env(safe-area-inset-top))] z-30 flex justify-center sm:inset-x-4 sm:top-4">
          <div className="pointer-events-auto flex max-w-full flex-col items-center gap-1.5 rounded-2xl border border-white/12 bg-[#090b10]/82 px-2.5 py-2 shadow-2xl backdrop-blur-xl sm:inline-flex sm:flex-row sm:flex-wrap sm:justify-center sm:rounded-full sm:py-1.5">
            {/* Modelos en Modo Cine */}
            <div className="no-scrollbar flex max-w-full items-center gap-0.5 overflow-x-auto sm:gap-1">
              {ANIM_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleSelectAnimMode(m.id)}
                  className={`whitespace-nowrap rounded-full px-2 py-1 font-mono text-[9.5px] uppercase tracking-[0.08em] transition sm:px-2.5 sm:text-[10px] sm:tracking-[0.1em] ${
                    animMode === m.id ? 'bg-[var(--acc)] font-bold text-black' : 'text-white/65 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <span className="hidden h-3.5 w-px bg-white/12 sm:block" />

            {/* 4 Vistas (en 3D) + Color + Salir */}
            <div className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto">
              {!isWavesMode &&
                CAM_OPTS.map((cam) => (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => handleSelectCamera(cam.id)}
                    className={`whitespace-nowrap rounded-full px-2 py-1 font-mono text-[9.5px] uppercase tracking-[0.08em] transition sm:px-2.5 sm:text-[10px] sm:tracking-[0.1em] ${
                      cameraMode === cam.id ? 'bg-[#ecebe6] font-bold text-black' : 'text-white/60 hover:text-white'
                    }`}
                  >
                    <span className="sm:hidden">
                      {cam.code}·{cam.short}
                    </span>
                    <span className="hidden sm:inline">
                      {cam.code} · {cam.label}
                    </span>
                  </button>
                ))}

              {!isWavesMode && <span className="mx-0.5 h-3.5 w-px shrink-0 bg-white/12" />}

              {onCycleAccent && (
                <button
                  type="button"
                  onClick={onCycleAccent}
                  title="Cambiar color"
                  aria-label="Cambiar color"
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/12 bg-white/5 px-2 py-1 font-mono text-[9.5px] uppercase tracking-[0.08em] text-white/80 transition hover:border-[var(--acc)] hover:text-white sm:gap-1.5 sm:px-2.5 sm:text-[10px]"
                >
                  <span className="h-2 w-2 rounded-full" style={{ background: 'var(--acc)' }} />
                  <span className="hidden sm:inline">Color</span>
                </button>
              )}
              <button
                type="button"
                onClick={toggleCine}
                className="shrink-0 whitespace-nowrap rounded-full border border-white/18 bg-white/10 px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.1em] text-white transition hover:border-white/45 sm:px-3 sm:text-[10px] sm:tracking-[0.12em]"
              >
                <span className="sm:hidden">Salir</span>
                <span className="hidden sm:inline">Salir (C)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dock inferior interactivo y colapsable */}
      {!cineMode && (
        <div className="pointer-events-none absolute bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-0 right-0 z-20 flex justify-center px-2.5 sm:bottom-4 sm:px-6">
          <div className="pointer-events-auto max-h-[46dvh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-white/10 bg-[#080a0f]/88 p-2.5 shadow-2xl backdrop-blur-xl sm:max-h-none sm:overflow-visible sm:p-3.5">
            {/* Cabecera del dock: Pestañas + 4 Vistas + Colapsar */}
            <div
              className={`flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between ${
                dockOpen ? 'mb-2.5 border-b border-white/10 pb-2 sm:mb-3 sm:pb-2.5' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {[
                    { id: 'beat', label: 'Beat Maker' },
                    { id: 'source', label: 'Audio & Pista' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setTab(t.id);
                        if (!dockOpen) setDockOpen(true);
                      }}
                      className={`whitespace-nowrap rounded-full px-3 py-1 font-mono text-[10.5px] uppercase tracking-[0.1em] transition sm:px-3.5 sm:text-[11px] sm:tracking-[0.12em] ${
                        dockOpen && tab === t.id
                          ? 'bg-[#ecebe6] font-semibold text-black'
                          : 'bg-white/5 text-white/70 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setDockOpen((v) => !v)}
                  title={dockOpen ? 'Minimizar controles' : 'Expandir controles'}
                  className="rounded-full border border-white/12 bg-white/5 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-white/70 transition hover:border-white/30 hover:text-white sm:hidden"
                >
                  {dockOpen ? 'Ocultar' : 'Controles'}
                </button>
              </div>

              <div className="flex items-center gap-2">
                {isWavesMode ? (
                  <div className="flex items-center gap-2 rounded-full border border-white/10 bg-black/40 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-white/70">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: 'var(--acc)' }} />
                    <span>audioMotion · Escala Log · HiDPI</span>
                  </div>
                ) : (
                  /* 4 Vistas: 01 · Isométrica | 02 · Cenital | 03 · Rasante | 04 · Orbital */
                  <div className="no-scrollbar flex w-full items-center gap-1 overflow-x-auto rounded-full border border-white/10 bg-black/40 p-1 sm:w-auto">
                    {CAM_OPTS.map((cam) => (
                      <button
                        key={cam.id}
                        type="button"
                        onClick={() => handleSelectCamera(cam.id)}
                        className={`flex-1 whitespace-nowrap rounded-full px-2 py-1 font-mono text-[9.5px] uppercase tracking-[0.08em] transition sm:flex-none sm:px-2.5 sm:text-[10px] sm:tracking-[0.1em] ${
                          cameraMode === cam.id
                            ? 'bg-[var(--acc)] font-bold text-black'
                            : 'text-white/65 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <span className="sm:hidden">
                          {cam.code} · {cam.short}
                        </span>
                        <span className="hidden sm:inline">
                          {cam.code} · {cam.label}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setDockOpen((v) => !v)}
                  title={dockOpen ? 'Minimizar controles' : 'Expandir controles'}
                  className="hidden rounded-full border border-white/12 bg-white/5 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-white/70 transition hover:border-white/30 hover:text-white sm:inline-flex"
                >
                  {dockOpen ? 'Ocultar' : 'Controles'}
                </button>
              </div>
            </div>

            {/* TAB 1: BEAT MAKER 3x16 */}
            {dockOpen && tab === 'beat' && (
              <div className="space-y-2.5 sm:space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="no-scrollbar flex max-w-full items-center gap-1.5 overflow-x-auto sm:flex-wrap sm:gap-2">
                    <button
                      type="button"
                      onClick={() => setBeatPlaying((v) => !v)}
                      className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.1em] transition sm:px-4 sm:text-[11px] sm:tracking-[0.12em] ${
                        beatPlaying
                          ? 'bg-[var(--acc)] text-black'
                          : 'bg-white/12 text-white hover:bg-white/20'
                      }`}
                    >
                      <span className="sm:hidden">{beatPlaying ? '■ Pausar' : '▶ Beat'}</span>
                      <span className="hidden sm:inline">{beatPlaying ? '■ Pausar Beat' : '▶ Reproducir Beat'}</span>
                    </button>

                    {Object.entries(BEAT_PRESETS).map(([key, preset]) => {
                      const isActive = activePreset === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => applyPreset(key)}
                          className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] transition sm:tracking-[0.1em] ${
                            isActive
                              ? 'border-[var(--acc)] bg-[var(--acc)]/15 font-semibold text-[var(--acc)]'
                              : 'border-white/12 bg-white/5 text-white/75 hover:border-white/30 hover:text-white'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => {
                        setActivePreset('');
                        setBeatGrid(emptyGrid());
                      }}
                      className="shrink-0 whitespace-nowrap rounded-full border border-white/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-white/50 hover:text-white sm:tracking-[0.1em]"
                    >
                      Limpiar
                    </button>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={cycleSwing}
                      title="Cambiar swing MPC del groove"
                      className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] transition ${
                        beatSwing > 0
                          ? 'border-white/25 bg-white/10 text-white/90 hover:border-[var(--acc)]'
                          : 'border-white/10 bg-white/[0.03] text-white/50 hover:text-white'
                      }`}
                    >
                      Swing {Math.round(50 + beatSwing * 25)}%
                    </button>

                    <label className="flex items-center gap-2 font-mono text-[10.5px] text-white/75 sm:text-[11px]">
                      <span className="w-14">{beatBpm} BPM</span>
                      <input
                        type="range"
                        min={70}
                        max={175}
                        value={beatBpm}
                        onChange={(e) => setBeatBpm(Number(e.target.value))}
                        className="h-1.5 w-20 accent-[var(--acc)] sm:w-24"
                      />
                    </label>
                  </div>
                </div>

                <div className="flex items-center justify-between font-mono text-[9.5px] text-white/40 sm:hidden">
                  <span>Tocá los pasos para armar tu ritmo</span>
                  <span>← deslizá 16 pasos →</span>
                </div>

                <div className="space-y-1.5 overflow-x-auto pb-1">
                  {beatGrid.map((row, rIdx) => (
                    <div key={ROW_LABELS[rIdx].name} className="flex min-w-[460px] items-center gap-1.5 sm:min-w-[540px] sm:gap-2">
                      <div className="w-14 shrink-0 font-mono text-[10px] text-white/70 sm:w-24">
                        <span className="font-semibold text-white">{ROW_LABELS[rIdx].name}</span>{' '}
                        <span className="hidden text-white/40 sm:inline">· {ROW_LABELS[rIdx].band}</span>
                      </div>
                      <div className="grid flex-1 grid-cols-16 gap-1">
                        {row.map((val, cIdx) => {
                          const isCurrent = beatStep === cIdx;
                          const beatGroup = cIdx % 4 === 0;
                          const isAccent = val === 2;
                          return (
                            <button
                              key={cIdx}
                              type="button"
                              onClick={(e) => toggleCell(rIdx, cIdx, e.shiftKey)}
                              onContextMenu={(e) => {
                                e.preventDefault();
                                toggleCell(rIdx, cIdx, true);
                              }}
                              title={
                                isAccent
                                  ? rIdx === 2
                                    ? 'Hi-Hat abierto (click derecho para alternar)'
                                    : 'Ghost note (click derecho para alternar)'
                                  : undefined
                              }
                              aria-label={`${ROW_LABELS[rIdx].name} paso ${cIdx + 1}`}
                              className={`relative h-7 rounded transition sm:h-6 ${
                                val === 1
                                  ? isCurrent
                                    ? 'bg-white shadow-[0_0_12px_rgba(255,255,255,0.75)]'
                                    : 'bg-[var(--acc)]/85 hover:bg-[var(--acc)]'
                                  : isAccent
                                    ? isCurrent
                                      ? 'border border-white bg-white/80 shadow-[0_0_10px_rgba(255,255,255,0.6)]'
                                      : 'border border-[var(--acc)]/75 bg-[var(--acc)]/30 hover:bg-[var(--acc)]/45'
                                    : isCurrent
                                      ? 'border border-white/45 bg-white/15'
                                      : beatGroup
                                        ? 'bg-white/10 hover:bg-white/18'
                                        : 'bg-white/[0.04] hover:bg-white/12'
                              }`}
                            >
                              {isAccent && (
                                <span
                                  className="pointer-events-none absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
                                  style={{ background: isCurrent ? '#000' : 'var(--acc)' }}
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 2: AUDIO DE PESTAÑA/PC, PISTA LOCAL Y MICRÓFONO */}
            {dockOpen && tab === 'source' && (
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {canCaptureSystem && (
                    <button
                      type="button"
                      onClick={handleToggleSystemAudio}
                      title="Capturar música de otra pestaña (YouTube, Spotify Web) o del sistema en PC"
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.1em] transition sm:px-4 sm:text-[11px] sm:tracking-[0.12em] ${
                        rigState.sysActive
                          ? 'border-[var(--acc)] bg-[var(--acc)] font-bold text-black'
                          : 'border-[var(--acc)]/45 bg-[var(--acc)]/10 text-[var(--acc)] hover:bg-[var(--acc)]/20'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${rigState.sysActive ? 'animate-pulse bg-black' : ''}`}
                        style={rigState.sysActive ? undefined : { background: 'var(--acc)' }}
                      />
                      <span>{rigState.sysActive ? 'Detener Captura' : 'Pestaña / PC'}</span>
                    </button>
                  )}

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
                    className="rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.1em] text-white hover:border-white/40 hover:bg-white/15 sm:px-4 sm:text-[11px] sm:tracking-[0.12em]"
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
                      className="rounded-full bg-[var(--acc)] px-3.5 py-1.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.1em] text-black sm:text-[11px] sm:tracking-[0.12em]"
                    >
                      {rigState.trackPlaying ? '■ Pausar' : '▶ Reproducir'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleToggleMic}
                    className={`rounded-full border px-3.5 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.1em] transition sm:px-4 sm:text-[11px] sm:tracking-[0.12em] ${
                      rigState.micActive
                        ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                        : 'border-white/15 bg-white/5 text-white/75 hover:border-white/35 hover:text-white'
                    }`}
                  >
                    {rigState.micActive ? '● Mic Activo' : 'Usar Micrófono'}
                  </button>
                </div>

                {rigState.sysActive ? (
                  <div className="flex min-w-0 items-center gap-2 font-mono text-[10.5px] text-white/80 sm:max-w-md sm:text-[11px]">
                    <span className="h-2 w-2 shrink-0 animate-pulse rounded-full" style={{ background: 'var(--acc)' }} />
                    <span className="truncate">
                      Escuchando: <b className="text-white">{rigState.sysLabel}</b>
                    </span>
                  </div>
                ) : rigState.trackName ? (
                  <div className="flex flex-1 items-center gap-2.5 sm:max-w-md sm:gap-3">
                    <span className="max-w-[110px] truncate font-mono text-[10.5px] text-white/80 sm:max-w-[140px] sm:text-[11px]">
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
                    <span className="shrink-0 font-mono text-[10px] text-white/60">
                      {fmtTime(trackPos.currentTime)} / {fmtTime(trackPos.duration)}
                    </span>
                  </div>
                ) : (
                  <div className="font-mono text-[10.5px] leading-relaxed text-white/50 sm:text-[11px]">
                    {canCaptureSystem
                      ? 'Elegí una pestaña (YouTube, Spotify Web) o pantalla con "Compartir audio", cargá un MP3/WAV o usá el micrófono.'
                      : 'Tocá las ondas para generar pulsos, cargá un MP3/WAV o usá el micrófono.'}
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
