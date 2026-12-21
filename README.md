<div align="center">

<img src="./docs/banner.svg" alt="Jeremías Mendoza — Portfolio Interactivo 3D" width="100%" />

<br />

<p>
  <a href="https://jeremendoza.is-a.dev">
    <img src="https://img.shields.io/badge/LIVE-jeremendoza.is--a.dev-c8ff2e?style=for-the-badge&logo=vercel&logoColor=000000&labelColor=111116" alt="Ver portfolio en vivo" />
  </a>
  <img src="https://img.shields.io/badge/React-19-0a0a0c?style=for-the-badge&logo=react&logoColor=c8ff2e&labelColor=111116" alt="React 19" />
  <img src="https://img.shields.io/badge/Three.js-WebGL_%2B_GLSL-0a0a0c?style=for-the-badge&logo=threedotjs&logoColor=ecebe6&labelColor=111116" alt="Three.js" />
  <img src="https://img.shields.io/badge/GSAP-ScrollTrigger-0a0a0c?style=for-the-badge&logo=greensock&logoColor=88ce02&labelColor=111116" alt="GSAP ScrollTrigger" />
  <img src="https://img.shields.io/badge/p5.js-Generative_Art-0a0a0c?style=for-the-badge&logo=p5dotjs&logoColor=ed225d&labelColor=111116" alt="p5.js" />
  <img src="https://img.shields.io/badge/Lenis_%2B_AOS-Smooth_Scroll-0a0a0c?style=for-the-badge&labelColor=111116&color=34f5ff" alt="Lenis + AOS" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-0a0a0c?style=for-the-badge&logo=tailwindcss&logoColor=5ce1ff&labelColor=111116" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/Vite-6-0a0a0c?style=for-the-badge&logo=vite&logoColor=ffd43b&labelColor=111116" alt="Vite 6" />
  <img src="https://img.shields.io/badge/Web_Audio_API-FFT_2048-0a0a0c?style=for-the-badge&logo=audiomack&logoColor=b38cff&labelColor=111116" alt="Web Audio API" />
</p>

<h3>
  Portfolio interactivo en tiempo real: <b>Estudio 3D explorable</b> con guitarras, pósters de rock argentino y mi gato <b>Chimuelo</b>, un <b>Audio Lab 3D reactivo a la música</b> (con captura de pestaña/PC y Beat Maker Boom Bap), catálogo musical <b>JAM JDK</b>, <b>Rig JM-24</b> y terminal CLI embebida.
</h3>

<p>
  <a href="#-experiencia-principal">Experiencia</a> ·
  <a href="#-audio-lab-3d">Audio Lab 3D</a> ·
  <a href="#-motor-de-audio-y-señal">Motor de audio</a> ·
  <a href="#-terminal-embebida">Terminal CLI</a> ·
  <a href="#-arquitectura-del-proyecto">Arquitectura</a> ·
  <a href="#-instalación-y-despliegue">Instalación</a>
</p>

</div>

<img src="./docs/divider.svg" alt="" width="100%" />

## ✨ Experiencia principal

