import { useEffect, useRef } from 'react';
import { audioRig } from '../audio/audioRig';
import { prefersReducedMotion } from '../lib/motion';

function hexToRgb(hex) {
  const clean = (hex || '#c8ff2e').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (!Number.isFinite(num)) return [200, 255, 46];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

// Lavado atmosférico volumétrico sutil compartido por las secciones (da profundidad viva sin tapar el texto)
function drawAmbientWash(ctx, w, h, t, [ar, ag, ab], [sr, sg, sb], seed = 0, boost = 1) {
  const x1 = w * (0.24 + Math.sin(t * 0.17 + seed) * 0.11);
  const y1 = h * (0.3 + Math.cos(t * 0.14 + seed * 1.4) * 0.12);
  const r1 = Math.max(w, h) * 0.48;
  const g1 = ctx.createRadialGradient(x1, y1, 0, x1, y1, r1);
  g1.addColorStop(0, `rgba(${ar},${ag},${ab},${Math.min(0.16, 0.075 * boost).toFixed(3)})`);
  g1.addColorStop(0.55, `rgba(${ar},${ag},${ab},${Math.min(0.06, 0.024 * boost).toFixed(3)})`);
  g1.addColorStop(1, `rgba(${ar},${ag},${ab},0)`);
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, w, h);

  const x2 = w * (0.76 + Math.cos(t * 0.15 + seed * 2.1) * 0.11);
  const y2 = h * (0.72 + Math.sin(t * 0.19 + seed) * 0.11);
  const r2 = Math.max(w, h) * 0.44;
  const g2 = ctx.createRadialGradient(x2, y2, 0, x2, y2, r2);
  g2.addColorStop(0, `rgba(${sr},${sg},${sb},${Math.min(0.15, 0.07 * boost).toFixed(3)})`);
  g2.addColorStop(0.55, `rgba(${sr},${sg},${sb},${Math.min(0.05, 0.022 * boost).toFixed(3)})`);
  g2.addColorStop(1, `rgba(${sr},${sg},${sb},0)`);
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, w, h);
}

// Bus global compartido para cursor y clicks (1 solo listener en window para todas las secciones)
const sharedPointer = {
  clientX: -9999,
  clientY: -9999,
  active: false,
  clickListeners: new Set(),
  refCount: 0,
  onMove: null,
  onDown: null,
  onLeave: null,
};

function attachGlobalPointer(onClick) {
  if (sharedPointer.refCount === 0 && typeof window !== 'undefined') {
    sharedPointer.onMove = (e) => {
      if (e.pointerType === 'touch') return;
      sharedPointer.clientX = e.clientX;
      sharedPointer.clientY = e.clientY;
      sharedPointer.active = true;
    };
    sharedPointer.onDown = (e) => {
      sharedPointer.clientX = e.clientX;
      sharedPointer.clientY = e.clientY;
      sharedPointer.clickListeners.forEach((fn) => fn(e.clientX, e.clientY));
    };
    sharedPointer.onLeave = () => {
      sharedPointer.active = false;
    };
    window.addEventListener('pointermove', sharedPointer.onMove, { passive: true });
    window.addEventListener('pointerdown', sharedPointer.onDown, { passive: true });
    document.addEventListener('pointerleave', sharedPointer.onLeave);
  }
  sharedPointer.refCount += 1;
  sharedPointer.clickListeners.add(onClick);

  return () => {
    sharedPointer.clickListeners.delete(onClick);
    sharedPointer.refCount = Math.max(0, sharedPointer.refCount - 1);
    if (sharedPointer.refCount === 0 && typeof window !== 'undefined') {
      window.removeEventListener('pointermove', sharedPointer.onMove);
      window.removeEventListener('pointerdown', sharedPointer.onDown);
      document.removeEventListener('pointerleave', sharedPointer.onLeave);
      sharedPointer.onMove = null;
      sharedPointer.onDown = null;
      sharedPointer.onLeave = null;
    }
  };
}

