// Motor de audio Web Audio API:
// - Síntesis física Karplus-Strong (guitarra con overdrive) y sintetizador analógico
// - Secuenciador / Drone generativo Sci-Fi (Cyber Pulse + Arpegiador armónico)
// - Reproductor de riffs en tiempo real conectado a eventos de cuerdas 3D
// - Entrada de micrófono en vivo (sin acople) y carga de archivos de audio locales
// - Telemetría FFT en tiempo real (graves, medios, agudos, RMS, frecuencia pico y nota musical)

import { HERO_CHORDS } from '../data/portfolioData';
import { RIFFS } from '../data/riffs';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
// Frecuencias base de referencia de las 6 cuerdas (0 = 1ra cuerda aguda 'e', 5 = 6ta cuerda grave 'E')
const OPEN_STRING_FREQS = [329.63, 246.94, 196.0, 146.83, 110.0, 82.41];

function freqToStringIndex(freq) {
  let bestIdx = 0;
  let bestDist = Infinity;
  const logF = Math.log2(Math.max(40, freq));
  for (let i = 0; i < OPEN_STRING_FREQS.length; i++) {
    const dist = Math.abs(logF - Math.log2(OPEN_STRING_FREQS[i]));
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }
  return bestIdx;
}

function freqToNoteLabel(freq) {
  if (!freq || freq < 28) return '—';
  const midi = Math.round(12 * Math.log2(freq / 440) + 69);
  if (midi < 12 || midi > 120) return '—';
  const name = NOTE_NAMES[((midi % 12) + 12) % 12];
  const oct = Math.floor(midi / 12) - 1;
  return `${name}${oct}`;
}

class AudioRigEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.drive = null;
    this.analyser = null; // Analizador maestro visual (incluye synth, guitarra, pista y mic sin feedback)
    this.timeData = null;
    this.freqData = null;
    this.bins48 = new Float32Array(48);

    this.enabled = false;
    this.mode = 'guitar'; // 'guitar' | 'synth'

    // Estado de fuentes extendidas Sci-Fi HUD
    this.droneActive = false;
    this.droneNodes = null;
    this.droneTimer = null;
    this.droneStep = 0;
    this.droneChordIdx = 0;

    this.riffPlayingId = null;
    this.riffTimer = null;

    this.micActive = false;
    this.micStream = null;
    this.micSource = null;
    this.micGain = null;

    this.trackEl = null;
    this.trackSource = null;
    this.trackGain = null;
    this.trackUrl = null;
    this.trackName = '';
    this.trackPlaying = false;

    this.listeners = new Set();
    this.stringListeners = new Set();
    this.chordListeners = new Set();

    this.telemetry = {
      bass: 0,
      lowMid: 0,
      highMid: 0,
      treble: 0,
      rms: 0,
      db: -60,
      peakFreq: 0,
      note: '—',
      bins: this.bins48,
    };
  }

  getState() {
    let activeSource = 'IDLE';
    if (this.micActive) activeSource = 'MIC LIVE';
    else if (this.trackPlaying) activeSource = 'AUDIO TRACK';
    else if (this.droneActive) activeSource = 'CYBER SYNTH';
    else if (this.riffPlayingId) activeSource = 'RIFF SEQ';
    else if (this.enabled) activeSource = this.mode === 'guitar' ? 'KARPLUS-6' : 'ANALOG SYNTH';

    return {
      enabled: this.enabled,
      mode: this.mode,
      droneActive: this.droneActive,
      riffPlayingId: this.riffPlayingId,
      micActive: this.micActive,
      trackName: this.trackName,
      trackPlaying: this.trackPlaying,
      activeSource,
    };
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  onStringTrigger(fn) {
    this.stringListeners.add(fn);
    return () => this.stringListeners.delete(fn);
  }

  onChordChange(fn) {
    this.chordListeners.add(fn);
    return () => this.chordListeners.delete(fn);
  }

  emit() {
    const st = this.getState();
    this.listeners.forEach((fn) => fn(st));
  }

  emitString(payload) {
    this.stringListeners.forEach((fn) => fn(payload));
  }

  emitChord(chordName, chordIdx) {
    this.chordListeners.forEach((fn) => fn({ chordName, chordIdx }));
  }

  makeCurve(amount = 14) {
    const n = 44100;
    const c = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      c[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
    }
    return c;
  }

  ensure() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    if (!this.ctx) {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.24;

      this.drive = this.ctx.createWaveShaper();
      this.drive.curve = this.makeCurve(14);
      this.drive.oversample = '2x';

      const cab = this.ctx.createBiquadFilter();
      cab.type = 'lowpass';
      cab.frequency.value = 4600;

      const comp = this.ctx.createDynamicsCompressor();
      const delay = this.ctx.createDelay(1);
      delay.delayTime.value = 0.25;
      const fb = this.ctx.createGain();
      fb.gain.value = 0.22;
      const wet = this.ctx.createGain();
      wet.gain.value = 0.2;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.8;
      this.timeData = new Uint8Array(this.analyser.fftSize);
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

      this.master.connect(this.drive);
      this.drive.connect(cab);
      cab.connect(comp);
      cab.connect(delay);
      delay.connect(fb);
      fb.connect(delay);
      delay.connect(wet);
      wet.connect(comp);

      // comp alimenta tanto la salida de parlantes como el analizador visual
      comp.connect(this.analyser);
      comp.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return true;
  }

  midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  pluck(freq, dur = 1.6, vel = 0.85, meta = null) {
    if (!this.ensure()) return;
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * dur);
    const buf = this.ctx.createBuffer(1, len, sr);
    const out = buf.getChannelData(0);
    const N = Math.max(2, Math.round(sr / freq));
    const ring = new Float32Array(N);

    let prev = 0;
    for (let i = 0; i < N; i++) {
      const w = Math.random() * 2 - 1;
      ring[i] = prev = prev * 0.32 + w * 0.68;
    }

    const damp = 0.996;
    let idx = 0;
    for (let i = 0; i < len; i++) {
      const nxt = (idx + 1) % N;
      const val = (ring[idx] + ring[nxt]) * 0.5 * damp;
      ring[idx] = val;
      out[i] = val * vel;
      idx = nxt;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const g = this.ctx.createGain();
    const t = this.ctx.currentTime;
    g.gain.setValueAtTime(1, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(g);
    g.connect(this.master);
    src.start(t);

    if (!meta?.silentVisual) {
      const stringIdx = meta?.stringIdx ?? freqToStringIndex(freq);
      this.emitString({
        stringIdx,
        freq,
        velocity: vel,
        xRatio: meta?.xRatio ?? 0.35 + Math.random() * 0.3,
      });
    }
  }

  synthNote(midi, dur = 0.45, vel = 0.9, meta = null) {
    if (!this.ensure()) return;
    const f = typeof midi === 'number' && midi > 127 ? midi : this.midiToFreq(midi);
    const t = this.ctx.currentTime;
    const o1 = this.ctx.createOscillator();
    const o2 = this.ctx.createOscillator();
    const g2 = this.ctx.createGain();
    const filt = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();

    o1.type = 'triangle';
    o1.frequency.value = f;
    o2.type = 'sawtooth';
    o2.frequency.value = f;
    o2.detune.value = 7;
    g2.gain.value = 0.24;

    filt.type = 'lowpass';
    filt.Q.value = 3.6;
    filt.frequency.setValueAtTime(4200, t);
    filt.frequency.exponentialRampToValueAtTime(680, t + dur + 0.3);

    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(0.85 * vel, t + 0.014);
    env.gain.exponentialRampToValueAtTime(0.4 * vel, t + 0.16);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.42);

    o1.connect(filt);
    o2.connect(g2);
    g2.connect(filt);
    filt.connect(env);
    env.connect(this.master);

    o1.start(t);
    o2.start(t);
    o1.stop(t + dur + 0.46);
    o2.stop(t + dur + 0.46);

    if (!meta?.silentVisual) {
      const stringIdx = meta?.stringIdx ?? freqToStringIndex(f);
      this.emitString({
        stringIdx,
        freq: f,
        velocity: vel,
        xRatio: meta?.xRatio ?? 0.35 + Math.random() * 0.3,
      });
    }
  }

  // Dispara una cuerda por frecuencia respetando el modo actual ('guitar' | 'synth')
  triggerFreq(freq, dur = 1.6, vel = 0.85, meta = null) {
    if (this.mode === 'guitar') {
      this.pluck(freq, dur, vel, meta);
    } else {
      const midi = 69 + 12 * Math.log2(freq / 440);
      this.synthNote(midi, Math.min(0.85, dur * 0.55), vel, meta);
    }
  }

  // Soporta una nota MIDI o un array de notas (acordes / cuartas / power chords)
  note(midiOrList, dur = 0.55, vel = 0.88) {
    const list = Array.isArray(midiOrList) ? midiOrList : [midiOrList];
    const perVel = list.length > 1 ? vel / Math.sqrt(list.length) : vel;
    list.forEach((m, idx) => {
      if (!m) return;
      const strumDelay = list.length > 1 ? idx * 14 : 0;
      const fire = () => {
        if (this.mode === 'guitar') {
          this.pluck(this.midiToFreq(m), Math.max(0.9, dur * 2.1), perVel);
        } else {
          this.synthNote(m, dur, perVel);
        }
      };
      if (strumDelay) setTimeout(fire, strumDelay);
      else fire();
    });
  }

  // --- Secuenciador / Drone Generativo Sci-Fi (Cyber Pulse) ---
  startDrone() {
    if (this.droneActive) return;
    if (this.riffPlayingId) this.stopHeroRiff();
    if (this.trackPlaying) this.pauseTrack();
    if (!this.enabled) this.enabled = true;
    if (!this.ensure()) return;

    const t = this.ctx.currentTime;
    const chord = HERO_CHORDS[this.droneChordIdx] || HERO_CHORDS[0];
    const rootFreq = chord.freqs[0];

    // Pad / Sub-drone cálido espacial con filtro LFO respirando
    const droneGain = this.ctx.createGain();
    droneGain.gain.setValueAtTime(0.0001, t);
    droneGain.gain.linearRampToValueAtTime(0.32, t + 1.1);

    const droneFilter = this.ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.setValueAtTime(240, t);
    droneFilter.Q.value = 3.2;

    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.16;
    lfoGain.gain.value = 145;
    lfo.connect(lfoGain);
    lfoGain.connect(droneFilter.frequency);

    const subOsc = this.ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(rootFreq * 0.5, t);

    const padOsc1 = this.ctx.createOscillator();
    padOsc1.type = 'sawtooth';
    padOsc1.frequency.setValueAtTime(rootFreq, t);
    padOsc1.detune.value = -9;

    const padOsc2 = this.ctx.createOscillator();
    padOsc2.type = 'sawtooth';
    padOsc2.frequency.setValueAtTime(chord.freqs[2], t); // quinta / tercera espacial
    padOsc2.detune.value = 9;

    const subMix = this.ctx.createGain();
    subMix.gain.value = 0.55;
    const padMix = this.ctx.createGain();
    padMix.gain.value = 0.24;

    subOsc.connect(subMix);
    subMix.connect(droneFilter);
    padOsc1.connect(padMix);
    padOsc2.connect(padMix);
    padMix.connect(droneFilter);

    droneFilter.connect(droneGain);
    droneGain.connect(this.master);

    subOsc.start(t);
    padOsc1.start(t);
    padOsc2.start(t);
    lfo.start(t);

    this.droneNodes = { subOsc, padOsc1, padOsc2, lfo, droneGain, droneFilter };
    this.droneActive = true;
    this.droneStep = 0;
    this.emit();

    // Patrón arpegiador sci-fi 116 BPM (corcheas espaciales sobre las 6 cuerdas)
    const arpPattern = [5, 3, 2, 1, 0, 1, 2, 4, 5, 2, 1, 0, 2, 3, 1, 2];
    const stepMs = (60000 / 116) * 0.5;

    const tick = () => {
      if (!this.droneActive || !this.ctx) return;
      // Cambiar acorde cada 16 pasos (2 compases)
      if (this.droneStep > 0 && this.droneStep % 16 === 0) {
        this.droneChordIdx = (this.droneChordIdx + 1) % HERO_CHORDS.length;
        const nextChord = HERO_CHORDS[this.droneChordIdx];
        const now = this.ctx.currentTime;
        this.droneNodes.subOsc.frequency.exponentialRampToValueAtTime(nextChord.freqs[0] * 0.5, now + 0.18);
        this.droneNodes.padOsc1.frequency.exponentialRampToValueAtTime(nextChord.freqs[0], now + 0.18);
        this.droneNodes.padOsc2.frequency.exponentialRampToValueAtTime(nextChord.freqs[2], now + 0.18);
        this.emitChord(nextChord.name, this.droneChordIdx);
      }

      const activeChord = HERO_CHORDS[this.droneChordIdx] || HERO_CHORDS[0];
      const strIdx = arpPattern[this.droneStep % arpPattern.length];
      // strIdx: 5 = grave (freqs[0]), 0 = aguda (freqs[5])
      const freq = activeChord.freqs[5 - strIdx];
      const accentBeat = this.droneStep % 4 === 0;
      const vel = accentBeat ? 0.62 : 0.42;
      const xPos = 0.22 + ((this.droneStep * 0.13) % 0.56);

      if (this.mode === 'synth') {
        const midi = 69 + 12 * Math.log2(freq / 440);
        this.synthNote(midi, 0.24, vel, { stringIdx: strIdx, xRatio: xPos });
      } else {
        this.pluck(freq, 1.35, vel, { stringIdx: strIdx, xRatio: xPos });
      }

      this.droneStep++;
      this.droneTimer = setTimeout(tick, stepMs);
    };

    this.emitChord(chord.name, this.droneChordIdx);
    tick();
  }

  stopDrone() {
    if (!this.droneActive) return;
    clearTimeout(this.droneTimer);
    this.droneTimer = null;
    this.droneActive = false;

    if (this.droneNodes && this.ctx) {
      const { subOsc, padOsc1, padOsc2, lfo, droneGain } = this.droneNodes;
      const now = this.ctx.currentTime;
      try {
        droneGain.gain.cancelScheduledValues(now);
        droneGain.gain.setValueAtTime(Math.max(0.0001, droneGain.gain.value), now);
        droneGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
        [subOsc, padOsc1, padOsc2, lfo].forEach((osc) => osc.stop(now + 0.4));
      } catch {
        // ignore already stopped nodes
      }
    }
    this.droneNodes = null;
    this.emit();
  }

  toggleDrone() {
    if (this.droneActive) this.stopDrone();
    else this.startDrone();
    return this.droneActive;
  }

  // --- Reproductor directo de Riffs desde el HUD 3D ---
  playHeroRiff(riffId) {
    const riff = RIFFS.find((r) => r.id === riffId) || RIFFS[0];
    if (this.riffPlayingId === riff.id) {
      this.stopHeroRiff();
      return null;
    }
    this.stopHeroRiff();
    if (this.droneActive) this.stopDrone();
    if (this.trackPlaying) this.pauseTrack();
    if (!this.enabled) this.enabled = true;
    this.ensure();

    this.riffPlayingId = riff.id;
    this.emit();

    let i = 0;
    let nextTime = performance.now();

    const step = () => {
      if (!this.riffPlayingId || this.riffPlayingId !== riff.id) return;
      if (i >= riff.steps.length) {
        // Loop continuo cinemático mientras esté activo en el HUD
        i = 0;
      }
      const [midiOrList, beats] = riff.steps[i++];
      const stepMs = beats * (60000 / riff.bpm);
      if (midiOrList) {
        this.note(midiOrList, Math.max(0.22, (stepMs / 1000) * 0.95), 0.86);
      }
      nextTime += stepMs;
      this.riffTimer = setTimeout(step, Math.max(12, nextTime - performance.now()));
    };
    step();
    return riff;
  }

  stopHeroRiff() {
    if (!this.riffPlayingId) return;
    clearTimeout(this.riffTimer);
    this.riffTimer = null;
    this.riffPlayingId = null;
    this.emit();
  }

  // --- Entrada de Micrófono en vivo (sin salida a parlantes para evitar acople) ---
  async toggleMic() {
    if (this.micActive) {
      this.stopMic();
      return { ok: true, active: false };
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      return { ok: false, error: 'Tu navegador no soporta acceso al micrófono' };
    }
    try {
      if (this.droneActive) this.stopDrone();
      if (this.riffPlayingId) this.stopHeroRiff();
      if (this.trackPlaying) this.pauseTrack();
      this.ensure();

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: true,
        },
      });
      this.micStream = stream;
      this.micSource = this.ctx.createMediaStreamSource(stream);
      this.micGain = this.ctx.createGain();
      this.micGain.gain.value = 2.4;
      this.micSource.connect(this.micGain);
      this.micGain.connect(this.analyser);
      this.micActive = true;
      this.enabled = true;
      this.emit();
      return { ok: true, active: true };
    } catch {
      return { ok: false, error: 'Permiso de micrófono denegado o no disponible' };
    }
  }

  stopMic() {
    if (this.micSource) {
      try {
        this.micSource.disconnect();
      } catch {}
    }
    if (this.micGain) {
      try {
        this.micGain.disconnect();
      } catch {}
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
    }
    this.micSource = null;
    this.micGain = null;
    this.micStream = null;
    this.micActive = false;
    this.emit();
  }

  // --- Carga y reproducción de archivo de audio local (MP3 / WAV / OGG) ---
  async loadAudioFile(file) {
    if (!file) return false;
    if (this.droneActive) this.stopDrone();
    if (this.riffPlayingId) this.stopHeroRiff();
    if (this.micActive) this.stopMic();
    this.ensure();

    if (!this.trackEl) {
      const el = new Audio();
      el.crossOrigin = 'anonymous';
      el.loop = true;
      el.addEventListener('ended', () => {
        this.trackPlaying = false;
        this.emit();
      });
      el.addEventListener('pause', () => {
        this.trackPlaying = false;
        this.emit();
      });
      el.addEventListener('play', () => {
        this.trackPlaying = true;
        this.emit();
      });
      this.trackEl = el;
      this.trackSource = this.ctx.createMediaElementSource(el);
      this.trackGain = this.ctx.createGain();
      this.trackGain.gain.value = 0.82;
      this.trackSource.connect(this.trackGain);
      this.trackGain.connect(this.analyser);
      this.trackGain.connect(this.ctx.destination);
    }

    if (this.trackUrl) URL.revokeObjectURL(this.trackUrl);
    this.trackUrl = URL.createObjectURL(file);
    this.trackEl.src = this.trackUrl;
    this.trackName = file.name.replace(/\.[^/.]+$/, '');
    this.enabled = true;

    try {
      await this.trackEl.play();
      this.trackPlaying = true;
      this.emit();
      return true;
    } catch {
      this.emit();
      return false;
    }
  }

  pauseTrack() {
    if (this.trackEl && !this.trackEl.paused) {
      this.trackEl.pause();
    }
    this.trackPlaying = false;
    this.emit();
  }

  async toggleTrack() {
    if (!this.trackEl || !this.trackUrl) return false;
    this.ensure();
    if (this.trackEl.paused) {
      if (this.droneActive) this.stopDrone();
      if (this.riffPlayingId) this.stopHeroRiff();
      if (this.micActive) this.stopMic();
      await this.trackEl.play();
      this.trackPlaying = true;
    } else {
      this.trackEl.pause();
      this.trackPlaying = false;
    }
    this.emit();
    return this.trackPlaying;
  }

  setEnabled(v) {
    this.enabled = v;
    if (v) {
      this.ensure();
    } else {
      if (this.droneActive) this.stopDrone();
      if (this.riffPlayingId) this.stopHeroRiff();
      if (this.micActive) this.stopMic();
      if (this.trackPlaying) this.pauseTrack();
    }
    this.emit();
  }

  setMode(m) {
    this.mode = m;
    this.emit();
  }

  wave() {
    if (!this.analyser) return null;
    this.analyser.getByteTimeDomainData(this.timeData);
    return this.timeData;
  }

  // Telemetría FFT de cero asignaciones por frame para el motor Three.js y el HUD Sci-Fi
  getTelemetry() {
    const tel = this.telemetry;
    if (!this.analyser || !this.ctx) {
      tel.bass *= 0.9;
      tel.lowMid *= 0.9;
      tel.highMid *= 0.9;
      tel.treble *= 0.9;
      tel.rms *= 0.9;
      tel.db = -60;
      tel.peakFreq = 0;
      tel.note = '—';
      for (let i = 0; i < 48; i++) this.bins48[i] *= 0.88;
      return tel;
    }

    this.analyser.getByteFrequencyData(this.freqData);
    this.analyser.getByteTimeDomainData(this.timeData);

    const sr = this.ctx.sampleRate || 44100;
    const binCount = this.freqData.length;
    const nyquist = sr * 0.5;
    const hzPerBin = nyquist / binCount;

    // RMS desde dominio temporal
    let sumSq = 0;
    const td = this.timeData;
    for (let i = 0; i < td.length; i += 2) {
      const n = (td[i] - 128) / 128;
      sumSq += n * n;
    }
    const rmsRaw = Math.sqrt(sumSq / (td.length * 0.5));
    tel.rms = Math.min(1, rmsRaw * 2.6);
    tel.db = rmsRaw > 0.0001 ? Math.max(-60, 20 * Math.log10(rmsRaw)) : -60;

    // Promedio por bandas acústicas + detección de pico espectral
    const bandAvg = (fMin, fMax) => {
      const i0 = Math.max(1, Math.floor(fMin / hzPerBin));
      const i1 = Math.min(binCount - 1, Math.ceil(fMax / hzPerBin));
      if (i1 < i0) return 0;
      let s = 0;
      for (let i = i0; i <= i1; i++) s += this.freqData[i];
      return s / ((i1 - i0 + 1) * 255);
    };

    tel.bass = bandAvg(24, 170);
    tel.lowMid = bandAvg(170, 520);
    tel.highMid = bandAvg(520, 2400);
    tel.treble = bandAvg(2400, 9500);

    // Frecuencia dominante (entre 65 Hz y 2200 Hz para lectura musical limpia)
    const pStart = Math.max(2, Math.floor(65 / hzPerBin));
    const pEnd = Math.min(binCount - 2, Math.ceil(2200 / hzPerBin));
    let maxVal = 0;
    let maxIdx = 0;
    for (let i = pStart; i <= pEnd; i++) {
      if (this.freqData[i] > maxVal) {
        maxVal = this.freqData[i];
        maxIdx = i;
      }
    }
    if (maxVal > 32) {
      // Interpolación parabólica sub-bin para mayor precisión de frecuencia en Hz
      const a = this.freqData[maxIdx - 1];
      const b = this.freqData[maxIdx];
      const c = this.freqData[maxIdx + 1];
      const denom = a - 2 * b + c;
      const delta = denom !== 0 ? (0.5 * (a - c)) / denom : 0;
      tel.peakFreq = (maxIdx + delta) * hzPerBin;
      tel.note = freqToNoteLabel(tel.peakFreq);
    } else if (tel.rms < 0.015) {
      tel.peakFreq = 0;
      tel.note = '—';
    }

    // 48 barras espectrales en escala logarítmica perceptual (40 Hz -> 11 kHz)
    const minLog = Math.log(40);
    const maxLog = Math.log(11000);
    for (let b = 0; b < 48; b++) {
      const f0 = Math.exp(minLog + (b / 48) * (maxLog - minLog));
      const f1 = Math.exp(minLog + ((b + 1) / 48) * (maxLog - minLog));
      const k0 = Math.max(1, Math.floor(f0 / hzPerBin));
      const k1 = Math.min(binCount - 1, Math.max(k0, Math.ceil(f1 / hzPerBin)));
      let peak = 0;
      for (let k = k0; k <= k1; k++) {
        if (this.freqData[k] > peak) peak = this.freqData[k];
      }
      const norm = peak / 255;
      this.bins48[b] = this.bins48[b] * 0.35 + norm * 0.65;
    }

    return tel;
  }
}

export const audioRig = new AudioRigEngine();
