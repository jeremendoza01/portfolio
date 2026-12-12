// Perfil de calidad adaptativo: reduce DPR, sombras y partículas en móviles / equipos modestos
let cached = null;

export function getQuality() {
  if (cached) return cached;
  const ua = navigator.userAgent || '';
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || window.matchMedia('(pointer: coarse)').matches;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;
  const low = mobile || cores <= 4 || mem <= 4;
  const dprCap = mobile ? 1.5 : low ? 1.5 : 2;

  cached = {
    mobile,
    low,
    dpr: Math.min(window.devicePixelRatio || 1, dprCap),
    shadows: !mobile,
    shadowSize: low ? 512 : 1024,
    particles: mobile ? 3000 : low ? 4800 : 7500,
    dust: mobile ? 40 : 110,
    antialias: !mobile,
  };
  return cached;
}

export function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Temporizador propio (THREE.Clock está deprecado en las últimas versiones)
export class FrameTimer {
  constructor() {
    this.last = performance.now();
    this.elapsed = 0;
    this.delta = 0;
  }

  tick() {
    const now = performance.now();
    this.delta = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.elapsed += this.delta;
    return this.delta;
  }

  // Evita un salto enorme de dt al volver de una pestaña oculta
  reset() {
    this.last = performance.now();
  }
}
