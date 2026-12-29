// Motor DSP headless sobre audioMotion-analyzer (useCanvas: false, connectSpeakers: false)
// Extrae 24/27/48 bandas logarítmicas psicoacústicas de alta resolución (FFT 8192),
// normalización dinámica automática (AGC) y detección multi-banda de transientes
// (bombo, tambor/voz y agudos) para impulsar la escena 3D en tiempo real.

import { audioRig } from './audioRig';

export class AudioMotionDsp {
  constructor() {
    this.analyzer = null;
    this.disposed = false;
    this.booting = false;
    this.unsubCtx = null;

    // Buffers reutilizables cero-GC
    this.bands24 = new Float32Array(24);
    this.peaks24 = new Float32Array(24);
    this.bands27 = new Float32Array(27);
    this.bins48 = new Float32Array(48);

    // Estado de normalización dinámica (AGC) y flujo espectral
    this.rollingPeak = 0.45;
    this.kickAvg = 0;
    this.snareAvg = 0;
    this.hatAvg = 0;
    this.prevKick = 0;
    this.prevSnare = 0;
    this.prevHat = 0;
    this.lastKickMs = 0;
    this.lastSnareMs = 0;
    this.lastHatMs = 0;

    this.frame = {
      ready: false,
      subBass: 0,
      bass: 0,
      lowMid: 0,
      mid: 0,
      highMid: 0,
      treble: 0,
      rms: 0,
      energy: 0,
      centroid: 0.35,
      peakFreq: 0,
      kickHit: 0,
      snareHit: 0,
      hatHit: 0,
      bands24: this.bands24,
      peaks24: this.peaks24,
      bands27: this.bands27,
      bins48: this.bins48,
      bins: this.bins48,
    };

    this.unsubCtx = audioRig.onContextReady((payload) => {
      this.mount(payload);
    });
  }

  async mount({ ctx, tap }) {
    if (this.disposed || this.booting || this.analyzer || !ctx || !tap) return;
    this.booting = true;

    try {
      const mod = await import('audiomotion-analyzer');
      if (this.disposed || this.analyzer) return;

      const AudioMotionAnalyzer = mod.default || mod.AudioMotionAnalyzer;
      this.analyzer = new AudioMotionAnalyzer({
        audioCtx: ctx,
        source: tap,
        connectSpeakers: false, // Solo análisis DSP: nunca duplica señal ni acopla micrófono
        useCanvas: false, // Headless: 0 dibujo 2D extra
        fftSize: 2048, // Ventana de ~42 ms (4× menos latencia que 8192)
        mode: 4, // 1/6 octava logarítmica (~52 bandas musicales de 28 Hz a 16 kHz)
        frequencyScale: 'log',
        channelLayout: 'single',
        minFreq: 28,
        maxFreq: 16000,
        minDecibels: -78,
        maxDecibels: -16,
        linearAmplitude: true,
        linearBoost: 1.15,
        smoothing: 0.22, // Ataque casi instantáneo; el decaimiento sedoso se aplica en la escena 3D
        weightingFilter: '',
        start: true,
      });
      this.frame.ready = true;
    } finally {
      this.booting = false;
    }
  }

  resample(bars, targetArr, usePeak = false, gain = 1) {
    const n = bars.length;
    const outLen = targetArr.length;
    if (!n) {
      targetArr.fill(0);
      return;
    }
    const maxSrc = n - 1;
    for (let i = 0; i < outLen; i++) {
      const pos = outLen > 1 ? (i / (outLen - 1)) * maxSrc : 0;
      const i0 = Math.floor(pos);
      const i1 = Math.min(maxSrc, i0 + 1);
      const frac = pos - i0;
      const v0 = usePeak ? bars[i0].peak[0] || 0 : bars[i0].value[0] || 0;
      const v1 = usePeak ? bars[i1].peak[0] || 0 : bars[i1].value[0] || 0;
      const val = (v0 * (1 - frac) + v1 * frac) * gain;
      targetArr[i] = val > 1 ? 1 : val;
    }
    // Suavizado espacial ligero entre bandas vecinas para transiciones orgánicas
    if (outLen >= 3) {
      let prev = targetArr[0];
      for (let i = 1; i < outLen - 1; i++) {
        const cur = targetArr[i];
        targetArr[i] = prev * 0.22 + cur * 0.56 + targetArr[i + 1] * 0.22;
        prev = cur;
      }
    }
  }

