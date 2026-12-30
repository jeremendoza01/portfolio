import SectionSignature from './anime/SectionSignature';
import { useEffect, useRef, useState } from 'react';
import { refreshScrollEffects } from '../lib/motion';
import { ALBUMS, ARTIST, SINGLES } from '../data/music';
import P5SoundCanvas from './P5SoundCanvas';
import InteractiveSectionBg from './InteractiveSectionBg';
import LottieFigure from './lottie/LottieFigure';
import signalEq from '../assets/lottie/signal-eq.json';

export default function MusicSection({ accentHex, onOpenAudioLab, onToast }) {
  const [tab, setTab] = useState('albums'); // 'albums' | 'singles'
  const [selected, setSelected] = useState(ALBUMS[0]);
  const [playerLoaded, setPlayerLoaded] = useState(false);

  const list = tab === 'albums' ? ALBUMS : SINGLES;

  const didMountRef = useRef(false);

  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    refreshScrollEffects();
  }, [tab]);

  const pickRelease = (item) => {
    setSelected(item);
    setPlayerLoaded(true);
    onToast?.(`cargando "${item.title}" · ${ARTIST.name}`);
  };

  return (
    <section
      id="musica"
      data-state="3"
      className="relative mx-auto max-w-[1440px] px-[var(--pad)] py-[clamp(64px,10vh,150px)]"
    >
      {/* Fondo armónico interactivo */}
      <InteractiveSectionBg variant="soundwaves" accentHex={accentHex} />

      {/* Encabezado de sección */}
      <div
        data-aos="fade-up"
        className="relative z-[1] mb-[clamp(40px,6.5vh,68px)] flex flex-wrap items-baseline gap-x-5 gap-y-3.5 border-b border-white/10 pb-5"
      >
        <SectionSignature />
        <span
          className="grid h-11 w-11 flex-none place-items-center self-center rounded-full border font-mono text-[13px]"
          style={{ borderColor: 'var(--acc)', color: 'var(--acc)' }}
        >
          04
        </span>
        <h2 className="font-display text-[clamp(32px,5.8vw,88px)] font-extrabold uppercase leading-[0.95] tracking-[-0.03em]">
          Música
        </h2>
        <span className="w-full font-mono text-xs text-[#8d8d97] md:ml-auto md:w-auto">
          {ARTIST.name} · producción &amp; guitarras
        </span>
      </div>

      {/* Cabecera de artista + Reproductor Spotify interactivo */}
      <div
        data-aos="fade-up"
        data-aos-delay="60"
        className="relative z-[1] mb-8 grid grid-cols-1 gap-5 rounded-[24px] border border-white/10 bg-gradient-to-br from-[#12131a] via-[#0e0f15] to-[#0a0a0e] p-4 sm:mb-10 sm:p-6 lg:grid-cols-[1.1fr_1fr] lg:p-8"
      >
        <div className="flex flex-col justify-between gap-6">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#1ed760]/30 bg-[#1ed760]/10 px-3 py-1 font-mono text-[11px] font-semibold text-[#1ed760]">
              <i className="bx bxl-spotify text-sm" />
              <span>ARTISTA EN SPOTIFY · {ARTIST.name}</span>
              <LottieFigure
                animationData={signalEq}
                segments={[24, 84]}
                loop
                speed={playerLoaded ? 1.3 : 0.85}
                staticFrame={42}
                inheritColor
                className="h-[15px] w-[15px]"
              />
            </div>
            <h3 className="font-display text-[clamp(26px,3.2vw,44px)] font-extrabold leading-[1.04] tracking-[-0.03em] text-[#ecebe6]">
              Además de código, produzco música propia.
            </h3>
            <p className="mt-3 max-w-xl text-[15.5px] leading-relaxed text-[#8d8d97]">
              Bajo el proyecto <b className="text-[#ecebe6]">{ARTIST.name}</b> publico álbumes y singles instrumentales
              y electrónicos desde San Luis, Argentina. Seleccioná cualquier portada abajo para escucharlo directo acá o
              abrí el <b className="text-[#ecebe6]">Audio Lab 3D</b> para experimentar con el resonador cimático.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 sm:gap-2.5">
            <a
              href={ARTIST.spotifyArtist}
              target="_blank"
              rel="noopener noreferrer"
              data-cursor="spotify"
              className="btn-sweep inline-flex items-center gap-2 rounded-full bg-[#1ed760] px-4 py-2 text-xs font-bold text-black transition-transform hover:scale-[1.02] sm:px-5 sm:py-2.5 sm:text-sm"
            >
              <i className="bx bxl-spotify text-base sm:text-lg" />
              <span>Perfil en Spotify</span>
            </a>
            <a
              href={ARTIST.linktree}
              target="_blank"
              rel="noopener noreferrer"
              data-cursor="linktree"
              className="btn-sweep btn-sweep-ghost inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-xs font-semibold sm:px-5 sm:py-2.5 sm:text-sm"
            >
              <i className="bx bx-link-external text-sm sm:text-base" />
              <span>Linktree / YouTube</span>
            </a>
            <button
              type="button"
              onClick={onOpenAudioLab}
              data-cursor="audio lab"
              className="btn-sweep btn-sweep-ghost inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-xs font-semibold sm:px-5 sm:py-2.5 sm:text-sm"
            >
              <LottieFigure
                animationData={signalEq}
                segments={[24, 84]}
                loop
                playOnHover
                staticFrame={40}
                className="h-[18px] w-[18px]"
              />
              <span>Abrir Audio Lab 3D</span>
            </button>
          </div>
        </div>

        {/* Consola de reproductor Spotify */}
        <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#07080c] p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <img
                src={selected.cover}
                alt={selected.title}
                className="h-12 w-12 flex-none rounded-lg border border-white/10 object-cover"
              />
              <div className="min-w-0">
                <span className="block font-mono text-[10px] uppercase tracking-[0.12em]" style={{ color: 'var(--acc)' }}>
                  {selected.kind === 'album' ? 'ÁLBUM SELECCIONADO' : 'SINGLE SELECCIONADO'}
                </span>
                <h4 className="truncate font-display text-lg font-bold text-[#ecebe6]">{selected.title}</h4>
              </div>
            </div>
            <a
              href={selected.url}
              target="_blank"
              rel="noopener noreferrer"
              data-cursor="abrir"
              aria-label={`Abrir ${selected.title} en Spotify`}
              className="grid h-9 w-9 flex-none place-items-center rounded-full border border-white/15 text-lg text-[#ecebe6] transition-colors hover:border-[#1ed760] hover:text-[#1ed760]"
            >
              <i className="bx bx-link-external" />
            </a>
          </div>

          {playerLoaded ? (
            <iframe
              key={selected.id}
              title={`Spotify player ${selected.title}`}
              src={selected.embed}
              width="100%"
              height="152"
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              loading="lazy"
              className="rounded-xl border-0"
            />
          ) : (
            <button
              type="button"
              onClick={() => setPlayerLoaded(true)}
              data-cursor="reproducir"
              className="group relative flex h-[152px] w-full flex-col items-center justify-center gap-2.5 overflow-hidden rounded-xl border border-white/10 bg-[#0d0f16] transition-colors hover:border-[#1ed760]/60"
            >
              <img
                src={selected.cover}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-20 blur-md transition-transform duration-500 group-hover:scale-125"
              />
              <span className="relative z-[1] grid h-12 w-12 place-items-center rounded-full bg-[#1ed760] text-2xl text-black shadow-lg transition-transform duration-300 group-hover:scale-110">
                <i className="bx bx-play ml-0.5" />
              </span>
              <span className="relative z-[1] font-mono text-xs font-semibold text-[#ecebe6]">
                Reproducir "{selected.title}" en Spotify
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Selector Álbumes / Singles */}
      <div data-aos="fade-up" className="relative z-[1] mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-white/10 bg-[#111116] p-1 font-mono text-xs">
          <button
            type="button"
            onClick={() => setTab('albums')}
            data-cursor="álbumes"
            className="rounded-full px-4 py-1.5 font-semibold transition-all"
            style={
              tab === 'albums'
                ? { background: 'var(--acc)', color: '#000' }
                : { color: '#8d8d97' }
            }
          >
            Álbumes ({ALBUMS.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('singles')}
            data-cursor="singles"
            className="rounded-full px-4 py-1.5 font-semibold transition-all"
            style={
              tab === 'singles'
                ? { background: 'var(--acc)', color: '#000' }
                : { color: '#8d8d97' }
            }
          >
            Singles ({SINGLES.length})
          </button>
        </div>

        <span className="font-mono text-[11px] text-[#8d8d97]">
          click en cualquier portada para cargarla en el reproductor
        </span>
      </div>

      {/* Grilla de lanzamientos con efecto vinilo al hover */}
      <div
        data-aos="fade-up"
        data-aos-delay="60"
        className="relative z-[1] grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6"
      >
        {list.map((item) => {
          const active = selected.id === item.id;
          return (
            <button
              key={`${item.kind}-${item.id}`}
              type="button"
              onClick={() => pickRelease(item)}
              data-cursor="escuchar"
              className={`group relative flex flex-col overflow-hidden rounded-[16px] border p-2 text-left transition-all duration-300 hover:-translate-y-1 sm:rounded-[18px] sm:p-2.5 ${
                active
                  ? 'border-[var(--acc)] bg-[#14161e] shadow-[0_14px_34px_-12px_rgba(var(--acc-rgb),0.3)]'
                  : 'border-white/10 bg-[#111116] hover:border-white/25'
              }`}
            >
              <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-[#07080c]">
                <img
                  src={item.cover}
                  alt={item.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                  <span
                    className="grid h-10 w-10 place-items-center rounded-full text-xl text-black"
                    style={{ background: 'var(--acc)' }}
                  >
                    <i className="bx bx-play ml-0.5" />
                  </span>
                </div>
                {active && (
                  <span
                    className="absolute bottom-2 right-2 grid place-items-center rounded-md bg-black/75 p-1 backdrop-blur"
                    aria-hidden="true"
                  >
                    <LottieFigure
                      animationData={signalEq}
                      segments={[24, 84]}
                      loop
                      speed={playerLoaded ? 1.35 : 0.85}
                      staticFrame={44}
                      className="h-[16px] w-[16px]"
                    />
                  </span>
                )}
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-1 px-0.5">
                <span className="truncate font-display text-[14px] font-bold text-[#ecebe6] group-hover:text-[var(--acc)]">
                  {item.title}
                </span>
              </div>
              <span className="px-0.5 font-mono text-[10px] uppercase text-[#8d8d97]">
                {item.kind === 'album' ? 'Álbum' : 'Single'}
              </span>
            </button>
          );
        })}
      </div>

      {/* Laboratorio generativo interactivo en p5.js (cuerdas, flujo Perlin y Lissajous) */}
      <div className="relative z-[1]">
        <P5SoundCanvas accentHex={accentHex} onToast={onToast} />
      </div>
    </section>
  );
}

