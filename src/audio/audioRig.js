// Motor de audio Web Audio API — Samples reales grabados (Acústica, Eléctrica, Chimuelo)
// + Amplificador valvular / High-Gain 4x12", batería acústica, micrófono en vivo,
// pistas locales MP3/WAV y telemetría FFT cero-GC.

import { HERO_CHORDS } from '../data/portfolioData';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const OPEN_STRING_FREQS = [329.63, 246.94, 196.0, 146.83, 110.0, 82.41];

const CAT_PURR_URL = './assets/samples/cat/purr.wav';

// Mapa de samples MP3 reales grabados en public/assets/samples/
const SAMPLE_MANIFEST = {
  acoustic: [
    { midi: 40, url: './assets/samples/acoustic/E2.mp3' },
    { midi: 45, url: './assets/samples/acoustic/A2.mp3' },
    { midi: 50, url: './assets/samples/acoustic/D3.mp3' },
    { midi: 57, url: './assets/samples/acoustic/A3.mp3' },
    { midi: 64, url: './assets/samples/acoustic/E4.mp3' },
    { midi: 71, url: './assets/samples/acoustic/B4.mp3' },
  ],
  electric: [
    { midi: 40, url: './assets/samples/electric/E2.mp3' },
    { midi: 45, url: './assets/samples/electric/A2.mp3' },
    { midi: 48, url: './assets/samples/electric/C3.mp3' },
    { midi: 54, url: './assets/samples/electric/Fs3.mp3' },
    { midi: 57, url: './assets/samples/electric/A3.mp3' },
    { midi: 60, url: './assets/samples/electric/C4.mp3' },
    { midi: 66, url: './assets/samples/electric/Fs4.mp3' },
    { midi: 69, url: './assets/samples/electric/A4.mp3' },
  ],
};

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function freqToMidi(freq) {
  return 69 + 12 * Math.log2(Math.max(24, freq) / 440);
}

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

// Detecta el inicio real del sonido (omite el padding silencioso del códec MP3 para ataque instantáneo)
function detectLeadingSilence(buffer) {
  const ch = buffer.getChannelData(0);
  const len = Math.min(ch.length, Math.floor(buffer.sampleRate * 0.25));
  for (let i = 0; i < len; i++) {
    if (Math.abs(ch[i]) > 0.008) {
      return Math.max(0, (i - Math.floor(buffer.sampleRate * 0.003)) / buffer.sampleRate);
    }
  }
  return 0;
}

// Respuesta al impulso de sala de estudio (reverb natural y cálida)
function createReverbImpulse(ctx, seconds = 1.5, decay = 2.8) {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * seconds);
  const buf = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, decay);
      const n = (Math.random() * 2 - 1) * env;
      lp = lp * 0.68 + n * 0.32;
      d[i] = lp;
    }
  }
  return buf;
}

