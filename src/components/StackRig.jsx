import SectionSignature from './anime/SectionSignature';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { gsap, prefersReducedMotion } from '../lib/motion';
import { audioRig } from '../audio/audioRig';
import { BLACK_KEYS, SOFT_SKILLS, STACK_CATS, WHITE_KEYS } from '../data/portfolioData';
import AudioMotionWave from './AudioMotionWave';
import InteractiveSectionBg from './InteractiveSectionBg';
import KineticGridField from './anime/KineticGridField';

const CAT_COLOR = {
  lang: 'var(--c-lang)',
  fw: 'var(--c-fw)',
  db: 'var(--c-db)',
  tool: 'var(--c-tool)',
};

export default function StackRig({ accentHex = '#c8ff2e', onToast }) {
  const sectionRef = useRef(null);
  const langBarRefs = useRef([]);
  const gridRef = useRef(null);

  const [audioMode, setAudioMode] = useState(audioRig.mode);
  const [sectionVisible, setSectionVisible] = useState(false);
  const [activeMidis, setActiveMidis] = useState({});
  const [lcd, setLcd] = useState({
    cat: 'guitarra · listo',
    name: 'tocá una tecla',
    desc: '24 herramientas del stack con sonido real de guitarra',
  });

  const keyTimersRef = useRef({});
  const pointerDownRef = useRef(false);
  const visibleRef = useRef(false);

  const [finePointer, setFinePointer] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const onChange = (e) => setFinePointer(e.matches);
    setFinePointer(mq.matches);
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else mq.addListener?.(onChange);
    return () => {
      if (mq.removeEventListener) mq.removeEventListener('change', onChange);
      else mq.removeListener?.(onChange);
    };
  }, []);

  const keyByMidi = useMemo(() => {
    const map = {};
    [...WHITE_KEYS, ...BLACK_KEYS].forEach((k) => {
      map[k.midi] = k;
    });
    return map;
  }, []);

  const hotToMidi = useMemo(() => {
    const map = {};
    [...WHITE_KEYS, ...BLACK_KEYS].forEach((k) => {
      map[k.hot] = k.midi;
    });
    return map;
  }, []);

  const flashKey = useCallback((visualMidi, durationMs = 240) => {
    setActiveMidis((prev) => ({ ...prev, [visualMidi]: true }));
    clearTimeout(keyTimersRef.current[visualMidi]);
    keyTimersRef.current[visualMidi] = setTimeout(() => {
      setActiveMidis((prev) => {
        if (!prev[visualMidi]) return prev;
        const copy = { ...prev };
        delete copy[visualMidi];
        return copy;
      });
    }, durationMs);
  }, []);

  const pressKey = useCallback(
    (midi, { sound = true, dur = 0.55, overrideLcd = null } = {}) => {
      const k = keyByMidi[midi];
      if (!k) return;
      flashKey(midi, Math.max(160, dur * 550));
      if (overrideLcd) {
        setLcd(overrideLcd);
      } else {
        setLcd({
          cat: `${audioRig.mode === 'guitar' ? 'eléctrica strat' : 'acústica roja'} · ${STACK_CATS[k.cat]}`,
          name: k.name,
          desc: k.desc,
        });
      }
      if (sound) {
        audioRig.note(midi, dur);
        // Onda elástica desde la posición proporcional de la tecla, con el color de su categoría
        const whiteIdx = WHITE_KEYS.findIndex((w) => w.midi === midi);
        const fx = whiteIdx >= 0 ? (whiteIdx + 0.5) / WHITE_KEYS.length : ((k.pos ?? 0) + 1) / (WHITE_KEYS.length || 14);
        gridRef.current?.ripple(fx, k.cat);
      }
    },
    [flashKey, keyByMidi]
  );

  useEffect(() => {
    const unsub = audioRig.subscribe(({ mode }) => setAudioMode(mode));
    const onUp = () => {
      pointerDownRef.current = false;
    };
    window.addEventListener('pointerup', onUp);
    return () => {
      unsub();
      window.removeEventListener('pointerup', onUp);
      Object.values(keyTimersRef.current).forEach((id) => clearTimeout(id));
      keyTimersRef.current = {};
    };
  }, []);

  // Atajos de teclado físico cuando Stack está visible
  useEffect(() => {
    const onKeyDown = (e) => {
      if (!visibleRef.current) return;
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (/input|textarea|select/i.test(document.activeElement?.tagName || '')) return;
      const k = (e.key || '').toLowerCase();
      if (hotToMidi[k] !== undefined) {
        if (!audioRig.enabled) audioRig.setEnabled(true);
        pressKey(hotToMidi[k]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hotToMidi, pressKey]);

  // Visibilidad de la sección (activa atajos de teclado y pausa el analizador fuera de vista)
  useEffect(() => {
    const sec = sectionRef.current;
    if (!sec) return undefined;

    const io = new IntersectionObserver(
      (entries) => {
        const isVis = entries[0]?.isIntersecting ?? false;
        visibleRef.current = isVis;
        setSectionVisible(isVis);
      },
      { rootMargin: '100px' }
    );
    io.observe(sec);

    return () => {
      io.disconnect();
    };
  }, []);

  // GSAP ScrollTrigger para barras de idiomas
  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    const sec = sectionRef.current;
    if (!sec) return undefined;
    const ctx = gsap.context(() => {
      gsap.from(langBarRefs.current.filter(Boolean), {
        scaleX: 0,
        transformOrigin: 'left center',
        duration: 1.0,
        stagger: 0.14,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: langBarRefs.current[0],
          start: 'top 90%',
          once: true,
        },
      });
    }, sec);
    return () => ctx.revert();
  }, []);

  const toggleMode = () => {
    const next = audioRig.mode === 'guitar' ? 'acoustic' : 'guitar';
    audioRig.setMode(next);
    setLcd((prev) => ({
      ...prev,
      cat: `${next === 'guitar' ? 'eléctrica strat' : 'acústica roja'} · listo`,
    }));
    onToast?.(next === 'guitar' ? 'tono: guitarra eléctrica Strat 🎸' : 'tono: guitarra acústica roja 🪕');
  };

  return (
    <section
      id="stack"
      ref={sectionRef}
      data-state="4"
      className="relative mx-auto max-w-[1440px] px-[var(--pad)] py-[clamp(64px,10vh,150px)]"
    >
      <InteractiveSectionBg variant="matrix" accentHex={accentHex} />

      <div
        data-aos="fade-up"
        className="relative z-[1] mb-[clamp(40px,6.5vh,72px)] flex flex-wrap items-baseline gap-x-5 gap-y-3.5 border-b border-white/10 pb-5"
      >
        <SectionSignature />
        <span
          className="grid h-11 w-11 flex-none place-items-center self-center rounded-full border font-mono text-[13px]"
          style={{ borderColor: 'var(--acc)', color: 'var(--acc)' }}
        >
          05
        </span>
        <h2 className="font-display text-[clamp(32px,5.8vw,88px)] font-extrabold uppercase leading-[0.95] tracking-[-0.03em]">
          Stack
        </h2>
        <span className="w-full font-mono text-xs text-[#8d8d97] md:ml-auto md:w-auto">
          instrumento · 24 herramientas
        </span>
      </div>

      <p data-aos="fade-up" data-aos-delay="60" className="relative z-[1] mb-10 max-w-[780px] text-[clamp(17px,1.55vw,20px)] text-[#8d8d97]">
        Mis herramientas, en forma de instrumento. <b className="text-[#ecebe6]">Tocá las teclas</b> (o usá tu teclado:{' '}
        <kbd>Z</kbd>–<kbd>M</kbd> y <kbd>Q</kbd>–<kbd>U</kbd>) y alterná entre{' '}
        <b className="text-[#ecebe6]">guitarra eléctrica Strat</b> o <b className="text-[#ecebe6]">guitarra acústica</b>.
      </p>

      <div
        data-aos="fade-up"
        data-aos-delay="100"
        className="relative z-[1] rounded-[28px] border border-white/15 p-[clamp(16px,2.4vw,30px)]"
        style={{
          background: 'linear-gradient(180deg, #1a1a21, #111116)',
          boxShadow: '0 40px 80px -30px rgba(0, 0, 0, .8), inset 0 1px 0 rgba(255, 255, 255, .07)',
        }}
      >
        {/* Panel superior */}
        <div className="mb-5 grid grid-cols-1 items-center gap-5 xl:grid-cols-[auto_1fr_auto]">
          <div className="flex flex-col">
            <span className="font-mono text-[26px] font-bold tracking-[-0.02em]">JM-24</span>
            <small className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#8d8d97]">dual guitar rig</small>
          </div>

          <div
            className="lcd-scan relative h-24 overflow-hidden rounded-[14px] border border-[#23262a] bg-[#07090a]"
            style={{ boxShadow: 'inset 0 0 30px rgba(var(--acc-rgb), .06), inset 0 2px 8px rgba(0, 0, 0, .8)' }}
          >
            <AudioMotionWave
              accentHex={accentHex}
              variant="lcd"
              active={sectionVisible}
              className="pointer-events-none absolute inset-0 opacity-85"
            />
            <KineticGridField
              ref={gridRef}
              className="absolute right-3 top-2.5 z-[1] hidden h-[30px] w-[88px] sm:block"
            />
            <div
              className="relative z-[1] flex h-full flex-col justify-center px-3.5 font-mono sm:px-5 sm:pr-28"
              style={{ color: 'var(--acc)', textShadow: '0 0 8px rgba(var(--acc-rgb), .6)' }}
            >
              <span className="truncate text-[10px] uppercase tracking-[0.15em] opacity-75">{lcd.cat}</span>
              <span className="truncate text-[17px] font-bold leading-tight sm:text-[21px]">{lcd.name}</span>
              <span className="truncate text-[11px] opacity-80 sm:text-xs">{lcd.desc}</span>
            </div>
          </div>

          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between xl:flex-col xl:items-end">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={toggleMode}
                data-cursor="tono"
                className="btn-sweep btn-sweep-ghost inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-[13px] font-semibold"
              >
                <i className="bx bx-slider text-base" />
                <span>{audioMode === 'guitar' ? 'eléctrica' : 'acústica'}</span>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-x-3.5 gap-y-1 font-mono text-[10.5px] text-[#8d8d97]">
              <span><i className="mr-1.5 inline-block h-2 w-2 rounded-[2px] bg-[#ffd43b]" />lenguajes</span>
              <span><i className="mr-1.5 inline-block h-2 w-2 rounded-[2px] bg-[#5ce1ff]" />frameworks</span>
              <span><i className="mr-1.5 inline-block h-2 w-2 rounded-[2px] bg-[#ff6b9d]" />bases de datos</span>
              <span><i className="mr-1.5 inline-block h-2 w-2 rounded-[2px] bg-[#b38cff]" />herramientas</span>
            </div>
          </div>
        </div>

        {/* Teclado de 24 teclas */}
        <div className="mb-2 flex items-center justify-between font-mono text-[10px] text-[#8d8d97] lg:hidden">
          <span>Tocá cualquier tecla para probar el stack</span>
          <span>← deslizá →</span>
        </div>
        <div data-lenis-prevent className="overflow-x-auto touch-pan-x rounded-[14px] pb-1.5">
          <div className="relative flex h-[200px] min-w-[820px] select-none rounded-xl bg-[#050507] px-0.5 pt-1.5 sm:h-[260px] sm:min-w-[860px]">
            {WHITE_KEYS.map((k) => (
              <button
                key={k.midi}
                type="button"
                aria-label={`${k.name}: ${k.desc}`}
                style={{ '--kc': CAT_COLOR[k.cat] }}
                className={`rig-key white ${activeMidis[k.midi] ? 'active' : ''}`}
                onPointerDown={(e) => {
                  if (e.pointerType === 'mouse') e.preventDefault();
                  pointerDownRef.current = e.pointerType === 'mouse';
                  if (!audioRig.enabled) audioRig.setEnabled(true);
                  pressKey(k.midi);
                }}
                onPointerEnter={() => {
                  if (pointerDownRef.current) pressKey(k.midi, { sound: true, dur: 0.35 });
                  else if (finePointer) pressKey(k.midi, { sound: false });
                }}
              >
                <span className="k-vertical whitespace-nowrap text-xs font-bold tracking-[0.04em]">{k.name}</span>
                {finePointer && <span className="mt-2.5 text-[10px] uppercase opacity-45">{k.hot}</span>}
              </button>
            ))}

            {BLACK_KEYS.map((k) => (
              <button
                key={k.midi}
                type="button"
                aria-label={`${k.name}: ${k.desc}`}
                style={{
                  '--kc': CAT_COLOR[k.cat],
                  left: `calc(${((k.pos + 1) * 100) / 14}% - ${(100 / 14) * 0.31}%)`,
                }}
                className={`rig-key black ${activeMidis[k.midi] ? 'active' : ''}`}
                onPointerDown={(e) => {
                  if (e.pointerType === 'mouse') e.preventDefault();
                  pointerDownRef.current = e.pointerType === 'mouse';
                  if (!audioRig.enabled) audioRig.setEnabled(true);
                  pressKey(k.midi);
                }}
                onPointerEnter={() => {
                  if (pointerDownRef.current) pressKey(k.midi, { sound: true, dur: 0.35 });
                  else if (finePointer) pressKey(k.midi, { sound: false });
                }}
              >
                <span className="k-vertical whitespace-nowrap text-[10px] font-bold tracking-[0.04em]">{k.name}</span>
                {finePointer && <span className="mt-2 text-[10px] uppercase opacity-45">{k.hot}</span>}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Habilidades blandas e idiomas */}
      <div className="relative z-[1] mt-[18px] grid grid-cols-1 gap-[18px] lg:grid-cols-[1.3fr_1fr]">
        <div data-aos="fade-right" className="rounded-[22px] border border-white/10 bg-[#111116] p-5 sm:p-7">
          <h3 className="mb-4 font-mono text-sm font-medium">
            <span style={{ color: 'var(--acc)' }}>#</span> habilidades blandas
          </h3>
          <ul className="flex flex-wrap gap-2">
            {SOFT_SKILLS.map((s) => (
              <li
                key={s}
                className="rounded-full border border-white/15 px-3.5 py-1.5 text-xs font-semibold transition-all duration-300 hover:-rotate-2 hover:scale-105 hover:bg-[#ecebe6] hover:text-black sm:px-4 sm:py-2 sm:text-sm"
              >
                {s}
              </li>
            ))}
          </ul>
        </div>
        <div data-aos="fade-left" className="rounded-[22px] border border-white/10 bg-[#111116] p-5 sm:p-7">
          <h3 className="mb-4 font-mono text-sm font-medium">
            <span style={{ color: 'var(--acc)' }}>#</span> idiomas
          </h3>
          <div className="mb-3.5 grid grid-cols-[64px_1fr_76px] items-center gap-2.5 text-sm font-semibold sm:grid-cols-[75px_1fr_85px] sm:gap-3.5 sm:text-base">
            <span>Español</span>
            <div className="h-1.5 overflow-hidden rounded-full bg-[#17171e]">
              <div
                ref={(el) => {
                  langBarRefs.current[0] = el;
                }}
                className="h-full w-full rounded-full"
                style={{ background: 'var(--acc)' }}
              />
            </div>
            <span className="text-right font-mono text-xs font-normal text-[#8d8d97]">nativo</span>
          </div>
          <div className="grid grid-cols-[64px_1fr_76px] items-center gap-2.5 text-sm font-semibold sm:grid-cols-[75px_1fr_85px] sm:gap-3.5 sm:text-base">
            <span>Inglés</span>
            <div className="h-1.5 overflow-hidden rounded-full bg-[#17171e]">
              <div
                ref={(el) => {
                  langBarRefs.current[1] = el;
                }}
                className="h-full w-[55%] rounded-full"
                style={{ background: 'var(--acc)' }}
              />
            </div>
            <span className="text-right font-mono text-xs font-normal text-[#8d8d97]">intermedio</span>
          </div>
        </div>
      </div>
    </section>
  );
}

