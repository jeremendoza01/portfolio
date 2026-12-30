import SectionSignature from './anime/SectionSignature';
import { useEffect, useRef } from 'react';
import { gsap, prefersReducedMotion } from '../lib/motion';
import { ACADEMIC_PROGRAMS, RELEVANT_SUBJECTS } from '../data/portfolioData';
import InteractiveSectionBg from './InteractiveSectionBg';
import AcademicConstellation from './anime/AcademicConstellation';
import LottieScrubFigure from './lottie/LottieScrubFigure';
import academicBlueprint from '../assets/lottie/academic-blueprint.json';

export default function AcademicSection({ accentHex }) {
  const sectionRef = useRef(null);
  const techCardRef = useRef(null);
  const barRefs = useRef([]);
  const metricRefs = useRef([]);

  // GSAP ScrollTrigger: llenado de barras de progreso y count-up de promedios y materias
  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    const sec = sectionRef.current;
    if (!sec) return undefined;

    const ctx = gsap.context(() => {
      barRefs.current.filter(Boolean).forEach((el, idx) => {
        gsap.from(el, {
          scaleX: 0,
          transformOrigin: 'left center',
          duration: 1.15,
          delay: idx * 0.14,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 90%',
            once: true,
          },
        });
      });

      metricRefs.current.filter(Boolean).forEach((el) => {
        const target = parseFloat(el.dataset.target || '0');
        const decimals = Number(el.dataset.decimals || '0');
        const obj = { n: 0 };
        gsap.to(obj, {
          n: target,
          duration: 1.15,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 92%',
            once: true,
          },
          onUpdate: () => {
            el.textContent = decimals > 0 ? obj.n.toFixed(decimals) : String(Math.round(obj.n));
          },
        });
      });
    }, sec);

    return () => ctx.revert();
  }, []);

  return (
    <section ref={sectionRef} id="academia" data-state="5" className="relative mx-auto max-w-[1440px] px-[var(--pad)] py-[clamp(64px,10vh,150px)]">
      <InteractiveSectionBg variant="topography" accentHex={accentHex} />

      <div
        data-aos="fade-up"
        className="relative z-[1] mb-[clamp(40px,6.5vh,72px)] flex flex-wrap items-baseline gap-x-5 gap-y-3.5 border-b border-white/10 pb-5"
      >
        <SectionSignature />
        <span
          className="grid h-11 w-11 flex-none place-items-center self-center rounded-full border font-mono text-[13px]"
          style={{ borderColor: 'var(--acc)', color: 'var(--acc)' }}
        >
          06
        </span>
        <h2 className="font-display text-[clamp(32px,5.8vw,88px)] font-extrabold uppercase leading-[0.95] tracking-[-0.03em]">
          Historia Académica
        </h2>
        <div className="flex w-full items-center justify-between gap-4 md:ml-auto md:w-auto md:self-center">
          <LottieScrubFigure
            animationData={academicBlueprint}
            triggerRef={sectionRef}
            start="top 84%"
            end="bottom 54%"
            scrub={0.45}
            className="hidden h-[52px] w-[120px] opacity-90 lg:block"
          />
          <span className="font-mono text-xs text-[#8d8d97]">
            UNViMe · formación técnica
          </span>
        </div>
      </div>

      <div className="relative z-[1] grid grid-cols-1 gap-[18px] lg:grid-cols-2">
        {ACADEMIC_PROGRAMS.map((p, idx) => (
          <article
            key={p.title}
            data-aos="fade-up"
            data-aos-delay={String(idx * 100)}
            className="flex flex-col rounded-[22px] border border-white/10 bg-gradient-to-b from-[#111116] to-[#0a0a0c] p-6 transition-colors hover:border-[rgba(var(--acc-rgb),0.5)] sm:p-8"
          >
            <div className="flex items-center justify-between gap-2.5 font-mono text-[11.5px] tracking-[0.04em] text-[#8d8d97]">
              <span style={{ color: 'var(--acc)' }}>{p.badge}</span>
              <span>{p.meta}</span>
            </div>
            <h3 className="mt-3.5 font-display text-[clamp(24px,2.4vw,32px)] font-bold leading-[1.08] tracking-[-0.02em]">
              {p.title}
            </h3>
            <p className="mt-1.5 text-[15px] text-[#8d8d97]">{p.place}</p>

            <div className="mt-7">
              <div className="mb-2.5 flex flex-wrap justify-between gap-x-2.5 gap-y-1 font-mono text-[12px] sm:text-[12.5px]">
                <span>{p.progressLabel}</span>
                <span>
                  <b style={{ color: 'var(--acc)' }}>{p.percentText}</b> · {p.approved} aprobadas
                </span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full border border-white/10 bg-[#17171e]">
                <div
                  ref={(el) => {
                    barRefs.current[idx] = el;
                  }}
                  className="stripe-bar h-full rounded-full will-change-transform"
                  style={{ width: `${p.percent}%` }}
                />
              </div>
            </div>

            <AcademicConstellation approved={p.approved} total={p.total} />

            <div className="mt-6 grid grid-cols-2 gap-3.5 border-t border-white/10 pt-5 font-mono sm:grid-cols-3">
              <div className="flex flex-col gap-1">
                <span
                  ref={(el) => {
                    metricRefs.current[idx * 3] = el;
                  }}
                  data-target={p.avgNoFails}
                  data-decimals="2"
                  className="font-display text-[clamp(26px,2.6vw,36px)] font-extrabold leading-none"
                  style={{ color: 'var(--acc)' }}
                >
                  {p.avgNoFails}
                </span>
                <span className="text-[10.5px] leading-snug text-[#8d8d97]">promedio sin aplazos</span>
              </div>
              <div className="flex flex-col gap-1">
                <span
                  ref={(el) => {
                    metricRefs.current[idx * 3 + 1] = el;
                  }}
                  data-target={String(p.approved)}
                  data-decimals="0"
                  className="font-display text-[clamp(26px,2.6vw,36px)] font-extrabold leading-none"
                >
                  {p.approved}
                </span>
                <span className="text-[10.5px] leading-snug text-[#8d8d97]">materias aprobadas</span>
              </div>
              <div className="flex flex-col gap-1">
                <span
                  ref={(el) => {
                    metricRefs.current[idx * 3 + 2] = el;
                  }}
                  data-target={String(p.total)}
                  data-decimals="0"
                  className="font-display text-[clamp(26px,2.6vw,36px)] font-extrabold leading-none"
                >
                  {p.total}
                </span>
                <span className="text-[10.5px] leading-snug text-[#8d8d97]">materias del plan</span>
              </div>
            </div>
          </article>
        ))}
      </div>

      <div className="relative z-[1] mt-[18px] grid grid-cols-1 gap-[18px] lg:grid-cols-[1.3fr_1fr]">
        <div data-aos="fade-right" className="rounded-[22px] border border-white/10 bg-[#111116] p-5 sm:p-7">
          <h4 className="mb-4 font-mono text-[13.5px] font-medium">
            <span style={{ color: 'var(--acc)' }}>#</span> materias relevantes cursadas
          </h4>
          <ul className="flex flex-wrap gap-2">
            {RELEVANT_SUBJECTS.map((m) => (
              <li
                key={m}
                className="rounded-full border border-white/15 px-3 py-1.5 text-xs font-semibold transition-all duration-300 hover:-rotate-2 hover:scale-105 hover:bg-[#ecebe6] hover:text-black sm:px-4 sm:py-2 sm:text-sm"
              >
                {m}
              </li>
            ))}
          </ul>
        </div>

        <div
          ref={techCardRef}
          data-aos="fade-left"
          className="flex flex-col rounded-[22px] border border-white/10 bg-[#111116] p-5 sm:p-7"
        >
          <div className="flex items-center justify-between gap-2 font-mono text-[11.5px] text-[#8d8d97]">
            <span style={{ color: 'var(--acc)' }}>2014 — 2020</span>
            <span>SECUNDARIO TÉCNICO</span>
          </div>
          <h4 className="my-3 font-display text-[22px] font-bold leading-tight">
            Técnico Electromecánico en Mantenimiento Industrial
          </h4>
          <p className="text-[15px] text-[#8d8d97]">
            Escuela Secundaria Gdor. Elías Adre — base técnica en circuitos, lógica y resolución práctica de problemas antes de pasar al software.
          </p>
          <div className="mt-auto flex items-center justify-between gap-3 border-t border-white/10 pt-4">
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#8d8d97]">
              cad · circuito orbital
            </span>
            <LottieScrubFigure
              animationData={academicBlueprint}
              triggerRef={techCardRef}
              start="top 92%"
              end="center 46%"
              scrub={0.4}
              className="h-[54px] w-[124px] opacity-90"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