// ============================================================================
// Escena 1: CONSTELLATION (Sobre mí — red de nodos, paquetes de señal y aurora)
// ============================================================================
function createConstellationRenderer() {
  let nodes = [];
  let signals = [];
  let W = 0;
  let H = 0;

  const init = (w, h) => {
    W = w;
    H = h;
    const count = Math.min(78, Math.max(34, Math.floor((w * h) / 19000)));
    nodes = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.34,
      vy: (Math.random() - 0.5) * 0.34,
      r: 1.6 + Math.random() * 1.7,
      phase: Math.random() * Math.PI * 2,
    }));
    signals = [];
  };

  const draw = (ctx, w, h, t, ptr, ripples, [ar, ag, ab]) => {
    if (Math.abs(w - W) > 40 || Math.abs(h - H) > 40 || !nodes.length) init(w, h);
    ctx.clearRect(0, 0, w, h);
    drawAmbientWash(ctx, w, h, t, [ar, ag, ab], [42, 198, 194], 0.6);

    const linkDist = w < 640 ? 130 : 175;
    const linkDist2 = linkDist * linkDist;
    const cursorR = 275;
    const cursorR2 = cursorR * cursorR;

    if (ptr.inside) {
      const aura = ctx.createRadialGradient(ptr.x, ptr.y, 0, ptr.x, ptr.y, cursorR);
      aura.addColorStop(0, `rgba(${ar},${ag},${ab},0.13)`);
      aura.addColorStop(0.55, `rgba(${ar},${ag},${ab},0.04)`);
      aura.addColorStop(1, `rgba(${ar},${ag},${ab},0)`);
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, w, h);
    }

    // Actualizar nodos
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      n.x += n.vx;
      n.y += n.vy;

      if (ptr.inside) {
        const dx = ptr.x - n.x;
        const dy = ptr.y - n.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < cursorR2 && d2 > 4) {
          const d = Math.sqrt(d2);
          const pull = (1 - d / cursorR) * 0.055;
          n.x += (dx / d) * pull * 9;
          n.y += (dy / d) * pull * 9;
        }
      }

      for (let r = 0; r < ripples.length; r++) {
        const rp = ripples[r];
        const dx = n.x - rp.x;
        const dy = n.y - rp.y;
        const d = Math.hypot(dx, dy);
        const band = Math.abs(d - rp.radius);
        if (band < 46 && d > 1) {
          const push = (1 - band / 46) * (1 - rp.progress) * 2.2;
          n.x += (dx / d) * push;
          n.y += (dy / d) * push;
        }
      }

      if (n.x < -12) n.x = w + 12;
      else if (n.x > w + 12) n.x = -12;
      if (n.y < -12) n.y = h + 12;
      else if (n.y > h + 12) n.y = -12;
    }

    // Aristas entre nodos
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > linkDist2) continue;

        const prox = 1 - Math.sqrt(d2) / linkDist;
        let boost = 0;
        if (ptr.inside) {
          const mx = (a.x + b.x) * 0.5 - ptr.x;
          const my = (a.y + b.y) * 0.5 - ptr.y;
          const md = Math.hypot(mx, my);
          if (md < cursorR) boost = 1 - md / cursorR;
        }

        if (boost > 0.05) {
          ctx.lineWidth = 1.0 + boost * 0.65;
          ctx.strokeStyle = `rgba(${ar},${ag},${ab},${(0.14 + prox * 0.48 * boost).toFixed(3)})`;
        } else {
          ctx.lineWidth = 1;
          ctx.strokeStyle = `rgba(236,235,230,${(prox * 0.145).toFixed(3)})`;
        }
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        // Sembrar paquetes luminosos autónomos que viajan por las aristas activas
        if (signals.length < 7 && prox > 0.25 && Math.random() < 0.0025) {
          signals.push({ a: i, b: j, p: 0, speed: 0.011 + Math.random() * 0.014 });
        }
      }
    }

    // Pulsos luminosos recorriendo conexiones de la constelación
    for (let s = signals.length - 1; s >= 0; s--) {
      const sig = signals[s];
      sig.p += sig.speed;
      const na = nodes[sig.a];
      const nb = nodes[sig.b];
      if (!na || !nb || sig.p >= 1) {
        signals.splice(s, 1);
        continue;
      }
      const sx = na.x + (nb.x - na.x) * sig.p;
      const sy = na.y + (nb.y - na.y) * sig.p;
      const fade = Math.sin(sig.p * Math.PI);
      const halo = ctx.createRadialGradient(sx, sy, 0, sx, sy, 11);
      halo.addColorStop(0, `rgba(${ar},${ag},${ab},${(0.82 * fade).toFixed(3)})`);
      halo.addColorStop(1, `rgba(${ar},${ag},${ab},0)`);
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sx, sy, 11, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(255,255,255,${(0.85 * fade).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Conexiones directas al cursor + nodos
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      let focus = 0;
      if (ptr.inside) {
        const d = Math.hypot(n.x - ptr.x, n.y - ptr.y);
        if (d < cursorR) {
          focus = 1 - d / cursorR;
          ctx.strokeStyle = `rgba(${ar},${ag},${ab},${(focus * 0.54).toFixed(3)})`;
          ctx.lineWidth = 1.15;
          ctx.beginPath();
          ctx.moveTo(n.x, n.y);
          ctx.lineTo(ptr.x, ptr.y);
          ctx.stroke();
        }
      }

      const breathe = 0.5 + 0.5 * Math.sin(t * 1.4 + n.phase);
      const rad = n.r + focus * 2.4;
      ctx.beginPath();
      ctx.arc(n.x, n.y, rad, 0, Math.PI * 2);
      if (focus > 0.08) {
        ctx.fillStyle = `rgba(${ar},${ag},${ab},${(0.42 + focus * 0.56).toFixed(3)})`;
      } else {
        ctx.fillStyle =
          i % 4 === 0
            ? `rgba(${ar},${ag},${ab},${(0.2 + breathe * 0.16).toFixed(3)})`
            : `rgba(236,235,230,${(0.2 + breathe * 0.15).toFixed(3)})`;
      }
      ctx.fill();
    }

    // Ondas expansivas al click
    for (let r = 0; r < ripples.length; r++) {
      const rp = ripples[r];
      if (rp.radius <= 0) continue;
      ctx.strokeStyle = `rgba(${ar},${ag},${ab},${((1 - rp.progress) * 0.55).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
  };

  return { init, draw };
}

// ============================================================================
// Escena 2: BLUEPRINT (Proyectos — plano técnico con cruces + trazas de circuito)
// ============================================================================
function createBlueprintRenderer() {
  let traces = [];
  let W = 0;
  let H = 0;
  let step = 56;

  const spawnTrace = (w, h, startX = null, startY = null, dir = null) => {
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    const [dx, dy] = dir || dirs[Math.floor(Math.random() * 4)];
    const x = startX ?? Math.round((Math.random() * w) / step) * step;
    const y = startY ?? Math.round((Math.random() * h) / step) * step;
    return {
      x,
      y,
      dx,
      dy,
      speed: 1.4 + Math.random() * 1.5,
      len: 42 + Math.random() * 68,
      life: 110 + Math.random() * 120,
      age: 0,
      boosted: startX !== null,
    };
  };

  const init = (w, h) => {
    W = w;
    H = h;
    step = w < 640 ? 48 : 56;
    const count = w < 640 ? 9 : 15;
    traces = Array.from({ length: count }, () => spawnTrace(w, h));
  };

  const onClick = (x, y) => {
    if (!W || !H) return;
    const gx = Math.round(x / step) * step;
    const gy = Math.round(y / step) * step;
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    dirs.forEach((d) => {
      if (traces.length < 32) traces.push(spawnTrace(W, H, gx, gy, d));
    });
  };

  const draw = (ctx, w, h, t, ptr, ripples, [ar, ag, ab]) => {
    if (Math.abs(w - W) > 40 || Math.abs(h - H) > 40 || !traces.length) init(w, h);
    ctx.clearRect(0, 0, w, h);
    drawAmbientWash(ctx, w, h, t, [56, 189, 248], [ar, ag, ab], 2.1);

    const cols = Math.ceil(w / step) + 1;
    const rows = Math.ceil(h / step) + 1;
    const radius = 280;
    // Haz de escaneo técnico suave que recorre el plano CAD periódicamente
    const scanX = ((t * 58) % (w + 320)) - 160;
    const scanGrad = ctx.createLinearGradient(scanX - 110, 0, scanX + 20, 0);
    scanGrad.addColorStop(0, `rgba(${ar},${ag},${ab},0)`);
    scanGrad.addColorStop(0.85, `rgba(${ar},${ag},${ab},0.045)`);
    scanGrad.addColorStop(1, `rgba(${ar},${ag},${ab},0)`);
    ctx.fillStyle = scanGrad;
    ctx.fillRect(Math.max(0, scanX - 110), 0, 130, h);

    // Resplandor radial bajo el cursor
    if (ptr.inside) {
      const grad = ctx.createRadialGradient(ptr.x, ptr.y, 0, ptr.x, ptr.y, radius);
      grad.addColorStop(0, `rgba(${ar},${ag},${ab},0.16)`);
      grad.addColorStop(0.55, `rgba(${ar},${ag},${ab},0.05)`);
      grad.addColorStop(1, `rgba(${ar},${ag},${ab},0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    // Líneas guía de retícula muy finas para dar presencia de plano técnico
    ctx.strokeStyle = 'rgba(236,235,230,0.032)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let ix = 0; ix <= cols; ix++) {
      const x = ix * step + 0.5;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let iy = 0; iy <= rows; iy++) {
      const y = iy * step + 0.5;
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    // Cruces técnicas (+) en cada intersección
    for (let iy = 0; iy <= rows; iy++) {
      const y = iy * step;
      for (let ix = 0; ix <= cols; ix++) {
        const x = ix * step;
        let boost = 0;
        if (ptr.inside) {
          const d = Math.hypot(x - ptr.x, y - ptr.y);
          if (d < radius) boost = 1 - d / radius;
        }
        const scanDist = Math.abs(x - scanX);
        if (scanDist < 90) {
          boost = Math.max(boost, (1 - scanDist / 90) * 0.42);
        }
        const wave = Math.sin(ix * 0.45 + iy * 0.35 - t * 0.7) * 0.5 + 0.5;
        const size = 3.2 + boost * 5.2;

        if (boost > 0.06) {
          ctx.lineWidth = 1 + boost * 0.7;
          ctx.strokeStyle = `rgba(${ar},${ag},${ab},${(0.24 + boost * 0.68).toFixed(3)})`;
        } else {
          ctx.lineWidth = 1;
          ctx.strokeStyle = `rgba(236,235,230,${(0.1 + wave * 0.075).toFixed(3)})`;
        }

        ctx.beginPath();
        ctx.moveTo(x - size, y);
        ctx.lineTo(x + size, y);
        ctx.moveTo(x, y - size);
        ctx.lineTo(x, y + size);
        ctx.stroke();
      }
    }

    // Trazas de circuito viajando por los ejes
    for (let i = traces.length - 1; i >= 0; i--) {
      const tr = traces[i];
      tr.x += tr.dx * tr.speed;
      tr.y += tr.dy * tr.speed;
      tr.age += 1;

      const out = tr.x < -tr.len || tr.x > w + tr.len || tr.y < -tr.len || tr.y > h + tr.len || tr.age > tr.life;
      if (out) {
        if (tr.boosted && traces.length > 15) {
          traces.splice(i, 1);
        } else {
          traces[i] = spawnTrace(w, h);
        }
        continue;
      }

      const fade = Math.sin((tr.age / tr.life) * Math.PI);
      const tx = tr.x - tr.dx * tr.len;
      const ty = tr.y - tr.dy * tr.len;
      const grad = ctx.createLinearGradient(tx, ty, tr.x, tr.y);
      grad.addColorStop(0, `rgba(${ar},${ag},${ab},0)`);
      grad.addColorStop(1, `rgba(${ar},${ag},${ab},${((tr.boosted ? 0.88 : 0.54) * fade).toFixed(3)})`);

      ctx.strokeStyle = grad;
      ctx.lineWidth = tr.boosted ? 2.0 : 1.45;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tr.x, tr.y);
      ctx.stroke();

      ctx.fillStyle = `rgba(${ar},${ag},${ab},${((tr.boosted ? 0.98 : 0.78) * fade).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, tr.boosted ? 2.8 : 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let r = 0; r < ripples.length; r++) {
      const rp = ripples[r];
      ctx.strokeStyle = `rgba(${ar},${ag},${ab},${((1 - rp.progress) * 0.45).toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(rp.x - rp.radius * 0.7, rp.y - rp.radius * 0.7, rp.radius * 1.4, rp.radius * 1.4);
    }
  };

  return { init, draw, onClick };
}

// ============================================================================
// Escena 3: SOUNDWAVES (Música · JAM JDK — cintas aurora armónicas y motas reactivas)
// ============================================================================
function createSoundwavesRenderer() {
  const bands = [
    { yRatio: 0.14, amp: 20, freq: 0.0052, speed: 0.52, accent: false, ribbon: false },
    { yRatio: 0.26, amp: 26, freq: 0.0046, speed: -0.44, accent: true, ribbon: true },
    { yRatio: 0.39, amp: 30, freq: 0.006, speed: 0.65, accent: true, ribbon: false },
    { yRatio: 0.52, amp: 34, freq: 0.0044, speed: -0.54, accent: true, ribbon: true },
    { yRatio: 0.65, amp: 28, freq: 0.0058, speed: 0.58, accent: false, ribbon: false },
    { yRatio: 0.78, amp: 24, freq: 0.0048, speed: -0.48, accent: true, ribbon: true },
    { yRatio: 0.9, amp: 18, freq: 0.0062, speed: 0.5, accent: false, ribbon: false },
  ];
  let sparks = [];
  let W = 0;
  let H = 0;

  const init = (w, h) => {
    W = w;
    H = h;
    const count = w < 640 ? 12 : 20;
    sparks = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vy: 0.22 + Math.random() * 0.45,
      r: 1.2 + Math.random() * 1.9,
      phase: Math.random() * Math.PI * 2,
      green: Math.random() < 0.38,
    }));
  };

  const draw = (ctx, w, h, t, ptr, ripples, [ar, ag, ab]) => {
    if (Math.abs(w - W) > 40 || Math.abs(h - H) > 40 || !sparks.length) init(w, h);
    ctx.clearRect(0, 0, w, h);
    const tel = audioRig.getTelemetry();
    const audioBoost = 1 + tel.bass * 2.1 + tel.rms * 1.1;
    const stepX = w < 640 ? 14 : 10;

    drawAmbientWash(ctx, w, h, t, [30, 215, 96], [ar, ag, ab], 3.4, 1 + tel.rms * 1.2);

    if (ptr.inside) {
      const glow = ctx.createRadialGradient(ptr.x, ptr.y, 0, ptr.x, ptr.y, 290);
      glow.addColorStop(0, `rgba(${ar},${ag},${ab},0.13)`);
      glow.addColorStop(0.6, `rgba(${ar},${ag},${ab},0.035)`);
      glow.addColorStop(1, `rgba(${ar},${ag},${ab},0)`);
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
    }

    for (let b = 0; b < bands.length; b++) {
      const band = bands[b];
      const baseY = h * band.yRatio;
      const distY = ptr.inside ? Math.abs(ptr.y - baseY) : 999;
      const yProx = Math.max(0, 1 - distY / 270);

      ctx.beginPath();
      for (let x = 0; x <= w + stepX; x += stepX) {
        let disp =
          Math.sin(x * band.freq + t * band.speed + b * 1.3) * band.amp * audioBoost +
          Math.cos(x * band.freq * 1.8 - t * band.speed * 0.7 + b) * (band.amp * 0.4);

        if (ptr.inside) {
          const dx = x - ptr.x;
          const env = Math.exp(-(dx * dx) / 42000) * yProx;
          disp += Math.sin(dx * 0.025 - t * 3.4) * 34 * env;
        }

        for (let r = 0; r < ripples.length; r++) {
          const rp = ripples[r];
          const d = Math.hypot(x - rp.x, baseY - rp.y);
          const ring = Math.exp(-Math.pow((d - rp.radius) / 40, 2)) * (1 - rp.progress);
          disp += Math.sin((d - rp.radius) * 0.12) * 24 * ring;
        }

        const y = baseY + disp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }

      const alpha = band.accent ? 0.2 + yProx * 0.48 + tel.rms * 0.28 : 0.13 + yProx * 0.28;
      ctx.strokeStyle =
        band.accent || yProx > 0.18
          ? `rgba(${ar},${ag},${ab},${Math.min(0.85, alpha).toFixed(3)})`
          : `rgba(236,235,230,${Math.min(0.45, alpha).toFixed(3)})`;
      ctx.lineWidth = band.accent ? 1.8 + yProx * 1.3 : 1.25 + yProx * 0.8;
      ctx.stroke();

      // Velo aurora translúcido debajo de las ondas principales
      if (band.ribbon) {
        ctx.lineTo(w + stepX, baseY + 95);
        ctx.lineTo(0, baseY + 95);
        ctx.closePath();
        const rib = ctx.createLinearGradient(0, baseY - 26, 0, baseY + 95);
        rib.addColorStop(0, `rgba(${ar},${ag},${ab},${(0.055 + yProx * 0.06 + tel.rms * 0.09).toFixed(3)})`);
        rib.addColorStop(1, `rgba(${ar},${ag},${ab},0)`);
        ctx.fillStyle = rib;
        ctx.fill();
      }
    }

    // Motas musicales flotando suavemente hacia arriba
    const liftSpeed = 1 + tel.bass * 2.2;
    for (let i = 0; i < sparks.length; i++) {
      const sp = sparks[i];
      sp.y -= sp.vy * liftSpeed;
      sp.x += Math.sin(t * 0.9 + sp.phase) * 0.25;
      if (sp.y < -12) {
        sp.y = h + 12;
        sp.x = Math.random() * w;
      }
      const tw = 0.45 + 0.55 * Math.sin(t * 2.0 + sp.phase);
      const rad = sp.r * (1 + tel.treble * 0.7);
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, rad, 0, Math.PI * 2);
      ctx.fillStyle = sp.green
        ? `rgba(30,215,96,${(0.24 + tw * 0.34).toFixed(3)})`
        : `rgba(${ar},${ag},${ab},${(0.22 + tw * 0.36).toFixed(3)})`;
      ctx.fill();
    }

    // Anillos de resonancia (como surcos de vinilo al click)
    for (let r = 0; r < ripples.length; r++) {
      const rp = ripples[r];
      if (rp.radius <= 0) continue;
      ctx.strokeStyle = `rgba(${ar},${ag},${ab},${((1 - rp.progress) * 0.56).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
  };

  return { init, draw };
}

// ============================================================================
// Escena 4: MATRIX (Stack · Rig JM-24 — pared de pads luminosos con estela)
// ============================================================================
function createMatrixRenderer() {
  let energy = new Float32Array(0);
  let cols = 0;
  let rows = 0;
  let cell = 54;
  let W = 0;
  let H = 0;

  const init = (w, h) => {
    W = w;
    H = h;
    cell = w < 640 ? 44 : 56;
    cols = Math.ceil(w / cell);
    rows = Math.ceil(h / cell);
    energy = new Float32Array(cols * rows);
  };

  const draw = (ctx, w, h, t, ptr, ripples, [ar, ag, ab]) => {
    if (Math.abs(w - W) > 40 || Math.abs(h - H) > 40 || !energy.length) init(w, h);
    ctx.clearRect(0, 0, w, h);
    drawAmbientWash(ctx, w, h, t, [179, 140, 255], [ar, ag, ab], 4.8);

    const tel = audioRig.getTelemetry();
    const pad = 6;
    const size = cell - pad;
    const ptrCol = ptr.inside ? Math.floor(ptr.x / cell) : -99;
    const ptrRow = ptr.inside ? Math.floor(ptr.y / cell) : -99;

    // Pulso ambiental autónomo tipo hardware synth en reposo (da vida al panel incluso sin tocar)
    if (energy.length && Math.random() < 0.08) {
      const ri = Math.floor(Math.random() * energy.length);
      energy[ri] = Math.max(energy[ri], 0.24 + Math.random() * 0.22);
    }

    // Estela reactiva al tocar las teclas del Rig JM-24
    if (tel.rms > 0.015) {
      const hits = tel.rms > 0.12 ? 3 : 1;
      for (let hIdx = 0; hIdx < hits; hIdx++) {
        if (Math.random() < Math.min(0.85, tel.rms * 2.2 + 0.15)) {
          const ri = Math.floor(Math.random() * energy.length);
          energy[ri] = Math.max(energy[ri], Math.min(1.0, 0.48 + tel.rms * 1.1));
        }
      }
    }

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        let e = energy[idx] * 0.955;

        if (ptr.inside) {
          const dc = c - ptrCol;
          const dr = r - ptrRow;
          const dist = Math.hypot(dc, dr);
          if (dist < 3.2) {
            e = Math.max(e, (1 - dist / 3.2) * 1.0);
          }
        }

        const cx = c * cell + cell * 0.5;
        const cy = r * cell + cell * 0.5;
        for (let k = 0; k < ripples.length; k++) {
          const rp = ripples[k];
          const d = Math.hypot(cx - rp.x, cy - rp.y);
          if (Math.abs(d - rp.radius) < cell * 1.05) {
            e = Math.max(e, (1 - rp.progress) * 0.95);
          }
        }

        energy[idx] = e < 0.008 ? 0 : e;

        const x = c * cell + pad * 0.5;
        const y = r * cell + pad * 0.5;
        const shimmer = 0.5 + 0.5 * Math.sin(c * 0.45 + r * 0.35 + t * 0.9);

        if (e > 0.02) {
          ctx.fillStyle = `rgba(${ar},${ag},${ab},${(e * 0.26).toFixed(3)})`;
          ctx.strokeStyle = `rgba(${ar},${ag},${ab},${(0.16 + e * 0.64).toFixed(3)})`;
          ctx.lineWidth = 1.15;
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(x, y, size, size, 8);
          else ctx.rect(x, y, size, size);
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.strokeStyle = `rgba(236,235,230,${(0.045 + shimmer * 0.06).toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(x, y, size, size, 8);
          else ctx.rect(x, y, size, size);
          ctx.stroke();
        }
      }
    }
  };

  return { init, draw };
}

