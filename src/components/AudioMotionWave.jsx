import { useEffect, useRef, useState } from 'react';
import { audioRig } from '../audio/audioRig';
import { prefersReducedMotion } from '../lib/motion';

function hexToRgb(hex) {
  const clean = (hex || '#c8ff2e').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (!Number.isFinite(num)) return [200, 255, 46];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function mixWithWhite([r, g, b], ratio = 0.45) {
  const mix = (c) => Math.round(c + (255 - c) * ratio);
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}

const VARIANT_OPTIONS = {
  lab: {
    fftSize: 2048,
    smoothing: 0.68,
    lineWidth: 2.4,
    fillAlpha: 0.36,
    reflexRatio: 0.28,
    reflexAlpha: 0.24,
    reflexBright: 1,
    minFreq: 28,
    maxFreq: 16000,
    minDecibels: -82,
    maxDecibels: -20,
  },
  overlay: {
    fftSize: 2048,
    smoothing: 0.65,
    lineWidth: 1.9,
    fillAlpha: 0.22,
    reflexRatio: 0,
    reflexAlpha: 0,
    reflexBright: 1,
    minFreq: 28,
    maxFreq: 16000,
    minDecibels: -84,
    maxDecibels: -22,
  },
  lcd: {
    fftSize: 2048,
    smoothing: 0.62,
    lineWidth: 1.75,
    fillAlpha: 0.28,
    reflexRatio: 0,
    reflexAlpha: 0,
    reflexBright: 1,
    minFreq: 45,
    maxFreq: 14000,
    minDecibels: -82,
    maxDecibels: -20,
  },
};

function applyAccentGradient(analyzer, accentHex) {
  const rgb = hexToRgb(accentHex);
  const [r, g, b] = rgb;
  analyzer.registerGradient('portfolio-wave', {
    bgColor: '#06070a',
    colorStops: [
      { pos: 0, level: 1, color: mixWithWhite(rgb, 0.45) },
      { pos: 0.28, level: 0.72, color: accentHex },
      { pos: 0.72, level: 0.28, color: `rgba(${r}, ${g}, ${b}, 0.72)` },
      { pos: 1, level: 0, color: `rgba(${r}, ${g}, ${b}, 0.24)` },
    ],
  });
  analyzer.gradient = 'portfolio-wave';
}

export default function AudioMotionWave({
  accentHex = '#c8ff2e',
  variant = 'lab',
  active = true,
  className = '',
  'aria-hidden': ariaHidden = true,
}) {
  const containerRef = useRef(null);
  const analyzerRef = useRef(null);
  const visibleRef = useRef(true);

  const accentHexRef = useRef(accentHex);
  const variantRef = useRef(variant);
  const activeRef = useRef(active);

  accentHexRef.current = accentHex;
  variantRef.current = variant;
  activeRef.current = active;

  const [ready, setReady] = useState(false);

  // Montaje seguro en React 19 Strict Mode + limpieza total al desmontar
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    let cancelled = false;
    let booting = false;
    let io = null;

    const syncRunning = () => {
      const inst = analyzerRef.current;
      if (!inst || inst.isDestroyed) return;
      if (activeRef.current && visibleRef.current) inst.start();
      else inst.stop();
    };

    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        ([entry]) => {
          visibleRef.current = entry?.isIntersecting ?? true;
          syncRunning();
        },
        { threshold: 0.02, rootMargin: '80px' },
      );
      io.observe(container);
    }

    const mountAnalyzer = async ({ ctx, tap }) => {
      if (cancelled || booting || analyzerRef.current || !containerRef.current || !ctx || !tap) return;
      booting = true;

      try {
        const mod = await import('audiomotion-analyzer');
        if (cancelled || !containerRef.current || analyzerRef.current) return;

        const AudioMotionAnalyzer = mod.default || mod.AudioMotionAnalyzer;
        const preset = VARIANT_OPTIONS[variantRef.current] || VARIANT_OPTIONS.lab;
        const reduced = prefersReducedMotion();

        // Evita cualquier canvas residual en remontajes rápidos (Strict Mode)
        containerRef.current.replaceChildren();

        const analyzer = new AudioMotionAnalyzer(containerRef.current, {
          audioCtx: ctx,
          source: tap,
          connectSpeakers: false, // Sin salida a parlantes: evita acoples de micrófono y audio duplicado
          mode: 10, // Curva / onda continua con relleno suave
          frequencyScale: 'log',
          channelLayout: 'single',
          overlay: true,
          showBgColor: false,
          bgAlpha: 0,
          showScaleX: false,
          showScaleY: false,
          showFPS: false,
          showPeaks: false,
          loRes: false, // Render HiDPI nativo (devicePixelRatio)
          maxFPS: reduced ? 24 : 0,
          start: false,
          ...preset,
        });

        // Asegura encuadre responsive exacto en pantallas HiDPI sin desbordamiento
        analyzer.canvas.style.display = 'block';
        analyzer.canvas.style.width = '100%';
        analyzer.canvas.style.height = '100%';
        analyzer.canvas.style.maxWidth = '100%';

        applyAccentGradient(analyzer, accentHexRef.current);

        analyzerRef.current = analyzer;
        setReady(true);
        syncRunning();
      } catch {
        // Fallback visual silencioso (línea base de acento) si falla la carga del chunk
      } finally {
        booting = false;
      }
    };

    const unsubContext = audioRig.onContextReady(mountAnalyzer);

    return () => {
      cancelled = true;
      unsubContext();
      io?.disconnect();
      if (analyzerRef.current) {
        analyzerRef.current.destroy();
        analyzerRef.current = null;
      }
      container.replaceChildren();
    };
  }, []);

  // Sincroniza el degradado al cambiar la paleta de acento de la app
  useEffect(() => {
    const inst = analyzerRef.current;
    if (!inst || inst.isDestroyed) return;
    applyAccentGradient(inst, accentHex);
  }, [accentHex]);

  // Actualiza parámetros de suavizado/reflejo al alternar entre vista completa y capa overlay
  useEffect(() => {
    const inst = analyzerRef.current;
    if (!inst || inst.isDestroyed) return;
    const preset = VARIANT_OPTIONS[variant] || VARIANT_OPTIONS.lab;
    inst.setOptions(preset);
    applyAccentGradient(inst, accentHexRef.current);
  }, [variant]);

  // Pausa/reanuda el loop de dibujo según estado activo
  useEffect(() => {
    const inst = analyzerRef.current;
    if (!inst || inst.isDestroyed) return;
    if (active && visibleRef.current) inst.start();
    else inst.stop();
  }, [active]);

  const posClass = /\b(absolute|fixed|sticky|relative)\b/.test(className) ? '' : 'relative';

  return (
    <div
      aria-hidden={ariaHidden}
      className={`${posClass} overflow-hidden ${className}`.trim()}
    >
      <div
        ref={containerRef}
        className="h-full w-full [&>canvas]:block [&>canvas]:h-full [&>canvas]:w-full"
      />
      {!ready && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] opacity-35"
          style={{
            background: `linear-gradient(90deg, transparent 0%, ${accentHex} 50%, transparent 100%)`,
          }}
        />
      )}
    </div>
  );
}
