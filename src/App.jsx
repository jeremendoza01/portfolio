import { useCallback, useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import { AOS, ScrollTrigger, getLenis, gsap, prefersReducedMotion, refreshScrollEffects, setLenis } from './lib/motion';
import { safeLocalGet, safeLocalSet } from './lib/safeStorage';
import { audioRig } from './audio/audioRig';
import { ACCENTS, FALLBACK_REPOS, GH_USER, REPO_META } from './data/portfolioData';
import Loader from './components/Loader';
import CustomCursor from './components/CustomCursor';
import Topbar from './components/Topbar';
import Marquee from './components/Marquee';
import AboutSection from './components/AboutSection';
import ProjectsSection from './components/ProjectsSection';
import MusicSection from './components/MusicSection';
import StackRig from './components/StackRig';
import AcademicSection from './components/AcademicSection';
import ContactSection from './components/ContactSection';
import TerminalModal from './components/TerminalModal';
import StudioIntroView from './components/StudioIntroView';
import AudioLabView from './components/AudioLabView';

export default function App() {
  const [screen, setScreen] = useState('main'); // 'main' (Estudio 3D + Portfolio) | 'audiolab'
  const [accIdx, setAccIdx] = useState(() => {
    const raw = Number.parseInt(safeLocalGet('jm-acc', '0'), 10);
    if (!Number.isFinite(raw)) return 0;
    return ((raw % ACCENTS.length) + ACCENTS.length) % ACCENTS.length;
  });
  const [activeIdx, setActiveIdx] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(audioRig.enabled);
  const [termOpen, setTermOpen] = useState(false);
  const [loaderActive, setLoaderActive] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);
  const [repos, setRepos] = useState(FALLBACK_REPOS);
  const [repoTotal, setRepoTotal] = useState(25);

  const toastTimerRef = useRef(null);
  const progressBarRef = useRef(null);
  const scrolledRef = useRef(false);
  const activeIdxRef = useRef(0);
  const pendingScrollRef = useRef(null);

  const accent = ACCENTS[accIdx];

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    setToastVisible(true);
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastVisible(false), 2400);
  }, []);

  useEffect(
    () => () => {
      clearTimeout(toastTimerRef.current);
    },
    []
  );

  useEffect(() => {
    document.documentElement.style.setProperty('--acc', accent.hex);
    document.documentElement.style.setProperty('--acc-rgb', accent.rgb);
    safeLocalSet('jm-acc', accIdx);
  }, [accIdx, accent]);

  const cycleAccent = useCallback(() => {
    const nextIdx = (accIdx + 1) % ACCENTS.length;
    setAccIdx(nextIdx);
    const nextName = ACCENTS[nextIdx].name;
    showToast(`acento: ${nextName}`);
    return nextName;
  }, [accIdx, showToast]);

  useEffect(() => audioRig.subscribe(({ enabled }) => setSoundEnabled(enabled)), []);

  const toggleSound = useCallback(() => {
    const next = !audioRig.enabled;
    audioRig.setEnabled(next);
    showToast(next ? 'sonido activado' : 'sonido silenciado');
  }, [showToast]);

  const scrollToSection = useCallback((sectionId = 'inicio') => {
    const runScroll = () => {
      const lenis = getLenis();
      const target = sectionId && sectionId !== 'inicio' ? document.getElementById(sectionId) : null;
      if (lenis && !prefersReducedMotion()) {
        lenis.scrollTo(target || 0, { duration: 1.05 });
      } else if (target) {
        target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      } else {
        window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      }
    };

    if (screen !== 'main') {
      pendingScrollRef.current = sectionId;
      setScreen('main');
      return;
    }
    runScroll();
  }, [screen]);

  const openStudio = useCallback(() => {
    scrollToSection('inicio');
  }, [scrollToSection]);

  const openAudioLab = useCallback(() => {
    try {
      audioRig.ensure();
    } catch {
      // No bloquear la apertura del Audio Lab si Web Audio está restringido
    }
    setScreen('audiolab');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  // Lenis (smooth scroll) + GSAP ScrollTrigger + AOS (reveal on scroll) sincronizados
  useEffect(() => {
    if (screen !== 'main') {
      setLenis(null);
      return undefined;
    }

    const reduced = prefersReducedMotion();

    AOS.init({
      duration: 750,
      easing: 'ease-out-cubic',
      once: true,
      offset: 48,
      disable: () => prefersReducedMotion(),
    });

    const updateScrollHud = () => {
      const y = window.scrollY;
      const vh = window.innerHeight;
      const max = document.documentElement.scrollHeight - vh;
      const p = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${p})`;
      }

      const nextScrolled = y > 40;
      if (nextScrolled !== scrolledRef.current) {
        scrolledRef.current = nextScrolled;
        setScrolled(nextScrolled);
      }

      const probe = vh * 0.45;
      const els = document.querySelectorAll('[data-state]');
      let idx = 0;
      els.forEach((s, k) => {
        if (s.getBoundingClientRect().top <= probe) idx = k;
      });
      if (idx !== activeIdxRef.current) {
        activeIdxRef.current = idx;
        setActiveIdx(idx);
      }
    };

    let lenis = null;
    let onTick = null;

    if (!reduced) {
      lenis = new Lenis({
        autoRaf: false,
        lerp: 0.09,
        smoothWheel: true,
        syncTouch: false,
        anchors: true,
        allowNestedScroll: true,
      });
      setLenis(lenis);

      lenis.on('scroll', () => {
        ScrollTrigger.update();
        updateScrollHud();
      });

      onTick = (time) => {
        lenis.raf(time * 1000);
      };
      gsap.ticker.add(onTick);
      gsap.ticker.lagSmoothing(0);
    } else {
      window.addEventListener('scroll', updateScrollHud, { passive: true });
    }

    const onResize = () => {
      updateScrollHud();
      refreshScrollEffects();
    };
    window.addEventListener('resize', onResize);

    // Esperar a que el layout y las fuentes estén listas para calibrar offsets
    updateScrollHud();
    const rafId = requestAnimationFrame(() => {
      const pending = pendingScrollRef.current;
      if (pending) {
        pendingScrollRef.current = null;
        const target = pending !== 'inicio' ? document.getElementById(pending) : null;
        if (lenis) lenis.scrollTo(target || 0, { duration: 1.05, force: true });
        else if (target) target.scrollIntoView({ behavior: 'auto' });
        else window.scrollTo(0, 0);
      }
      refreshScrollEffects();
    });
    const fontsReady = document.fonts?.ready?.then(() => refreshScrollEffects());

    return () => {
      cancelAnimationFrame(rafId);
      void fontsReady;
      window.removeEventListener('resize', onResize);
      if (onTick) gsap.ticker.remove(onTick);
      if (lenis) {
        lenis.destroy();
        setLenis(null);
      } else {
        window.removeEventListener('scroll', updateScrollHud);
      }
    };
  }, [screen]);

  // Pausar Lenis mientras el Loader o la Terminal están abiertos
  useEffect(() => {
    const lenis = getLenis();
    if (!lenis) return;
    if (termOpen || loaderActive) lenis.stop();
    else lenis.start();
  }, [termOpen, loaderActive]);

  // Fetch dinámico de repos de GitHub con timeout y cancelación limpia
  useEffect(() => {
    let alive = true;
    const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = setTimeout(() => ac?.abort(), 8000);

    fetch(`https://api.github.com/users/${GH_USER}/repos?per_page=100&sort=pushed`, {
      signal: ac?.signal,
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((data) => {
        if (!alive || !Array.isArray(data)) return;
        setRepoTotal(data.length);
        const mapped = data
          .filter((r) => !r.fork && r.name.toLowerCase() !== GH_USER.toLowerCase())
          .map((r) => {
            const meta = REPO_META[r.name] || {};
            return {
              name: r.name,
              language: meta.language || r.language,
              date: (r.pushed_at || r.updated_at || '').slice(0, 7),
              homepage: meta.homepage || r.homepage || '',
              description: meta.description || r.description || '',
              html_url: r.html_url,
            };
          });
        setRepos(mapped);
      })
      .catch(() => {})
      .finally(() => clearTimeout(timeoutId));

    return () => {
      alive = false;
      clearTimeout(timeoutId);
      ac?.abort();
    };
  }, []);

  // Atajos globales para terminal (Ctrl+K, ~, Esc)
  useEffect(() => {
    const onKeyDown = (e) => {
      const k = (e.key || '').toLowerCase();
      if (k === 'escape' && termOpen) {
        setTermOpen(false);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && k === 'k') {
        e.preventDefault();
        setTermOpen((v) => !v);
        return;
      }
      const typing = /input|textarea|select/i.test(document.activeElement?.tagName || '');
      if (typing || termOpen) return;
      if (['`', '~', '|', 'º', '¬'].includes(e.key)) {
        e.preventDefault();
        setTermOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [termOpen]);

  useEffect(() => {
    let hashTimer = 0;
    if (window.location.hash) {
      let target = null;
      try {
        target = document.querySelector(window.location.hash);
      } catch {
        target = null;
      }
      if (target) {
        hashTimer = setTimeout(() => {
          const lenis = getLenis();
          if (lenis) lenis.scrollTo(target, { immediate: true });
          else window.scrollTo(0, target.getBoundingClientRect().top + window.scrollY);
          refreshScrollEffects();
        }, 120);
      }
    }
    return () => clearTimeout(hashTimer);
  }, []);

  const handleLoaderStart = useCallback(() => setLoaderActive(true), []);
  const handleLoaderDone = useCallback(() => setLoaderActive(false), []);

  return (
    <>
      <Loader onStart={handleLoaderStart} onDone={handleLoaderDone} />
      <div className="grain" aria-hidden="true" />
      <CustomCursor />

      {screen === 'audiolab' && (
        <div className="screen-enter">
          <AudioLabView
            accentHex={accent.hex}
            soundEnabled={soundEnabled}
            onToggleSound={toggleSound}
            onCycleAccent={cycleAccent}
            onBackToStudio={openStudio}
            onGoToPortfolio={() => scrollToSection('proyectos')}
            onGoToMusic={() => scrollToSection('musica')}
            onToast={showToast}
          />
        </div>
      )}

      {screen === 'main' && (
        <div className="screen-enter">
          <div
            ref={progressBarRef}
            className="fixed left-0 top-0 z-[800] h-[2px] w-full origin-left will-change-transform"
            style={{ background: 'var(--acc)', transform: 'scaleX(0)' }}
            aria-hidden="true"
          />

          <Topbar
            activeIdx={activeIdx}
            scrolled={scrolled}
            soundEnabled={soundEnabled}
            onToggleSound={toggleSound}
            onOpenTerminal={() => setTermOpen(true)}
            onCycleAccent={cycleAccent}
            onOpenStudio={openStudio}
            onOpenAudioLab={openAudioLab}
          />

          <main className="relative z-[1] overflow-x-clip">
            <StudioIntroView
              accentHex={accent.hex}
              onScrollToSection={scrollToSection}
              onEnterAudioLab={openAudioLab}
              onToast={showToast}
            />
            <Marquee />
            <AboutSection repoTotal={repoTotal} accentHex={accent.hex} />
            <ProjectsSection repos={repos} accentHex={accent.hex} onToast={showToast} />
            <MusicSection accentHex={accent.hex} onOpenAudioLab={openAudioLab} onToast={showToast} />
            <StackRig accentHex={accent.hex} accentRgb={accent.rgb} onToast={showToast} />
            <AcademicSection accentHex={accent.hex} />
            <ContactSection accentHex={accent.hex} onToast={showToast} />
          </main>
        </div>
      )}

      <TerminalModal
        open={termOpen}
        onClose={() => setTermOpen(false)}
        repoCount={repos.length}
        onCycleAccent={cycleAccent}
        onNavigatePortfolio={scrollToSection}
        onOpenStudio={openStudio}
        onOpenAudioLab={openAudioLab}
        onStrumHero={() => {
          const chordName = audioRig.strumAcousticChord();
          showToast(`acústica roja · acorde ${chordName} 🎸`);
        }}
      />

      <div
        role="status"
        style={{ background: 'var(--acc)' }}
        className={`pointer-events-none fixed left-1/2 z-[970] max-w-[calc(100vw-2rem)] -translate-x-1/2 truncate rounded-full px-4 py-2.5 text-center font-mono text-[12px] font-bold text-black shadow-xl transition-all duration-300 sm:px-5 sm:py-3 sm:text-[13px] ${
          screen === 'audiolab'
            ? 'top-[calc(env(safe-area-inset-top)+4.5rem)] sm:top-[4.75rem]'
            : 'bottom-[calc(4.6rem+env(safe-area-inset-bottom))] lg:bottom-7'
        } ${
          toastVisible
            ? 'translate-y-0 opacity-100'
            : screen === 'audiolab'
              ? '-translate-y-4 opacity-0'
              : 'translate-y-7 opacity-0'
        }`}
      >
        {toastMsg}
      </div>
    </>
  );
}
