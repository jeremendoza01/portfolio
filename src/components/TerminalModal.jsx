import { useEffect, useRef, useState } from 'react';
import { ACADEMIC_PROGRAMS } from '../data/portfolioData';

const esc = (s) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const SECTION_MAP = {
  inicio: 'inicio',
  sobre: 'sobre-mi',
  'sobre-mi': 'sobre-mi',
  proyectos: 'proyectos',
  musica: 'musica',
  música: 'musica',
  stack: 'stack',
  skills: 'stack',
  academia: 'academia',
  educacion: 'academia',
  contacto: 'contacto',
};

const FILE_MAP = {
  'sobre-mi.md': 'sobre',
  'experiencia.log': 'experiencia',
  'academia.txt': 'academia',
  'stack.json': 'skills',
  'contacto.txt': 'contacto',
  'cv.pdf': 'cv',
  'proyectos/': 'proyectos',
  proyectos: 'proyectos',
};

const ALIAS = {
  about: 'sobre',
  'sobre-mi': 'sobre',
  exp: 'experiencia',
  experience: 'experiencia',
  edu: 'academia',
  educacion: 'academia',
  educación: 'academia',
  projects: 'proyectos',
  stack: 'skills',
  contact: 'contacto',
  contratar: 'contacto',
  hire: 'contacto',
  goto: 'ir',
  theme: 'tema',
  música: 'musica',
  spotify: 'musica',
  jam: 'musica',
  gato: 'chimuelo',
  cat: 'chimuelo',
  guitarra: 'acorde',
  room: 'estudio',
  habitacion: 'estudio',
  habitación: 'estudio',
  studio: 'estudio',
  audio: 'audiolab',
  lab: 'audiolab',
  synth: 'audiolab',
  cls: 'clear',
  quit: 'exit',
  hello: 'hola',
  ayuda: 'help',
};

