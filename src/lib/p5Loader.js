// Carga perezosa de p5.js 2D modular con reintento automático si falla por red
let p5Promise = null;

export function loadP5() {
  if (!p5Promise) {
    p5Promise = import('./p5Bundle')
      .then((mod) => mod.default || mod)
      .catch((err) => {
        p5Promise = null;
        throw err;
      });
  }
  return p5Promise;
}
