// Motor DSP headless sobre audioMotion-analyzer (useCanvas: false, connectSpeakers: false)
// Extrae 24 bandas logarítmicas particionadas en 3 zonas musicales aisladas con curvas
// psicoacústicas independientes, AGC por zona (graves, medios, agudos) y detección
// multi-banda de transientes de baja latencia (~20 ms) para la escena 3D.

import { audioRig } from './audioRig';

function buildLogFreqs(count, fMin, fMax) {
  const out = new Float32Array(count);
  const ratio = fMax / fMin;
  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) : 0;
    out[i] = fMin * Math.pow(ratio, t);
  }
  return out;
}

// Frecuencias centrales exactas por zona con bandas de guarda para aislamiento real:
// - Zona 1 (anillos 0–7):   30 – 175 Hz   (sub-graves, bombo y línea de bajo)
// - Zona 2 (anillos 8–15):  240 – 2900 Hz (cuerpo/bordonas de tambor, voces, guitarras, teclados)
// - Zona 3 (anillos 16–23): 3800 – 13500 Hz (hi-hats, platillos, ataque de púa, brillo y aire)
const ZONE1_FREQS_8 = buildLogFreqs(8, 30, 175);
const ZONE2_FREQS_8 = buildLogFreqs(8, 240, 2900);
const ZONE3_FREQS_8 = buildLogFreqs(8, 3800, 13500);

const RING_FREQS_24 = new Float32Array(24);
RING_FREQS_24.set(ZONE1_FREQS_8, 0);
RING_FREQS_24.set(ZONE2_FREQS_8, 8);
RING_FREQS_24.set(ZONE3_FREQS_8, 16);

// 48 bins dedicados por tercios (0..15 graves, 16..31 medios, 32..47 agudos puros para el anillo polar)
const BIN_FREQS_48 = new Float32Array(48);
BIN_FREQS_48.set(buildLogFreqs(16, 30, 175), 0);
BIN_FREQS_48.set(buildLogFreqs(16, 240, 2900), 16);
BIN_FREQS_48.set(buildLogFreqs(16, 3800, 13500), 32);

const clamp01 = (v) => (v <= 0 ? 0 : v >= 1 ? 1 : v);

function shapePerceptual(rawDbNorm, floor, exponent, tilt = 1) {
  if (rawDbNorm <= floor) return 0;
  const gated = (rawDbNorm - floor) / (1 - floor);
  return clamp01(Math.pow(gated, exponent) * tilt);
}

