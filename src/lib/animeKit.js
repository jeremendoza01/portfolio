// Utilidades comunes para los módulos Anime.js (cero fugas, cero competencia con Lenis/ScrollTrigger,
// y protección total contra InvalidStateError al desmontar SVGs en React 19).
import { svg } from 'animejs';

export const isFinePointer = () =>
  typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

/**
 * Observa la visibilidad de un elemento con IntersectionObserver.
 * cb(isVisible) se llama en cada cambio. Devuelve la función de limpieza.
 */
export function observeVisible(el, cb, { threshold = 0.15, rootMargin = '0px' } = {}) {
  if (!el || typeof IntersectionObserver === 'undefined') {
    cb(true);
    return () => {};
  }
  const io = new IntersectionObserver((entries) => cb(entries[entries.length - 1].isIntersecting), {
    threshold,
    rootMargin,
  });
  io.observe(el);
  return () => io.disconnect();
}

/** Igual que observeVisible pero dispara una sola vez al entrar en vista. */
export function observeOnce(el, cb, opts) {
  let done = false;
  let stop = () => {};
  stop = observeVisible(
    el,
    (vis) => {
      if (!vis || done) return;
      done = true;
      cb();
      stop();
    },
    opts
  );
  return () => {
    done = true;
    stop();
  };
}

/**
 * Wrapper seguro para `svg.createMotionPath(pathEl, offset)`.
 * Evita `InvalidStateError: Failed to execute 'getPointAtLength' on 'SVGGeometryElement':
 * The element is in an inactive document.` si el SVG se desmonta mientras la animación
 * corre o se revierte en React 19.
 */
export function safeMotionPath(pathEl, offset = 0) {
  if (!pathEl || !pathEl.isConnected) return null;

  let raw;
  try {
    // Validar que el navegador puede medir la geometría mientras el nodo está conectado
    if (typeof pathEl.getTotalLength === 'function') {
      const len = pathEl.getTotalLength();
      if (!Number.isFinite(len) || len <= 0) return null;
    }
    raw = svg.createMotionPath(pathEl, offset);
  } catch {
    return null;
  }
  if (!raw) return null;

  const wrapAxis = (resolver) => {
    if (typeof resolver !== 'function') return resolver;
    return ($el) => {
      if (!pathEl.isConnected) return 0;
      let spec;
      try {
        spec = resolver($el);
      } catch {
        return 0;
      }
      if (!spec || typeof spec.modifier !== 'function') return spec;
      const rawModifier = spec.modifier;
      let lastValid = 0;
      return {
        ...spec,
        modifier: (progress) => {
          if (!pathEl.isConnected) return lastValid;
          try {
            const val = rawModifier(progress);
            if (Number.isFinite(val)) lastValid = val;
            return lastValid;
          } catch {
            return lastValid;
          }
        },
      };
    };
  };

  return {
    translateX: wrapAxis(raw.translateX),
    translateY: wrapAxis(raw.translateY),
    rotate: wrapAxis(raw.rotate),
  };
}

/**
 * Wrapper seguro para `svg.morphTo(targetPath, precision)` que evita errores
 * si alguno de los paths SVG fue desmontado del documento activo.
 */
export function safeMorphTo(targetPath, precision = 0.33) {
  const raw = svg.morphTo(targetPath, precision);
  return ($path1, index, total, prevTween) => {
    if (!$path1?.isConnected || !targetPath?.isConnected) {
      const attr = $path1?.tagName === 'path' ? 'd' : 'points';
      const cur = $path1?.getAttribute?.(attr) || '';
      const next = targetPath?.getAttribute?.(attr) || cur;
      return [cur, next];
    }
    try {
      return raw($path1, index, total, prevTween);
    } catch {
      const attr = $path1?.tagName === 'path' ? 'd' : 'points';
      const cur = $path1?.getAttribute?.(attr) || '';
      const next = targetPath?.getAttribute?.(attr) || cur;
      return [cur, next];
    }
  };
}

/**
 * Limpieza determinista de un Scope de Anime.js v5 en React 19:
 * 1. Cancela inmediatamente todas las animaciones (incluidas las creadas en callbacks async)
 *    para sacarlas del `tickEngine` global antes de cualquier operación de revert.
 * 2. Llama a `revert(false)` en cada revertible para evitar que `Timer.revert(true)` vuelva a
 *    renderizar/evaluar `getPointAtLength()` sobre SVGs ya removidos del DOM.
 * 3. Ejecuta el resto del cleanup interno del Scope (`revertConstructors`, media queries, etc.).
 */
export function safeRevertScope(scope, extraAnims = []) {
  for (let i = 0; i < extraAnims.length; i += 1) {
    const a = extraAnims[i];
    if (!a) continue;
    try {
      a.cancel?.();
    } catch {
      // noop
    }
  }

  if (!scope) return;

  const lists = [scope.revertibles, scope.revertiblesOnce];
  for (let l = 0; l < lists.length; l += 1) {
    const list = lists[l];
    if (!Array.isArray(list)) continue;
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const item = list[i];
      if (!item) continue;
      try {
        item.cancel?.();
      } catch {
        // noop
      }
      try {
        item.revert?.(false);
      } catch {
        // noop
      }
    }
    list.length = 0;
  }

  try {
    scope.revert();
  } catch {
    // noop
  }
}