class AudioRigEngine {
  constructor() {
    this.ctx = null;
    this.electricIn = null;
    this.metalIn = null;
    this.acousticIn = null;
    this.drumIn = null;
    this.sfx = null;
    this.noiseBuffer = null;

    this.analyser = null;
    this.tap = null;
    this.timeData = null;
    this.freqData = null;
    this.bins48 = new Float32Array(48);

    // Bancos de samples decodificados: { acoustic: [...], electric: [...] }
    this.samples = { acoustic: [], electric: [] };
    this.samplesPromise = null;
    this.samplesReady = false;

    this.catPurrBuffer = null;
    this.catSamplesPromise = null;

    this.enabled = false;
    this.mode = 'guitar'; // 'guitar' (Eléctrica Strat) | 'acoustic' (Acústica Roja)

    this.micActive = false;
    this.micStream = null;
    this.micSource = null;
    this.micGain = null;

    this.sysActive = false;
    this.sysStream = null;
    this.sysSource = null;
    this.sysGain = null;
    this.sysLabel = '';

    this.trackEl = null;
    this.trackSource = null;
    this.trackGain = null;
    this.trackUrl = null;
    this.trackName = '';
    this.trackPlaying = false;

    this.listeners = new Set();
    this.contextListeners = new Set();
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
    if (this.sysActive) activeSource = 'SYSTEM AUDIO';
    else if (this.micActive) activeSource = 'MIC LIVE';
    else if (this.trackPlaying) activeSource = 'AUDIO TRACK';
    else if (this.enabled) activeSource = this.mode === 'guitar' ? 'STRAT REAL' : 'ACÚSTICA REAL';

    return {
      enabled: this.enabled,
      mode: this.mode,
      samplesReady: this.samplesReady,
      micActive: this.micActive,
      sysActive: this.sysActive,
      sysLabel: this.sysLabel,
      trackName: this.trackName,
      trackPlaying: this.trackPlaying,
      activeSource,
    };
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  getAudioContext() {
    return this.ctx;
  }

  getTapNode() {
    return this.tap;
  }

  onContextReady(fn) {
    this.contextListeners.add(fn);
    if (this.ctx && this.tap) {
      fn({ ctx: this.ctx, tap: this.tap });
    }
    return () => this.contextListeners.delete(fn);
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

  makeTubeCurve(amount = 3.5) {
    const n = 44100;
    const c = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      const asym = x + 0.09 * x * x;
      c[i] = Math.tanh(asym * (1 + amount * 0.45)) / Math.tanh(1 + amount * 0.45);
    }
    return c;
  }

  ensure() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    if (!this.ctx) {
      try {
        this.ctx = new AC({ latencyHint: 'interactive' });
      } catch {
        this.ctx = new AC();
      }

      // Buffer de ruido reutilizable para redoblante, hi-hat y platos
      const nLen = Math.floor(this.ctx.sampleRate * 1.2);
      const nBuf = this.ctx.createBuffer(1, nLen, this.ctx.sampleRate);
      const nd = nBuf.getChannelData(0);
      for (let i = 0; i < nLen; i++) nd[i] = Math.random() * 2 - 1;
      this.noiseBuffer = nBuf;

      // Compresor maestro
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 3.5;
      comp.attack.value = 0.008;
      comp.release.value = 0.18;

      // Reverb de sala natural
      const reverb = this.ctx.createConvolver();
      reverb.buffer = createReverbImpulse(this.ctx, 1.55, 2.8);
      const revSend = this.ctx.createGain();
      revSend.gain.value = 0.19;
      reverb.connect(revSend);
      revSend.connect(comp);

      // Delay analógico suave
      const delay = this.ctx.createDelay(1);
      delay.delayTime.value = 0.31;
      const delayLp = this.ctx.createBiquadFilter();
      delayLp.type = 'lowpass';
      delayLp.frequency.value = 2400;
      const fb = this.ctx.createGain();
      fb.gain.value = 0.18;
      const delayWet = this.ctx.createGain();
      delayWet.gain.value = 0.12;
      delay.connect(delayLp);
      delayLp.connect(fb);
      fb.connect(delay);
      delayLp.connect(delayWet);
      delayWet.connect(comp);

      // --- BUS 1: GUITARRA ELÉCTRICA CLEAN/CRUNCH (Strat + ampli valvular cálido) ---
      this.electricIn = this.ctx.createGain();
      this.electricIn.gain.value = 0.72;

      const elHp = this.ctx.createBiquadFilter();
      elHp.type = 'highpass';
      elHp.frequency.value = 75;

      const elChime = this.ctx.createBiquadFilter();
      elChime.type = 'peaking';
      elChime.frequency.value = 2650;
      elChime.Q.value = 1.2;
      elChime.gain.value = 2.4;

      const elDrive = this.ctx.createWaveShaper();
      elDrive.curve = this.makeTubeCurve(2.4);
      elDrive.oversample = '2x';

      const elCab = this.ctx.createBiquadFilter();
      elCab.type = 'lowpass';
      elCab.frequency.value = 5400;
      elCab.Q.value = 0.75;

      this.electricIn.connect(elHp);
      elHp.connect(elChime);
      elChime.connect(elDrive);
      elDrive.connect(elCab);
      elCab.connect(comp);
      elCab.connect(reverb);
      elCab.connect(delay);

      // --- BUS 2: HIGH-GAIN METAL STACK (Pre-EQ → Saturación Valvular → Scoop → Gabinete 4x12") ---
      this.metalIn = this.ctx.createGain();
      this.metalIn.gain.value = 1.05;

      const mtHp = this.ctx.createBiquadFilter();
      mtHp.type = 'highpass';
      mtHp.frequency.value = 92;

      const mtPre = this.ctx.createBiquadFilter();
      mtPre.type = 'peaking';
      mtPre.frequency.value = 1350;
      mtPre.Q.value = 1.1;
      mtPre.gain.value = 4.5;

      const mtDrive = this.ctx.createWaveShaper();
      mtDrive.curve = this.makeTubeCurve(18);
      mtDrive.oversample = '4x';

      const mtScoop = this.ctx.createBiquadFilter();
      mtScoop.type = 'peaking';
      mtScoop.frequency.value = 520;
      mtScoop.Q.value = 1.3;
      mtScoop.gain.value = -3.8;

      const mtPunch = this.ctx.createBiquadFilter();
      mtPunch.type = 'peaking';
      mtPunch.frequency.value = 125;
      mtPunch.Q.value = 1.0;
      mtPunch.gain.value = 3.2;

      const mtCab1 = this.ctx.createBiquadFilter();
      mtCab1.type = 'lowpass';
      mtCab1.frequency.value = 3700;
      mtCab1.Q.value = 1.05;

      const mtOut = this.ctx.createGain();
      mtOut.gain.value = 0.42;

      const mtRev = this.ctx.createGain();
      mtRev.gain.value = 0.25;

      this.metalIn.connect(mtHp);
      mtHp.connect(mtPre);
      mtPre.connect(mtDrive);
      mtDrive.connect(mtScoop);
      mtScoop.connect(mtPunch);
      mtPunch.connect(mtCab1);
      mtCab1.connect(mtOut);
      mtOut.connect(comp);
      mtOut.connect(mtRev);
      mtRev.connect(reverb);

      // --- BUS 3: GUITARRA ACÚSTICA REAL (0% distorsión, calidez de madera) ---
      this.acousticIn = this.ctx.createGain();
      this.acousticIn.gain.value = 0.76;

      const acHp = this.ctx.createBiquadFilter();
      acHp.type = 'highpass';
      acHp.frequency.value = 65;

      const acWarm = this.ctx.createBiquadFilter();
      acWarm.type = 'peaking';
      acWarm.frequency.value = 185;
      acWarm.Q.value = 1.1;
      acWarm.gain.value = 2.0;

      const acAir = this.ctx.createBiquadFilter();
      acAir.type = 'highshelf';
      acAir.frequency.value = 4800;
      acAir.gain.value = 1.4;

      this.acousticIn.connect(acHp);
      acHp.connect(acWarm);
      acWarm.connect(acAir);
      acAir.connect(comp);
      acAir.connect(reverb);

      // --- BUS 4: BATERÍA DE ESTUDIO ---
      this.drumIn = this.ctx.createGain();
      this.drumIn.gain.value = 0.72;
      const drumRev = this.ctx.createGain();
      drumRev.gain.value = 0.17;
      this.drumIn.connect(comp);
      this.drumIn.connect(drumRev);
      drumRev.connect(reverb);
      this.openHatGain = null;

      // --- BUS 6: SFX LIMPIO (Chimuelo, fanfarria) ---
      this.sfx = this.ctx.createGain();
      this.sfx.gain.value = 0.85;
      this.sfx.connect(comp);
      this.sfx.connect(reverb);

      // Analizador FFT maestro (baja latencia)
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.35;
      this.timeData = new Uint8Array(this.analyser.fftSize);
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

      // Tap maestro de solo lectura para analizadores externos (ej. audioMotion-analyzer)
      // Nunca se conecta a ctx.destination para evitar acoples o duplicación de audio
      this.tap = this.ctx.createGain();
      this.tap.gain.value = 1;

      comp.connect(this.analyser);
      comp.connect(this.tap);
      comp.connect(this.ctx.destination);

      this.contextListeners.forEach((fn) => fn({ ctx: this.ctx, tap: this.tap }));
    }

    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    this.preloadSamples();
    this.preloadCatSamples();
    return true;
  }