// ============================================================================
// Escena 5: TOPOGRAPHY (Historia Académica — curvas de nivel matemáticas reactivas)
// ============================================================================
function createTopographyRenderer() {
  const draw = (ctx, w, h, t, ptr, ripples, [ar, ag, ab]) => {
    ctx.clearRect(0, 0, w, h);
    drawAmbientWash(ctx, w, h, t, [59, 130, 246], [ar, ag, ab], 6.2);

    if (ptr.inside) {
      const aura = ctx.createRadialGradient(ptr.x, ptr.y, 0, ptr.x, ptr.y, 270);
      aura.addColorStop(0, `rgba(${ar},${ag},${ab},0.13)`);
      aura.addColorStop(0.55, `rgba(${ar},${ag},${ab},0.035)`);
      aura.addColorStop(1, `rgba(${ar},${ag},${ab},0)`);
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, w, h);
    }

    const lines = w < 640 ? 11 : 16;
    const stepX = w < 640 ? 16 : 12;
    const padY = h * 0.07;
    const spanY = h - padY * 2;

    for (let l = 0; l < lines; l++) {
      const frac = lines > 1 ? l / (lines - 1) : 0.5;
      const baseY = padY + spanY * frac;
      const distY = ptr.inside ? Math.abs(ptr.y - baseY) : 999;
      const lineFocus = Math.max(0, 1 - distY / 260);
      const beaconX = l % 3 === 0 ? ((t * (42 + l * 4) + l * 137) % (w + 120)) - 60 : -999;
      let beaconY = baseY;

      ctx.beginPath();
      for (let x = 0; x <= w + stepX; x += stepX) {
        const nx = x / Math.max(320, w);
        let y =
          baseY +
          Math.sin(nx * 5.2 + t * 0.35 + l * 0.55) * 18 +
          Math.cos(nx * 9.5 - t * 0.26 + l * 0.85) * 8;

        if (ptr.inside) {
          const dx = x - ptr.x;
          const dy = baseY - ptr.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 84000) {
            const g = Math.exp(-d2 / 29000);
            y += (dy >= 0 ? 1 : -1) * 36 * g;
          }
        }

        for (let r = 0; r < ripples.length; r++) {
          const rp = ripples[r];
          const d = Math.hypot(x - rp.x, baseY - rp.y);
          const ring = Math.exp(-Math.pow((d - rp.radius) / 46, 2)) * (1 - rp.progress);
          y -= 24 * ring;
        }

        if (beaconX > -40 && Math.abs(x - beaconX) <= stepX) beaconY = y;

        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }

      if (lineFocus > 0.1) {
        ctx.strokeStyle = `rgba(${ar},${ag},${ab},${(0.16 + lineFocus * 0.52).toFixed(3)})`;
        ctx.lineWidth = 1.2 + lineFocus * 1.1;
      } else if (l % 3 === 0) {
        ctx.strokeStyle = `rgba(${ar},${ag},${ab},0.16)`;
        ctx.lineWidth = 1.15;
      } else {
        ctx.strokeStyle = 'rgba(236,235,230,0.115)';
        ctx.lineWidth = 1;
      }
      ctx.stroke();

      // Destello trazador recorriendo las curvas de nivel principales
      if (beaconX >= 0 && beaconX <= w) {
        const glow = ctx.createRadialGradient(beaconX, beaconY, 0, beaconX, beaconY, 12);
        glow.addColorStop(0, `rgba(${ar},${ag},${ab},0.75)`);
        glow.addColorStop(1, `rgba(${ar},${ag},${ab},0)`);
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(beaconX, beaconY, 12, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.arc(beaconX, beaconY, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  return { init: () => {}, draw };
}

// ============================================================================
// Escena 6: STARFIELD (Audio Lab · Modo Ondas — partículas reactivas al audio)
// ============================================================================
function createStarfieldRenderer() {
  let stars = [];
  let W = 0;
  let H = 0;

  const init = (w, h) => {
    W = w;
    H = h;
    const count = Math.min(105, Math.max(46, Math.floor((w * h) / 13000)));
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      z: 0.35 + Math.random() * 0.9,
      vx: (Math.random() - 0.5) * 0.26,
      vy: -0.1 - Math.random() * 0.25,
      phase: Math.random() * Math.PI * 2,
    }));
  };

  const draw = (ctx, w, h, t, ptr, ripples, [ar, ag, ab]) => {
    if (Math.abs(w - W) > 40 || Math.abs(h - H) > 40 || !stars.length) init(w, h);
    ctx.clearRect(0, 0, w, h);

    const tel = audioRig.getTelemetry();
    const speedBoost = 1 + tel.bass * 3.8;

    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      s.x += s.vx * speedBoost;
      s.y += s.vy * s.z * speedBoost;

      if (s.y < -10) {
        s.y = h + 10;
        s.x = Math.random() * w;
      }
      if (s.x < -10) s.x = w + 10;
      else if (s.x > w + 10) s.x = -10;

      const px = s.x + (ptr.inside ? ((ptr.x - w * 0.5) / w) * 32 * s.z : 0);
      const py = s.y + (ptr.inside ? ((ptr.y - h * 0.5) / h) * 24 * s.z : 0);

      let near = 0;
      if (ptr.inside) {
        const d = Math.hypot(px - ptr.x, py - ptr.y);
        if (d < 210) {
          near = 1 - d / 210;
          ctx.strokeStyle = `rgba(${ar},${ag},${ab},${(near * 0.34).toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(ptr.x, ptr.y);
          ctx.stroke();
        }
      }

      const twinkle = 0.55 + 0.45 * Math.sin(t * 2.2 + s.phase);
      const r = (1.1 + s.z * 1.4) * (1 + tel.bass * 0.8 + near * 0.9);

      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      if (near > 0.08 || i % 3 === 0) {
        ctx.fillStyle = `rgba(${ar},${ag},${ab},${Math.min(0.95, 0.28 + twinkle * 0.28 + tel.treble * 0.4 + near * 0.45).toFixed(3)})`;
      } else {
        ctx.fillStyle = `rgba(236,235,230,${Math.min(0.7, 0.22 + twinkle * 0.24).toFixed(3)})`;
      }
      ctx.fill();
    }

    for (let r = 0; r < ripples.length; r++) {
      const rp = ripples[r];
      if (rp.radius <= 0) continue;
      ctx.strokeStyle = `rgba(${ar},${ag},${ab},${((1 - rp.progress) * 0.48).toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
  };

  return { init, draw };
}

const RENDERERS = {
  constellation: createConstellationRenderer,
  blueprint: createBlueprintRenderer,
  soundwaves: createSoundwavesRenderer,
  matrix: createMatrixRenderer,
  topography: createTopographyRenderer,
  starfield: createStarfieldRenderer,
};

export default function InteractiveSectionBg({
  variant = 'constellation',
  accentHex = '#c8ff2e',
  active = true,
  fullBleed = true,
  className = '',
}) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const accentRef = useRef(hexToRgb(accentHex));
  const activeRef = useRef(active);
  const controlRef = useRef(null);

  accentRef.current = hexToRgb(accentHex);
  activeRef.current = active;

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return undefined;

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const reduced = prefersReducedMotion();
    const factory = RENDERERS[variant] || RENDERERS.constellation;
    const renderer = factory();

    let width = 0;
    let height = 0;
    let visible = false;
    let rafId = 0;
    const startTs = performance.now();
    const ripples = [];
    const smoothPtr = { x: -9999, y: -9999, inside: false };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = Math.max(240, wrap.clientWidth || window.innerWidth);
      height = Math.max(200, wrap.clientHeight || 480);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderer.init(width, height);
    };

    const drawFrame = (now) => {
      const t = (now - startTs) * 0.001;
      const rect = wrap.getBoundingClientRect();

      if (sharedPointer.active) {
        const lx = sharedPointer.clientX - rect.left;
        const ly = sharedPointer.clientY - rect.top;
        const isIn = lx >= -80 && lx <= rect.width + 80 && ly >= -80 && ly <= rect.height + 80;
        if (isIn) {
          if (!smoothPtr.inside) {
            smoothPtr.x = lx;
            smoothPtr.y = ly;
          } else {
            smoothPtr.x += (lx - smoothPtr.x) * 0.16;
            smoothPtr.y += (ly - smoothPtr.y) * 0.16;
          }
          smoothPtr.inside = true;
        } else {
          smoothPtr.inside = false;
        }
      } else {
        smoothPtr.inside = false;
      }

      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        const rawProgress = (now - rp.start) / rp.dur;
        if (rawProgress >= 1) {
          ripples.splice(i, 1);
          continue;
        }
        rp.progress = Math.max(0, Math.min(1, rawProgress));
        rp.radius = Math.max(0, rp.maxR * (1 - Math.pow(1 - rp.progress, 3)));
      }

      renderer.draw(ctx, width, height, t, smoothPtr, ripples, accentRef.current);
    };

    const tick = (now) => {
      rafId = 0;
      if (!visible || !activeRef.current || document.hidden) return;
      drawFrame(now);
      if (!reduced) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const startLoop = () => {
      if (rafId || !visible || !activeRef.current || document.hidden) return;
      if (reduced) {
        drawFrame(performance.now());
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    controlRef.current = { startLoop, stopLoop };

    const handleGlobalClick = (cx, cy) => {
      if (!visible || !activeRef.current || reduced) return;
      const rect = wrap.getBoundingClientRect();
      const lx = cx - rect.left;
      const ly = cy - rect.top;
      if (lx < 0 || lx > rect.width || ly < 0 || ly > rect.height) return;
      if (ripples.length < 4) {
        ripples.push({
          x: lx,
          y: ly,
          radius: 0,
          maxR: Math.min(340, Math.max(180, width * 0.24)),
          progress: 0,
          start: performance.now(),
          dur: 950,
        });
      }
      renderer.onClick?.(lx, ly);
    };

    resize();
    const detachPointer = attachGlobalPointer(handleGlobalClick);

    const onVisChange = () => {
      if (document.hidden) stopLoop();
      else startLoop();
    };
    document.addEventListener('visibilitychange', onVisChange);

    let ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => {
        resize();
        if (visible && activeRef.current) drawFrame(performance.now());
      });
      ro.observe(wrap);
    }

    let io = null;
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        ([entry]) => {
          visible = Boolean(entry?.isIntersecting);
          if (visible) startLoop();
          else stopLoop();
        },
        { threshold: 0.01, rootMargin: '80px 0px' },
      );
      io.observe(wrap);
    } else {
      visible = true;
      startLoop();
    }

    return () => {
      controlRef.current = null;
      stopLoop();
      detachPointer();
      document.removeEventListener('visibilitychange', onVisChange);
      ro?.disconnect();
      io?.disconnect();
    };
  }, [variant]);

  // Pausa/reanuda instantáneamente cuando cambia `active` (ej. Audio Lab al alternar modo Ondas)
  useEffect(() => {
    if (active) controlRef.current?.startLoop();
    else controlRef.current?.stopLoop();
  }, [active]);

  const fadeMask = fullBleed
    ? {
        maskImage: 'linear-gradient(to bottom, transparent 0%, black 11%, black 89%, transparent 100%)',
        WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, black 11%, black 89%, transparent 100%)',
      }
    : undefined;

  const zClass = /\bz-/.test(className) ? '' : 'z-0';

  return (
    <div
      ref={wrapRef}
      aria-hidden="true"
      style={fadeMask}
      className={`pointer-events-none absolute inset-y-0 ${zClass} overflow-hidden ${
        fullBleed ? 'left-1/2 w-screen -translate-x-1/2' : 'inset-x-0'
      } ${className}`.trim()}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}
