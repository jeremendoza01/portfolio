import SectionSignature from './anime/SectionSignature';
import { useEffect, useRef, useState } from 'react';
import { gsap, prefersReducedMotion } from '../lib/motion';
import { EXPERIENCE } from '../data/portfolioData';
import InteractiveSectionBg from './InteractiveSectionBg';
import KineticPolyhedron from './anime/KineticPolyhedron';
import LottieFigure from './lottie/LottieFigure';
import holoSeal from '../assets/lottie/holo-seal.json';
import { POLY_MODELS } from '../lib/animeShapes';

const STATEMENT_WORDS = [
  { t: 'Desarrollador' },
  { t: 'apasionado' },
  { t: 'por' },
  { t: 'crear' },
  { t: 'software', em: true },
  { t: 'sólido,', em: true },
  { t: 'aprender' },
  { t: 'nuevas' },
  { t: 'tecnologías' },
  { t: 'y' },
  { t: 'tocar' },
  { t: 'la' },
  { t: 'guitarra.', em: true },
  { t: 'Me' },
  { t: 'gusta' },
  { t: 'escribir' },
  { t: 'código', em: true },
  { t: 'limpio', em: true },
  { t: 'y' },
  { t: 'entender' },
  { t: 'cómo' },
  { t: 'funcionan' },
  { t: 'las' },
  { t: 'cosas' },
  { t: 'por' },
  { t: 'dentro.' },
];

