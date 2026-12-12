// Estado del easter egg "Chimuelo · Furia Nocturna" (persistido en localStorage)
const KEY = 'jm-egg-chimuelo';
const EVENT = 'jm:egg';

export function isEggUnlocked() {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function unlockEgg() {
  const first = !isEggUnlocked();
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    // modo privado: igual notificamos
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { first } }));
  return first;
}

export function onEggChange(fn) {
  const handler = (e) => fn(e.detail);
  window.addEventListener(EVENT, handler);
  return () => window.removeEventListener(EVENT, handler);
}

// Konami clásico: ↑ ↑ ↓ ↓ ← → ← → B A
const KONAMI = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];

export function createKonamiListener(onMatch) {
  let idx = 0;
  const onKey = (e) => {
    const k = (e.key || '').toLowerCase();
    if (k === KONAMI[idx]) {
      idx++;
      if (idx === KONAMI.length) {
        idx = 0;
        onMatch();
      }
    } else {
      idx = k === KONAMI[0] ? 1 : 0;
    }
  };
  window.addEventListener('keydown', onKey);
  return () => window.removeEventListener('keydown', onKey);
}
