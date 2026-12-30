import { useCallback, useEffect, useRef, useState } from 'react';
import { audioRig } from '../audio/audioRig';
import { AudioMotionDsp } from '../audio/audioMotionDsp';
import { safeLocalGet, safeLocalSet } from '../lib/safeStorage';

const CAM_OPTS = [
  { id: 'isometric', code: '01', label: 'Isométrica', short: 'Iso' },
  { id: 'zenith', code: '02', label: 'Cenital', short: 'Cen' },
  { id: 'low', code: '03', label: 'Rasante', short: 'Ras' },
  { id: 'orbital', code: '04', label: 'Orbital', short: 'Orb' },
  { id: 'dynamic', code: '05', label: 'Dinámica', short: 'Din' },
];

const ANIM_MODES = [
  { id: 'chladni', label: 'Chladni' },
  { id: 'automata', label: 'Autómata' },
  { id: 'lissajous', label: 'Lissajous' },
  { id: 'interference', label: 'Moiré' },
];

const BEAT_MODES = [
  [3, 2],
  [5, 3],
  [4, 2],
  [6, 4],
  [5, 4],
  [7, 3],
];

// Valores de grilla: 0 = silencio | 1 = golpe principal | 2 = ghost / open hat / trap roll / acento perc
const BEAT_PRESETS = {
  boombap: {
    label: 'Boom Bap',
    kit: 'boombap',
    bpm: 92,
    swing: 0.28, // ~57% MPC swing clásico de los 90s
    tightKick: false,
    grid: [
      [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 2, 0], // Bombo
      [0, 0, 0, 0, 1, 0, 0, 2, 0, 2, 0, 0, 1, 0, 0, 2], // Tambor (+ ghosts)
      [1, 0, 1, 2, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 2, 1], // Hi-Hat (2 = abierto)
      [0, 0, 2, 0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 1, 0, 0], // Perc (1 = rimshot, 2 = shaker)
    ],
    bass: [38, 0, 0, 0, 0, 0, 0, 41, 0, 0, 43, 0, 0, 0, 45, 0], // Dm9 groove
  },
  trap: {
    label: 'Trap 808',
    kit: 'trap',
    bpm: 140,
    swing: 0,
    tightKick: false,
    hatRolls: true, // val 2 en Hi-Hat dispara roll rápido de 32nd-notes
    grid: [
      [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 2],
      [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      [1, 0, 1, 1, 1, 0, 2, 0, 1, 0, 1, 1, 1, 2, 1, 2],
      [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 2, 0, 0, 0, 0],
    ],
    bass: [33, 0, 0, 0, 0, 0, 33, 0, 0, 0, 36, 0, 0, 0, 35, 0], // Am 808 sub
  },
  house: {
    label: 'Tech House',
    kit: 'house',
    bpm: 125,
    swing: 0.14, // 4-on-the-floor con open hats bombeando a contratiempo
    tightKick: true,
    grid: [
      [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 2],
      [0, 0, 2, 0, 0, 0, 2, 1, 0, 0, 2, 0, 0, 0, 2, 1],
      [0, 0, 0, 1, 0, 0, 0, 0, 0, 2, 0, 1, 0, 0, 1, 0],
    ],
    bass: [36, 0, 36, 0, 0, 36, 0, 39, 0, 0, 41, 0, 0, 39, 0, 43], // Cm club rolling bass
  },
  funk: {
    label: 'Funk Break',
    kit: 'funk',
    bpm: 104,
    swing: 0.18, // Breakbeat clásico estilo Clyde Stubblefield / James Brown
    tightKick: true,
    grid: [
      [1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0],
      [0, 0, 0, 0, 1, 0, 0, 2, 0, 2, 0, 2, 1, 0, 0, 2],
      [1, 1, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 2, 1, 1],
      [0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 0, 2, 0],
    ],
    bass: [40, 0, 40, 0, 0, 0, 43, 0, 0, 45, 47, 0, 0, 43, 45, 0], // Em funk pocket
  },
  dnb: {
    label: 'DnB Liquid',
    kit: 'dnb',
    bpm: 172,
    swing: 0, // 2-step Drum & Bass con ghosts rápidos y Reese sub
    tightKick: true,
    grid: [
      [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 1, 0, 0, 2, 0, 2, 0, 0, 1, 0, 0, 2],
      [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 2, 0],
      [2, 0, 0, 1, 0, 2, 0, 0, 2, 0, 0, 1, 0, 2, 0, 1],
    ],
    bass: [33, 0, 0, 0, 0, 0, 0, 0, 0, 0, 36, 0, 0, 0, 38, 0], // Am liquid Reese
  },
  rock: {
    label: 'Stoner Rock',
    kit: 'rock',
    bpm: 112,
    swing: 0.08, // Inspirado en Bonham / When the Levee Breaks
    tightKick: false,
    grid: [
      [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 0],
      [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 2],
      [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 2, 0],
      [2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1], // 2 = crash, 1 = floor tom
    ],
    bass: [40, 0, 0, 0, 0, 0, 43, 40, 0, 0, 38, 40, 0, 0, 43, 45], // Em rock riff
  },
};

const REACTIVITY_PRESETS = [
  { id: 'balanced', label: 'Equilibrada', short: 'Eq', value: 0.72 },
  { id: 'subtle', label: 'Sutil', short: 'Sut', value: 0.45 },
  { id: 'dynamic', label: 'Dinámica', short: 'Din', value: 1.0 },
];

const ATMO_OPTS = [
  { id: 'fluid', label: 'Fluido', short: 'Flu', desc: 'tinta líquida iridiscente' },
  { id: 'aurora', label: 'Aurora', short: 'Aur', desc: 'cortinas boreales' },
  { id: 'nebula', label: 'Nebulosa', short: 'Neb', desc: 'nubes cósmicas' },
  { id: 'void', label: 'Obsidiana', short: 'Obs', desc: 'tinta oscura minimalista' },
];

const SWING_STEPS = [0, 0.14, 0.28, 0.42];

const ROW_LABELS = [
  { name: 'Bombo', band: 'Graves' },
  { name: 'Tambor', band: 'Medios' },
  { name: 'Hi-Hat', band: 'Agudos' },
  { name: 'Perc', band: 'Clap/Rim' },
];

const cloneGrid = (grid) => grid.map((row) => [...row]);
const emptyGrid = () => Array.from({ length: 4 }, () => Array(16).fill(0));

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
  const dragDepthRef = useRef(0);

  const [rigState, setRigState] = useState(() => audioRig.getState());
  const canCaptureSystem = audioRig.supportsSystemAudio();
  const [cameraMode, setCameraMode] = useState('isometric');
  const [animMode, setAnimMode] = useState('chladni');
  const [reactIdx, setReactIdx] = useState(0);
  const [atmoIdx, setAtmoIdx] = useState(() => {
    const saved = safeLocalGet('jm-lab-atmo-v2', 'fluid');
    const found = ATMO_OPTS.findIndex((a) => a.id === saved);
    return found >= 0 ? found : 0;
  });
  const [cineMode, setCineMode] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [tab, setTab] = useState('beat'); // 'beat' | 'source'
  const [dragOver, setDragOver] = useState(false);
  const [webglFallback, setWebglFallback] = useState(false);

  // Beat Maker 4x16 con reloj Web Audio preciso, kits por género, fills de 4 compases y bajo 808/synth
  const [beatPlaying, setBeatPlaying] = useState(false);
  const [bassEnabled, setBassEnabled] = useState(true);
  const [activePreset, setActivePreset] = useState('boombap');
  const [beatBpm, setBeatBpm] = useState(BEAT_PRESETS.boombap.bpm);
  const [beatSwing, setBeatSwing] = useState(BEAT_PRESETS.boombap.swing);
  const [beatGrid, setBeatGrid] = useState(() => cloneGrid(BEAT_PRESETS.boombap.grid));
  const [beatStep, setBeatStep] = useState(-1);
  const beatGridRef = useRef(beatGrid);
  const beatBpmRef = useRef(beatBpm);
  const beatSwingRef = useRef(beatSwing);
  const activePresetRef = useRef(activePreset);
  const bassEnabledRef = useRef(bassEnabled);
  beatGridRef.current = beatGrid;
  beatBpmRef.current = beatBpm;
  beatSwingRef.current = beatSwing;
  activePresetRef.current = activePreset;
  bassEnabledRef.current = bassEnabled;

  // Progreso de pista local
  const [trackPos, setTrackPos] = useState({ currentTime: 0, duration: 0 });

  useEffect(() => audioRig.subscribe(setRigState), []);

  const reactivity = REACTIVITY_PRESETS[reactIdx] || REACTIVITY_PRESETS[0];
  const atmosphere = ATMO_OPTS[atmoIdx] || ATMO_OPTS[0];

  useEffect(() => {
    sceneRef.current?.setAccent(accentHex);
  }, [accentHex]);

  useEffect(() => {
    sceneRef.current?.setReactivity(reactivity.value);
  }, [reactivity.value]);

  useEffect(() => {
    sceneRef.current?.setAtmosphere(atmosphere.id);
    safeLocalSet('jm-lab-atmo-v2', atmosphere.id);
  }, [atmosphere.id]);

  const cycleReactivity = useCallback(() => {
    const next = (reactIdx + 1) % REACTIVITY_PRESETS.length;
    setReactIdx(next);
    onToast?.(`reactividad 3D: ${REACTIVITY_PRESETS[next].label}`);
  }, [onToast, reactIdx]);

  const cycleAtmosphere = useCallback(() => {
    const next = (atmoIdx + 1) % ATMO_OPTS.length;
    setAtmoIdx(next);
    const chosen = ATMO_OPTS[next];
    onToast?.(`atmósfera: ${chosen.label} · ${chosen.desc}`);
  }, [atmoIdx, onToast]);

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

    import('../three/CymaticAudioScene')
      .then(({ CymaticAudioScene }) => {
        if (cancelled || !mountRef.current) return;

        let scene;
        try {
          scene = new CymaticAudioScene({
            container: mount,
            accentHex,
            reducedMotion: reduced,
            cameraMode: 'isometric',
            animMode: 'chladni',
            atmosphere: (ATMO_OPTS[atmoIdx] || ATMO_OPTS[0]).id,
          });
        } catch {
          setWebglFallback(true);
          return;
        }

        scene.setReactivity(REACTIVITY_PRESETS[reactIdx]?.value ?? 0.72);
        scene.setTelemetryGetter((now) => dsp.sample(now));
        scene.setWaveGetter(() => audioRig.wave());
        scene.setAudioClockGetter(() => {
          const ctx = audioRig.getAudioContext();
          if (!ctx) return null;
          return {
            now: ctx.currentTime,
            outputLatency: Math.min(0.06, Math.max(0, Number(ctx.outputLatency) || 0)),
          };
        });
        sceneRef.current = scene;

        if (typeof ResizeObserver !== 'undefined') {
          ro = new ResizeObserver(() => scene.resize());
          ro.observe(mount);
        }
      })
      .catch(() => {
        if (!cancelled) setWebglFallback(true);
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

  // Motor del Beat Maker 4x16 con lookahead Web Audio (precisión de muestra), fills cada 4 compases y bajo
  useEffect(() => {
    if (!beatPlaying) {
      setBeatStep(-1);
      return undefined;
    }
    if (!audioRig.enabled) audioRig.setEnabled(true);
    if (audioRig.sysActive) audioRig.stopSystemAudio();
    audioRig.ensure();
    audioRig.ensureSamples();

    const ctx = audioRig.getAudioContext();
    if (!ctx) return undefined;

    let stepIdx = 0;
    let nextNoteTime = ctx.currentTime + 0.035;
    let cancelled = false;
    const uiTimers = new Set();

    const scheduleStep = (stepNumber, noteTime, stepDurSec) => {
      const g = beatGridRef.current;
      const activeMeta = BEAT_PRESETS[activePresetRef.current] || null;
      const kit = activeMeta?.kit || 'boombap';
      const tightKick = Boolean(activeMeta?.tightKick);
      const hatRolls = Boolean(activeMeta?.hatRolls);

      const s = stepNumber % 16;
      const barInPhrase = Math.floor(stepNumber / 16) % 4;
      const isTurnaround = Boolean(activeMeta) && barInPhrase === 3 && s >= 12;

      const kickVal = g[0]?.[s] || 0;
      const snareVal = g[1]?.[s] || 0;
      const hatVal = g[2]?.[s] || 0;
      const percVal = g[3]?.[s] || 0;
      const bassMidi = bassEnabledRef.current && activeMeta ? activeMeta.bass?.[s] || 0 : 0;

      // Micro-humanización muy sutil en hats y ghosts para groove natural
      const humanVel = 0.94 + Math.random() * 0.12;
      const ghostOffset = (Math.random() - 0.5) * 0.005;

      // Crash ligero al abrir el ciclo de 4 compases (en compás 1, paso 0)
      if (stepNumber > 0 && barInPhrase === 0 && s === 0) {
        audioRig.playCrash(kit === 'rock' ? 0.24 : 0.13, noteTime);
      }

      const didFillKick = !kickVal && isTurnaround && s === 14 && (kit === 'house' || kit === 'rock');
      const didFillSnare = !snareVal && isTurnaround && s === 15 && kit !== 'trap';
      const didFillPerc = !percVal && isTurnaround && s === 13 && (kit === 'boombap' || kit === 'funk');

      if (kickVal) {
        const isGhost = kickVal === 2;
        const vel = isGhost ? 0.56 : s === 0 ? 0.98 : 0.9;
        audioRig.playKick(vel, tightKick, noteTime, kit);
      } else if (didFillKick) {
        // Fill sutil de doble bombo antes de volver al compás 1
        audioRig.playKick(0.62, tightKick, noteTime, kit);
      }

      if (snareVal) {
        const isGhost = snareVal === 2;
        const vel = (isGhost ? 0.3 : 0.8) * humanVel;
        audioRig.playSnare(vel, false, isGhost, isGhost ? noteTime + ghostOffset : noteTime, kit);
      } else if (didFillSnare) {
        // Ghost pickup clásico al cierre del 4° compás
        audioRig.playSnare(0.36, false, true, noteTime + ghostOffset, kit);
      }

      if (hatVal) {
        if (hatVal === 2 && hatRolls) {
          // Trap 32nd-note hi-hat roll (3 golpes en cascada creciente dentro del mismo paso)
          const sub = stepDurSec / 3;
          audioRig.playHiHat(0.14 * humanVel, false, noteTime, kit);
          audioRig.playHiHat(0.2 * humanVel, false, noteTime + sub, kit);
          audioRig.playHiHat(0.26 * humanVel, false, noteTime + sub * 2, kit);
        } else {
          const isOpen = hatVal === 2;
          const accentVel = (isOpen ? 0.27 : s % 4 === 0 ? 0.25 : s % 2 === 0 ? 0.18 : 0.11) * humanVel;
          audioRig.playHiHat(accentVel, isOpen, noteTime, kit);
        }
      }

      if (percVal) {
        const isAccent = percVal === 2;
        audioRig.playPerc((isAccent ? 0.42 : 0.56) * humanVel, isAccent, noteTime, kit);
      } else if (didFillPerc) {
        // Rimshot sutil de variación en el 4° compás
        audioRig.playPerc(0.34, false, noteTime + ghostOffset, kit);
      }

      if (bassMidi) {
        const bassDur = kit === 'trap' || kit === 'dnb' ? stepDurSec * 3.6 : stepDurSec * 2.1;
        audioRig.playBassNote(bassMidi, bassDur, kit === 'trap' ? 0.64 : 0.54, noteTime, kit);
      }

      // Sincroniza el paso visual y los pulsos 3D directo sobre el reloj WebGL/Web Audio (latencia 0 ms)
      const scene = sceneRef.current;
      const fireStepUi = () => {
        if (!cancelled) setBeatStep(s);
      };

      if (scene) {
        let ledBound = false;
        if (kickVal || didFillKick) {
          const isGhost = kickVal === 2 || didFillKick;
          const mode = BEAT_MODES[stepNumber % BEAT_MODES.length];
          scene.schedulePulse(noteTime, isGhost ? 0.56 : 1.0, isGhost ? null : mode, [0, 0], 'kick', fireStepUi);
          ledBound = true;
        }
        if (snareVal === 1 || percVal === 1 || didFillSnare || didFillPerc) {
          const mode = BEAT_MODES[(stepNumber + 2) % BEAT_MODES.length];
          const str = snareVal === 1 ? 0.78 : percVal === 1 ? 0.52 : 0.36;
          scene.schedulePulse(
            noteTime,
            str,
            kickVal ? null : mode,
            [Math.sin(s) * 1.8, Math.cos(s) * 1.8],
            'snare',
            ledBound ? null : fireStepUi
          );
          ledBound = true;
        }
        if (hatVal === 2 && hatRolls) {
          const sub = stepDurSec / 3;
          scene.schedulePulse(noteTime, 0.42, null, [0, 0], 'hat', ledBound ? null : fireStepUi);
          scene.schedulePulse(noteTime + sub, 0.56, null, [0, 0], 'hat', null);
          scene.schedulePulse(noteTime + sub * 2, 0.72, null, [0, 0], 'hat', null);
          ledBound = true;
        } else if (hatVal || percVal === 2) {
          const isOpen = hatVal === 2 || percVal === 2;
          scene.schedulePulse(noteTime, isOpen ? 0.68 : 0.38, null, [0, 0], 'hat', ledBound ? null : fireStepUi);
          ledBound = true;
        }
        if (!ledBound) {
          scene.schedulePulse(noteTime, 0, null, [0, 0], null, fireStepUi);
        }
      } else {
        // Fallback si el canvas WebGL no está disponible (modo ligero)
        const outLat = Math.min(0.06, Math.max(0, Number(ctx.outputLatency) || 0));
        const delayMs = Math.max(0, (noteTime + outLat - ctx.currentTime) * 1000);
        const tId = setTimeout(() => {
          uiTimers.delete(tId);
          fireStepUi();
        }, delayMs);
        uiTimers.add(tId);
      }
    };

    const LOOKAHEAD_SEC = 0.085;
    const schedulerId = setInterval(() => {
      if (cancelled) return;
      // Si la pestaña estuvo suspendida, realinea sin disparar una ráfaga atrasada
      if (nextNoteTime < ctx.currentTime - 0.15) {
        nextNoteTime = ctx.currentTime + 0.02;
      }
      while (nextNoteTime < ctx.currentTime + LOOKAHEAD_SEC) {
        const bpm = beatBpmRef.current;
        const swing = beatSwingRef.current;
        const baseStepSec = (60 / bpm) * 0.25;
        const s = stepIdx % 16;
        const stepDurSec =
          s % 2 === 0 ? baseStepSec * (1 + swing * 0.5) : baseStepSec * (1 - swing * 0.5);
        scheduleStep(stepIdx, nextNoteTime, stepDurSec);
        nextNoteTime += stepDurSec;
        stepIdx += 1;
      }
    }, 20);

    return () => {
      cancelled = true;
      clearInterval(schedulerId);
      sceneRef.current?.clearScheduledPulses?.();
      uiTimers.forEach((id) => clearTimeout(id));
      uiTimers.clear();
    };
  }, [beatPlaying]);

  const handleSelectCamera = useCallback((camId) => {
    setCameraMode(camId);
    sceneRef.current?.setCameraMode(camId);
  }, []);

  const handleSelectAnimMode = useCallback((modeId) => {
    setAnimMode(modeId);
    sceneRef.current?.setAnimMode(modeId);
    sceneRef.current?.triggerPulse(0.65, null, [0, 0], 'kick');
  }, []);

  const toggleCine = useCallback(() => {
    const next = !cineMode;
    setCineMode(next);
    sceneRef.current?.setCinematicMode(next);
  }, [cineMode]);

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
      if (k === 'a') {
        cycleAtmosphere();
        return;
      }
      if (k === '1' || k === '2' || k === '3' || k === '4' || k === '5') {
        const idx = Number(k) - 1;
        if (CAM_OPTS[idx]) handleSelectCamera(CAM_OPTS[idx].id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cineMode, cycleAtmosphere, handleSelectCamera, onBackToStudio, toggleCine]);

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

  const toggleBeatPlay = () => {
    if (!beatPlaying) {
      // Desbloquea AudioContext de forma síncrona dentro del gesto del usuario (esencial en iOS Safari)
      if (!audioRig.enabled) audioRig.setEnabled(true);
      audioRig.ensure();
    }
    setBeatPlaying((v) => !v);
  };

  const applyPreset = (key) => {
    const preset = BEAT_PRESETS[key];
    if (!preset) return;
    if (!audioRig.enabled) audioRig.setEnabled(true);
    audioRig.ensure();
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

  return (
    <section
      aria-label="Audio Lab 3D — Física, Ondas y Sistemas"
      onDragEnter={(e) => {
        e.preventDefault();
        dragDepthRef.current += 1;
        setDragOver(true);
      }}
      onDragOver={(e) => {
        e.preventDefault();
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
        if (dragDepthRef.current === 0) setDragOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        dragDepthRef.current = 0;
        setDragOver(false);
        const file = e.dataTransfer?.files?.[0];
        if (file) handleFile(file);
      }}
      className="relative h-dvh w-full overflow-hidden bg-[#06070a] text-[#ecebe6] select-none"
    >
      {/* Canvas 3D (touch-none habilita orbitar y pinch-to-zoom sin arrastrar la pantalla) */}
      <div
        ref={mountRef}
        className="absolute inset-0 h-full w-full touch-none cursor-grab active:cursor-grabbing"
      />

      {webglFallback && (
        <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center bg-[radial-gradient(circle_at_50%_40%,rgba(var(--acc-rgb),0.12),#06070a_65%)] px-6 text-center">
          <div className="max-w-md rounded-2xl border border-white/12 bg-[#0b0d13]/90 px-6 py-5 backdrop-blur-md">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.14em]" style={{ color: 'var(--acc)' }}>
              ● audio lab · modo audio
            </span>
            <p className="mt-2 font-display text-lg font-bold text-[#ecebe6]">
              WebGL no disponible en este dispositivo
            </p>
            <p className="mt-1 text-xs leading-relaxed text-white/65">
              El Beat Maker y la reproducción de pistas siguen funcionando desde los controles inferiores.
            </p>
          </div>
        </div>
      )}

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

      {/* HUD Superior centrado con grilla simétrica 1fr-auto-1fr en escritorio */}
      {!cineMode ? (
        <header className="pointer-events-none absolute left-0 right-0 top-0 z-20 flex flex-wrap items-center justify-between gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6 sm:pt-4 lg:grid lg:grid-cols-[1fr_auto_1fr]">
          <div className="pointer-events-auto order-1 flex items-center gap-1.5 sm:gap-2 lg:order-none lg:justify-self-start">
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

          {/* 4 Modos Experimentales exactamente centrados en el eje 50% */}
          <div className="pointer-events-none order-3 flex w-full justify-center lg:order-none lg:w-auto lg:justify-self-center">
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

          {/* Atmósfera · Reactividad · Color · Modo Cine · Audio */}
          <div className="pointer-events-auto order-2 flex items-center gap-1.5 lg:order-none lg:justify-self-end">
            <button
              type="button"
              onClick={cycleAtmosphere}
              title={`Cambiar atmósfera 3D (tecla A) · actual: ${atmosphere.label}`}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-white/14 bg-[#0b0d13]/85 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[#ecebe6] backdrop-blur-md transition hover:border-[var(--acc)] hover:text-[var(--acc)] xl:gap-1.5 xl:px-3 xl:text-[10.5px]"
            >
              <span style={{ color: 'var(--acc)' }}>✦</span>
              <span className="xl:hidden">{atmosphere.short}</span>
              <span className="hidden xl:inline">{atmosphere.label}</span>
            </button>

            <button
              type="button"
              onClick={cycleReactivity}
              title="Ajustar intensidad con la que la música mueve la figura 3D y las ondas"
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[var(--acc)]/45 bg-[var(--acc)]/10 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--acc)] backdrop-blur-md transition hover:bg-[var(--acc)]/20 xl:gap-1.5 xl:px-3 xl:text-[10.5px]"
            >
              <span className="xl:hidden">⚡ {reactivity.short}</span>
              <span className="hidden xl:inline">⚡ {reactivity.label}</span>
            </button>

            {onCycleAccent && (
              <button
                type="button"
                onClick={onCycleAccent}
                title="Cambiar acento quirúrgico"
                aria-label="Cambiar color"
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/12 bg-[#0b0d13]/85 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-white/80 backdrop-blur-md transition hover:border-[var(--acc)] xl:px-3 xl:text-[10.5px]"
              >
                <span className="h-2.5 w-2.5 rounded-full sm:h-2 sm:w-2" style={{ background: 'var(--acc)' }} />
                <span className="hidden 2xl:inline">Color</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleCine}
              title="Modo Cinematográfico (tecla C)"
              className="shrink-0 whitespace-nowrap rounded-full border border-white/12 bg-[#0b0d13]/85 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-white/80 backdrop-blur-md transition hover:border-white/35 hover:text-white xl:px-3 xl:text-[10.5px]"
            >
              <span className="xl:hidden">Cine</span>
              <span className="hidden xl:inline">Modo Cine</span>
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] backdrop-blur-md transition xl:px-3 xl:text-[10.5px] ${
                soundEnabled
                  ? 'border-[var(--acc)] bg-[var(--acc)]/15 text-[var(--acc)]'
                  : 'border-white/12 bg-[#0b0d13]/85 text-white/70 hover:text-white'
              }`}
            >
              <span className="xl:hidden">{soundEnabled ? 'ON' : 'OFF'}</span>
              <span className="hidden xl:inline">{soundEnabled ? 'Audio ON' : 'Audio OFF'}</span>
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

            {/* 5 Vistas + Color + Salir */}
            <div className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto">
              {CAM_OPTS.map((cam) => (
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

              <span className="mx-0.5 h-3.5 w-px shrink-0 bg-white/12" />

              <button
                type="button"
                onClick={cycleAtmosphere}
                title="Cambiar atmósfera (tecla A)"
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/14 bg-white/5 px-2 py-1 font-mono text-[9.5px] uppercase tracking-[0.08em] text-white/85 transition hover:border-[var(--acc)] hover:text-white sm:gap-1.5 sm:px-2.5 sm:text-[10px]"
              >
                <span style={{ color: 'var(--acc)' }}>✦</span>
                <span className="sm:hidden">{atmosphere.short}</span>
                <span className="hidden sm:inline">{atmosphere.label}</span>
              </button>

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
            {/* Cabecera del dock: Pestañas + 5 Vistas + Colapsar */}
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
                {/* 5 Vistas: 01 · Isométrica | 02 · Cenital | 03 · Rasante | 04 · Orbital | 05 · Dinámica */}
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

            {/* TAB 1: BEAT MAKER 4x16 */}
            {dockOpen && tab === 'beat' && (
              <div className="space-y-2 sm:space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="no-scrollbar flex max-w-full items-center gap-1.5 overflow-x-auto sm:flex-wrap sm:gap-1.5">
                    <button
                      type="button"
                      onClick={toggleBeatPlay}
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

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setBassEnabled((v) => !v)}
                      title="Activar o silenciar la línea de bajo 808 / synth sincronizada al ritmo"
                      className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] transition ${
                        bassEnabled
                          ? 'border-[var(--acc)]/60 bg-[var(--acc)]/12 text-[var(--acc)]'
                          : 'border-white/10 bg-white/[0.03] text-white/50 hover:text-white'
                      }`}
                    >
                      ♫ Bajo {bassEnabled ? 'ON' : 'OFF'}
                    </button>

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
                        max={180}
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
                                    ? BEAT_PRESETS[activePreset]?.hatRolls
                                      ? 'Hi-Hat Roll rápido (click derecho para alternar)'
                                      : 'Hi-Hat abierto (click derecho para alternar)'
                                    : rIdx === 3
                                      ? 'Percusión acento / shaker / crash (click derecho)'
                                      : 'Ghost note (click derecho para alternar)'
                                  : undefined
                              }
                              aria-label={`${ROW_LABELS[rIdx].name} paso ${cIdx + 1}`}
                              className={`relative h-6 rounded transition sm:h-[22px] ${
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