export class AudioMotionDsp {
  constructor() {
    this.analyzer = null;
    this.disposed = false;
    this.booting = false;
    this.unsubCtx = null;

    // Buffers reutilizables cero-GC
    this.bands24 = new Float32Array(24);
    this.peaks24 = new Float32Array(24);
    this.bassLayers = new Float32Array(3); // 0: sub (30–65Hz), 1: bombo (65–115Hz), 2: bajo (115–175Hz)
    this.bins48 = new Float32Array(48);

    // AGC independiente por zona: evita que el bombo/bajo aplaste la ganancia de voces, guitarras o hi-hats
    this.rollingBass = 0.52;
    this.rollingMid = 0.34;
    this.rollingTreble = 0.28;

    // Estado de flujo espectral multi-banda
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
      bassLayers: this.bassLayers,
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
        fftSize: 1024, // Ventana de ~21 ms: reduce a la mitad la latencia FFT frente a 2048
        mode: 4, // 1/6 octava logarítmica (~55 bandas musicales de 28 Hz a 16 kHz)
        frequencyScale: 'log',
        channelLayout: 'single',
        minFreq: 28,
        maxFreq: 16000,
        minDecibels: -78,
        maxDecibels: -18,
        linearAmplitude: false, // Escala dB psicoacústica: preserva presencia real de medios y agudos
        smoothing: 0.06, // Ataque inmediato sin retardo; la caída sedosa la aplica la escena 3D
        weightingFilter: '',
        start: true,
      });
      this.frame.ready = true;
    } catch {
      // Mantiene el fallback integrado de audioRig.getTelemetry() si falla la carga del chunk
    } finally {
      this.booting = false;
    }
  }

  // Lee energía logarítmica alrededor de una frecuencia o rango usando las barras 1/6-octava
  sampleBarFreq(bars, freqLo, freqHi, usePeak = false) {
    const n = bars.length;
    if (!n) return 0;

    let maxVal = 0;
    let sumVal = 0;
    let count = 0;
    let nearestVal = 0;
    let nearestDist = Infinity;
    const centerFreq = Math.sqrt(freqLo * freqHi);

    for (let i = 0; i < n; i++) {
      const b = bars[i];
      const bf = b.freq || 0;
      if (bf <= 0) continue;
      const v = usePeak ? b.peak[0] || 0 : b.value[0] || 0;

      if (bf >= freqLo && bf <= freqHi) {
        if (v > maxVal) maxVal = v;
        sumVal += v;
        count++;
      }

      const dist = Math.abs(Math.log2(bf / centerFreq));
      if (dist < nearestDist) {
        nearestDist = dist;
        nearestVal = v;
      }
    }

    if (count === 0) return nearestVal;
    // Mezcla pico + promedio de la sub-banda para capturar armónicos puntuales sin perder cuerpo
    const avgVal = sumVal / count;
    return maxVal * 0.65 + avgVal * 0.35;
  }

  smoothZoneSlice(arr, start, count) {
    const end = start + count - 1;
    let prev = arr[start];
    for (let i = start + 1; i < end; i++) {
      const cur = arr[i];
      arr[i] = prev * 0.18 + cur * 0.64 + arr[i + 1] * 0.18;
      prev = cur;
    }
  }

  sample(now = performance.now()) {
    const f = this.frame;
    const baseTel = audioRig.getTelemetry();
    const am = this.analyzer;

    if (!am || am.isDestroyed) {
      // Fallback compensado mientras carga el chunk lazy de audioMotion-analyzer
      f.subBass = baseTel.bass;
      f.bass = baseTel.bass;
      f.lowMid = clamp01(baseTel.lowMid * 1.45);
      f.mid = clamp01((baseTel.lowMid * 0.45 + baseTel.highMid * 0.55) * 1.75);
      f.highMid = clamp01(baseTel.highMid * 1.9);
      f.treble = clamp01(baseTel.treble * 2.4);
      f.rms = baseTel.rms;
      f.energy = baseTel.rms;
      f.peakFreq = baseTel.peakFreq;
      f.kickHit = 0;
      f.snareHit = 0;
      f.hatHit = 0;
      if (baseTel.bins) {
        for (let i = 0; i < 48; i++) {
          const boost = i < 16 ? 1 : i < 32 ? 1.7 : 2.35;
          this.bins48[i] = clamp01(baseTel.bins[i] * boost);
        }
        for (let i = 0; i < 24; i++) this.bands24[i] = this.bins48[i * 2];
        this.bassLayers[0] = baseTel.bass;
        this.bassLayers[1] = baseTel.bass;
        this.bassLayers[2] = baseTel.bass * 0.85;
      }
      return f;
    }

    const bars = Array.isArray(am._bars) ? am._bars : am.getBars();

    // ─── 1. Extracción psicoacústica por anillo en las 3 zonas aisladas ───
    let maxZ1 = 0;
    let maxZ2 = 0;
    let maxZ3 = 0;
    let sumZ1 = 0;
    let sumZ2 = 0;
    let sumZ3 = 0;

    for (let i = 0; i < 24; i++) {
      const fc = RING_FREQS_24[i];
      const fLo = fc * 0.88;
      const fHi = fc * 1.13;
      const rawVal = this.sampleBarFreq(bars, fLo, fHi, false);
      const rawPeak = this.sampleBarFreq(bars, fLo, fHi, true);

      let shaped = 0;
      let shapedPeak = 0;
      if (i < 8) {
        // Zona 1 (Graves 30–175 Hz): curva firme para que la figura respire con pegada limpia y vuelva al reposo
        shaped = shapePerceptual(rawVal, 0.28, 2.05, 1.0);
        shapedPeak = shapePerceptual(rawPeak, 0.28, 2.05, 1.0);
        if (shaped > maxZ1) maxZ1 = shaped;
        sumZ1 += shaped;
      } else if (i < 16) {
        // Zona 2 (Medios 240–2900 Hz): realza voces, guitarras, teclados y cuerpo/bordonas de tambor
        const midTilt = 1.0 + ((i - 8) / 7) * 0.16;
        shaped = shapePerceptual(rawVal, 0.22, 1.62, midTilt);
        shapedPeak = shapePerceptual(rawPeak, 0.22, 1.62, midTilt);
        if (shaped > maxZ2) maxZ2 = shaped;
        sumZ2 += shaped;
      } else {
        // Zona 3 (Agudos 3.8–13.5 kHz): compensa la caída natural de -4.5 dB/octava en hi-hats, platillos y brillo
        const highTilt = 1.06 + ((i - 16) / 7) * 0.28;
        shaped = shapePerceptual(rawVal, 0.15, 1.48, highTilt);
        shapedPeak = shapePerceptual(rawPeak, 0.15, 1.48, highTilt);
        if (shaped > maxZ3) maxZ3 = shaped;
        sumZ3 += shaped;
      }

      this.bands24[i] = shaped;
      this.peaks24[i] = shapedPeak;
    }

    // ─── 2. Normalización dinámica (AGC) independiente para cada una de las 3 zonas ───
    // Zona 1 (Graves): ganancia moderada para mantener la figura central sutil y controlada
    if (maxZ1 > this.rollingBass) {
      this.rollingBass += (maxZ1 - this.rollingBass) * 0.16;
    } else {
      this.rollingBass = Math.max(0.46, this.rollingBass * 0.997);
    }
    const gateBass = clamp01((maxZ1 - 0.035) / 0.09);
    const rawGainBass = 1 + (0.74 / Math.max(0.46, this.rollingBass) - 1) * gateBass;
    const gainBass = Math.min(1.42, Math.max(0.84, rawGainBass));

    // Zona 2 (Medios): ganancia propia independiente del bajo
    if (maxZ2 > this.rollingMid) {
      this.rollingMid += (maxZ2 - this.rollingMid) * 0.15;
    } else {
      this.rollingMid = Math.max(0.28, this.rollingMid * 0.9965);
    }
    const gateMid = clamp01((maxZ2 - 0.03) / 0.085);
    const rawGainMid = 1 + (0.78 / Math.max(0.28, this.rollingMid) - 1) * gateMid;
    const gainMid = Math.min(2.15, Math.max(0.88, rawGainMid));

    // Zona 3 (Agudos): ganancia propia independiente de graves y medios
    if (maxZ3 > this.rollingTreble) {
      this.rollingTreble += (maxZ3 - this.rollingTreble) * 0.16;
    } else {
      this.rollingTreble = Math.max(0.22, this.rollingTreble * 0.996);
    }
    const gateTreble = clamp01((maxZ3 - 0.028) / 0.075);
    const rawGainTreble = 1 + (0.78 / Math.max(0.22, this.rollingTreble) - 1) * gateTreble;
    const gainTreble = Math.min(2.65, Math.max(0.92, rawGainTreble));

    for (let i = 0; i < 24; i++) {
      const g = i < 8 ? gainBass : i < 16 ? gainMid : gainTreble;
      this.bands24[i] = clamp01(this.bands24[i] * g);
      this.peaks24[i] = clamp01(this.peaks24[i] * g);
    }

    // Suavizado espacial ligero estrictamente dentro de cada bloque de 8 anillos (cero contaminación entre zonas)
    this.smoothZoneSlice(this.bands24, 0, 8);
    this.smoothZoneSlice(this.bands24, 8, 8);
    this.smoothZoneSlice(this.bands24, 16, 8);

    // ─── 3. 48 bins logarítmicos con la misma curva psicoacústica + AGC por zona ───
    for (let i = 0; i < 48; i++) {
      const fc = BIN_FREQS_48[i];
      const rawVal = this.sampleBarFreq(bars, fc * 0.9, fc * 1.11, false);
      if (i < 16) {
        this.bins48[i] = clamp01(shapePerceptual(rawVal, 0.28, 2.05, 1.0) * gainBass);
      } else if (i < 32) {
        const midTilt = 1.0 + ((i - 16) / 15) * 0.16;
        this.bins48[i] = clamp01(shapePerceptual(rawVal, 0.22, 1.62, midTilt) * gainMid);
      } else {
        const highTilt = 1.06 + ((i - 32) / 15) * 0.28;
        this.bins48[i] = clamp01(shapePerceptual(rawVal, 0.15, 1.48, highTilt) * gainTreble);
      }
    }
    this.smoothZoneSlice(this.bins48, 0, 16);
    this.smoothZoneSlice(this.bins48, 16, 16);
    this.smoothZoneSlice(this.bins48, 32, 16);

    // ─── 4. Métricas macro por zona y sub-capas del Autómata (30–65 / 65–115 / 115–175 Hz) ───
    const subRaw = shapePerceptual(this.sampleBarFreq(bars, 30, 65, false), 0.28, 2.05, 1.0);
    const kickRaw = shapePerceptual(this.sampleBarFreq(bars, 65, 115, false), 0.28, 2.05, 1.0);
    const bassLineRaw = shapePerceptual(this.sampleBarFreq(bars, 115, 175, false), 0.28, 2.05, 1.0);

    this.bassLayers[0] = clamp01(subRaw * gainBass);
    this.bassLayers[1] = clamp01(kickRaw * gainBass);
    this.bassLayers[2] = clamp01(bassLineRaw * gainBass);

    const avgZ1 = (sumZ1 / 8) * gainBass;
    const avgZ2 = (sumZ2 / 8) * gainMid;
    const avgZ3 = (sumZ3 / 8) * gainTreble;

    f.subBass = this.bassLayers[0];
    f.bass = clamp01(maxZ1 * gainBass * 0.58 + avgZ1 * 0.42);
    f.lowMid = clamp01((this.bands24[8] + this.bands24[9] + this.bands24[10]) / 3);
    f.mid = clamp01(maxZ2 * gainMid * 0.52 + avgZ2 * 0.48);
    f.highMid = clamp01((this.bands24[13] + this.bands24[14] + this.bands24[15]) / 3);
    f.treble = clamp01(maxZ3 * gainTreble * 0.55 + avgZ3 * 0.45);
    f.energy = clamp01(f.bass * 0.4 + f.mid * 0.35 + f.treble * 0.25);
    f.rms = clamp01(Math.max(baseTel.rms * 0.85, f.energy * 0.9));
    f.peakFreq = baseTel.peakFreq;

    // Centroide espectral equilibrado sobre las 24 bandas ya ecualizadas
    let weightSum = 0;
    let energySum = 0;
    for (let i = 0; i < 24; i++) {
      const e = this.bands24[i];
      weightSum += e * (i / 23);
      energySum += e;
    }
    if (energySum > 0.08) {
      const targetCentroid = weightSum / energySum;
      f.centroid += (targetCentroid - f.centroid) * 0.18;
    } else {
      f.centroid += (0.35 - f.centroid) * 0.05;
    }

    // ─── 5. Detectores multi-banda de transientes sobre señales normalizadas por zona ───
    // 1. BOMBO / SUB-BASS (30–120 Hz) → figura central + ondas internas
    const kickBand = this.bassLayers[0] * 0.55 + this.bassLayers[1] * 0.45;
    this.kickAvg = this.kickAvg * 0.89 + kickBand * 0.11;
    const kickFlux = Math.max(0, kickBand - this.prevKick);
    const kickExcess = kickBand - this.kickAvg;
    this.prevKick = kickBand;

    let kickHit = 0;
    if (
      kickBand > 0.22 &&
      kickExcess > 0.085 &&
      kickFlux > 0.048 &&
      now - this.lastKickMs > 145
    ) {
      this.lastKickMs = now;
      kickHit = clamp01((kickExcess * 1.9 + kickFlux * 2.2) * 0.72);
    }
    f.kickHit = kickHit;

    // 2. TAMBOR / CLAP / ATAQUE DE VOZ Y GUITARRA (700–2900 Hz) → ondas intermedias (Zona 2)
    const snareBand =
      (this.bands24[11] +
        this.bands24[12] +
        this.bands24[13] * 1.15 +
        this.bands24[14] * 1.2 +
        this.bands24[15] * 1.15) /
      5.5;
    this.snareAvg = this.snareAvg * 0.89 + snareBand * 0.11;
    const snareFlux = Math.max(0, snareBand - this.prevSnare);
    const snareExcess = snareBand - this.snareAvg;
    this.prevSnare = snareBand;

    let snareHit = 0;
    if (
      snareBand > 0.2 &&
      snareExcess > 0.072 &&
      snareFlux > 0.042 &&
      now - this.lastSnareMs > 120
    ) {
      this.lastSnareMs = now;
      snareHit = clamp01((snareExcess * 2.0 + snareFlux * 2.3) * 0.74);
    }
    f.snareHit = snareHit;

    // 3. HI-HAT / PLATILLOS / BRILLO AGUDO (4.5–12.5 kHz) → ondas externas (Zona 3) + anillo polar
    const hatBand =
      (this.bands24[17] +
        this.bands24[18] * 1.15 +
        this.bands24[19] * 1.2 +
        this.bands24[20] * 1.2 +
        this.bands24[21] * 1.1) /
      5.65;
    this.hatAvg = this.hatAvg * 0.88 + hatBand * 0.12;
    const hatFlux = Math.max(0, hatBand - this.prevHat);
    const hatExcess = hatBand - this.hatAvg;
    this.prevHat = hatBand;

    let hatHit = 0;
    if (
      hatBand > 0.18 &&
      hatExcess > 0.062 &&
      hatFlux > 0.038 &&
      now - this.lastHatMs > 80
    ) {
      this.lastHatMs = now;
      hatHit = clamp01((hatExcess * 2.1 + hatFlux * 2.35) * 0.72);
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