  sample(now = performance.now()) {
    const f = this.frame;
    const baseTel = audioRig.getTelemetry();
    const am = this.analyzer;

    if (!am || am.isDestroyed) {
      // Fallback fluido mientras carga el chunk lazy de audioMotion-analyzer
      f.subBass = baseTel.bass;
      f.bass = baseTel.bass;
      f.lowMid = baseTel.lowMid;
      f.mid = (baseTel.lowMid + baseTel.highMid) * 0.5;
      f.highMid = baseTel.highMid;
      f.treble = baseTel.treble;
      f.rms = baseTel.rms;
      f.energy = baseTel.rms;
      f.peakFreq = baseTel.peakFreq;
      f.kickHit = 0;
      f.snareHit = 0;
      f.hatHit = 0;
      if (baseTel.bins) {
        for (let i = 0; i < 48; i++) this.bins48[i] = baseTel.bins[i];
        for (let i = 0; i < 24; i++) this.bands24[i] = baseTel.bins[i * 2];
        for (let i = 0; i < 27; i++) this.bands27[i] = baseTel.bins[Math.min(47, Math.floor((i / 26) * 47))];
      }
      return f;
    }

    const bars = am.getBars();

    // Energías psicoacústicas precisas de audioMotion-analyzer
    const rawSub = am.getEnergy(28, 82) || 0;
    const rawBass = am.getEnergy('bass') || 0;
    const rawLowMid = am.getEnergy('lowMid') || 0;
    const rawMid = am.getEnergy('mid') || 0;
    const rawHighMid = am.getEnergy('highMid') || 0;
    const rawTreble = am.getEnergy('treble') || 0;
    const rawOverall = am.getEnergy() || 0;

    // Normalización dinámica moderada (AGC): equilibra temas suaves sin saturar los fuertes
    const instantMax = Math.max(rawSub, rawBass, rawLowMid, rawMid, rawHighMid, rawTreble, rawOverall);
    if (instantMax > this.rollingPeak) {
      this.rollingPeak += (instantMax - this.rollingPeak) * 0.14;
    } else {
      this.rollingPeak = Math.max(0.45, this.rollingPeak * 0.9975);
    }

    const signalGate = Math.min(1, Math.max(0, (instantMax - 0.025) / 0.065));
    const agcGain = 1 + ((0.72 / Math.max(0.45, this.rollingPeak)) - 1) * signalGate;
    const gain = Math.min(1.38, Math.max(0.85, agcGain));

    const clamp01 = (v) => (v <= 0 ? 0 : v >= 1 ? 1 : v);
    f.subBass = clamp01(rawSub * gain);
    f.bass = clamp01(rawBass * gain);
    f.lowMid = clamp01(rawLowMid * gain);
    f.mid = clamp01(rawMid * gain * 1.04);
    f.highMid = clamp01(rawHighMid * gain * 1.06);
    f.treble = clamp01(rawTreble * gain * 1.12);
    f.energy = clamp01(rawOverall * gain);
    f.rms = clamp01(Math.max(baseTel.rms * 0.85, f.energy * 0.9));
    f.peakFreq = baseTel.peakFreq;

    // Re-muestreo logarítmico exacto a 24 anillos, 27 cubos del Autómata y 48 bins polares
    this.resample(bars, this.bands24, false, gain);
    this.resample(bars, this.peaks24, true, gain);
    this.resample(bars, this.bands27, false, gain);
    this.resample(bars, this.bins48, false, gain);

    // Centroide espectral (brillo musical: 0 = sub-graves oscuros, 1 = agudos brillantes)
    let weightSum = 0;
    let energySum = 0;
    for (let i = 0; i < 24; i++) {
      const e = this.bands24[i];
      weightSum += e * (i / 23);
      energySum += e;
    }
    if (energySum > 0.08) {
      const targetCentroid = weightSum / energySum;
      f.centroid += (targetCentroid - f.centroid) * 0.16;
    } else {
      f.centroid += (0.35 - f.centroid) * 0.05;
    }

    // ─── Detector multi-banda de transientes de baja latencia (flujo espectral + pico instantáneo) ───
    // 1. BOMBO / SUB-BASS (28–135 Hz)
    const kickBand = (rawSub * 0.62 + rawBass * 0.38) * gain;
    this.kickAvg = this.kickAvg * 0.9 + kickBand * 0.1;
    const kickFlux = Math.max(0, kickBand - this.prevKick);
    const kickExcess = kickBand - this.kickAvg;
    this.prevKick = kickBand;

    let kickHit = 0;
    if (
      kickBand > 0.2 &&
      kickExcess > 0.085 &&
      kickFlux > 0.045 &&
      now - this.lastKickMs > 150
    ) {
      this.lastKickMs = now;
      kickHit = clamp01((kickExcess * 1.9 + kickFlux * 2.2) * 0.72);
    }
    f.kickHit = kickHit;

    // 2. TAMBOR / CLAP / ATAQUE VOCAL (650–3800 Hz)
    const snareBand = (rawMid * 0.55 + rawHighMid * 0.45) * gain;
    this.snareAvg = this.snareAvg * 0.9 + snareBand * 0.1;
    const snareFlux = Math.max(0, snareBand - this.prevSnare);
    const snareExcess = snareBand - this.snareAvg;
    this.prevSnare = snareBand;

    let snareHit = 0;
    if (
      snareBand > 0.18 &&
      snareExcess > 0.08 &&
      snareFlux > 0.042 &&
      now - this.lastSnareMs > 140
    ) {
      this.lastSnareMs = now;
      snareHit = clamp01((snareExcess * 1.9 + snareFlux * 2.2) * 0.68);
    }
    f.snareHit = snareHit;

    // 3. HI-HAT / PLATILLOS / BRILLO (5–16 kHz)
    const hatBand = rawTreble * gain;
    this.hatAvg = this.hatAvg * 0.89 + hatBand * 0.11;
    const hatFlux = Math.max(0, hatBand - this.prevHat);
    const hatExcess = hatBand - this.hatAvg;
    this.prevHat = hatBand;

    let hatHit = 0;
    if (
      hatBand > 0.14 &&
      hatExcess > 0.068 &&
      hatFlux > 0.036 &&
      now - this.lastHatMs > 105
    ) {
      this.lastHatMs = now;
      hatHit = clamp01((hatExcess * 2.0 + hatFlux * 2.2) * 0.62);
    }
    f.hatHit = hatHit;

    return f;
  }

  dispose() {
    this.disposed = true;
    this.unsubCtx?.();
    this.unsubCtx = null;
    if (this.analyzer) {
      this.analyzer.destroy();
      this.analyzer = null;
    }
  }
}
