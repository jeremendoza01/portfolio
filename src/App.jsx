import { useCallback, useEffect, useRef, useState } from 'react';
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
  const [accIdx, setAccIdx] = useState(() => +(localStorage.getItem('jm-acc') || 0) % ACCENTS.length);
  const [activeIdx, setActiveIdx] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const [progress, setProgress] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(audioRig.enabled);
  const [termOpen, setTermOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);
  const [repos, setRepos] = useState(FALLBACK_REPOS);
  const [repoTotal, setRepoTotal] = useState(25);

  const toastTimerRef = useRef(null);

  const accent = ACCENTS[accIdx];

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    setToastVisible(true);
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastVisible(false), 2400);
  }, []);

  useEffect(() => {
    document.documentElement.style.setProperty('--acc', accent.hex);
    document.documentElement.style.setProperty('--acc-rgb', accent.rgb);
    localStorage.setItem('jm-acc', String(accIdx));
  }, [accIdx, accent]);

  const cycleAccent = useCallback(() => {
    setAccIdx((prev) => (prev + 1) % ACCENTS.length);
    const nextIdx = (accIdx + 1) % ACCENTS.length;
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
    setScreen('main');
    setTimeout(() => {
      if (sectionId && sectionId !== 'inicio') {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 45);
  }, []);

  const openStudio = useCallback(() => {
    scrollToSection('inicio');
  }, [scrollToSection]);

  const openAudioLab = useCallback(() => {
    setScreen('audiolab');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  // Scroll tracking + Scroll-Reveal FX compartido (1 solo IntersectionObserver)
  useEffect(() => {
    if (screen !== 'main') return undefined;

    const onScroll = () => {
      const y = window.scrollY;
      const vh = window.innerHeight;
      const max = document.documentElement.scrollHeight - vh;
      setProgress(max > 0 ? y / max : 0);
      setScrolled(y > 40);

      const probe = vh * 0.45;
      const els = document.querySelectorAll('[data-state]');
      let idx = 0;
      els.forEach((s, k) => {
        if (s.getBoundingClientRect().top <= probe) idx = k;
      });
      setActiveIdx(idx);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    const revealEls = document.querySelectorAll('[data-reveal]');
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('revealed');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    revealEls.forEach((el) => io.observe(el));

    return () => {
      window.removeEventListener('scroll', onScroll);
      io.disconnect();
    };
  }, [screen]);

  // Fetch dinámico de repos de GitHub
  useEffect(() => {
    let alive = true;
    fetch(`https://api.github.com/users/${GH_USER}/repos?per_page=100&sort=pushed`)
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
      .catch(() => {});
    return () => {
      alive = false;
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
    if (window.location.hash) {
      const target = document.querySelector(window.location.hash);
      if (target) {
        setTimeout(() => {
          document.documentElement.style.scrollBehavior = 'auto';
          window.scrollTo(0, target.getBoundingClientRect().top + window.scrollY);
          document.documentElement.style.scrollBehavior = '';
        }, 120);
      }
    }
    console.log(
      '%c JM %c React + Three.js + JAM JDK ',
      'background:#c8ff2e;color:#000;font-weight:700;padding:4px 6px;border-radius:4px 0 0 4px',
      'background:#111;color:#c8ff2e;padding:4px 6px;border-radius:0 4px 4px 0'
    );
  }, []);

  return (
    <>
      <Loader />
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
            className="fixed left-0 top-0 z-[800] h-[2px] w-full origin-left"
            style={{ background: 'var(--acc)', transform: `scaleX(${progress})` }}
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

          <main>
            <StudioIntroView
              accentHex={accent.hex}
              onScrollToSection={scrollToSection}
              onEnterAudioLab={openAudioLab}
              onToast={showToast}
            />
            <Marquee />
            <AboutSection repoTotal={repoTotal} />
            <ProjectsSection repos={repos} onToast={showToast} />
            <MusicSection onOpenAudioLab={openAudioLab} onToast={showToast} />
            <StackRig accentRgb={accent.rgb} onToast={showToast} />
            <AcademicSection />
            <ContactSection onToast={showToast} />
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
