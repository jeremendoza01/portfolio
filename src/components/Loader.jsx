import { useCallback, useEffect, useRef, useState } from 'react';
import { gsap, prefersReducedMotion } from '../lib/motion';
import { safeSessionGet, safeSessionSet } from '../lib/safeStorage';

const NOTES = ['E', 'A', 'D', 'G', 'B', 'e'];

export default function Loader({ onStart, onDone }) {
  const rootRef = useRef(null);
  const noteRefs = useRef([]);
  const barRef = useRef(null);
  const captionRef = useRef(null);
  const tlRef = useRef(null);
  const [gone, setGone] = useState(false);

  const finishNow = useCallback(() => {
    tlRef.current?.kill();
    const root = rootRef.current;
    document.body.classList.remove('loading');
    onDone?.();
    if (!root) {
      setGone(true);
      return;
    }
    gsap.to(root, {
      clipPath: 'inset(0 0 100% 0)',
      duration: 0.6,
      ease: 'power4.inOut',
      onComplete: () => setGone(true),
    });
  }, [onDone]);

  useEffect(() => {
    if (prefersReducedMotion() || safeSessionGet('jm-booted') || window.location.hash) {
      setGone(true);
      onDone?.();
      return undefined;
    }

    safeSessionSet('jm-booted', '1');
    document.body.classList.add('loading');
    onStart?.();

    const ctx = gsap.context(() => {
      const notes = noteRefs.current.filter(Boolean);
      const tl = gsap.timeline({
        onComplete: () => {
          document.body.classList.remove('loading');
          onDone?.();
          setGone(true);
        },
      });
      tlRef.current = tl;

      tl.set(notes, { y: 10, scale: 0.9, opacity: 0.55 })
        .set(barRef.current, { scaleX: 0 })
        .to(notes, {
          y: -6,
          scale: 1,
          opacity: 1,
          backgroundColor: 'var(--acc)',
          borderColor: 'var(--acc)',
          color: '#000000',
          boxShadow: '0 8px 24px rgba(var(--acc-rgb), 0.35)',
          duration: 0.2,
          stagger: 0.065,
          ease: 'back.out(2.1)',
        }, 0.06)
        .to(barRef.current, {
          scaleX: 1,
          duration: 0.48,
          ease: 'power2.inOut',
        }, 0.06)
        .to(captionRef.current, {
          color: 'var(--acc)',
          duration: 0.16,
        }, '-=0.08')
        .to(rootRef.current, {
          clipPath: 'inset(0 0 100% 0)',
          duration: 0.48,
          ease: 'expo.inOut',
          onStart: () => {
            document.body.classList.remove('loading');
            onDone?.();
          },
        }, '+=0.08');
    }, rootRef);

    return () => {
      ctx.revert();
      document.body.classList.remove('loading');
    };
  }, [onStart, onDone]);

  if (gone) return null;

  return (
    <div
      ref={rootRef}
      onClick={finishNow}
      aria-hidden="true"
      className="fixed inset-0 z-[1000] grid place-items-center bg-[#0a0a0c]"
      style={{ clipPath: 'inset(0 0 0 0)' }}
    >
      <div className="flex flex-col items-center gap-5">
        <div className="flex gap-2.5 font-mono">
          {NOTES.map((n, i) => (
            <span
              key={n + i}
              ref={(el) => {
                noteRefs.current[i] = el;
              }}
              className="grid h-10 w-10 place-items-center rounded-[10px] border border-white/15 text-sm font-bold text-[#8d8d97]"
            >
              {n}
            </span>
          ))}
        </div>
        <div className="h-[2px] w-[290px] overflow-hidden rounded bg-white/10">
          <div
            ref={barRef}
            className="h-full origin-left will-change-transform"
            style={{ background: 'var(--acc)', transform: 'scaleX(0)' }}
          />
        </div>
        <p ref={captionRef} className="font-mono text-xs tracking-widest text-[#8d8d97]">
          afinación estándar · listo
        </p>
      </div>
    </div>
  );
}
