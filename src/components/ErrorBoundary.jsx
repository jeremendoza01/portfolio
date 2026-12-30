import { Component } from 'react';

/**
 * Límite de error global para evitar pantallas en blanco ante fallos inesperados
 * (p. ej. pérdida de red en chunks lazy o errores de WebGL/audio en navegadores antiguos).
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    // Registro discreto para diagnóstico sin romper la experiencia
    console.error('[ErrorBoundary]', error, info?.componentStack);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleReset = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="grid min-h-dvh place-items-center bg-[#0a0a0c] px-5 py-10 text-[#ecebe6]">
        <div className="w-full max-w-md rounded-[22px] border border-white/12 bg-[#111116] p-6 text-center shadow-2xl sm:p-8">
          <div
            className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-full border font-mono text-sm font-bold"
            style={{ borderColor: 'var(--acc, #c8ff2e)', color: 'var(--acc, #c8ff2e)' }}
          >
            JM
          </div>
          <h1 className="font-display text-2xl font-extrabold tracking-[-0.02em]">
            Algo se interrumpió
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#8d8d97]">
            Ocurrió un error inesperado al renderizar esta vista. Podés reintentar o recargar la página para continuar.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2.5 font-mono text-xs">
            <button
              type="button"
              onClick={this.handleReset}
              className="rounded-full border border-white/15 bg-white/[0.04] px-4 py-2.5 font-semibold text-[#ecebe6] transition-colors hover:border-white/35"
            >
              Reintentar
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="rounded-full px-5 py-2.5 font-bold text-black transition-transform hover:scale-[1.02]"
              style={{ background: 'var(--acc, #c8ff2e)' }}
            >
              Recargar página
            </button>
          </div>
        </div>
      </div>
    );
  }
}