| Módulo | Qué ofrece | Tecnología clave |
| :--- | :--- | :--- |
| **🏠 01 · Estudio 3D Interactivo** | Habitación 3D en tiempo real con **dos guitarras reales colgadas** (Zaion Stratocaster + acústica cutaway roja tocable), **5 portadas de Rock Argentino** (*La Renga*, *Pappo's Blues*, *Clics Modernos*, *Oktubre*, *Divididos*) con firmas sonoras, tocadiscos, mate cebable y **Chimuelo** 🐾 (sigue el cursor/ovillo y ronronea al acariciarlo). Se pausa automáticamente al scrollear fuera de vista. | `Three.js` + `Raycaster` + `IntersectionObserver` |
| **🌌 Audio Lab 3D** | Pantalla inmersiva dedicada con **4 modelos 3D intercambiables**, **24 ondas concéntricas** por banda de frecuencia, partículas que saltan al ritmo, **4 vistas de cámara**, **Modo Cine**, **Beat Maker 3×16 con Swing MPC** y captura de **Audio de Pestaña / PC**, MP3/WAV y Micrófono. | `Three.js` + `GLSL Shaders` + `Web Audio FFT` |
| **🪪 02 · Sobre mí & Dev Pass** | Presentación con revelado palabra por palabra al scroll, contadores animados, experiencia laboral y credencial holográfica *All Access Dev Pass* con parallax y tilt 3D. | `GSAP ScrollTrigger` + `AOS` |
| **⚡ 03 · Proyectos & GitHub Live** | Bento grid 3D con *spotlight* radial y tilt suavizado, 6 proyectos destacados con enlaces directos a repos y demos (*Task Tracker To-Do v5*, *Simulador de Autómatas UNViMe*, *Simbiosis Geo*, *Algoritmos 100M*, *Sistema de Trabajadores*, *Perritos Aleatorios* con `fetch` en vivo) + archivo completo sincronizado con la API de GitHub filtrable por lenguaje. | `GitHub REST API` + `GSAP quickTo` + `AOS` |
| **🎧 04 · Música · JAM JDK** | Catálogo propio de **6 álbumes y 10 singles** publicados en Spotify, con reproductor embebido bajo demanda, accesos a Spotify/Linktree y **sintetizador visual generativo en `p5.js`** (*Cuerdas*, *Flujo Perlin* y *Lissajous*) reactivo al cursor y al audio. | `Spotify Embed` + `p5.js` + `Web Audio FFT` |
| **🎹 05 · Stack (Rig JM-24)** | Teclado interactivo de **24 herramientas del stack** tocable con mouse, táctil (scroll horizontal nativo) o teclado (`Z–M` y `Q–U`), osciloscopio LCD en vivo, selector entre **guitarra eléctrica Strat** y **acústica roja**, y barras de idiomas animadas. | `Web Audio API` + `HTML5 Canvas` + `GSAP` |
| **🎓 06 · Historia Académica** | Avance de carrera con barras animadas, count-up de promedios y materias clave en **Ingeniería en Sistemas de Información** y **Analista Universitario en Sistemas** (UNViMe) + secundario técnico. | `GSAP ScrollTrigger` + `AOS` |
| **📬 07 · Contacto & CLI (`Ctrl+K`)** | Fondo de grilla magnética interactiva en `p5.js`, título con peso de fuente variable reactivo al cursor, email copiable en un click, reloj en vivo de Villa Mercedes (`GMT-3`), descarga de CV y terminal embebida. | `p5.js` + `Variable Fonts` + `Custom CLI Parser` |

<img src="./docs/divider.svg" alt="" width="100%" />

## ✨ Animaciones, scroll y arte generativo

El pipeline de movimiento está centralizado en [`src/lib/motion.js`](./src/lib/motion.js), respeta `prefers-reduced-motion` y separa `p5`, `three` y `motion` (`gsap` + `lenis` + `aos`) en chunks independientes:

- **Lenis (`lenis`):** scroll suave sincronizado al ticker de `GSAP` (`autoRaf: false`, `anchors: true`, `allowNestedScroll: true`), pausado automáticamente durante el `Loader` o al abrir la terminal, y desmontado en **Audio Lab 3D** para no interferir con la órbita/zoom 3D. Los contenedores con scroll propio usan `data-lenis-prevent`.
- **GSAP + ScrollTrigger (`gsap`):** timeline de afinación en el `Loader`, entrada y parallax del HUD del Estudio 3D, `Marquee` reactivo a `lenis.velocity` con `quickTo`, revelado palabra por palabra en *Sobre mí*, tilt 3D en Dev Pass y tarjetas de proyectos, contadores numéricos y llenado animado de barras de progreso.
- **AOS (`aos`):** animaciones de entrada al hacer scroll (`once: true`), recalibradas dinámicamente con `refreshScrollEffects()` al expandir/filtrar repositorios o cambiar de pestaña en *Música*.
- **p5.js (`p5` v2.4.0, lazy-loaded):**
  - [`P5SoundCanvas.jsx`](./src/components/P5SoundCanvas.jsx) en la sección *Música*: 3 modos interactivos (**Cuerdas** de guitarra tocables con física amortiguada y audio real cuando el sonido está activo, **Flujo Perlin** de partículas y curvas **Lissajous**), sincronizados con la paleta de acento y `audioRig`, con autopausa fuera de vista mediante `IntersectionObserver`.
  - [`P5AmbientField.jsx`](./src/components/P5AmbientField.jsx) en *Contacto*: grilla de puntos reactiva al puntero con autopausa fuera del viewport.

<img src="./docs/divider.svg" alt="" width="100%" />

## 🌌 Audio Lab 3D

Escena cargada de forma diferida (*lazy chunk* independiente) diseñada alrededor de física de ondas, geometría y reactividad musical en tiempo real:

- **4 Modelos 3D intercambiables:**
  - **Chladni:** esfera cimática con filigrana nodal GLSL antialiasada sobre obsidiana pulida + ojo resonador de 2.200 partículas.
  - **Autómata:** matriz 3×3×3 de 27 cubos con expansión reactiva al bombo e iluminación algorítmica.
  - **Lissajous:** poliedro cristalino facetado (icosaedro geodésico con aristas luminosas en precesión 3D).
  - **Moiré:** doble esfera cinética contrarrotante con interferencia óptica 360° estilo Op-Art.
- **Sistema de ondas y partículas:** 24 anillos 3D concéntricos divididos en **Graves / Medios / Agudos**, anillo polar FFT exterior y 260 partículas con física de resorte que saltan con cada golpe musical.
- **4 Ópticas + Modo Cine:** `01 · Isométrica`, `02 · Cenital`, `03 · Rasante` y `04 · Orbital` (con órbita táctil + *pinch-to-zoom* en celular), más un panel unificado en **Modo Cine** (`C`) para cambiar modelo, vista y color sin salir de pantalla completa.
- **Beat Maker 3×16 con Swing MPC:**
  - 5 ritmos listos para tocar: **Boom Bap** (`90 BPM`, swing `57%`), **Funky Drummer** (`102 BPM`), **Prog House** (`122 BPM`), **Levee Rock** (`108 BPM`) y **Amen DnB** (`162 BPM`).
  - Control de BPM (`70–175`), selector de **Swing** (`50%`–`61%`), *ghost notes* en bombo/tambor e **hi-hat abierto con *choke* automático**.
- **Fuentes de audio en vivo (`Audio & Pista`):**
  - **Pestaña / PC** *(Chrome, Edge y Brave en escritorio)*: captura digital directa de YouTube, Spotify Web o del audio del sistema mediante `getDisplayMedia` (descarta el video al instante y entra solo al analizador FFT sin eco).
  - **MP3 / WAV local:** carga por botón o arrastrando el archivo sobre la escena (*drag & drop*) con barra de progreso.
  - **Micrófono en vivo:** captura ambiental compatible con escritorio y móvil.

<img src="./docs/divider.svg" alt="" width="100%" />

## 🔊 Motor de audio y señal

El motor central ([`src/audio/audioRig.js`](./src/audio/audioRig.js)) combina **samples reales grabados** (guitarra eléctrica Strat, guitarra acústica roja y ronroneo real de Chimuelo), **síntesis de batería tipo MPC** en Web Audio API y entradas externas en vivo, todo analizado con un `AnalyserNode` de **2048 puntos** en tiempo real:

<p align="center">
  <img src="./docs/signal-chain.svg" alt="Cadena de señal Web Audio API y Three.js: Fuentes -> Samples y Batería MPC -> Buses Amp/Compresor -> Analyser FFT 2048 -> Render Three.js + GLSL" width="100%" />
</p>

- **5 paletas de acento quirúrgico** (*Lima*, *Ámbar Ampli*, *Rojo Rock*, *Cian* y *Violeta*) sincronizadas entre CSS, los materiales/shaders de Three.js y `localStorage`.
- **Optimizado para móvil y escritorio:** `viewport-fit=cover`, alturas dinámicas `100dvh`, encuadre vertical automático de cámaras 3D, `touch-pan-y` en el Estudio 3D y *pinch-to-zoom* en el Audio Lab.

<img src="./docs/divider.svg" alt="" width="100%" />

## 💻 Terminal embebida

Presioná <kbd>Ctrl</kbd> + <kbd>K</kbd> (o <kbd>~</kbd>) en cualquier parte del sitio para abrir la consola interactiva (con autocompletado <kbd>Tab</kbd> e historial <kbd>↑</kbd>/<kbd>↓</kbd>):

```bash
jere@portfolio:~$ help
jere@portfolio:~$ whoami           # perfil rápido y ubicación
jere@portfolio:~$ proyectos        # proyectos destacados con links a GitHub y demos
jere@portfolio:~$ skills           # stack técnico en formato JSON
jere@portfolio:~$ academia         # avance y promedios en UNViMe
jere@portfolio:~$ audiolab         # abre el Audio Lab 3D
jere@portfolio:~$ estudio          # vuelve a la habitación 3D
jere@portfolio:~$ musica           # catálogo JAM JDK en Spotify / Linktree
jere@portfolio:~$ chimuelo         # info sobre Chimuelo 🐾
jere@portfolio:~$ acorde           # rasguea un acorde real de guitarra acústica
jere@portfolio:~$ tema             # cambia la paleta de acento
jere@portfolio:~$ cv               # descarga el CV en PDF
```

<img src="./docs/divider.svg" alt="" width="100%" />

## 📂 Arquitectura del proyecto

<details>
  <summary><b>Ver estructura completa de archivos</b></summary>

```text
.
├── docs/
│   ├── banner.svg                      # Banner animado del README
│   ├── divider.svg                     # Separador visual
│   └── signal-chain.svg                # Diagrama de cadena de audio + Three.js
├── public/
│   └── assets/
│       ├── CV-Jeremias-Mendoza.pdf     # CV descargable
│       ├── music/                      # Portadas de álbumes y singles (JAM JDK)
│       ├── posters/                    # 5 portadas reales de Rock Argentino (texturas 3D)
│       └── samples/
│           ├── acoustic/               # Samples MP3 de guitarra acústica roja
│           ├── electric/               # Samples MP3 de guitarra eléctrica Strat
│           └── cat/purr.wav            # Ronroneo real de Chimuelo
├── src/
│   ├── audio/
│   │   └── audioRig.js                 # Motor Web Audio: samples, batería MPC, Pestaña/PC, Mic, MP3 y FFT 2048
│   ├── components/
│   │   ├── AboutSection.jsx            # Sobre mí, experiencia laboral y Dev Pass
│   │   ├── AcademicSection.jsx         # Historia académica (UNViMe + secundario técnico)
│   │   ├── AudioLabView.jsx            # Pantalla Audio Lab 3D, Modo Cine, Beat Maker y Audio en vivo
│   │   ├── ContactSection.jsx          # Contacto, tipografía variable, email copiable y reloj GMT-3
│   │   ├── CustomCursor.jsx            # Cursor contextual reactivo (solo puntero fino)
│   │   ├── Loader.jsx                  # Afinador de entrada E-A-D-G-B-e
│   │   ├── Marquee.jsx                 # Cinta tipográfica reactiva al scroll
│   │   ├── MusicSection.jsx            # Catálogo JAM JDK (álbumes, singles y reproductor Spotify)
│   │   ├── P5AmbientField.jsx          # Fondo generativo magnético en p5.js (Contacto)
│   │   ├── P5SoundCanvas.jsx           # Sketch interactivo p5.js: Cuerdas, Flujo Perlin y Lissajous
│   │   ├── ProjectsSection.jsx         # Bento grid 3D + Perritos API + archivo GitHub live
│   │   ├── StackRig.jsx                # Rig JM-24 de 24 teclas con osciloscopio LCD
│   │   ├── StudioIntroView.jsx         # Hero del Estudio 3D con pines HUD y controles táctiles
│   │   ├── TerminalModal.jsx           # Terminal CLI embebida (Ctrl+K)
│   │   └── Topbar.jsx                  # Barra superior + tracklist responsive 01–07
│   ├── data/
│   │   ├── music.js                    # Discografía de JAM JDK (Spotify / Linktree)
│   │   └── portfolioData.js            # Acordes, paletas, stack de 24 teclas, experiencia, academia y repos
│   ├── lib/
│   │   └── motion.js                   # Coordinación GSAP ScrollTrigger + Lenis + AOS
│   ├── three/
│   │   ├── CymaticAudioScene.js        # Escena Audio Lab: 4 modelos 3D, 24 ondas, partículas y shaders GLSL
│   │   ├── StudioRoomScene.js          # Habitación Estudio 3D interactiva con iluminación y encuadre adaptativo
│   │   ├── cat.js                      # Modelo 3D anatómico de Chimuelo
│   │   ├── guitars.js                  # Modelos 3D de Stratocaster Sunburst y acústica cutaway roja
│   │   └── quality.js                  # Presets de calidad WebGL y FrameTimer
│   ├── App.jsx
│   ├── index.css                       # Tailwind CSS v4, animaciones, safe areas y estilos del rig
│   └── main.jsx
├── index.html
├── package.json
└── vite.config.js
```

</details>

<img src="./docs/divider.svg" alt="" width="100%" />

## 🚀 Instalación y despliegue

Requisitos: **Node.js 18+** y **npm**.

```bash
# 1. Clonar el repositorio
git clone https://github.com/jeremendoza01/portafolio.git
cd portafolio

# 2. Instalar dependencias
npm install

# 3. Levantar servidor de desarrollo
npm run dev

# 4. Compilar para producción (genera /dist)
npm run build

# 5. Previsualizar build de producción
npm run preview
```

> **Producción:** desplegado en **Vercel** con dominio personalizado en **[jeremendoza.is-a.dev](https://jeremendoza.is-a.dev)** (`Build command: npm run build` · `Output directory: dist`).

<img src="./docs/divider.svg" alt="" width="100%" />

<div align="center">

### 📬 Contacto

<p>
  <a href="https://jeremendoza.is-a.dev">
    <img src="https://img.shields.io/badge/Portfolio-jeremendoza.is--a.dev-0a0a0c?style=for-the-badge&logo=googlechrome&logoColor=c8ff2e&labelColor=111116" alt="Portfolio" />
  </a>
  <a href="mailto:mjeremiasadriel@gmail.com">
    <img src="https://img.shields.io/badge/Email-mjeremiasadriel%40gmail.com-0a0a0c?style=for-the-badge&logo=gmail&logoColor=c8ff2e&labelColor=111116" alt="Email" />
  </a>
  <a href="https://linkedin.com/in/jeremendoza01/">
    <img src="https://img.shields.io/badge/LinkedIn-jeremendoza01-0a0a0c?style=for-the-badge&logo=linkedin&logoColor=5ce1ff&labelColor=111116" alt="LinkedIn" />
  </a>
  <a href="https://github.com/jeremendoza01">
    <img src="https://img.shields.io/badge/GitHub-%40jeremendoza01-0a0a0c?style=for-the-badge&logo=github&logoColor=ecebe6&labelColor=111116" alt="GitHub" />
  </a>
  <a href="https://linktr.ee/JAMJDK">
    <img src="https://img.shields.io/badge/M%C3%BAsica-JAM_JDK-0a0a0c?style=for-the-badge&logo=spotify&logoColor=1ed760&labelColor=111116" alt="Música JAM JDK" />
  </a>
  <a href="https://wa.me/542664001759">
    <img src="https://img.shields.io/badge/WhatsApp-San_Luis%2C_AR-0a0a0c?style=for-the-badge&logo=whatsapp&logoColor=c8ff2e&labelColor=111116" alt="WhatsApp" />
  </a>
</p>

<sub>Hecho a mano con <b>React 19 + Three.js + GSAP + p5.js + Lenis + AOS + Tailwind CSS v4 + Rock Argentino</b> · Villa Mercedes, San Luis, Argentina</sub>

</div>
