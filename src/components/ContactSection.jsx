import SectionSignature from './anime/SectionSignature';
import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../lib/motion';
import P5AmbientField from './P5AmbientField';
import LottieFigure from './lottie/LottieFigure';
import confirmBurst from '../assets/lottie/confirm-burst.json';

const WORDS = ['¿Construimos', 'algo', 'juntos?'];

export default function ContactSection({ accentHex, onToast }) {
  const secRef = useRef(null);
  const charRefs = useRef([]);
  const mailConfirmRef = useRef(null);
  const cvConfirmRef = useRef(null);
  const mailTimerRef = useRef(0);
  const cvTimerRef = useRef(0);
  const [copied, setCopied] = useState(false);
  const [cvDownloaded, setCvDownloaded] = useState(false);
  const [clock, setClock] = useState('--:--');

  useEffect(
    () => () => {
      clearTimeout(mailTimerRef.current);
      clearTimeout(cvTimerRef.current);
    },
    []
  );

  // Reloj en vivo Villa Mercedes
  useEffect(() => {
    let fmt;
    try {
      fmt = new Intl.DateTimeFormat('es-AR', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'America/Argentina/San_Luis',
      });
    } catch {
      fmt = new Intl.DateTimeFormat('es-AR', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'America/Argentina/Buenos_Aires',
      });
    }
    const tick = () => setClock(`${fmt.format(new Date())} (GMT-3)`);
    tick();
    const id = setInterval(tick, 15000);
    const onVis = () => {
      if (!document.hidden) tick();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  // Peso de fuente variable reactivo al cursor
  useEffect(() => {
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (!fine || prefersReducedMotion()) return undefined;

    let visible = false;
    const io = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? false;
      },
      { rootMargin: '100px' }
    );
    if (secRef.current) io.observe(secRef.current);

    const onMove = (e) => {
      if (!visible || e.pointerType === 'touch') return;
      charRefs.current.forEach((el) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        const d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
        const t = Math.max(0, Math.min(1, 1 - d / 260));
        const w = Math.round(400 + 400 * t);
        el.style.fontVariationSettings = `'wght' ${w}`;
        el.style.fontWeight = w;
        el.style.color = t > 0.55 ? 'var(--acc)' : 'var(--fg)';
      });
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener('pointermove', onMove);
    };
  }, []);

  const copyMail = async () => {
    const mail = 'mjeremiasadriel@gmail.com';
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(mail);
        ok = true;
      }
    } catch {
      ok = false;
    }

    // Fallback para contextos HTTP (red local móvil) o WebViews sin Clipboard API
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = mail;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        ta.style.pointerEvents = 'none';
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, mail.length);
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }

    if (ok) {
      setCopied(true);
      mailConfirmRef.current?.playSegments([0, 48], true);
      onToast?.('¡email copiado! 📋');
      clearTimeout(mailTimerRef.current);
      mailTimerRef.current = setTimeout(() => setCopied(false), 2200);
    } else {
      window.location.href = `mailto:${mail}`;
    }
  };

  const handleCvDownload = () => {
    setCvDownloaded(true);
    cvConfirmRef.current?.playSegments([0, 48], true);
    onToast?.('descargando CV · PDF');
    clearTimeout(cvTimerRef.current);
    cvTimerRef.current = setTimeout(() => setCvDownloaded(false), 2200);
  };

  let charIdx = 0;

  return (
    <section
      id="contacto"
      ref={secRef}
      data-state="6"
      className="relative mx-auto flex min-h-dvh max-w-[1440px] flex-col px-[var(--pad)] pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-[clamp(64px,10vh,150px)] lg:pb-10"
    >
      <P5AmbientField accentHex={accentHex} />

      <div
        data-aos="fade-up"
        className="relative z-[1] mb-[clamp(40px,6.5vh,72px)] flex flex-wrap items-baseline gap-x-5 gap-y-3.5 border-b border-white/10 pb-5"
      >
        <SectionSignature />
        <span
          className="grid h-11 w-11 flex-none place-items-center self-center rounded-full border font-mono text-[13px]"
          style={{ borderColor: 'var(--acc)', color: 'var(--acc)' }}
        >
          07
        </span>
        <h2 className="font-display text-[clamp(32px,5.8vw,88px)] font-extrabold uppercase leading-[0.95] tracking-[-0.03em]">
          Contacto
        </h2>
        <span className="w-full font-mono text-xs text-[#8d8d97] md:ml-auto md:w-auto">hablemos</span>
      </div>

      <h3
        data-aos="fade-up"
        data-aos-delay="60"
        aria-label="¿Construimos algo juntos?"
        className="relative z-[1] mb-9 max-w-[12ch] font-display text-[clamp(34px,10vw,154px)] font-bold leading-[0.94] tracking-[-0.04em] sm:mb-12 md:font-normal"
      >
        {WORDS.map((word, wi) => (
          <span key={wi} className="inline-block whitespace-nowrap" aria-hidden="true">
            {[...word].map((ch) => {
              const i = charIdx++;
              return (
                <span
                  key={i}
                  ref={(el) => {
                    charRefs.current[i] = el;
                  }}
                  className="inline-block transition-colors duration-200"
                >
                  {ch}
                </span>
              );
            })}
            {wi < WORDS.length - 1 ? '\u00A0' : ''}
          </span>
        ))}
      </h3>

      <button
        type="button"
        onClick={copyMail}
        data-aos="fade-up"
        data-aos-delay="120"
        data-cursor="copiar"
        style={copied ? { background: 'var(--acc)', color: '#000', borderColor: 'var(--acc)' } : undefined}
        className="relative z-[1] inline-flex max-w-full items-center gap-2.5 self-start rounded-full border border-white/15 px-4 py-3 font-mono text-[13px] transition-colors hover:border-[var(--acc)] hover:text-[var(--acc)] sm:gap-4 sm:px-7 sm:py-4 sm:text-[clamp(18px,2.5vw,32px)]"
      >
        <span className="truncate">mjeremiasadriel@gmail.com</span>
        <span className="relative grid h-[1.15em] w-[1.15em] shrink-0 place-items-center">
          <i className={`bx bx-copy transition-opacity duration-200 ${copied ? 'opacity-0' : 'opacity-100'}`} />
          <LottieFigure
            ref={mailConfirmRef}
            animationData={confirmBurst}
            loop={false}
            autoplay={false}
            staticFrame={47}
            inheritColor
            className={`pointer-events-none absolute inset-[-22%] h-[144%] w-[144%] transition-opacity duration-200 ${
              copied ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </span>
      </button>

      <div data-aos="fade-up" data-aos-delay="180" className="relative z-[1] mt-6 flex flex-wrap gap-2.5 sm:mt-7 sm:gap-3">
        {[
          { href: 'https://linkedin.com/in/jeremendoza01/', icon: 'bxl-linkedin', label: 'LinkedIn', cursor: 'linkedin' },
          { href: 'https://github.com/jeremendoza01', icon: 'bxl-github', label: 'GitHub', cursor: 'github' },
          { href: 'https://linktr.ee/JAMJDK', icon: 'bxl-spotify', label: 'Música · JAM JDK', cursor: 'música' },
          { href: 'https://wa.me/542664001759', icon: 'bxl-whatsapp', label: 'WhatsApp', cursor: 'whatsapp' },
          { href: './assets/CV-Jeremias-Mendoza.pdf', icon: 'bxs-file-pdf', label: 'CV', cursor: 'pdf', download: true },
        ].map((s) => {
          const isCv = Boolean(s.download);
          return (
            <a
              key={s.label}
              href={s.href}
              download={s.download}
              onClick={isCv ? handleCvDownload : undefined}
              target={s.download ? undefined : '_blank'}
              rel={s.download ? undefined : 'noopener noreferrer'}
              data-cursor={s.cursor}
              style={
                isCv && cvDownloaded
                  ? { borderColor: 'var(--acc)', color: 'var(--acc)' }
                  : undefined
              }
              className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#111116] px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-[#ecebe6] hover:text-black sm:gap-2.5 sm:px-5 sm:py-3.5 sm:text-base"
            >
              {isCv ? (
                <span className="relative grid h-[22px] w-[22px] shrink-0 place-items-center">
                  <i
                    className={`bx ${s.icon} text-[20px] transition-opacity duration-200 sm:text-[22px] ${
                      cvDownloaded ? 'opacity-0' : 'opacity-100'
                    }`}
                  />
                  <LottieFigure
                    ref={cvConfirmRef}
                    animationData={confirmBurst}
                    loop={false}
                    autoplay={false}
                    staticFrame={47}
                    inheritColor
                    className={`pointer-events-none absolute inset-[-20%] h-[140%] w-[140%] transition-opacity duration-200 ${
                      cvDownloaded ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                </span>
              ) : (
                <i className={`bx ${s.icon} text-[20px] sm:text-[22px]`} />
              )}
              <span>{s.label}</span>
            </a>
          );
        })}
      </div>

      <footer className="relative z-[1] mt-auto flex flex-wrap justify-between gap-3 pt-14 font-mono text-xs text-[#8d8d97] sm:gap-3.5 sm:pt-20">
        <span>© {new Date().getFullYear()} Jeremías Mendoza · hecho con React + Tailwind CSS</span>
        <span className="inline-flex items-center gap-1.5">
          <i className="bx bx-map" /> Villa Mercedes · <b className="font-medium text-[#ecebe6]">{clock}</b>
        </span>
        <span className="opacity-65">
          tip: acariciá a <b className="text-[#ecebe6]">Chimuelo</b> en el Estudio 3D o explorá el Audio Lab
        </span>
      </footer>
    </section>
  );
}

