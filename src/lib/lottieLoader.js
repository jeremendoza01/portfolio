// Carga perezosa y única de lottie-web (aliaseado en vite.config.js a lottie_light SVG sin eval)
// Si falla por un corte temporal de red, limpia el caché para permitir reintentos limpios.
let lottiePromise = null;

export function loadLottie() {
  if (!lottiePromise) {
    lottiePromise = import('lottie-web')
      .then((mod) => mod.default || mod)
      .catch((err) => {
        lottiePromise = null;
        throw err;
      });
  }
  return lottiePromise;
}
