import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import AOS from 'aos';

gsap.registerPlugin(ScrollTrigger);

let lenisInstance = null;

export function setLenis(instance) {
  lenisInstance = instance;
}

export function getLenis() {
  return lenisInstance;
}

export function prefersReducedMotion() {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

let refreshRaf = null;
export function refreshScrollEffects() {
  if (typeof window === 'undefined') return;
  if (refreshRaf) cancelAnimationFrame(refreshRaf);
  refreshRaf = requestAnimationFrame(() => {
    refreshRaf = null;
    try {
      lenisInstance?.resize();
    } catch {
      // ignore if destroyed
    }
    ScrollTrigger.refresh();
    AOS.refresh();
  });
}

export { gsap, ScrollTrigger, AOS };