  preloadCatSamples() {
    if (this.catSamplesPromise || !this.ctx) return this.catSamplesPromise;
    const ctx = this.ctx;
    this.catSamplesPromise = fetch(CAT_PURR_URL)
      .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(res.status)))
      .then((arr) => ctx.decodeAudioData(arr))
      .then((buf) => {
        if (buf) this.catPurrBuffer = buf;
        return this.catPurrBuffer;
      })
      .catch(() => null);
    return this.catSamplesPromise;
  }

  async ensureCatSamples() {
    if (!this.ensure()) return false;
    if (this.catPurrBuffer) return true;
    await this.preloadCatSamples();
    return Boolean(this.catPurrBuffer);
  }

  // Carga lazy y decodificación de los 19 samples MP3 reales en paralelo
  preloadSamples() {
    if (this.samplesPromise || !this.ctx) return this.samplesPromise;
    const ctx = this.ctx;
    const jobs = [];
    Object.entries(SAMPLE_MANIFEST).forEach(([bank, entries]) => {
      entries.forEach((entry) => {
        const job = fetch(entry.url)
          .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(res.status)))
          .then((arr) => ctx.decodeAudioData(arr))
          .then((buffer) => {
            this.samples[bank].push({
              midi: entry.midi,
              freq: midiToFreq(entry.midi),
              buffer,
              offset: detectLeadingSilence(buffer),
            });
          })
          .catch(() => {});
        jobs.push(job);
      });
    });

    this.samplesPromise = Promise.all(jobs).then(() => {
      Object.values(this.samples).forEach((arr) => arr.sort((a, b) => a.midi - b.midi));
      this.samplesReady = this.samples.electric.length > 0 || this.samples.acoustic.length > 0;
      this.emit();
      return this.samplesReady;
    });
    return this.samplesPromise;
  }

  async ensureSamples() {
    if (!this.ensure()) return false;
    if (this.samplesReady) return true;
    await this.preloadSamples();
    return this.samplesReady;
  }

  pickSample(bank, targetFreq) {
    const list = this.samples[bank];
    if (!list || !list.length) return null;
    const targetMidi = freqToMidi(targetFreq);
    let best = list[0];
    let bestDiff = Math.abs(targetMidi - best.midi);
    for (let i = 1; i < list.length; i++) {
      const diff = Math.abs(targetMidi - list[i].midi);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = list[i];
      }
    }
    return best;
  }

  midiToFreq(midi) {
    return midiToFreq(midi);
  }

  // Fallback físico suave solo si el usuario toca en los primeros ~150ms mientras decodifican los MP3
  renderFallbackPluck(freq, dur, vel, acoustic) {
    const sr = this.ctx.sampleRate;
    const clampedFreq = Math.max(55, Math.min(1800, freq));
    const len = Math.floor(sr * Math.max(0.45, Math.min(dur, 1.8)));
    const buf = this.ctx.createBuffer(1, len, sr);
    const out = buf.getChannelData(0);
    const N = Math.max(2, Math.round(sr / clampedFreq));
    const ring = new Float32Array(N);
    let prev = 0;
    for (let i = 0; i < N; i++) {
      prev = prev * 0.5 + (Math.random() * 2 - 1) * 0.5;
      ring[i] = prev;
    }
    const damp = acoustic ? 0.994 : 0.996;
    let idx = 0;
    for (let i = 0; i < len; i++) {
      const nxt = (idx + 1) % N;
      const v = (ring[idx] + ring[nxt]) * 0.5 * damp;
      ring[idx] = v;
      out[i] = v * vel * 0.45;
      idx = nxt;
    }
    return buf;
  }

  // Dispara una nota real grabada de guitarra (Eléctrica Strat, Acústica Roja o High-Gain Metal)
  pluck(freq, dur = 1.9, vel = 0.85, meta = null) {
    if (!this.ensure()) return;
    const acoustic = meta?.acoustic ?? this.mode === 'acoustic';
    const highGain = Boolean(meta?.highGain);
    const palmMute = Boolean(meta?.palmMute);
    const bank = acoustic ? 'acoustic' : 'electric';
    const sample = this.pickSample(bank, freq);

    const t = this.ctx.currentTime + (meta?.delaySec || 0);
    const effDur = palmMute ? Math.min(dur, 0.22) : Math.max(0.18, dur);

    const src = this.ctx.createBufferSource();
    let offset = 0;
    if (sample) {
      src.buffer = sample.buffer;
      offset = sample.offset;
      const rate = Math.max(0.45, Math.min(2.2, freq / sample.freq));
      src.playbackRate.setValueAtTime(rate, t);
    } else {
      src.buffer = this.renderFallbackPluck(freq, effDur, vel, acoustic);
    }

    const g = this.ctx.createGain();
    const peakGain = Math.max(0.05, Math.min(1.4, vel));
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peakGain, t + 0.005);

    if (palmMute) {
      g.gain.exponentialRampToValueAtTime(peakGain * 0.18, t + effDur * 0.65);
      g.gain.exponentialRampToValueAtTime(0.0001, t + effDur);
    } else {
      const holdUntil = t + Math.max(0.08, effDur * 0.68);
      g.gain.setValueAtTime(peakGain, holdUntil);
      g.gain.exponentialRampToValueAtTime(0.0001, t + effDur);
    }

    let node = src;
    if (palmMute) {
      const pmLp = this.ctx.createBiquadFilter();
      pmLp.type = 'lowpass';
      pmLp.frequency.setValueAtTime(980, t);
      node.connect(pmLp);
      node = pmLp;
    }

    node.connect(g);
    const bus = acoustic ? this.acousticIn : highGain ? this.metalIn : this.electricIn;
    g.connect(bus);

    src.start(t, offset, effDur + 0.06);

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

  // --- Batería de estudio / MPC con pegada cálida, ghost notes y choke de hi-hat ---
  playKick(vel = 0.85, tight = false) {
    if (!this.ctx || !this.drumIn) return;
    const t = this.ctx.currentTime;

    // Sub + cuerpo principal del bombo
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(tight ? 156 : 142, t);
    osc.frequency.exponentialRampToValueAtTime(tight ? 52 : 47, t + (tight ? 0.045 : 0.058));
    osc.frequency.exponentialRampToValueAtTime(tight ? 44 : 37, t + (tight ? 0.16 : 0.24));
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vel * 1.05, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (tight ? 0.19 : 0.29));
    osc.connect(g);
    g.connect(this.drumIn);
    osc.start(t);
    osc.stop(t + 0.31);

    // Golpe armónico medio-grave (hace que el bombo golpee firme en parlantes de celular y auriculares)
    const punch = this.ctx.createOscillator();
    const punchLp = this.ctx.createBiquadFilter();
    const punchG = this.ctx.createGain();
    punch.type = 'triangle';
    punch.frequency.setValueAtTime(220, t);
    punch.frequency.exponentialRampToValueAtTime(68, t + 0.042);
    punchLp.type = 'lowpass';
    punchLp.frequency.value = tight ? 720 : 540;
    punchG.gain.setValueAtTime(vel * 0.42, t);
    punchG.gain.exponentialRampToValueAtTime(0.0001, t + 0.068);
    punch.connect(punchLp);
    punchLp.connect(punchG);
    punchG.connect(this.drumIn);
    punch.start(t);
    punch.stop(t + 0.075);

    // Ataque sutil de maza sobre el parche
    if (this.noiseBuffer) {
      const click = this.ctx.createBufferSource();
      click.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = tight ? 3400 : 2500;
      bp.Q.value = 1.8;
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(vel * (tight ? 0.24 : 0.14), t);
      cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.013);
      click.connect(bp);
      bp.connect(cg);
      cg.connect(this.drumIn);
      click.start(t);
      click.stop(t + 0.018);
    }
  }

  playSnare(vel = 0.65, brush = false, ghost = false) {
    if (!this.ctx || !this.drumIn || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;

    // Bordonas / ruido filtrado
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const hp = this.ctx.createBiquadFilter();
    hp.type = brush ? 'bandpass' : 'highpass';
    hp.frequency.value = brush ? 2600 : ghost ? 1700 : 1150;
    hp.Q.value = brush ? 1.0 : 0.75;

    const wirePeak = this.ctx.createBiquadFilter();
    wirePeak.type = 'peaking';
    wirePeak.frequency.value = ghost ? 2600 : 2300;
    wirePeak.Q.value = 1.2;
    wirePeak.gain.value = ghost ? 2.5 : 4.5;

    const ng = this.ctx.createGain();
    const wireDur = ghost ? 0.085 : brush ? 0.14 : 0.195;
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.linearRampToValueAtTime(vel * (ghost ? 0.44 : brush ? 0.42 : 0.72), t + 0.002);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + wireDur);

    noise.connect(hp);
    hp.connect(wirePeak);
    wirePeak.connect(ng);
    ng.connect(this.drumIn);
    noise.start(t);
    noise.stop(t + wireDur + 0.03);

    // Cuerpo del tambor (tono de madera/parche)
    if (!brush) {
      const body = this.ctx.createOscillator();
      body.type = 'triangle';
      body.frequency.setValueAtTime(ghost ? 215 : 196, t);
      body.frequency.exponentialRampToValueAtTime(ghost ? 148 : 122, t + (ghost ? 0.035 : 0.058));
      const bg = this.ctx.createGain();
      bg.gain.setValueAtTime(vel * (ghost ? 0.3 : 0.52), t);
      bg.gain.exponentialRampToValueAtTime(0.0001, t + (ghost ? 0.062 : 0.115));
      body.connect(bg);
      bg.connect(this.drumIn);
      body.start(t);
      body.stop(t + 0.13);

      // Crack inicial en golpes principales (pegada clásica boom bap / breakbeat)
      if (!ghost) {
        const crack = this.ctx.createBufferSource();
        crack.buffer = this.noiseBuffer;
        const cbp = this.ctx.createBiquadFilter();
        cbp.type = 'bandpass';
        cbp.frequency.value = 3400;
        cbp.Q.value = 1.5;
        const cg = this.ctx.createGain();
        cg.gain.setValueAtTime(vel * 0.34, t);
        cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.018);
        crack.connect(cbp);
        cbp.connect(cg);
        cg.connect(this.drumIn);
        crack.start(t);
        crack.stop(t + 0.024);
      }
    }
  }

  playHiHat(vel = 0.26, open = false) {
    if (!this.ctx || !this.drumIn || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;

    // Choke realista: un hi-hat cerrado corta instantáneamente al hi-hat abierto que venía sonando
    if (!open && this.openHatGain) {
      try {
        this.openHatGain.gain.cancelScheduledValues(t);
        this.openHatGain.gain.setValueAtTime(Math.max(0.0001, this.openHatGain.gain.value), t);
        this.openHatGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.014);
      } catch {}
      this.openHatGain = null;
    }

    const dur = open ? 0.26 : 0.048;
    const hatOut = this.ctx.createGain();
    hatOut.gain.setValueAtTime(0.0001, t);
    hatOut.gain.linearRampToValueAtTime(vel, t + 0.002);
    hatOut.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    hatOut.connect(this.drumIn);
    if (open) this.openHatGain = hatOut;

    // Capa principal de platillo (ruido filtrado brillante)
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = open ? 5600 : 7200;
    noise.connect(hp);
    hp.connect(hatOut);
    noise.start(t);
    noise.stop(t + dur + 0.025);

    // Brillo metálico sutil (parciales inarmónicos tipo platillo real / drum machine)
    const metalHp = this.ctx.createBiquadFilter();
    metalHp.type = 'highpass';
    metalHp.frequency.value = 7600;
    const metalG = this.ctx.createGain();
    metalG.gain.value = 0.16;
    metalHp.connect(metalG);
    metalG.connect(hatOut);

    [3840, 5370].forEach((freq) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = freq;
      osc.connect(metalHp);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    });
  }

  playCrash(vel = 0.28) {
    if (!this.ctx || !this.drumIn || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'highpass';
    bp.frequency.value = 4600;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vel, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    noise.connect(bp);
    bp.connect(g);
    g.connect(this.drumIn);
    noise.start(t);
    noise.stop(t + 0.95);
  }

  // Rasgueo de acorde de guitarra (array de notas MIDI)
  strumMidis(midis, { acoustic = false, highGain = false, palmMute = false, dur = 1.4, vel = 0.7, spreadSec = 0.018 } = {}) {
    const perVel = midis.length > 1 ? vel / Math.pow(midis.length, 0.38) : vel;
    midis.forEach((m, i) => {
      this.pluck(midiToFreq(m), dur, perVel, {
        acoustic,
        highGain,
        palmMute,
        delaySec: i * spreadSec,
        silentVisual: i > 0,
      });
    });
  }

  // Alias de compatibilidad
  synthNote(midi, dur = 1.4, vel = 0.85, meta = null) {
    const f = typeof midi === 'number' && midi > 127 ? midi : midiToFreq(midi);
    this.pluck(f, Math.max(1.1, dur * 1.9), vel, { ...meta, acoustic: true });
  }

  // Rasgueo de acorde usando el modo actual (Eléctrica Strat o Acústica Roja)
  strumChord(chordIndex = null, { acoustic = null } = {}) {
    if (!this.wake()) return 'Em9';
    const idx = chordIndex ?? Math.floor(Math.random() * HERO_CHORDS.length);
    const chord = HERO_CHORDS[idx % HERO_CHORDS.length];
    const useAcoustic = acoustic ?? this.mode === 'acoustic';
    const fire = () => {
      chord.freqs.forEach((f, i) => {
        this.pluck(f, 2.3, 0.64, {
          acoustic: useAcoustic,
          stringIdx: 5 - i,
          xRatio: 0.25 + i * 0.04,
          delaySec: i * 0.025,
        });
      });
    };
    if (this.samplesReady) fire();
    else this.ensureSamples().then(fire);
    return chord.name;
  }

  // Rasgueo de guitarra acústica real (al clickear la acústica roja colgada en el Estudio 3D)
  strumAcousticChord(chordIndex = null) {
    if (!this.wake()) return 'Em9';
    const idx = chordIndex ?? Math.floor(Math.random() * HERO_CHORDS.length);
    const chord = HERO_CHORDS[idx % HERO_CHORDS.length];
    const fire = () => {
      chord.freqs.forEach((f, i) => {
        this.pluck(f, 2.5, 0.66, {
          acoustic: true,
          stringIdx: 5 - i,
          xRatio: 0.25 + i * 0.04,
          delaySec: i * 0.028,
        });
      });
    };
    if (this.samplesReady) fire();
    else this.ensureSamples().then(fire);
    return chord.name;
  }

  // Mini firma musical al clickear un póster de Rock Argentino
  playBandSignature(label = '') {
    if (!this.wake()) return;
    const low = label.toLowerCase();
    const fire = () => {
      if (low.includes('renga')) {
        // Power chord potente E5 → G5 → A5
        this.strumMidis([40, 47, 52], { highGain: true, dur: 0.45, vel: 0.82 });
        setTimeout(() => this.strumMidis([43, 50, 55], { highGain: true, dur: 0.45, vel: 0.8 }), 210);
        setTimeout(() => this.strumMidis([45, 52, 57], { highGain: true, dur: 1.35, vel: 0.85 }), 420);
      } else if (low.includes('pappo')) {
        // Riff blues-rock clásico de Pappo's Blues (A2 → C3 → D3 → Eb3 → D3 → C3 + A5)
        [45, 48, 50, 51, 50, 48].forEach((m, i) => {
          this.pluck(midiToFreq(m), 0.36, 0.82, { highGain: true, delaySec: i * 0.135 });
        });
        setTimeout(() => this.strumMidis([45, 52, 57], { highGain: true, dur: 1.3, vel: 0.86 }), 840);
      } else if (low.includes('indio') || low.includes('patricio')) {
        // Riff oscuro estilo Oktubre (Am → G → F → E)
        [57, 60, 64, 62, 60, 59].forEach((m, i) => {
          this.pluck(midiToFreq(m), 0.75, 0.78, { acoustic: false, delaySec: i * 0.14 });
        });
      } else if (low.includes('charly')) {
        // Acorde abierto con novena brillante
        this.strumMidis([48, 55, 60, 62, 64], { acoustic: false, dur: 2.0, vel: 0.78, spreadSec: 0.03 });
      } else {
        // Divididos · groove rockero funky-pesado
        this.strumMidis([40, 47, 52], { highGain: true, dur: 0.3, vel: 0.82, palmMute: true });
        setTimeout(() => this.strumMidis([43, 50, 55], { acoustic: false, dur: 1.1, vel: 0.82 }), 160);
      }
    };
    if (this.samplesReady) fire();
    else this.ensureSamples().then(fire);
  }

  triggerFreq(freq, dur = 1.9, vel = 0.85, meta = null) {
    this.pluck(freq, dur, vel, { ...meta, acoustic: meta?.acoustic ?? this.mode === 'acoustic' });
  }

  // Soporta nota MIDI o acorde (array de MIDI)
  note(midiOrList, dur = 0.65, vel = 0.88) {
    const list = Array.isArray(midiOrList) ? midiOrList : [midiOrList];
    const perVel = list.length > 1 ? vel / Math.pow(list.length, 0.35) : vel;
    const acoustic = this.mode === 'acoustic';
    list.forEach((m, idx) => {
      if (!m) return;
      this.pluck(midiToFreq(m), Math.max(0.85, dur * 2.1), perVel, {
        acoustic,
        delaySec: list.length > 1 ? idx * 0.015 : 0,
      });
    });
  }

  // --- Micrófono en vivo ---
  async toggleMic() {
    if (this.micActive) {
      this.stopMic();
      return { ok: true, active: false };
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      return { ok: false, error: 'Tu navegador no soporta acceso al micrófono' };
    }
    try {
      if (this.trackPlaying) this.pauseTrack();
      if (this.sysActive) this.stopSystemAudio();
      this.ensure();

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true },
      });
      this.micStream = stream;
      this.micSource = this.ctx.createMediaStreamSource(stream);
      this.micGain = this.ctx.createGain();
      this.micGain.gain.value = 2.4;
      this.micSource.connect(this.micGain);
      // Solo hacia analizadores (nunca a ctx.destination) para evitar acople / feedback
      this.micGain.connect(this.analyser);
      this.micGain.connect(this.tap);
      if (this.ctx.state === 'suspended') await this.ctx.resume();
      this.micActive = true;
      this.enabled = true;
      this.emit();
      return { ok: true, active: true };
    } catch {
      return { ok: false, error: 'Permiso de micrófono denegado o no disponible' };
    }
  }

  stopMic() {
    try {
      this.micSource?.disconnect();
      this.micGain?.disconnect();
    } catch {}
    this.micStream?.getTracks().forEach((t) => t.stop());
    this.micSource = null;
    this.micGain = null;
    this.micStream = null;
    this.micActive = false;
    this.emit();
  }

  // --- Audio de Pestaña del navegador o del Sistema (PC: Chrome / Edge / Brave) ---
  supportsSystemAudio() {
    return typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getDisplayMedia);
  }

  async toggleSystemAudio() {
    if (this.sysActive) {
      this.stopSystemAudio();
      return { ok: true, active: false };
    }
    if (!this.supportsSystemAudio()) {
      return {
        ok: false,
        error: 'Disponible en navegadores de escritorio (Chrome / Edge). En celular usá Micrófono o MP3.',
      };
    }

    try {
      if (this.trackPlaying) this.pauseTrack();
      if (this.micActive) this.stopMic();
      this.ensure();

      let stream;
      try {
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
            suppressLocalAudioPlayback: false,
          },
          systemAudio: 'include',
          selfBrowserSurface: 'exclude',
          surfaceSwitching: 'include',
        });
      } catch (err) {
        if (err?.name === 'NotAllowedError' || err?.name === 'AbortError') throw err;
        stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      }

      const audioTracks = stream.getAudioTracks();
      // Cortamos el video al instante: solo capturamos la señal digital de audio
      stream.getVideoTracks().forEach((track) => track.stop());

      if (!audioTracks.length) {
        return {
          ok: false,
          error: 'No se detectó audio: activá la casilla "Compartir audio" al elegir la pestaña o pantalla.',
        };
      }

      const audioTrack = audioTracks[0];
      const audioOnlyStream = new MediaStream([audioTrack]);
      const rawLabel = (audioTrack.label || '').trim();
      const label = rawLabel && !/^system audio$/i.test(rawLabel) ? rawLabel : 'Audio de Pestaña / PC';

      if (this.ctx.state === 'suspended') await this.ctx.resume();

      this.sysStream = audioOnlyStream;
      this.sysSource = this.ctx.createMediaStreamSource(audioOnlyStream);
      this.sysGain = this.ctx.createGain();
      // Solo al analizador FFT (no a ctx.destination) para evitar eco o audio duplicado
      this.sysGain.gain.value = 1.35;
      this.sysSource.connect(this.sysGain);
      this.sysGain.connect(this.analyser);
      this.sysGain.connect(this.tap);

      this.sysActive = true;
      this.sysLabel = label;
      this.enabled = true;

      audioTrack.addEventListener('ended', () => {
        if (this.sysStream === audioOnlyStream) {
          this.stopSystemAudio();
        }
      });

      this.emit();
      return { ok: true, active: true, label };
    } catch (err) {
      if (err?.name === 'NotAllowedError' || err?.name === 'AbortError') {
        return { ok: false, cancelled: true };
      }
      return {
        ok: false,
        error: 'No se pudo capturar el audio (en PC usá Chrome o Edge y activá "Compartir audio").',
      };
    }
  }

  stopSystemAudio() {
    try {
      this.sysSource?.disconnect();
      this.sysGain?.disconnect();
    } catch {}
    this.sysStream?.getTracks().forEach((t) => t.stop());
    this.sysSource = null;
    this.sysGain = null;
    this.sysStream = null;
    this.sysActive = false;
    this.sysLabel = '';
    this.emit();
  }

  // --- Archivo de audio local (MP3 / WAV / OGG) ---
  async loadAudioFile(file) {
    if (!file) return false;
    if (this.micActive) this.stopMic();
    if (this.sysActive) this.stopSystemAudio();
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
      this.trackGain.connect(this.tap);
      this.trackGain.connect(this.ctx.destination);
    }

    if (this.trackUrl) URL.revokeObjectURL(this.trackUrl);
    this.trackUrl = URL.createObjectURL(file);
    this.trackEl.src = this.trackUrl;
    this.trackName = file.name.replace(/\.[^/.]+$/, '');
    this.enabled = true;

    try {
      if (this.ctx.state === 'suspended') await this.ctx.resume();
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
    if (this.trackEl && !this.trackEl.paused) this.trackEl.pause();
    this.trackPlaying = false;
    this.emit();
  }

  async toggleTrack() {
    if (!this.trackEl || !this.trackUrl) return false;
    this.ensure();
    if (this.trackEl.paused) {
      if (this.micActive) this.stopMic();
      if (this.sysActive) this.stopSystemAudio();
      if (this.ctx.state === 'suspended') await this.ctx.resume();
      await this.trackEl.play();
      this.trackPlaying = true;
    } else {
      this.trackEl.pause();
      this.trackPlaying = false;
    }
    this.emit();
    return this.trackPlaying;
  }

  getTrackProgress() {
    if (!this.trackEl) return { currentTime: 0, duration: 0 };
    return {
      currentTime: this.trackEl.currentTime || 0,
      duration: Number.isFinite(this.trackEl.duration) ? this.trackEl.duration : 0,
    };
  }

  seekTrack(ratio) {
    if (!this.trackEl || !Number.isFinite(this.trackEl.duration) || this.trackEl.duration <= 0) return;
    const clamped = Math.max(0, Math.min(1, ratio));
    this.trackEl.currentTime = clamped * this.trackEl.duration;
  }

  stopBackgroundAudio() {
    if (this.trackPlaying) this.pauseTrack();
  }

  // --- Sonidos reales de Chimuelo (WAV grabados) ---
  wake() {
    if (!this.enabled) this.setEnabled(true);
    return this.ensure();
  }

  playCatBuffer(buf, { gainVal = 0.85, maxDur = 2.4, fadeIn = 0.015, fadeOut = 0.08, rate = 1 } = {}) {
    if (!buf || !this.ctx || !this.sfx) return;
    const t = this.ctx.currentTime;
    const playDur = Math.min(maxDur, Math.max(0.18, buf.duration / rate));
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(gainVal, t + Math.min(fadeIn, playDur * 0.25));
    gain.gain.setValueAtTime(gainVal, Math.max(t + fadeIn, t + playDur - fadeOut));
    gain.gain.linearRampToValueAtTime(0.0001, t + playDur);

    src.connect(gain);
    gain.connect(this.sfx);
    src.start(t);
    src.stop(t + playDur + 0.04);
  }

  purr(dur = 2.2) {
    if (!this.wake()) return;
    const fire = () => {
      const buf = this.catPurrBuffer;
      if (!buf) return;
      this.playCatBuffer(buf, {
        gainVal: 0.95,
        maxDur: dur,
        fadeIn: 0.14,
        fadeOut: 0.24,
        rate: 1,
      });
    };
    if (this.catPurrBuffer) fire();
    else this.ensureCatSamples().then(fire);
  }

  setEnabled(v) {
    this.enabled = v;
    if (v) {
      this.ensure();
    } else {
      if (this.micActive) this.stopMic();
      if (this.sysActive) this.stopSystemAudio();
      if (this.trackPlaying) this.pauseTrack();
    }
    this.emit();
  }

  setMode(m) {
    this.mode = m === 'synth' || m === 'acoustic' ? 'acoustic' : 'guitar';
    this.emit();
  }

  wave() {
    if (!this.analyser) return null;
    this.analyser.getByteTimeDomainData(this.timeData);
    return this.timeData;
  }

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

    let sumSq = 0;
    const td = this.timeData;
    for (let i = 0; i < td.length; i += 2) {
      const n = (td[i] - 128) / 128;
      sumSq += n * n;
    }
    const rmsRaw = Math.sqrt(sumSq / (td.length * 0.5));
    tel.rms = Math.min(1, rmsRaw * 2.6);
    tel.db = rmsRaw > 0.0001 ? Math.max(-60, 20 * Math.log10(rmsRaw)) : -60;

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