export default function TerminalModal({
  open,
  onClose,
  repoCount,
  onCycleAccent,
  onNavigatePortfolio,
  onOpenStudio,
  onOpenAudioLab,
  onStrumHero,
}) {
  const [lines, setLines] = useState([
    {
      cls: 'text-[#b9b9c2]',
      html: `<span style="color:var(--acc)">jere.dev</span> — terminal interactiva (React · Three.js · GSAP · p5.js · Lenis · AOS)\nescribí <span style="color:var(--acc)">help</span> para ver los comandos  <span class="text-[#8d8d97]">(tab autocompleta · ↑↓ historial · esc cierra)</span>\n`,
    },
  ]);
  const [val, setVal] = useState('');
  const histRef = useRef([]);
  const hIdxRef = useRef(0);
  const bodyRef = useRef(null);
  const inputRef = useRef(null);
  const prevFocusRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    prevFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 30);

    return () => {
      clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      prevFocusRef.current?.focus?.();
    };
  }, [open]);

  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
  }, [lines]);

  const link = (href, txt) =>
    `<a href="${href}" target="_blank" rel="noopener noreferrer" style="color:var(--acc);text-decoration:underline;text-underline-offset:3px">${txt}</a>`;

  const commands = {
    help: () => `<span style="color:var(--acc)">comandos disponibles</span>
  <b>whoami</b>          quién soy
  <b>sobre</b>           resumen profesional
  <b>proyectos</b>       proyectos destacados
  <b>skills</b>          stack técnico
  <b>experiencia</b>     trayectoria laboral
  <b>academia</b>        historia académica y promedios
  <b>contacto</b>        cómo encontrarme
  <b>cv</b>              descargar mi CV
  <b>github</b> · <b>linkedin</b>   abrir perfiles
  <b>ir</b> &lt;sección&gt;    navegar (inicio, sobre, proyectos, musica, stack, academia, contacto)
  <b>musica</b>          álbumes y singles de JAM JDK en Spotify / Linktree
  <b>estudio</b>         volver a la habitación Estudio 3D interactiva
  <b>audiolab</b>        abrir el Audio Lab 3D (escultura sonora, pads, beat maker y ondas)
  <b>chimuelo</b>        info sobre Chimuelo 🐾
  <b>acorde</b>          rasguear acorde en guitarra acústica real
  <b>tema</b>            cambiar color de acento
  <b>ls</b> · <b>cat</b> · <b>echo</b> · <b>date</b> · <b>history</b> · <b>clear</b> · <b>exit</b>`,
    whoami: () => `<b>Jeremías Adriel Mendoza</b>
desarrollador full stack (React, Tailwind CSS, Node.js, Express) · rock &amp; guitarras
📍 Villa Mercedes, San Luis, Argentina`,
    sobre: () => `Desarrollador apasionado por el software, las nuevas tecnologías y la música.
Creo aplicaciones web con React, Tailwind CSS, Node.js y Express. Mi paso por el
área comercial me dio comunicación, adaptabilidad y trabajo en equipo.
<span style="color:var(--acc)">Busco sumarme a un equipo IT para aportar valor y seguir creciendo.</span>`,
    experiencia: () => `<span style="color:var(--acc)">02/2026–04/2026</span>  Asesor de Ventas · CAM-Metalúrgica
                  asesoramiento comercial, atención y seguimiento de clientes
<span style="color:var(--acc)">01/2022–08/2022</span>  Encargado de atención y stock · Casa de Repuestos
                  asesoramiento técnico, pedidos, control de stock y facturación`,
    academia: () => {
      const [ing, ana] = ACADEMIC_PROGRAMS;
      return `<span style="color:var(--acc)">${ing.title}</span> · UNViMe (2021–hoy)
  avance: <b>${ing.percentText}</b> · ${ing.approved}/${ing.total} materias aprobadas
  promedio: <b>${ing.avgNoFails}</b> sin aplazos

<span style="color:var(--acc)">${ana.title}</span> (título intermedio)
  avance: <b>${ana.percentText}</b> · ${ana.approved}/${ana.total} aprobadas (${ana.meta} de finalizar)
  promedio: <b>${ana.avgNoFails}</b> sin aplazos

<span style="color:var(--acc)">Técnico Electromecánico</span> · Esc. Sec. Gdor. Elías Adre (2014–2020)`;
    },
    proyectos: () => `<span style="color:var(--acc)">P-01</span> Task Tracker (To-Do v5) . ${link('https://github.com/jeremendoza01/To-Do-List-v5', 'repo')} · ${link('https://to-do-list-v5.vercel.app', 'demo')} · React + Context API + Supabase PostgreSQL
<span style="color:var(--acc)">P-02</span> Simulador Autómatas ..... ${link('https://github.com/jeremendoza01/Simulador-Automatas-UNViMe', 'repo')} · ${link('https://github.com/jeremendoza01/TdC-TP3', 'TdC-TP3')} · C · LL(1) · Thompson · AFD
<span style="color:var(--acc)">P-03</span> Simbiosis Geo ........... ${link('https://github.com/jeremendoza01/simbiosis', 'repo')} · ${link('https://simbiosis-tau.vercel.app/', 'demo')} · HTML/CSS/JS · GitHub Actions
<span style="color:var(--acc)">P-04</span> Algoritmos 100M (TP3) ... ${link('https://github.com/jeremendoza01/tp3', 'repo')} · ${link('https://tp3-one.vercel.app', 'demo')} · Python · AVL · Heap · Counting Sort
<span style="color:var(--acc)">P-05</span> Sist. Trabajadores ...... ${link('https://github.com/jeremendoza01/Sistema-de-Trabajadores', 'repo')} · C · Structs
<span style="color:var(--acc)">P-06</span> Perritos Aleatorios ..... ${link('https://github.com/jeremendoza01/perritosaleatorios', 'repo')} · ${link('https://perritosaleatorios.vercel.app', 'demo')} · Fetch API
<span class="text-[#8d8d97]">+ ${repoCount} repos en ${link('https://github.com/jeremendoza01?tab=repositories', 'github.com/jeremendoza01?tab=repositories')}</span>`,
    skills: () => `{
  <span class="text-[#5ce1ff]">"lenguajes"</span>:  ["JavaScript", "TypeScript", "Python", "C", "Java", "HTML", "CSS"],
  <span class="text-[#5ce1ff]">"frameworks"</span>: ["React", "Tailwind CSS", "Node.js", "Express"],
  <span class="text-[#5ce1ff]">"bases"</span>:      ["MySQL", "PostgreSQL", "MongoDB"],
  <span class="text-[#5ce1ff]">"tools"</span>:      ["Git", "GitHub", "Docker", "Postman", "GitHub Actions", "APIs REST"],
  <span class="text-[#5ce1ff]">"idiomas"</span>:    { "español": "nativo", "inglés": "intermedio" }
}`,
    contacto: () => `✉  ${link('mailto:mjeremiasadriel@gmail.com', 'mjeremiasadriel@gmail.com')}
in ${link('https://linkedin.com/in/jeremendoza01/', 'linkedin.com/in/jeremendoza01')}
gh ${link('https://github.com/jeremendoza01', 'github.com/jeremendoza01')}
wa ${link('https://wa.me/542664001759', '+54 266 400-1759')}`,
    cv: () => {
      const a = document.createElement('a');
      a.href = './assets/CV-Jeremias-Mendoza.pdf';
      a.download = '';
      a.click();
      return 'descargando CV-Jeremias-Mendoza.pdf… ✓';
    },
    github: () => {
      window.open('https://github.com/jeremendoza01', '_blank', 'noopener,noreferrer');
      return 'abriendo github.com/jeremendoza01…';
    },
    linkedin: () => {
      window.open('https://linkedin.com/in/jeremendoza01/', '_blank', 'noopener,noreferrer');
      return 'abriendo linkedin…';
    },
    ir: (a) => {
      const id = SECTION_MAP[(a[0] || '').toLowerCase()];
      if (!id) return `<span class="text-[#ff6b6b]">uso: ir &lt;inicio|sobre|proyectos|musica|stack|academia|contacto&gt;</span>`;
      onClose();
      onNavigatePortfolio?.(id);
      return '';
    },
    estudio: () => {
      onClose();
      onOpenStudio?.();
      return '';
    },
    audiolab: () => {
      onClose();
      onOpenAudioLab?.();
      return '';
    },
    acorde: () => {
      onClose();
      onStrumHero?.();
      return '';
    },
    tema: () => {
      const name = onCycleAccent?.();
      return `acento cambiado a <span style="color:var(--acc)">${name}</span>`;
    },
    ls: () => `<span class="text-[#5ce1ff]">proyectos/</span>  sobre-mi.md  experiencia.log  academia.txt  stack.json  contacto.txt  cv.pdf`,
    cat: (a) => {
      const c = FILE_MAP[a[0]];
      return c ? commands[c]([]) : `<span class="text-[#ff6b6b]">cat: ${esc(a[0] || '')}: no existe el archivo</span>`;
    },
    echo: (a) => esc(a.join(' ')),
    date: () => new Date().toLocaleString('es-AR'),
    history: () => histRef.current.map((h, i) => `${String(i + 1).padStart(3)}  ${esc(h)}`).join('\n'),
    clear: () => {
      setLines([]);
      return '__CLEARED__';
    },
    exit: () => {
      onClose();
      return '';
    },
    sudo: () => `<span class="text-[#ff6b6b]">jere no está en el archivo sudoers. este incidente será reportado 😏</span>\npero podés contratarlo: escribí <span style="color:var(--acc)">contacto</span>`,
    rm: () => `<span class="text-[#ff6b6b]">buen intento. 🙃</span>`,
    musica: () => `🎧 <b>JAM JDK</b> — Producción musical (San Luis, AR)
  linktree  ${link('https://linktr.ee/JAMJDK', 'linktr.ee/JAMJDK')}
  spotify   ${link('https://open.spotify.com/artist/53RK0yZgDdgDXx5qvBZwVc', 'open.spotify.com/artist/JAM-JDK')}
  álbumes   Voxelaria · olumchie · Lost Mind · It's Magic · Odyssey's Echo · Wanderlost
  <span class="text-[#8d8d97]">escribí <b>ir musica</b> para abrir el reproductor de Spotify</span>`,
    chimuelo: () => `🐾 <b>Chimuelo</b> descansa en su almohadón del Estudio 3D.
  <span style="color:var(--acc)">estudio</span> para subir a la habitación, acariciarlo y escucharlo ronronear feliz.`,
    hola: () => '¡hola! 👋 gracias por pasar. escribí <span style="color:var(--acc)">help</span> para empezar.',
  };

  const run = (raw) => {
    const line = raw.trim();
    const promptLine = {
      cls: 'text-[#ecebe6]',
      html: `<span style="color:var(--acc)">jere@portfolio</span>:<span class="text-[#5ce1ff]">~</span>$ ${esc(line)}`,
    };
    if (!line) {
      setLines((prev) => [...prev, promptLine]);
      return;
    }
    histRef.current.push(line);
    hIdxRef.current = histRef.current.length;
    const [c0, ...args] = line.split(/\s+/);
    const cmd = ALIAS[c0.toLowerCase()] || c0.toLowerCase();
    const fn = commands[cmd];
    const out = fn
      ? fn(args)
      : `<span class="text-[#ff6b6b]">comando no encontrado: ${esc(c0)}</span>. probá <span style="color:var(--acc)">help</span>`;

    if (out === '__CLEARED__') return;
    setLines((prev) => [...prev, promptLine, ...(out ? [{ cls: 'text-[#b9b9c2]', html: out }] : [])]);
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Terminal"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[960] grid place-items-center bg-[#050507]/65 p-3 backdrop-blur-sm sm:p-5"
    >
      <div className="flex h-[min(560px,82dvh)] w-[min(820px,100%)] flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0c0c0f]/95 shadow-[0_40px_100px_rgba(0,0,0,0.75)]">
        <div className="flex items-center justify-between border-b border-white/10 px-3.5 py-3 text-xs text-[#8d8d97]">
          <span className="flex gap-1.5">
            <i className="h-3 w-3 rounded-full bg-[#ff5f57]" />
            <i className="h-3 w-3 rounded-full bg-[#febc2e]" />
            <i className="h-3 w-3 rounded-full bg-[#28c840]" />
          </span>
          <span className="font-mono">jere@portfolio: ~</span>
          <button type="button" onClick={onClose} aria-label="Cerrar terminal" className="grid place-items-center text-xl hover:text-[#ecebe6]">
            <i className="bx bx-x" />
          </button>
        </div>

        <div ref={bodyRef} data-lenis-prevent className="flex-1 overflow-y-auto whitespace-pre-wrap break-words px-3.5 pb-2 pt-3 font-mono text-[12.5px] leading-relaxed sm:px-5 sm:pt-4 sm:text-[13.5px]">
          {lines.map((l, idx) => (
            <div key={idx} className={l.cls} dangerouslySetInnerHTML={{ __html: l.html }} />
          ))}
        </div>

        {/* Atajos táctiles compactos solo en pantallas pequeñas */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-t border-white/10 px-3.5 py-2 font-mono text-[11px] sm:hidden">
          {['help', 'sobre', 'proyectos', 'academia', 'skills', 'contacto', 'cv'].map((cmd) => (
            <button
              key={cmd}
              type="button"
              onClick={() => run(cmd)}
              className="shrink-0 rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-1 text-[#c4c4cb] active:border-[var(--acc)] active:text-[var(--acc)]"
            >
              {cmd}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(val);
            setVal('');
          }}
          autoComplete="off"
          className="flex items-center gap-2 px-3.5 pb-3.5 pt-2.5 font-mono text-[13px] sm:gap-2.5 sm:px-5 sm:pb-4 sm:pt-3 sm:text-[13.5px]"
        >
          <label htmlFor="term-in" className="whitespace-nowrap">
            <span style={{ color: 'var(--acc)' }}>
              jere<span className="hidden sm:inline">@portfolio</span>
            </span>
            :<span className="text-[#5ce1ff]">~</span>$
          </label>
          <input
            id="term-in"
            ref={inputRef}
            type="text"
            value={val}
            onChange={(e) => setVal(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowUp') {
                e.preventDefault();
                if (hIdxRef.current > 0) setVal(histRef.current[--hIdxRef.current]);
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                hIdxRef.current = Math.min(histRef.current.length, hIdxRef.current + 1);
                setVal(histRef.current[hIdxRef.current] || '');
              } else if (e.key === 'Tab') {
                e.preventDefault();
                const v = val.toLowerCase();
                if (!v) return;
                const opts = Object.keys(commands).filter((k) => k.startsWith(v));
                if (opts.length === 1) setVal(`${opts[0]} `);
                else if (opts.length > 1)
                  setLines((prev) => [...prev, { cls: 'text-[#8d8d97]', html: opts.join('   ') }]);
              }
            }}
            spellCheck={false}
            autoCapitalize="off"
            style={{ caretColor: 'var(--acc)' }}
            className="min-w-0 flex-1 bg-transparent text-[16px] text-[#ecebe6] outline-none sm:text-[13.5px]"
          />
        </form>
      </div>
    </div>
  );
}
