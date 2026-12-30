import { useEffect, useRef, useState } from 'react';
import { audioRig } from '../audio/audioRig';
import { prefersReducedMotion } from '../lib/motion';
import { loadP5 } from '../lib/p5Loader';

const SKETCH_MODES = [
  { id: 'strings', label: 'Cuerdas', hint: 'pasá el mouse o hacé click para rasguear' },
  { id: 'flow', label: 'Flujo Perlin', hint: 'campo vectorial generativo reactivo al cursor y al audio' },
  { id: 'lissajous', label: 'Lissajous', hint: 'mové el cursor para modular las razones armónicas' },
];

const GUITAR_STRINGS = [
  { name: 'e4', freq: 329.63, weight: 1.0 },
  { name: 'B3', freq: 246.94, weight: 1.25 },
  { name: 'G3', freq: 196.0, weight: 1.55 },
  { name: 'D3', freq: 146.83, weight: 1.9 },
  { name: 'A2', freq: 110.0, weight: 2.3 },
  { name: 'E2', freq: 82.41, weight: 2.8 },
];

function hexToRgb(hex) {
  const clean = (hex || '#c8ff2e').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (!Number.isFinite(num)) return [200, 255, 46];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export default function P5SoundCanvas({ accentHex = '#c8ff2e', onToast }) {
  const wrapRef = useRef(null);
  const mountRef = useRef(null);
  const p5Ref = useRef(null);
  const modeRef = useRef('strings');
  const pausedRef = useRef(false);
  const visibleRef = useRef(false);
  const accentRef = useRef(hexToRgb(accentHex));
  const actionRef = useRef(null);

  const [mode, setMode] = useState('strings');
  const [paused, setPaused] = useState(false);
  const [hasSignal, setHasSignal] = useState(false);
  const signalRef = useRef(false);

  useEffect(() => {
    accentRef.current = hexToRgb(accentHex);
  }, [accentHex]);

  useEffect(() => {
    modeRef.current = mode;
    if (p5Ref.current && pausedRef.current) {
      p5Ref.current.redraw();
    }
  }, [mode]);

  useEffect(() => {
    pausedRef.current = paused;
    const inst = p5Ref.current;
    if (!inst) return;
    if (paused || !visibleRef.current) inst.noLoop();
    else if (!prefersReducedMotion()) inst.loop();
  }, [paused]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const mount = mountRef.current;
    if (!wrap || !mount) return undefined;

    const reduced = prefersReducedMotion();
    let cancelled = false;
    let started = false;
    let instance = null;
    let ro = null;
    let visIo = null;
    let loadIo = null;

    // Estado de física para los 3 modos p5.js (compatible con p5 v2.4.0)
    const strings = GUITAR_STRINGS.map((s) => ({
      ...s,
      amp: 0,
      phase: 0,
      pluckX: 0.5,
      hoverWas: 0,
    }));

    let particles = [];
    let noiseSeedOffset = 0;

    const initParticles = (p) => {
      const count = Math.min(130, Math.max(70, Math.floor((p.width * p.height) / 3200)));
      particles = Array.from({ length: count }, () => ({
        x: p.random(p.width),
        y: p.random(p.height),
        px: 0,
        py: 0,
        speed: p.random(0.9, 2.2),
        life: p.random(80, 260),
        age: p.random(0, 120),
      })).map((pt) => ({ ...pt, px: pt.x, py: pt.y }));
    };

    const syncP5Loop = () => {
      const inst = p5Ref.current;
      if (!inst) return;
      if (visibleRef.current && !pausedRef.current && !reduced && !document.hidden) {
        inst.loop();
      } else {
        inst.noLoop();
      }
    };
    document.addEventListener('visibilitychange', syncP5Loop);
    const strumAll = (withAudio = false) => {
      strings.forEach((s, i) => {
        s.amp = Math.max(s.amp, 20 + (strings.length - i) * 2.2);
        s.phase = i * 0.45;
        s.pluckX = 0.25 + (i / strings.length) * 0.5;
      });
      if (withAudio) {
        if (!audioRig.enabled) audioRig.setEnabled(true);
        audioRig.ensure();
        const chordName = audioRig.strumAcousticChord();
        onToast?.(`p5.js · acorde ${chordName} 🎸`);
      }
    };

    actionRef.current = () => {
      const m = modeRef.current;
      if (m === 'strings') {
        strumAll(true);
      } else if (m === 'flow') {
        noiseSeedOffset += 17.3;
        if (instance) {
          instance.noiseSeed(Math.floor(Math.random() * 99999));
          instance.background(8, 9, 13);
          initParticles(instance);
          if (pausedRef.current || reduced) instance.redraw();
        }
      } else {
        noiseSeedOffset += 1.4;
        if (instance && (pausedRef.current || reduced)) instance.redraw();
      }
    };

    const boot = () => {
      if (started || cancelled) return;
      started = true;
      loadIo?.disconnect();
      loadIo = null;

      loadP5()
        .then((P5) => {
          if (cancelled || !mountRef.current) return;
          mount.innerHTML = '';

      const sketch = (p) => {
        let prevMY = -1;
        let lastSoundPluck = 0;
        let lastDrawnMode = '';

        const drawStrings = (t, tel, wave, [ar, ag, ab]) => {
          p.background(8, 9, 13);

          // Sutil grilla de trastes
          p.stroke(255, 255, 255, 14);
          p.strokeWeight(1);
          const frets = 8;
          for (let f = 1; f < frets; f++) {
            const fx = (p.width / frets) * f;
            p.line(fx, 18, fx, p.height - 18);
          }

          // Onda FFT de fondo cuando hay audio
          if (wave && tel.rms > 0.015) {
            p.noFill();
            p.stroke(ar, ag, ab, 68);
            p.strokeWeight(1.5);
            p.beginShape();
            const step = Math.max(2, Math.floor(wave.length / 96));
            for (let i = 0; i < wave.length; i += step) {
              const x = p.map(i, 0, wave.length - 1, 0, p.width);
              const y = p.height * 0.5 + (wave[i] / 128 - 1) * (p.height * 0.38);
              p.vertex(x, y);
            }
            p.endShape();
          }

          const padY = p.height * 0.16;
          const spanY = p.height - padY * 2;
          const inside = p.mouseX >= 0 && p.mouseX <= p.width && p.mouseY >= 0 && p.mouseY <= p.height;

          strings.forEach((s, idx) => {
            const baseY = padY + (spanY / (strings.length - 1)) * idx;

            // Detectar cruce del cursor sobre la cuerda
            if (inside && prevMY >= 0) {
              const crossed =
                (prevMY < baseY && p.mouseY >= baseY) || (prevMY > baseY && p.mouseY <= baseY);
              if (crossed) {
                const vel = Math.min(28, Math.max(10, Math.abs(p.mouseY - prevMY) * 1.15));
                s.amp = Math.max(s.amp, vel);
                s.phase = 0;
                s.pluckX = p.constrain(p.mouseX / p.width, 0.1, 0.9);

                const now = performance.now();
                if (audioRig.enabled && now - lastSoundPluck > 45) {
                  lastSoundPluck = now;
                  audioRig.pluck(s.freq, 1.1, 0.38, { acoustic: true });
                }
              }
            }

            // Aporte orgánico del audio + decaimiento armónico
            const audioKick = tel.rms > 0.02 ? (idx < 2 ? tel.treble : idx < 4 ? tel.highMid : tel.bass) * 16 : 0;
            const totalAmp = Math.max(s.amp, audioKick);

            const energy = p.constrain(totalAmp / 22, 0, 1);
            const r = p.lerp(220, ar, energy);
            const g = p.lerp(220, ag, energy);
            const b = p.lerp(232, ab, energy);

            // Halo suave si vibra
            if (energy > 0.08) {
              p.noFill();
              p.stroke(ar, ag, ab, 45 + energy * 75);
              p.strokeWeight(s.weight + 4 * energy);
              p.beginShape();
              const segs = 44;
              for (let k = 0; k <= segs; k++) {
                const u = k / segs;
                const x = u * p.width;
                const envelope = Math.sin(u * p.PI);
                const skew = 1 - Math.abs(u - s.pluckX) * 0.45;
                const disp =
                  Math.sin(t * (14 + idx * 3.5) + s.phase) * totalAmp * envelope * skew +
                  Math.sin(u * p.PI * 2 + t * 8) * totalAmp * 0.22 * envelope;
                p.vertex(x, baseY + disp);
              }
              p.endShape();
            }

            // Cuerda nítida
            p.noFill();
            p.stroke(r, g, b, 155 + energy * 100);
            p.strokeWeight(s.weight);
            p.beginShape();
            const segs = 56;
            for (let k = 0; k <= segs; k++) {
              const u = k / segs;
              const x = u * p.width;
              const envelope = Math.sin(u * p.PI);
              const skew = 1 - Math.abs(u - s.pluckX) * 0.45;
              const disp =
                Math.sin(t * (14 + idx * 3.5) + s.phase) * totalAmp * envelope * skew +
                Math.sin(u * p.PI * 2 + t * 8) * totalAmp * 0.22 * envelope;
              p.vertex(x, baseY + disp);
            }
            p.endShape();

            // Etiqueta de afinación
            p.noStroke();
            p.fill(energy > 0.15 ? ar : 145, energy > 0.15 ? ag : 145, energy > 0.15 ? ab : 158, 220);
            p.text(s.name, 12, baseY - 6);

            s.amp *= 0.945;
            if (s.amp < 0.08) s.amp = 0;
          });

          prevMY = inside ? p.mouseY : -1;
        };

        const drawFlow = (t, tel, [ar, ag, ab]) => {
          // Estela suave semitransparente
          p.noStroke();
          p.fill(8, 9, 13, 24);
          p.rect(0, 0, p.width, p.height);

          const scale = 0.0042;
          const speedBoost = 1 + tel.bass * 2.4;
          const inside = p.mouseX >= 0 && p.mouseX <= p.width && p.mouseY >= 0 && p.mouseY <= p.height;

          particles.forEach((pt, idx) => {
            pt.px = pt.x;
            pt.py = pt.y;

            const n = p.noise(pt.x * scale, pt.y * scale, t * 0.14 + noiseSeedOffset);
            let angle = n * p.TWO_PI * 2.2;

            if (inside) {
              const dx = pt.x - p.mouseX;
              const dy = pt.y - p.mouseY;
              const d2 = dx * dx + dy * dy;
              if (d2 < 14000 && d2 > 4) {
                const swirl = Math.atan2(dy, dx) + p.PI * 0.45;
                const mix = 1 - Math.sqrt(d2) / 118;
                angle = p.lerp(angle, swirl, mix * 0.72);
              }
            }

            pt.x += Math.cos(angle) * pt.speed * speedBoost;
            pt.y += Math.sin(angle) * pt.speed * speedBoost;
            pt.age += 1;

            const out =
              pt.x < -4 || pt.x > p.width + 4 || pt.y < -4 || pt.y > p.height + 4 || pt.age > pt.life;

            if (out) {
              pt.x = p.random(p.width);
              pt.y = p.random(p.height);
              pt.px = pt.x;
              pt.py = pt.y;
              pt.age = 0;
              return;
            }

            const fade = Math.sin((pt.age / pt.life) * p.PI);
            const isAcc = idx % 3 !== 0;
            if (isAcc) p.stroke(ar, ag, ab, (75 + tel.rms * 140) * fade);
            else p.stroke(236, 235, 230, 85 * fade);

            p.strokeWeight(1.1 + tel.bass * 1.8);
            p.line(pt.px, pt.py, pt.x, pt.y);
          });
        };

        const drawLissajous = (t, tel, [ar, ag, ab]) => {
          p.background(8, 9, 13);

          const cx = p.width * 0.5;
          const cy = p.height * 0.5;
          const inside = p.mouseX >= 0 && p.mouseX <= p.width && p.mouseY >= 0 && p.mouseY <= p.height;

          // Ejes osciloscopio discretos
          p.stroke(255, 255, 255, 16);
          p.strokeWeight(1);
          p.line(cx, 12, cx, p.height - 12);
          p.line(12, cy, p.width - 12, cy);

          const fx = inside ? Math.round(p.map(p.mouseX, 0, p.width, 1, 7)) : 3;
          const fy = inside ? Math.round(p.map(p.mouseY, 0, p.height, 1, 6)) : 2;
          const rx = p.width * (0.32 + tel.lowMid * 0.08);
          const ry = p.height * (0.36 + tel.bass * 0.09);

          const layers = [
            { delta: 0, alpha: 225, w: 1.8 + tel.rms * 1.6, acc: true },
            { delta: 0.35, alpha: 95, w: 1.15, acc: true },
            { delta: -0.5, alpha: 70, w: 1.0, acc: false },
          ];

          layers.forEach((l) => {
            p.noFill();
            if (l.acc) p.stroke(ar, ag, ab, l.alpha);
            else p.stroke(236, 235, 230, l.alpha);
            p.strokeWeight(l.w);
            p.beginShape();
            const steps = 260;
            for (let i = 0; i <= steps; i++) {
              const a = (i / steps) * p.TWO_PI;
              const x = cx + Math.sin(fx * a + t * 0.72 + l.delta + noiseSeedOffset) * rx;
              const y = cy + Math.sin(fy * a + l.delta * 0.8) * ry;
              p.vertex(x, y);
            }
            p.endShape();
          });

          // Etiqueta matemática de la razón armónica
          p.noStroke();
          p.fill(155, 155, 168, 220);
          p.text(`a:b = ${fx}:${fy}`, 14, p.height - 14);
        };

        p.setup = () => {
          const w = Math.max(240, mount.clientWidth || 640);
          const h = Math.max(190, mount.clientHeight || 240);
          p.pixelDensity(Math.min(window.devicePixelRatio || 1, 2));
          p.createCanvas(w, h);
          p.textFont('JetBrains Mono, monospace');
          p.textSize(10);
          p.background(8, 9, 13);
          initParticles(p);
          if (reduced) p.noLoop();
        };

        p.draw = () => {
          const t = p.millis() * 0.001;
          const tel = audioRig.getTelemetry();
          const wave = audioRig.wave();
          const live = tel.rms > 0.018;
          if (live !== signalRef.current) {
            signalRef.current = live;
            setHasSignal(live);
          }

          const m = modeRef.current;
          if (m !== lastDrawnMode) {
            lastDrawnMode = m;
            p.background(8, 9, 13);
            if (m === 'flow') initParticles(p);
          }
          const acc = accentRef.current;
          if (m === 'strings') drawStrings(t, tel, wave, acc);
          else if (m === 'flow') drawFlow(t, tel, acc);
          else drawLissajous(t, tel, acc);
        };

        p.mousePressed = () => {
          const inside = p.mouseX >= 0 && p.mouseX <= p.width && p.mouseY >= 0 && p.mouseY <= p.height;
          if (!inside) return;
          if (modeRef.current === 'strings') {
            strumAll(true);
          } else if (modeRef.current === 'flow') {
            p.background(8, 9, 13);
            initParticles(p);
          }
          if (pausedRef.current || reduced) p.redraw();
        };
      };

      instance = new P5(sketch, mount);
      p5Ref.current = instance;

      // Pausar automáticamente cuando sale del viewport o se oculta la pestaña (0% CPU en reposo)
      visIo = new IntersectionObserver(
        ([entry]) => {
          visibleRef.current = Boolean(entry?.isIntersecting);
          syncP5Loop();
        },
        { threshold: 0.08 }
      );
      visIo.observe(wrap);

      if (typeof ResizeObserver !== 'undefined') {
        ro = new ResizeObserver(() => {
          if (!p5Ref.current || !mountRef.current) return;
          const w = Math.max(240, mountRef.current.clientWidth || 640);
          const h = Math.max(190, mountRef.current.clientHeight || 240);
          p5Ref.current.resizeCanvas(w, h);
          if (modeRef.current === 'flow') initParticles(p5Ref.current);
          if (pausedRef.current || reduced) p5Ref.current.redraw();
        });
        ro.observe(mount);
      }
      })
      .catch(() => {
        started = false;
      });
    };

    // No descargar ni parsear p5.js (~1.2 MB) hasta que el usuario se acerque a esta sección
    if (typeof IntersectionObserver !== 'undefined') {
      loadIo = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) boot();
        },
        { rootMargin: '450px 0px' }
      );
      loadIo.observe(wrap);
    } else {
      boot();
    }

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', syncP5Loop);
      ro?.disconnect();
      visIo?.disconnect();
      loadIo?.disconnect();
      p5Ref.current = null;
      instance?.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const currentMode = SKETCH_MODES.find((m) => m.id === mode) || SKETCH_MODES[0];

  return (
    <div
      ref={wrapRef}
      data-aos="fade-up"
      data-aos-delay="80"
      className="mt-10 overflow-hidden rounded-[24px] border border-white/10 bg-[#08090d]"
    >
      {/* Barra superior del sintetizador visual p5.js */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0c0d13] px-4 py-3 sm:px-5">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.03] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[#ecebe6]"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${hasSignal ? 'animate-pulse' : ''}`}
              style={{ background: 'var(--acc)' }}
            />
            p5.js · {hasSignal ? 'audio reactivo' : 'sketch interactivo'}
          </span>
          <span className="hidden truncate font-mono text-[11px] text-[#8d8d97] md:inline">
            {currentMode.hint}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
          <div className="inline-flex rounded-full border border-white/10 bg-black/40 p-0.5">
            {SKETCH_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                data-cursor="modo"
                className="rounded-full px-2.5 py-1 font-medium transition-all sm:px-3"
                style={
                  mode === m.id
                    ? { background: 'var(--acc)', color: '#000', fontWeight: 700 }
                    : { color: '#8d8d97' }
                }
              >
                {m.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => actionRef.current?.()}
            data-cursor={mode === 'strings' ? 'rasguear' : 'regenerar'}
            className="rounded-full border border-white/12 bg-white/[0.04] px-3 py-1.5 text-[#ecebe6] transition-colors hover:border-[var(--acc)] hover:text-[var(--acc)]"
          >
            {mode === 'strings' ? 'Rasguear' : 'Regenerar'}
          </button>

          <button
            type="button"
            onClick={() => setPaused((v) => !v)}
            data-cursor={paused ? 'reanudar' : 'pausar'}
            aria-label={paused ? 'Reanudar animación p5.js' : 'Pausar animación p5.js'}
            className="rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-1.5 text-[#8d8d97] transition-colors hover:border-white/30 hover:text-[#ecebe6]"
          >
            {paused ? '▶' : '❚❚'}
          </button>
        </div>
      </div>

      {/* Lienzo p5.js (touch-pan-y evita trabar el scroll vertical en móvil) */}
      <div
        ref={mountRef}
        data-cursor={mode === 'strings' ? 'rasguear' : 'interacción'}
        className="relative h-[220px] w-full touch-pan-y overflow-hidden sm:h-[260px]"
      />
    </div>
  );
}