export default function AboutSection({ repoTotal, accentHex }) {
  const sectionRef = useRef(null);
  const statementRef = useRef(null);
  const wordRefs = useRef([]);
  const statRefs = useRef([]);
  const badgeWrapRef = useRef(null);
  const badgeCardRef = useRef(null);
  const holoSealRef = useRef(null);
  const [imgFailed, setImgFailed] = useState(false);
  const [polyLabel, setPolyLabel] = useState(POLY_MODELS[0].label);

  const stats = [
    { val: repoTotal, sup: '+', lbl: 'repos en GitHub' },
    { val: 6, lbl: 'proyectos destacados' },
    { val: 24, lbl: 'tecnologías & tools' },
    { val: 2, lbl: 'idiomas · ES / EN' },
  ];

  // GSAP ScrollTrigger: revelado palabra por palabra + contadores + parallax del Dev Pass
  useEffect(() => {
    const section = sectionRef.current;
    const statement = statementRef.current;
    if (!section || !statement) return undefined;

    const words = wordRefs.current.filter(Boolean);
    const badgeCard = badgeCardRef.current;
    const badgeWrap = badgeWrapRef.current;

    if (prefersReducedMotion()) {
      words.forEach((el, i) => {
        el.style.opacity = '1';
        if (STATEMENT_WORDS[i]?.em) el.style.color = 'var(--acc)';
      });
      return undefined;
    }

    const ctx = gsap.context(() => {
      // 1. Revelado scrubbed palabra por palabra
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: statement,
          start: 'top 84%',
          end: 'bottom 48%',
          scrub: 0.45,
        },
      });

      words.forEach((el, idx) => {
        const isEm = Boolean(STATEMENT_WORDS[idx]?.em);
        tl.fromTo(
          el,
          { opacity: 0.16, color: '#ecebe6' },
          {
            opacity: 1,
            color: isEm ? 'var(--acc)' : '#ecebe6',
            duration: 0.5,
            ease: 'none',
          },
          idx * 0.11
        );
      });

      // 2. Parallax suave del Dev Pass al hacer scroll
      if (badgeCard && badgeWrap) {
        gsap.fromTo(
          badgeCard,
          { y: 26, rotate: -1.5 },
          {
            y: -26,
            rotate: 1.5,
            ease: 'none',
            scrollTrigger: {
              trigger: badgeWrap,
              start: 'top bottom',
              end: 'bottom top',
              scrub: true,
            },
          }
        );
      }

      // 3. Contadores numéricos animados con ScrollTrigger
      const counters = statRefs.current.filter(Boolean);
      counters.forEach((el, idx) => {
        const target = stats[idx]?.val ?? 0;
        const obj = { n: 0 };
        gsap.to(obj, {
          n: target,
          duration: 1.15,
          delay: idx * 0.08,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 90%',
            once: true,
          },
          onUpdate: () => {
            el.textContent = String(Math.round(obj.n));
          },
        });
      });
    }, section);

    // Tilt 3D interactivo + shimmer holográfico con gsap.quickTo
    let cleanupTilt = null;
    if (badgeCard && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      gsap.set(badgeCard, { transformPerspective: 900 });
      const rxTo = gsap.quickTo(badgeCard, 'rotationX', { duration: 0.35, ease: 'power3.out' });
      const ryTo = gsap.quickTo(badgeCard, 'rotationY', { duration: 0.35, ease: 'power3.out' });

      const onMove = (e) => {
        const r = badgeCard.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        rxTo((0.5 - py) * 14);
        ryTo((px - 0.5) * 14);
        badgeCard.style.setProperty('--holo', `${Math.round(px * 100)}%`);
      };
      const onLeave = () => {
        rxTo(0);
        ryTo(0);
        badgeCard.style.setProperty('--holo', '50%');
      };

      badgeCard.addEventListener('pointermove', onMove);
      badgeCard.addEventListener('pointerleave', onLeave);
      cleanupTilt = () => {
        badgeCard.removeEventListener('pointermove', onMove);
        badgeCard.removeEventListener('pointerleave', onLeave);
      };
    }

    return () => {
      cleanupTilt?.();
      ctx.revert();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sincroniza el contador de repos si GitHub API responde con un valor actualizado
  useEffect(() => {
    const el = statRefs.current[0];
    if (!el) return;
    if (prefersReducedMotion()) {
      el.textContent = String(repoTotal);
      return;
    }
    const current = Number(el.textContent) || 0;
    if (current > 0 && current !== repoTotal) {
      const obj = { n: current };
      gsap.to(obj, {
        n: repoTotal,
        duration: 0.65,
        ease: 'power2.out',
        onUpdate: () => {
          el.textContent = String(Math.round(obj.n));
        },
      });
    }
  }, [repoTotal]);

  return (
    <section ref={sectionRef} id="sobre-mi" data-state="1" className="relative mx-auto max-w-[1440px] px-[var(--pad)] py-[clamp(64px,10vh,150px)]">
      <InteractiveSectionBg variant="constellation" accentHex={accentHex} />

      <div
        data-aos="fade-up"
        className="relative z-[1] mb-[clamp(40px,6.5vh,72px)] flex flex-wrap items-baseline gap-x-5 gap-y-3.5 border-b border-white/10 pb-5"
      >
        <SectionSignature />
        <span className="grid h-11 w-11 flex-none place-items-center self-center rounded-full border font-mono text-[13px]" style={{ borderColor: 'var(--acc)', color: 'var(--acc)' }}>
          02
        </span>
        <h2 className="font-display text-[clamp(32px,5.8vw,88px)] font-extrabold uppercase leading-[0.95] tracking-[-0.03em]">
          Sobre mí
        </h2>
        <span className="w-full font-mono text-xs text-[#8d8d97] md:ml-auto md:w-auto">perfil · experiencia</span>
      </div>

      <div className="relative z-[1] grid grid-cols-1 items-start gap-[clamp(40px,6vw,90px)] lg:grid-cols-[1.35fr_1fr]">
        <div>
          <p ref={statementRef} className="font-display text-[clamp(26px,3.2vw,46px)] font-semibold leading-[1.14] tracking-[-0.02em]">
            {STATEMENT_WORDS.map((w, i) => (
              <span
                key={i}
                ref={(el) => {
                  wordRefs.current[i] = el;
                }}
                style={{ opacity: 0.16 }}
              >
                {w.t}{' '}
              </span>
            ))}
          </p>

          <p data-aos="fade-up" data-aos-delay="80" className="mt-8 max-w-[640px] text-[17px] leading-relaxed text-[#8d8d97]">
            Trabajo creando aplicaciones web full stack con React, Tailwind CSS, Node.js y Express, combinando bases
            técnicas fuertes con buena comunicación. Mi experiencia previa en el área comercial y de atención al cliente
            me enseñó a escuchar, adaptarme rápido y trabajar en equipo. Busco sumarme a un equipo IT donde aportar
            valor desde el primer día y seguir creciendo.
          </p>

          <div
            data-aos="fade-up"
            data-aos-delay="120"
            className="mt-11 grid grid-cols-2 overflow-hidden rounded-[22px] border border-white/10 sm:grid-cols-4"
          >
            {stats.map((s, idx) => (
              <div
                key={s.lbl}
                data-cursor="hover"
                className={`flex flex-col gap-1.5 border-white/10 p-4 transition-colors hover:bg-white/[0.04] sm:p-5 ${
                  idx < 2 ? 'border-b sm:border-b-0' : ''
                } ${idx % 2 === 0 ? 'border-r' : 'sm:border-r'} ${idx === 3 ? 'sm:border-r-0' : ''}`}
              >
                <span className="font-display text-[clamp(34px,3.8vw,52px)] font-extrabold leading-none">
                  <span
                    ref={(el) => {
                      statRefs.current[idx] = el;
                    }}
                  >
                    {s.val}
                  </span>
                  {s.sup && (
                    <sup className="ml-0.5 align-top text-[0.45em]" style={{ color: 'var(--acc)' }}>
                      {s.sup}
                    </sup>
                  )}
                </span>
                <span className="font-mono text-[11px] text-[#8d8d97]">{s.lbl}</span>
              </div>
            ))}
          </div>

          {/* Experiencia laboral compacta del CV */}
          <div className="mt-10">
            <h3 data-aos="fade-up" className="mb-4 font-mono text-[13px] font-medium text-[#8d8d97]">
              <span style={{ color: 'var(--acc)' }}>#</span> experiencia laboral
            </h3>
            <div className="grid gap-3.5">
              {EXPERIENCE.map((e, i) => (
                <article
                  key={e.company}
                  data-aos="fade-right"
                  data-aos-delay={String(i * 90)}
                  className="rounded-[18px] border border-white/10 bg-[#111116] p-4 transition-colors hover:border-[rgba(var(--acc-rgb),0.45)] sm:p-5"
                >
                  <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2">
                    <h4 className="font-display text-[19px] font-bold">
                      {e.role} · <span className="font-medium text-[#8d8d97]">{e.company}</span>
                    </h4>
                    <span className="font-mono text-xs" style={{ color: 'var(--acc)' }}>
                      {e.period}
                    </span>
                  </div>
                  <p className="text-[14.5px] text-[#8d8d97]">{e.desc}</p>
                </article>
              ))}
            </div>
          </div>
        </div>

        {/* Credencial Dev Pass: AOS en el contenedor, GSAP parallax + tilt 3D en la tarjeta */}
        <div
          ref={badgeWrapRef}
          data-aos="fade-left"
          data-aos-delay="120"
          className="order-first flex flex-col items-center justify-center select-none lg:order-none"
        >
          <div
            ref={badgeCardRef}
            onPointerEnter={() => {
              holoSealRef.current?.setSpeed(1.45);
              holoSealRef.current?.playSegments(
                [
                  [90, 120],
                  [0, 90],
                ],
                true
              );
            }}
            onPointerLeave={() => {
              holoSealRef.current?.setSpeed(1);
            }}
            className="flex w-full flex-col items-center will-change-transform"
          >
            <div className="h-14 w-3.5 rounded-t-full border-x border-black/30" style={{ background: 'var(--acc)', boxShadow: '0 6px 14px rgba(0, 0, 0, .45)' }} aria-hidden="true" />
            <div
              style={{
                background: 'linear-gradient(160deg, #1c1c24 0%, #121218 60%, #0e0e13 100%)',
                boxShadow: '0 30px 60px -10px rgba(0, 0, 0, .7), inset 0 1px 0 rgba(255, 255, 255, .08)',
              }}
              className="relative -mt-1.5 w-full max-w-[280px] overflow-hidden rounded-[20px] border border-white/15 px-[22px] pb-5 pt-[26px]"
            >
              <span className="absolute left-1/2 top-[9px] -ml-[23px] h-[9px] w-[46px] rounded-full border border-white/15 bg-[#0a0a0c]" />
              <div className="badge-holo pointer-events-none absolute inset-0" />
              <div className="mt-1.5 flex justify-between font-mono text-[9.5px] tracking-[0.04em] text-[#8d8d97]">
                <span>ALL ACCESS · DEV PASS</span>
                <span style={{ color: 'var(--acc)' }}>● LIVE</span>
              </div>
              <div className="relative my-4 grid aspect-[4/3] place-items-center overflow-hidden rounded-[14px] border border-white/10 bg-[#14141b]">
                {!imgFailed && (
                  <img
                    src="https://github.com/jeremendoza01.png?size=300"
                    alt="Jeremías Mendoza"
                    loading="lazy"
                    onError={() => setImgFailed(true)}
                    className="pointer-events-none absolute inset-0 z-[1] h-full w-full object-cover contrast-105 grayscale-[15%]"
                  />
                )}
                <svg viewBox="0 0 48 48" className="w-[54%]" aria-hidden="true">
                  <circle cx="24" cy="24" r="21" fill="none" stroke="var(--acc)" strokeWidth="2" />
                  <circle cx="24" cy="24" r="17" fill="none" stroke="var(--acc)" strokeWidth="1" opacity="0.6" />
                  <text x="24" y="29.5" textAnchor="middle" fill="var(--acc)" className="font-mono text-[14px] font-bold">
                    JM
                  </text>
                </svg>
              </div>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-display text-2xl font-extrabold leading-[1.02] tracking-[-0.02em]">
                    Jeremías Adriel
                    <br />
                    Mendoza
                  </div>
                  <div className="mt-2 font-mono text-[11px]" style={{ color: 'var(--acc)' }}>
                    Full Stack Developer
                  </div>
                </div>
                <LottieFigure
                  ref={holoSealRef}
                  animationData={holoSeal}
                  segments={[0, 90]}
                  loop
                  speed={1}
                  staticFrame={0}
                  className="mt-0.5 h-10 w-10 opacity-90"
                />
              </div>
              <dl className="mt-3.5 grid gap-1.5 border-t border-dashed border-white/15 pt-3 font-mono text-[10px]">
                <div className="flex justify-between">
                  <dt className="text-[#8d8d97]">BASE</dt>
                  <dd>Villa Mercedes, SL</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#8d8d97]">VIBES</dt>
                  <dd>Rock · Guitarras · Code</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#8d8d97]">ESTADO</dt>
                  <dd style={{ color: 'var(--acc)' }}>OPEN TO WORK</dd>
                </div>
              </dl>
              <div className="badge-barcode mt-3.5 h-[34px] rounded opacity-85" />
            </div>
          </div>

          {/* Escultura vectorial 2.5D (Anime.js): click o arrastre elástico sin interferir con el tilt del Dev Pass */}
          <div className="mt-4 flex w-full max-w-[280px] items-center justify-between gap-3 rounded-[16px] border border-white/10 bg-[#111116]/90 px-3.5 py-2.5">
            <div className="min-w-0 font-mono">
              <span className="block text-[9.5px] uppercase tracking-[0.12em] text-[#8d8d97]">blueprint core · 2.5d</span>
              <span className="block truncate text-[12px] font-semibold" style={{ color: 'var(--acc)' }}>
                {polyLabel}
              </span>
              <span className="block text-[9.5px] text-[#8d8d97]/80">click o arrastrá para ciclar</span>
            </div>
            <KineticPolyhedron
              onModelChange={(m) => setPolyLabel(m.label)}
              className="h-[52px] w-[52px] shrink-0"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

