import * as THREE from 'three';
import { getQuality, FrameTimer } from './quality';
import { ALBUMS } from '../data/music';
import { buildElectricStratGuitar, buildRedAcousticGuitar } from './guitars';
import { createChimueloCat } from './cat';

// ───────────────────────────────────────────────────────────────────────────────
// Hotspots del estudio. `pin: true` → muestra pin HUD anclado; el resto solo tooltip.
// ───────────────────────────────────────────────────────────────────────────────
export const STUDIO_HOTSPOTS = [
  {
    id: 'pc',
    code: '01',
    label: 'Proyectos & Código',
    sub: 'Bajar al portfolio',
    pin: true,
    primary: true,
    anchor: new THREE.Vector3(-0.35, 2.0, -1.45),
    focusPos: new THREE.Vector3(-0.35, 1.58, 0.55),
    focusLook: new THREE.Vector3(-0.35, 1.48, -1.55),
  },
  {
    id: 'audio',
    code: '02',
    label: 'Audio Lab 3D',
    sub: 'Abrir laboratorio sónico 3D',
    pin: true,
    primary: true,
    anchor: new THREE.Vector3(2.2, 1.24, -0.94),
    focusPos: new THREE.Vector3(1.82, 1.12, 0.92),
    focusLook: new THREE.Vector3(2.22, 0.68, -1.04),
  },
  {
    id: 'music',
    code: '03',
    label: 'Mi música · JAM JDK',
    sub: 'Discos, singles y Spotify',
    pin: true,
    primary: false,
    anchor: new THREE.Vector3(1.32, 1.0, -1.68),
    focusPos: new THREE.Vector3(1.3, 1.2, 0.7),
    focusLook: new THREE.Vector3(1.35, 0.75, -1.7),
  },
  {
    id: 'chimuelo',
    code: '04',
    label: 'Chimuelo',
    sub: 'Acariciar al gato',
    pin: true,
    primary: false,
    dynamicAnchor: true,
    anchor: new THREE.Vector3(0.9, 0.85, 0.1),
    focusPos: new THREE.Vector3(0.95, 0.95, 2.1),
    focusLook: new THREE.Vector3(0.9, 0.5, 0.1),
  },
  { id: 'covers', label: 'Mis discos', sub: 'Escuchar en el portfolio' },
  { id: 'poster', label: 'Rock Argentino', sub: 'Click para sonar rock' },
  { id: 'acustica', label: 'Guitarra acústica roja', sub: 'Tocá un acorde real' },
  { id: 'mate', label: 'Mate', sub: 'Cebar uno' },
  { id: 'yarn', label: 'Ovillo de Chimuelo', sub: 'Empujalo' },
];

// ───────────────────────────────────────────────────────────────────────────────
// Utilidades
// ───────────────────────────────────────────────────────────────────────────────
const std = (color, rough = 0.6, metal = 0.1, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });

function canvasTexture(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { canvas, ctx, tex };
}

function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function drawMonitor(ctx, w, h, accent, time, rms, label) {
  ctx.fillStyle = '#07080c';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#0e1017';
  ctx.fillRect(0, 0, w, 28);
  ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(18 + i * 14, 14, 4, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = '#7d8190';
  ctx.font = '11px monospace';
  ctx.fillText('jere.dev — studio://portfolio.jsx', 74, 18);
  ctx.fillStyle = '#0b0c12';
  ctx.fillRect(0, 28, 128, h - 28);
  const files = ['inicio.jsx', 'proyectos.jsx', 'musica.jsx', 'audioLab.glsl', 'chimuelo.js'];
  files.forEach((f, i) => {
    ctx.fillStyle = i === 0 ? accent : '#6b7080';
    ctx.font = i === 0 ? 'bold 11px monospace' : '11px monospace';
    ctx.fillText((i === 0 ? '▸ ' : '  ') + f, 12, 54 + i * 22);
  });
  const lines = [
    ['const ', '#8b92a8', 'dev ', '#ecebe6', '= ', accent, '"Jeremías Mendoza";', '#a5d6ff'],
    ['const ', '#8b92a8', 'alias ', '#ecebe6', '= ', accent, '"JAM JDK";', '#a5d6ff'],
    ['const ', '#8b92a8', 'stack ', '#ecebe6', '= ', accent, '["React","Node","Three"];', '#ecebe6'],
    ['const ', '#8b92a8', 'status ', '#ecebe6', '= ', accent, '"OPEN_TO_WORK";', accent],
  ];
  lines.forEach((tokens, row) => {
    let x = 148;
    const y = 58 + row * 22;
    ctx.fillStyle = '#3d4150';
    ctx.font = '11px monospace';
    ctx.fillText(String(row + 1).padStart(2, '0'), x, y);
    x += 26;
    for (let t = 0; t < tokens.length; t += 2) {
      ctx.fillStyle = tokens[t + 1];
      ctx.fillText(tokens[t], x, y);
      x += ctx.measureText(tokens[t]).width;
    }
  });
  const wx = 148;
  const wy = 156;
  const ww = w - 172;
  const wh = 96;
  ctx.fillStyle = '#0b0d14';
  ctx.fillRect(wx, wy, ww, wh);
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.strokeRect(wx, wy, ww, wh);
  ctx.fillStyle = '#7d8190';
  ctx.font = '10px monospace';
  ctx.fillText(`CLICK PARA ENTRAR AL PORTFOLIO  ·  ${label}`, wx + 12, wy + 18);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  const amp = 8 + rms * 34;
  for (let i = 0; i <= 72; i++) {
    const px = wx + 10 + (i / 72) * (ww - 20);
    const env = Math.sin((i / 72) * Math.PI);
    const py = wy + 58 + Math.sin(i * 0.32 - time * 4.2) * amp * env + Math.cos(i * 0.7 + time * 2.5) * amp * 0.35 * env;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

// ───────────────────────────────────────────────────────────────────────────────
// Escena
// ───────────────────────────────────────────────────────────────────────────────
export class StudioRoomScene {
  constructor({
    container,
    accentHex = '#c8ff2e',
    reducedMotion = false,
    onSelectHotspot,
    onHoverHotspot,
    onUpdateAnchors,
    onCatPet,
  }) {
    this.container = container;
    this.q = getQuality();
    this.accentHex = accentHex;
    this.accentColor = new THREE.Color(accentHex);
    this.reducedMotion = reducedMotion;
    this.onSelectHotspot = onSelectHotspot;
    this.onHoverHotspot = onHoverHotspot;
    this.onUpdateAnchors = onUpdateAnchors;
    this.onCatPet = onCatPet;

    this.width = container.clientWidth || window.innerWidth;
    this.height = container.clientHeight || window.innerHeight;
    this.disposed = false;
    this.contextLost = false;
    this.visible = true;
    this.hoveredId = null;
    this.hoveredLabel = '';
    this.transitionTarget = null;
    this.timer = new FrameTimer();
    this.frame = 0;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x06070a);
    this.scene.fog = new THREE.FogExp2(0x06070a, 0.05);

    this.camera = new THREE.PerspectiveCamera(38, this.width / Math.max(1, this.height), 0.1, 60);
    this.baseCamPos = new THREE.Vector3(0.45, 2.08, 4.35);
    this.baseCamLook = new THREE.Vector3(0.18, 1.3, -1.05);
    this.camPos = new THREE.Vector3(1.2, 2.6, 5.9);
    this.camLook = this.baseCamLook.clone();
    this.camera.position.copy(this.camPos);
    this.fitScale = 1;
    this.aspect = this.width / Math.max(1, this.height);

    this.renderer = new THREE.WebGLRenderer({
      antialias: this.q.antialias,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(this.q.dpr);
    this.renderer.setSize(this.width, this.height);
    this.renderer.shadowMap.enabled = this.q.shadows;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    this.onContextLost = (e) => {
      if (this.disposed) return;
      e.preventDefault();
      this.contextLost = true;
    };
    this.onContextRestored = () => {
      if (this.disposed) return;
      this.contextLost = false;
      this.timer.reset();
      this.resize();
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored, false);

    this.pointerNDC = new THREE.Vector2(0, 0);
    this.pointerInside = false;
    this.pointerDirty = false;
    this.drag = {
      active: false,
      moved: false,
      isTouch: false,
      lockAxis: null,
      startX: 0,
      startY: 0,
      lastX: 0,
      lastY: 0,
      yaw: 0,
      pitch: 0,
    };
    this.raycaster = new THREE.Raycaster();
    this.pickables = [];
    this.tmpV = new THREE.Vector3();
    this.tmpV2 = new THREE.Vector3();
    this.plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.9);
    this.lookWorld = new THREE.Vector3(0.9, 0.7, 1.2);

    this.texLoader = new THREE.TextureLoader();
    this.staticGroup = new THREE.Group();
    this.dynamicGroup = new THREE.Group();
    this.scene.add(this.staticGroup, this.dynamicGroup);

    this.matePulse = 0;
    this.petCount = 0;
    this.petT = 0;
    this.heartPool = [];

    this.buildLighting();
    this.buildArchitecture();
    this.buildWindowAndNight();
    this.buildDeskSetup();
    this.buildShelvesAndDecor();
    this.buildWallArt();
    this.buildMusicCorner();
    this.buildGuitars();
    this.buildChimuelo();
    this.buildAmbience();

    // Congela matrices de lo estático (menos trabajo por frame)
    this.staticGroup.traverse((o) => {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    });
    // Los woofers se escalan con el bajo: vuelven a ser dinámicos
    this.speakerCones.forEach((c) => (c.matrixAutoUpdate = true));

    this.resize();
    this.rafId = requestAnimationFrame(this.animate);
  }

  // ── API pública ────────────────────────────────────────────────────────────
  setAccent(hex) {
    this.accentHex = hex;
    this.accentColor.set(hex);
    this.ledStripMat?.color.copy(this.accentColor);
    this.ledBackLight?.color.copy(this.accentColor);
    this.keycapMat?.emissive.copy(this.accentColor);
    this.pcLedMat?.color.copy(this.accentColor);
    if (this.screen) {
      drawMonitor(this.screen.ctx, 640, 280, this.accentHex, this.timer.elapsed, 0.1, 'READY');
      this.screen.tex.needsUpdate = true;
    }
  }

  setVisible(v) {
    this.visible = v;
    if (v) this.timer.reset();
  }

  setTelemetryGetter(fn) {
    this.getTelemetry = fn;
  }

  focusOn(hotspotId) {
    const hs = STUDIO_HOTSPOTS.find((h) => h.id === hotspotId);
    if (hs?.focusPos) this.transitionTarget = hs;
  }

  clearFocus() {
    this.transitionTarget = null;
  }

  pulseMate() {
    this.matePulse = 1;
  }

  // ── Iluminación ────────────────────────────────────────────────────────────
  buildLighting() {
    this.hemi = new THREE.HemisphereLight(0x8fa8ff, 0x1a1512, 0.46);
    this.scene.add(this.hemi);

    this.deskSpot = new THREE.SpotLight(0xffdfb3, 9.5, 9.5, Math.PI * 0.34, 0.65, 1.5);
    this.deskSpot.position.set(-0.95, 2.75, -0.45);
    this.deskSpot.target.position.set(-0.15, 0.9, -1.1);
    this.deskSpot.castShadow = this.q.shadows;
    this.deskSpot.shadow.mapSize.set(this.q.shadowSize, this.q.shadowSize);
    this.deskSpot.shadow.bias = -0.0005;
    this.deskSpot.shadow.radius = 4;
    this.scene.add(this.deskSpot, this.deskSpot.target);

    this.moonLight = new THREE.DirectionalLight(0x7fa0ff, 0.9);
    this.moonLight.position.set(-5.2, 3.6, 0.2);
    this.scene.add(this.moonLight);

    this.ledBackLight = new THREE.PointLight(this.accentColor, 1.5, 4.2, 2.0);
    this.ledBackLight.position.set(-0.35, 1.22, -1.78);
    this.scene.add(this.ledBackLight);

    this.ampGlow = new THREE.PointLight(0xff8c2e, 1.1, 3.2, 2.0);
    this.ampGlow.position.set(2.35, 0.8, -1.0);
    this.scene.add(this.ampGlow);

    this.turntableLight = new THREE.PointLight(0xffc27a, 0.9, 2.6, 2.0);
    this.turntableLight.position.set(1.45, 1.0, -1.35);
    this.scene.add(this.turntableLight);

    // Foco cálido de estudio iluminando la Acústica en la pared y la Stratocaster en su soporte junto al ampli
    this.guitarWallLight = new THREE.SpotLight(0xffe7c8, 6.2, 6.5, Math.PI * 0.44, 0.65, 1.35);
    this.guitarWallLight.position.set(2.12, 2.95, 0.28);
    this.guitarWallLight.target.position.set(2.24, 1.12, -1.35);
    this.scene.add(this.guitarWallLight, this.guitarWallLight.target);
  }

  // ── Arquitectura del cuarto ────────────────────────────────────────────────
  buildArchitecture() {
    const g = this.staticGroup;
    const floorMat = std(0x14161d, 0.55, 0.12);
    const wallMat = std(0x161821, 0.9, 0.04);
    const trimMat = std(0x0b0c10, 0.5, 0.3);
    const walnut = std(0x2c1e16, 0.62, 0.08);

    const floor = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.14, 4.8), floorMat);
    floor.position.set(0.15, -0.07, -0.2);
    floor.receiveShadow = true;
    g.add(floor);

    // Tablones de madera de piso
    const plankMat = new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35 });
    const plankPts = [];
    for (let i = 0; i < 12; i++) {
      const z = -2.55 + i * 0.44;
      plankPts.push(-2.75, 0.002, z, 3.05, 0.002, z);
    }
    const plankGeo = new THREE.BufferGeometry();
    plankGeo.setAttribute('position', new THREE.Float32BufferAttribute(plankPts, 3));
    g.add(new THREE.LineSegments(plankGeo, plankMat));

    // Alfombra con patrón
    const rugTex = canvasTexture(512, 360, (ctx, w, h) => {
      ctx.fillStyle = '#1b1d28';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#2f3447';
      ctx.lineWidth = 6;
      ctx.strokeRect(14, 14, w - 28, h - 28);
      ctx.strokeStyle = '#8a4b3a';
      ctx.lineWidth = 3;
      ctx.strokeRect(30, 30, w - 60, h - 60);
      ctx.strokeStyle = '#3f8c88';
      ctx.lineWidth = 2;
      for (let i = -h; i < w + h; i += 36) {
        ctx.beginPath();
        ctx.moveTo(i, 42);
        ctx.lineTo(i + (h - 84), h - 42);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(i + (h - 84), 42);
        ctx.lineTo(i, h - 42);
        ctx.stroke();
      }
      ctx.fillStyle = '#1b1d28';
      ctx.fillRect(w / 2 - 70, h / 2 - 36, 140, 72);
      ctx.strokeStyle = '#d6a45a';
      ctx.lineWidth = 3;
      ctx.strokeRect(w / 2 - 70, h / 2 - 36, 140, 72);
    });
    const rug = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 0.018, 2.55),
      new THREE.MeshStandardMaterial({ map: rugTex.tex, roughness: 0.97 })
    );
    rug.position.set(0.35, 0.009, -0.3);
    rug.receiveShadow = true;
    g.add(rug);

    // Pared trasera + zócalo
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(5.8, 3.5, 0.14), wallMat);
    backWall.position.set(0.15, 1.68, -2.05);
    backWall.receiveShadow = true;
    g.add(backWall);
    const baseboard = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.1, 0.04), trimMat);
    baseboard.position.set(0.15, 0.05, -1.96);
    g.add(baseboard);

    // Pared izquierda con hueco de ventana (z de -1.15 a 0.75, y de 1.0 a 2.6)
    const lw = (w, h, d, x, y, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
      m.position.set(x, y, z);
      m.receiveShadow = true;
      g.add(m);
    };
    lw(0.14, 1.0, 4.8, -2.78, 0.5, -0.2);
    lw(0.14, 0.9, 4.8, -2.78, 3.05, -0.2);
    lw(0.14, 1.6, 1.25, -2.78, 1.8, -1.75);
    lw(0.14, 1.6, 1.35, -2.78, 1.8, 1.45);

    // Panel acústico de listones de nogal detrás del monitor
    const panelBack = new THREE.Mesh(new THREE.BoxGeometry(2.35, 2.5, 0.03), std(0x0a0b0e, 0.95, 0));
    panelBack.position.set(-0.35, 1.55, -1.96);
    g.add(panelBack);
    for (let i = 0; i < 19; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.065, 2.46, 0.045), walnut);
      slat.position.set(-1.44 + i * 0.12, 1.55, -1.94);
      slat.castShadow = this.q.shadows;
      g.add(slat);
    }
  }

  // ── Ventana, noche, luna, ciudad, haz de luz ───────────────────────────────
  buildWindowAndNight() {
    const g = this.staticGroup;

    const sky = canvasTexture(1024, 512, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#060a1c');
      grad.addColorStop(0.65, '#142347');
      grad.addColorStop(1, '#2a3a63');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      const rnd = seeded(7);
      for (let i = 0; i < 220; i++) {
        const a = 0.25 + rnd() * 0.75;
        ctx.fillStyle = `rgba(255,255,255,${a})`;
        const s = rnd() < 0.08 ? 2.2 : 1.1;
        ctx.fillRect(rnd() * w, rnd() * h * 0.7, s, s);
      }
      // luna con halo (centrada en lo que se ve a través de la ventana)
      const mx = w * 0.443;
      const my = h * 0.39;
      const halo = ctx.createRadialGradient(mx, my, 6, mx, my, 120);
      halo.addColorStop(0, 'rgba(235,240,255,0.55)');
      halo.addColorStop(1, 'rgba(235,240,255,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(mx - 130, my - 130, 260, 260);
      ctx.fillStyle = '#eef2ff';
      ctx.beginPath();
      ctx.arc(mx, my, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(150,165,205,0.35)';
      [[-8, -6, 7], [9, 5, 5], [-3, 10, 4]].forEach(([dx, dy, r]) => {
        ctx.beginPath();
        ctx.arc(mx + dx, my + dy, r, 0, Math.PI * 2);
        ctx.fill();
      });
      // skyline
      ctx.fillStyle = '#080b17';
      let x = 0;
      while (x < w) {
        const bw = 26 + rnd() * 50;
        const bh = 70 + rnd() * 150;
        ctx.fillRect(x, h - bh, bw, bh);
        for (let wy = h - bh + 10; wy < h - 8; wy += 14) {
          for (let wx = x + 5; wx < x + bw - 6; wx += 12) {
            if (rnd() < 0.28) {
              ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,214,140,0.85)' : 'rgba(170,205,255,0.7)';
              ctx.fillRect(wx, wy, 4, 6);
            }
          }
        }
        ctx.fillStyle = '#080b17';
        x += bw + 2;
      }
    });
    const backdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(7, 3.6),
      new THREE.MeshBasicMaterial({ map: sky.tex, fog: false })
    );
    backdrop.rotation.y = Math.PI / 2;
    backdrop.position.set(-4.0, 1.7, -1.9);
    g.add(backdrop);

    // Marco de la ventana: travesaños + alféizar
    const frameMat = std(0x0b0c10, 0.5, 0.35);
    const bar = (w, h, d, x, y, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frameMat);
      m.position.set(x, y, z);
      g.add(m);
    };
    bar(0.06, 1.62, 0.05, -2.74, 1.8, -0.2);
    bar(0.06, 0.05, 1.95, -2.74, 1.8, -0.2);
    bar(0.14, 0.05, 1.98, -2.72, 0.99, -0.2);
    bar(0.06, 0.05, 1.98, -2.74, 2.61, -0.2);

    // Haz de luz de luna (2 cuadrantes aditivos con shimmer)
    const shaftMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(0x7fa6ff) } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `
        uniform float uTime; uniform vec3 uColor; varying vec2 vUv;
        void main(){
          float along = smoothstep(0.0, 0.12, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
          float side = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x);
          float shimmer = 0.75 + 0.25 * sin(vUv.x * 18.0 + vUv.y * 7.0 - uTime * 0.6);
          gl_FragColor = vec4(uColor, along * side * shimmer * 0.085);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.shaftMat = shaftMat;
    [-0.7, 0.35].forEach((z) => {
      const geo = new THREE.BufferGeometry();
      const v = new Float32Array([
        -2.7, 2.58, z, -2.7, 1.02, z, 0.3, 0.0, z + 0.35, 1.5, 0.0, z + 0.35,
      ]);
      geo.setAttribute('position', new THREE.BufferAttribute(v, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
      geo.setIndex([0, 1, 2, 0, 2, 3]);
      const m = new THREE.Mesh(geo, shaftMat);
      g.add(m);
    });
  }

  // ── Escritorio, monitor, parlantes, lámpara ────────────────────────────────
  buildDeskSetup() {
    const g = this.staticGroup;
    const darkWalnut = std(0x231914, 0.48, 0.08);
    const metal = std(0x16181f, 0.38, 0.72);

    const top = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.065, 1.02), darkWalnut);
    top.position.set(-0.35, 0.88, -1.28);
    top.castShadow = this.q.shadows;
    top.receiveShadow = true;
    g.add(top);

    this.ledStripMat = new THREE.MeshBasicMaterial({ color: this.accentColor });
    const led = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.016, 0.02), this.ledStripMat);
    led.position.set(-0.35, 0.89, -1.79);
    g.add(led);

    [[-1.45, -0.86], [-1.45, -1.7], [0.75, -0.86], [0.75, -1.7]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.86, 0.055), metal);
      leg.position.set(lx, 0.43, lz);
      leg.castShadow = this.q.shadows;
      g.add(leg);
    });

    // Silla ergonómica
    const chair = new THREE.Group();
    const chairMat = std(0x171922, 0.65, 0.2);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.07, 0.54), chairMat);
    seat.position.y = 0.52;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.62, 0.06), chairMat);
    back.position.set(0, 0.86, 0.25);
    back.rotation.x = 0.08;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.44, 12), metal);
    stem.position.y = 0.26;
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.03, 5), metal);
    ring.position.y = 0.04;
    chair.add(seat, back, stem, ring);
    chair.position.set(-0.9, 0, -0.3);
    chair.rotation.y = 0.5;
    chair.traverse((o) => (o.castShadow = this.q.shadows));
    g.add(chair);

    // Estación (pickable → Portfolio)
    const ws = new THREE.Group();
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.018, 0.22), metal);
    stand.position.set(-0.35, 0.92, -1.52);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.46, 16), metal);
    neck.position.set(-0.35, 1.15, -1.56);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.56, 0.038), std(0x0d0f14, 0.35, 0.6));
    frame.position.set(-0.35, 1.44, -1.48);
    ws.add(stand, neck, frame);

    this.screen = canvasTexture(640, 280, (ctx, w, h) => drawMonitor(ctx, w, h, this.accentHex, 0, 0.08, 'READY'));
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.18, 0.51),
      new THREE.MeshBasicMaterial({ map: this.screen.tex })
    );
    screen.position.set(-0.35, 1.44, -1.459);
    ws.add(screen);

    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.008, 0.42), std(0x11131a, 0.92, 0));
    pad.position.set(-0.35, 0.918, -1.14);
    const kb = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.024, 0.16), std(0x1c1f2a, 0.4, 0.5));
    kb.position.set(-0.44, 0.93, -1.12);
    this.keycapMat = new THREE.MeshStandardMaterial({
      color: 0x222634,
      emissive: this.accentColor.clone(),
      emissiveIntensity: 0.45,
      roughness: 0.4,
    });
    const k1 = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.012, 0.032), this.keycapMat);
    k1.position.set(-0.64, 0.946, -1.17);
    const k2 = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.012, 0.032), this.keycapMat);
    k2.position.set(-0.25, 0.946, -1.11);
    const mouse = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.028, 0.115), std(0x191c26, 0.35, 0.4));
    mouse.position.set(-0.04, 0.93, -1.12);

    // Teclas del teclado (instanciadas)
    const keyGeo = new THREE.BoxGeometry(0.022, 0.008, 0.022);
    const keys = new THREE.InstancedMesh(keyGeo, std(0x2a2f40, 0.5, 0.2), 36);
    const m4 = new THREE.Matrix4();
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 12; c++) {
        m4.makeTranslation(-0.62 + c * 0.0285, 0.945, -1.165 + r * 0.03);
        keys.setMatrixAt(r * 12 + c, m4);
      }
    }
    ws.add(pad, kb, k1, k2, mouse, keys);

    // Gabinete + LED
    const pcCase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.38, 0.42), std(0x12141b, 0.35, 0.65));
    pcCase.position.set(-1.32, 1.1, -1.42);
    this.pcLedMat = new THREE.MeshBasicMaterial({ color: this.accentColor });
    const pcLed = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.26, 0.012), this.pcLedMat);
    pcLed.position.set(-1.2, 1.1, -1.21);
    ws.add(pcCase, pcLed);

    // Notas adhesivas en el monitor
    ['#ffd966', '#7fe3a3', '#ff9fb2'].forEach((c, i) => {
      const note = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.075), new THREE.MeshBasicMaterial({ color: c }));
      note.position.set(0.18 + (i % 2) * 0.02, 1.62 - i * 0.09, -1.456);
      note.rotation.z = (i - 1) * 0.12;
      ws.add(note);
    });
    ws.traverse((o) => (o.castShadow = this.q.shadows));
    g.add(ws);
    this.registerPickable(ws, 'pc');

    // Lámpara articulada
    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.02, 20), metal);
    lampBase.position.set(-1.05, 0.92, -1.55);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.62, 10), metal);
    arm.position.set(-1.05, 1.22, -1.52);
    arm.rotation.x = 0.14;
    const head = new THREE.Mesh(
      new THREE.ConeGeometry(0.09, 0.14, 20, 1, true),
      std(0x1c1e26, 0.4, 0.7, { side: THREE.DoubleSide })
    );
    head.position.set(-0.98, 1.52, -1.38);
    head.rotation.set(0.35, 0, -0.35);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 12), new THREE.MeshBasicMaterial({ color: 0xffe6bf }));
    bulb.position.set(-0.97, 1.49, -1.36);
    g.add(lampBase, arm, head, bulb);

    // Monitores de estudio (conos dinámicos)
    this.speakerCones = [];
    [-1.02, 0.34].forEach((sx, idx) => {
      const spk = new THREE.Group();
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.31, 0.23), std(0x13151c, 0.5, 0.35));
      const tweeter = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.015, 18), metal);
      tweeter.rotation.x = Math.PI / 2;
      tweeter.position.set(0, 0.085, 0.112);
      spk.add(box, tweeter);
      spk.position.set(sx, 1.07, -1.52);
      spk.rotation.y = idx === 0 ? 0.22 : -0.22;
      spk.traverse((o) => (o.castShadow = this.q.shadows));
      g.add(spk);

      const woofer = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.048, 0.02, 24),
        std(0xd4af37, 0.42, 0.45)
      );
      woofer.rotation.x = Math.PI / 2;
      woofer.position.set(0, -0.035, 0.112);
      spk.add(woofer);
      woofer.matrixAutoUpdate = true;
      this.speakerCones.push(woofer);
    });

    // Auriculares en soporte
    const hpMat = std(0x15161c, 0.45, 0.4);
    const hpStandBase = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.012, 16), metal);
    hpStandBase.position.set(0.72, 0.92, -1.62);
    const hpStandPole = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.26, 8), metal);
    hpStandPole.position.set(0.72, 1.05, -1.62);
    const hpBand = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.011, 8, 24, Math.PI), hpMat);
    hpBand.position.set(0.72, 1.22, -1.62);
    const cupL = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 16), hpMat);
    cupL.rotation.z = Math.PI / 2;
    cupL.position.set(0.645, 1.19, -1.62);
    const cupR = cupL.clone();
    cupR.position.x = 0.795;
    g.add(hpStandBase, hpStandPole, hpBand, cupL, cupR);

    // Interfaz de audio + cuaderno
    const iface = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.045, 0.12), std(0x1a1c25, 0.4, 0.55));
    iface.position.set(-0.98, 0.935, -1.2);
    [-0.04, 0.0, 0.04].forEach((dx) => {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.012, 12), std(0xd8dce6, 0.25, 0.9));
      knob.position.set(-0.98 + dx, 0.963, -1.17);
      g.add(knob);
    });
    const notebook = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.014, 0.27), std(0x222a3a, 0.8, 0.05));
    notebook.position.set(0.32, 0.92, -1.0);
    notebook.rotation.y = 0.35;
    const pencil = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.16, 6), std(0xf2c14e, 0.6, 0));
    pencil.rotation.set(Math.PI / 2, 0, 0.9);
    pencil.position.set(0.12, 0.93, -0.98);
    g.add(iface, notebook, pencil);

    // Mate + termo de acero (como en tu foto)
    const mate = new THREE.Group();
    mate.add(this.makeThermos(0.68, 0.915, -1.28));
    const cal = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.036, 0.095, 20), std(0x241610, 0.72, 0));
    cal.position.set(0.52, 0.96, -1.04);
    const vir = new THREE.Mesh(new THREE.TorusGeometry(0.047, 0.006, 10, 24), std(0xd8dce3, 0.2, 0.92));
    vir.rotation.x = Math.PI / 2;
    vir.position.set(0.52, 1.008, -1.04);
    const yerba = new THREE.Mesh(new THREE.CircleGeometry(0.044, 18), std(0x3b4d23, 0.95, 0));
    yerba.rotation.x = -Math.PI / 2;
    yerba.position.set(0.52, 1.006, -1.04);
    const bomb = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.13, 10), std(0xe2e6ee, 0.18, 0.95));
    bomb.position.set(0.54, 1.045, -1.03);
    bomb.rotation.set(0.15, 0, -0.38);
    mate.add(cal, vir, yerba, bomb);
    mate.traverse((o) => (o.castShadow = this.q.shadows));
    g.add(mate);
    this.registerPickable(mate, 'mate');

    // Vapor del mate (dinámico)
    const steamN = 18;
    const sp = new Float32Array(steamN * 3);
    for (let i = 0; i < steamN; i++) {
      sp[i * 3] = 0.52 + (Math.random() - 0.5) * 0.05;
      sp[i * 3 + 1] = 1.03 + Math.random() * 0.28;
      sp[i * 3 + 2] = -1.04 + (Math.random() - 0.5) * 0.05;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.steamMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.026, transparent: true, opacity: 0.22, depthWrite: false });
    this.steam = new THREE.Points(sg, this.steamMat);
    this.dynamicGroup.add(this.steam);
  }

  makeThermos(x, y, z) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.3, 24), std(0xaeb3bd, 0.28, 0.85));
    body.position.y = 0.15;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0535, 0.0535, 0.02, 24), std(0x2a2d35, 0.5, 0.4));
    band.position.y = 0.04;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.05, 0.07, 22), std(0xc22b2b, 0.45, 0.1));
    cap.position.y = 0.335;
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.03, 10), std(0x15161b, 0.5, 0.1));
    spout.position.y = 0.385;
    g.add(body, band, cap, spout);
    g.position.set(x, y, z);
    return g;
  }

  // ── Estantería, plantas, decoración ────────────────────────────────────────
  buildShelvesAndDecor() {
    const g = this.staticGroup;
    const wood = std(0x2a1d15, 0.6, 0.06);

    // Estantes flotantes (pared trasera izquierda)
    [1.28, 1.86].forEach((y) => {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.035, 0.24), wood);
      sh.position.set(-2.12, y, -1.88);
      sh.castShadow = this.q.shadows;
      g.add(sh);
    });

    // Libros instanciados
    const rnd = seeded(21);
    const palette = [0x8a3a2e, 0x2e5c8a, 0xc9a24a, 0x3f7a5a, 0x5a3f7a, 0xd8d4c8, 0x2b2f3d];
    const bookGeo = new THREE.BoxGeometry(1, 1, 1);
    const books = new THREE.InstancedMesh(bookGeo, std(0xffffff, 0.8, 0.02), 14);
    const m4 = new THREE.Matrix4();
    const col = new THREE.Color();
    let bi = 0;
    [1.28, 1.86].forEach((y, row) => {
      let x = -2.55 + (row ? 0.08 : 0.0);
      const n = row ? 6 : 8;
      for (let i = 0; i < n && bi < 14; i++) {
        const w = 0.035 + rnd() * 0.03;
        const h = 0.17 + rnd() * 0.1;
        m4.compose(
          new THREE.Vector3(x + w / 2, y + 0.0175 + h / 2, -1.87),
          new THREE.Quaternion(),
          new THREE.Vector3(w, h, 0.17)
        );
        books.setMatrixAt(bi, m4);
        books.setColorAt(bi, col.setHex(palette[Math.floor(rnd() * palette.length)]));
        x += w + 0.004;
        bi++;
      }
    });
    books.instanceMatrix.needsUpdate = true;
    g.add(books);

    // Cactus + figurita de dragón negro en el estante de arriba
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.028, 0.045, 12), std(0xb5651d, 0.8, 0));
    pot.position.set(-1.78, 1.9, -1.88);
    const cactus = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.07, 6, 10), std(0x3f8a4f, 0.8, 0));
    cactus.position.set(-1.78, 1.96, -1.88);
    g.add(pot, cactus);

    const dragon = new THREE.Group();
    const dMat = std(0x0e0f13, 0.5, 0.2);
    const dBody = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), dMat);
    dBody.scale.set(1, 0.85, 1.4);
    const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), dMat);
    dHead.position.set(0, 0.02, 0.04);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x7cff6a });
    [-0.01, 0.01].forEach((ex) => {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 8), eyeMat);
      e.position.set(ex, 0.025, 0.06);
      dragon.add(e);
    });
    [-1, 1].forEach((s) => {
      const w = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.06, 3), dMat);
      w.position.set(s * 0.04, 0.025, -0.01);
      w.rotation.set(0, 0, -s * 1.2);
      dragon.add(w);
    });
    dragon.add(dBody, dHead);
    dragon.position.set(-2.05, 1.93, -1.88);
    g.add(dragon);
    this.registerPickable(dragon, 'chimuelo', 'Chimuelo (versión dragón)');

    // Credenza baja
    const cred = new THREE.Group();
    const credBody = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.5, 0.42), std(0x1f1712, 0.55, 0.08));
    credBody.position.y = 0.37;
    for (let i = 0; i < 14; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.44, 0.02), wood);
      slat.position.set(-0.6 + i * 0.092, 0.37, 0.215);
      cred.add(slat);
    }
    [-0.6, 0.6].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.04), std(0x0b0c10, 0.4, 0.5));
      leg.position.set(lx, 0.06, 0.15);
      const leg2 = leg.clone();
      leg2.position.z = -0.15;
      cred.add(leg, leg2);
    });
    cred.add(credBody);
    cred.position.set(1.55, 0, -1.72);
    cred.traverse((o) => {
      o.castShadow = this.q.shadows;
      o.receiveShadow = this.q.shadows;
    });
    g.add(cred);

    // Planta grande (monstera estilizada) junto a la ventana
    this.buildPlant(-2.3, 0, 0.95, 1);
    // Planta chica sobre la credenza
    this.buildPlant(2.05, 0.62, -1.7, 0.4);

    // Cable de la lámpara/energía (curva simple en el piso)
    const cable = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.4, 0.012, -1.75),
      new THREE.Vector3(-1.0, 0.012, -1.4),
      new THREE.Vector3(0.0, 0.012, -1.45),
      new THREE.Vector3(1.0, 0.012, -1.6),
      new THREE.Vector3(1.9, 0.012, -1.55),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(cable, 40, 0.007, 6, false), std(0x08090c, 0.6, 0.1)));
  }

  buildPlant(x, y, z, scale) {
    const g = this.staticGroup;
    const grp = new THREE.Group();
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.26, 16), std(0x23262f, 0.7, 0.2));
    pot.position.y = 0.13;
    const soil = new THREE.Mesh(new THREE.CircleGeometry(0.15, 16), std(0x2a1d14, 1, 0));
    soil.rotation.x = -Math.PI / 2;
    soil.position.y = 0.255;
    grp.add(pot, soil);

    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0);
    leafShape.bezierCurveTo(0.13, 0.05, 0.16, 0.25, 0, 0.42);
    leafShape.bezierCurveTo(-0.16, 0.25, -0.13, 0.05, 0, 0);
    const leafGeo = new THREE.ShapeGeometry(leafShape, 8);
    const leafMat = std(0x2f7a4a, 0.75, 0, { side: THREE.DoubleSide });
    const leafMat2 = std(0x3f9a5c, 0.75, 0, { side: THREE.DoubleSide });
    const rnd = seeded(Math.floor(x * 100 + 13));
    for (let i = 0; i < 12; i++) {
      const leaf = new THREE.Mesh(leafGeo, i % 2 ? leafMat : leafMat2);
      const a = (i / 12) * Math.PI * 2 + rnd() * 0.4;
      const tilt = 0.5 + rnd() * 0.65;
      const s = 0.8 + rnd() * 0.9;
      leaf.scale.setScalar(s);
      leaf.position.set(0, 0.26, 0);
      leaf.rotation.set(-Math.PI / 2 + tilt, a, 0, 'YXZ');
      grp.add(leaf);
    }
    grp.scale.setScalar(scale);
    grp.position.set(x, y, z);
    g.add(grp);
  }

  // ── Arte de pared: discos JAM JDK y posters de rock argentino ──
  buildWallArt() {
    const g = this.staticGroup;
    const frameMat = std(0x0d0f15, 0.45, 0.5);

    // Pared de discos: tus 6 carátulas oficiales ordenadas sobre la bandeja
    this.coverMeshes = [];
    ALBUMS.forEach((alb, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const x = 0.98 + col * 0.34;
      const y = 2.02 - row * 0.34;
      const item = new THREE.Group();
      const fr = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.022), frameMat);
      const tex = this.loadTex(alb.cover);
      const face = new THREE.Mesh(
        new THREE.PlaneGeometry(0.26, 0.26),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.52, metalness: 0.05 })
      );
      face.position.z = 0.012;
      item.add(fr, face);
      item.position.set(x, y, -1.94);
      g.add(item);
      this.registerPickable(item, 'covers', alb.title, { coverIndex: i });
    });

    // Posters de bandas icónicas del Rock Argentino (5 portadas reales)
    const mountImagePoster = ({ x, y, z, ry = 0, w, h, label, imgUrl }) => {
      const item = new THREE.Group();
      const fr = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, h + 0.04, 0.024), frameMat);
      const tex = this.loadTex(imgUrl);
      const face = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.56, metalness: 0.04 })
      );
      face.position.z = 0.013;
      item.add(fr, face);
      item.position.set(x, y, z);
      item.rotation.y = ry;
      g.add(item);
      this.registerPickable(item, 'poster', label);
    };

    // 1. LA RENGA (pared izquierda, columna trasera junto a la ventana)
    mountImagePoster({
      x: -2.69,
      y: 1.88,
      z: -1.52,
      ry: Math.PI / 2,
      w: 0.62,
      h: 0.62,
      label: 'La Renga · La Esquina del Infinito',
      imgUrl: './assets/posters/la-renga.jpg',
    });

    // 2. PAPPO'S BLUES VOL. 1 (pared izquierda, columna delantera)
    mountImagePoster({
      x: -2.69,
      y: 1.88,
      z: 1.2,
      ry: Math.PI / 2,
      w: 0.62,
      h: 0.62,
      label: "Pappo's Blues · Vol. 1",
      imgUrl: './assets/posters/pappos-blues.jpg',
    });

    // 3. CHARLY GARCÍA · CLICS MODERNOS (pared trasera izquierda #1)
    mountImagePoster({
      x: -2.34,
      y: 2.66,
      z: -1.94,
      w: 0.5,
      h: 0.5,
      label: 'Charly García · Clics Modernos',
      imgUrl: './assets/posters/clics-modernos.jpg',
    });

    // 4. PATRICIO REY · OKTUBRE (portada real — pared trasera izquierda #2)
    mountImagePoster({
      x: -1.78,
      y: 2.66,
      z: -1.94,
      w: 0.5,
      h: 0.5,
      label: 'Patricio Rey · Oktubre',
      imgUrl: './assets/posters/oktubre.jpg',
    });

    // 5. DIVIDIDOS · NARIGÓN DEL SIGLO (portada real — pared trasera derecha sobre discos)
    mountImagePoster({
      x: 1.32,
      y: 2.74,
      z: -1.94,
      w: 0.54,
      h: 0.54,
      label: 'Divididos · Narigón del Siglo',
      imgUrl: './assets/posters/divididos.jpg',
    });

    // Luces de hadas (guirnalda) con parpadeo suave
    this.fairy = this.buildFairyLights();
  }

  buildFairyLights() {
    const swags = [
      [new THREE.Vector3(-2.6, 3.28, -1.96), new THREE.Vector3(0.1, 3.28, -1.96), 0.34],
      [new THREE.Vector3(0.1, 3.28, -1.96), new THREE.Vector3(2.95, 3.28, -1.96), 0.3],
    ];
    const pts = [];
    const bulbPos = [];
    swags.forEach(([a, b, sag]) => {
      const steps = 60;
      let prev = null;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const p = new THREE.Vector3().lerpVectors(a, b, t);
        p.y -= Math.sin(t * Math.PI) * sag;
        if (prev) pts.push(prev.x, prev.y, prev.z, p.x, p.y, p.z);
        prev = p;
        if (i % 4 === 2) bulbPos.push(p.clone());
      }
    });
    const wireGeo = new THREE.BufferGeometry();
    wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.staticGroup.add(new THREE.LineSegments(wireGeo, new THREE.LineBasicMaterial({ color: 0x0a0a0d })));

    const geo = new THREE.SphereGeometry(0.022, 8, 6);
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff }), bulbPos.length);
    const m4 = new THREE.Matrix4();
    bulbPos.forEach((p, i) => {
      m4.makeTranslation(p.x, p.y - 0.02, p.z + 0.03);
      mesh.setMatrixAt(i, m4);
      mesh.setColorAt(i, new THREE.Color(0xffd89a));
    });
    mesh.instanceMatrix.needsUpdate = true;
    this.staticGroup.add(mesh);
    return { mesh, count: bulbPos.length, tmp: new THREE.Color() };
  }

  loadTex(url) {
    const t = this.texLoader.load(url);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  // ── Rincón musical: bandeja de vinilos, ampli, parlante ────────────────────
  buildMusicCorner() {
    const g = this.staticGroup;

    // Bandeja de discos
    const tt = new THREE.Group();
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.05, 0.36), std(0x15161c, 0.45, 0.5));
    plinth.position.y = 0.025;
    const platter = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.014, 40), std(0x2a2d38, 0.3, 0.8));
    platter.position.set(-0.04, 0.057, 0.0);
    tt.add(plinth, platter);

    // Disco (dinámico, gira) — la bandeja descansa sobre la credenza (alto 0.62)
    const TT_Y = 0.62;
    const labelTex = this.loadTex(ALBUMS[0].cover);
    this.record = new THREE.Group();
    const vinyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.004, 48),
      std(0x0a0b0f, 0.22, 0.5)
    );
    const grooves = new THREE.Mesh(
      new THREE.RingGeometry(0.06, 0.135, 48),
      new THREE.MeshBasicMaterial({ color: 0x2a2e3a, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    grooves.rotation.x = -Math.PI / 2;
    grooves.position.y = 0.0025;
    const label = new THREE.Mesh(
      new THREE.CircleGeometry(0.05, 28),
      new THREE.MeshBasicMaterial({ map: labelTex })
    );
    label.rotation.x = -Math.PI / 2;
    label.position.y = 0.003;
    this.record.add(vinyl, grooves, label);
    this.record.position.set(1.55 - 0.04, TT_Y + 0.068, -1.72);
    this.dynamicGroup.add(this.record);

    // Brazo de aguja
    this.tonearm = new THREE.Group();
    const armBase = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.035, 14), std(0xcfd3dc, 0.25, 0.9));
    const armBar = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.24, 8), std(0xcfd3dc, 0.2, 0.95));
    armBar.rotation.x = Math.PI / 2;
    armBar.position.set(0, 0.025, 0.12);
    const cartridge = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.012, 0.03), std(0x15161b, 0.5, 0.3));
    cartridge.position.set(0, 0.022, 0.25);
    this.tonearm.add(armBase, armBar, cartridge);
    this.tonearm.position.set(1.55 + 0.18, TT_Y + 0.068, -1.72 - 0.1);
    this.tonearm.rotation.y = 0.55;
    this.dynamicGroup.add(this.tonearm);

    tt.position.set(1.55, TT_Y, -1.72);
    tt.traverse((o) => (o.castShadow = this.q.shadows));
    g.add(tt);

    // Registramos pickable estáticos + dinámicos (disco y brazo)
    this.registerPickable(tt, 'music');
    this.registerPickable(this.record, 'music');
    this.registerPickable(this.tonearm, 'music');

    // Amplificador valvular
    const amp = new THREE.Group();
    const tolex = std(0x14151a, 0.78, 0.1);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.58, 0.36), tolex);
    cab.position.y = 0.29;
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.38, 0.02), std(0x2c2823, 0.92, 0.08));
    grille.position.set(0, 0.24, 0.176);
    const brass = std(0xd4a84f, 0.3, 0.85);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.075, 0.022), brass);
    plate.position.set(0, 0.5, 0.176);
    amp.add(cab, grille, plate);
    for (let k = 0; k < 6; k++) {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.02, 14), std(0x111115, 0.3, 0.2));
      knob.rotation.x = Math.PI / 2;
      knob.position.set(-0.22 + k * 0.072, 0.5, 0.192);
      amp.add(knob);
    }
    const jewel = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 12), new THREE.MeshBasicMaterial({ color: 0xff7b24 }));
    jewel.position.set(0.25, 0.5, 0.192);
    amp.add(jewel);
    this.tubeMats = [];
    for (let t = 0; t < 3; t++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xff9436, transparent: true, opacity: 0.75 });
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.065, 12), mat);
      tube.position.set(-0.08 + t * 0.08, 0.61, -0.02);
      amp.add(tube);
      this.tubeMats.push(mat);
    }
    amp.position.set(2.5, 0, -1.2);
    amp.rotation.y = -0.34;
    amp.traverse((o) => (o.castShadow = this.q.shadows));
    g.add(amp);
    this.registerPickable(amp, 'audio');
  }

  // ── Guitarras reales con perspectiva 3/4 de estudio (Strat en soporte A-Frame + Acústica colgada) ──
  buildGuitars() {
    // 1. Fender Stratocaster 3-Tone Sunburst (diapasón de arce) en soporte A-Frame junto al ampli
    //    Acercada en plano medio-frontal y girada hacia el espectador para lucir contorno, pala 70s y acabado
    const electric = buildElectricStratGuitar({ mount: 'stand' });
    electric.position.set(1.95, 0, -0.84);
    electric.rotation.y = -0.22;
    electric.scale.setScalar(1.06);
    electric.traverse((o) => (o.castShadow = this.q.shadows));
    this.staticGroup.add(electric);
    this.registerPickable(electric, 'audio', 'Fender Stratocaster Sunburst · abrir Audio Lab');

    // Cable de instrumento curvo conectando el jack exacto de la Stratocaster con el input del amplificador
    const plugMat = std(0xd8dde8, 0.18, 0.92);
    const cableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.949, 0.163, -0.689),
      new THREE.Vector3(1.965, 0.125, -0.635),
      new THREE.Vector3(2.03, 0.015, -0.64),
      new THREE.Vector3(2.14, 0.012, -0.78),
      new THREE.Vector3(2.17, 0.22, -0.98),
      new THREE.Vector3(2.182, 0.5, -1.113),
    ]);
    const cable = new THREE.Mesh(
      new THREE.TubeGeometry(cableCurve, 36, 0.0052, 6, false),
      std(0x0b0c10, 0.65, 0.15)
    );
    const ampPlug = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.036, 10), plugMat);
    ampPlug.rotation.set(Math.PI / 2, -0.34, 0);
    ampPlug.position.set(2.182, 0.5, -1.113);
    this.staticGroup.add(cable, ampPlug);

    // 2. Electro-Acústica Stagg Cutaway Roja colgada en soporte de pared en ángulo 3/4 natural
    //    Placa del soporte exactamente al ras de la pared trasera (z = -1.98)
    const acoustic = buildRedAcousticGuitar({ withWallHanger: true, wallOffsetZ: -0.12 });
    acoustic.position.set(2.44, 1.56, -1.853);
    acoustic.rotation.set(0.035, 0.06, 0);
    acoustic.scale.setScalar(1.06);
    acoustic.traverse((o) => (o.castShadow = this.q.shadows));
    this.acoustic = acoustic;
    this.dynamicGroup.add(acoustic);
    this.registerPickable(acoustic, 'acustica', 'Acústica Stagg Roja · click para rasguear');
  }

  // ── Chimuelo (modelo anatómico realista en cat.js, sin easter egg) ──────────
  buildChimuelo() {
    const cat = new THREE.Group();
    cat.position.set(0.95, 0, 0.1);
    cat.rotation.y = -0.18;
    this.cat = cat;
    this.dynamicGroup.add(cat);

    // Almohadón
    const cushionMat = std(0x3b4a6b, 0.92, 0);
    const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.33, 0.09, 32), cushionMat);
    cushion.position.y = 0.045;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.04, 10, 32), cushionMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.09;
    cushion.receiveShadow = true;
    cat.add(cushion, rim);

    const chim = createChimueloCat({ shadows: this.q.shadows });
    this.catBody = chim.body;
    this.catHead = chim.head;
    this.earL = chim.earL;
    this.earR = chim.earR;
    this.eyes = chim.eyes;
    this.updateCatTail = chim.updateTail;
    cat.add(chim.group);

    // Corazoncitos para las caricias (pool de sprites)
    const heartTex = canvasTexture(64, 64, (ctx) => {
      ctx.fillStyle = '#ff6b8e';
      ctx.beginPath();
      ctx.moveTo(32, 54);
      ctx.bezierCurveTo(6, 34, 10, 8, 32, 20);
      ctx.bezierCurveTo(54, 8, 58, 34, 32, 54);
      ctx.fill();
    });
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: heartTex.tex, transparent: true, opacity: 0, depthWrite: false })
      );
      sp.scale.setScalar(0.09);
      sp.visible = false;
      this.dynamicGroup.add(sp);
      this.heartPool.push({ sp, life: 0, vx: 0 });
    }

    // Ovillo
    const yarn = new THREE.Group();
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.07, 18, 14), std(0xc7413a, 1, 0));
    yarn.add(ball);
    [0, 1, 2].forEach((i) => {
      const t = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.006, 6, 24), std(0x8f2b27, 1, 0));
      t.rotation.set(i * 1.05, i * 0.7, i * 0.4);
      yarn.add(t);
    });
    yarn.position.set(0.45, 0.07, 0.75);
    this.yarn = { group: yarn, vx: 0, vz: 0 };
    this.dynamicGroup.add(yarn);
    this.registerPickable(yarn, 'yarn');

    this.registerPickable(cat, 'chimuelo');

    this.blinkT = 2 + Math.random() * 2;
    this.earT = 3;
    this.acousticT = 0;
  }

  // ── Ambiente: polvo en el estudio + luciérnagas nocturnas fuera de la ventana ──
  buildAmbience() {
    const n = this.q.dust;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = -2.4 + Math.random() * 4.6;
      pos[i * 3 + 1] = 0.3 + Math.random() * 2.6;
      pos[i * 3 + 2] = -1.8 + Math.random() * 2.8;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dust = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ color: 0xffe9c8, size: 0.017, transparent: true, opacity: 0.34, depthWrite: false })
    );
    this.dynamicGroup.add(this.dust);

    // Luciérnagas nocturnas suaves flotando afuera de la ventana y junto al haz lunar
    const ffCount = this.q.mobile ? 12 : 22;
    const ffPos = new Float32Array(ffCount * 3);
    this.fireflyMeta = [];
    for (let i = 0; i < ffCount; i++) {
      const x = -3.45 + Math.random() * 0.6;
      const y = 1.1 + Math.random() * 1.4;
      const z = -1.05 + Math.random() * 1.7;
      ffPos[i * 3] = x;
      ffPos[i * 3 + 1] = y;
      ffPos[i * 3 + 2] = z;
      this.fireflyMeta.push({ x, y, z, phase: Math.random() * Math.PI * 2, speed: 0.6 + Math.random() * 0.9 });
    }
    const ffGeo = new THREE.BufferGeometry();
    ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
    this.fireflyMat = new THREE.PointsMaterial({
      color: 0xd9ff9b,
      size: 0.036,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.fireflies = new THREE.Points(ffGeo, this.fireflyMat);
    this.dynamicGroup.add(this.fireflies);
  }

  // ── Interacción ────────────────────────────────────────────────────────────
  registerPickable(obj, id, label = '', extra = {}) {
    obj.traverse((c) => {
      if (c.isMesh) {
        c.userData.hotspotId = id;
        c.userData.label = label;
        Object.assign(c.userData, extra);
        this.pickables.push(c);
      }
    });
  }

  pick() {
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickables, false);
    return hits.length ? hits[0] : null;
  }

  handlePointerMove(clientX, clientY, rect, pointerType = 'mouse') {
    this.pointerNDC.set(
      ((clientX - rect.left) / (rect.width || 1)) * 2 - 1,
      -(((clientY - rect.top) / (rect.height || 1)) * 2 - 1)
    );
    this.pointerInside = pointerType !== 'touch';

    if (this.drag.active) {
      const totalDx = clientX - this.drag.startX;
      const totalDy = clientY - this.drag.startY;
      const isTouch = this.drag.isTouch || pointerType === 'touch';

      if (Math.hypot(totalDx, totalDy) > 6) {
        this.drag.moved = true;
        if (isTouch && !this.drag.lockAxis) {
          this.drag.lockAxis = Math.abs(totalDy) > Math.abs(totalDx) * 1.1 ? 'y' : 'x';
        }
      }

      if (isTouch && this.drag.lockAxis === 'y') {
        this.drag.lastX = clientX;
        this.drag.lastY = clientY;
        return;
      }

      const maxYaw = this.aspect < 0.95 ? 0.62 : 0.42;
      this.drag.yaw = Math.max(-maxYaw, Math.min(maxYaw, this.drag.yaw - (clientX - this.drag.lastX) * 0.0036));
      if (!isTouch) {
        this.drag.pitch = Math.max(-0.18, Math.min(0.24, this.drag.pitch + (clientY - this.drag.lastY) * 0.0024));
      }
      this.drag.lastX = clientX;
      this.drag.lastY = clientY;
      return;
    }
    if (pointerType !== 'touch') this.pointerDirty = true;
  }

  handlePointerLeave() {
    this.pointerInside = false;
    this.drag.active = false;
    this.drag.lockAxis = null;
    if (this.hoveredId) {
      this.hoveredId = null;
      this.onHoverHotspot?.(null, '');
    }
  }

  handlePointerCancel() {
    this.drag.active = false;
    this.drag.moved = false;
    this.drag.lockAxis = null;
  }

  handlePointerDown(clientX, clientY, pointerType = 'mouse') {
    this.drag = {
      ...this.drag,
      active: true,
      moved: false,
      isTouch: pointerType === 'touch',
      lockAxis: null,
      startX: clientX,
      startY: clientY,
      lastX: clientX,
      lastY: clientY,
    };
  }

  handlePointerUp(clientX, clientY, rect) {
    const moved = this.drag.moved;
    this.drag.active = false;
    this.drag.lockAxis = null;
    if (moved) return;
    this.pointerNDC.set(
      ((clientX - rect.left) / (rect.width || 1)) * 2 - 1,
      -(((clientY - rect.top) / (rect.height || 1)) * 2 - 1)
    );
    const hit = this.pick();
    if (!hit) return;
    const id = hit.object.userData.hotspotId;
    if (!id) return;

    if (id === 'chimuelo') this.petCat();
    else if (id === 'yarn') this.kickYarn(hit.point);
    else if (id === 'mate') this.pulseMate();
    else if (id === 'acustica') this.acousticT = 1;
    this.onSelectHotspot?.(id, {
      coverIndex: hit.object.userData.coverIndex,
      label: hit.object.userData.label,
      point: hit.point,
    });
  }

  petCat() {
    this.petCount++;
    this.petT = 1;
    this.spawnHeart();
    this.onCatPet?.({ count: this.petCount });
  }

  spawnHeart() {
    const h = this.heartPool.find((x) => x.life <= 0) || this.heartPool[0];
    this.catHead.getWorldPosition(this.tmpV);
    h.sp.position.set(this.tmpV.x + (Math.random() - 0.5) * 0.12, this.tmpV.y + 0.15, this.tmpV.z + 0.05);
    h.vx = (Math.random() - 0.5) * 0.12;
    h.life = 1;
    h.sp.visible = true;
  }

  kickYarn(point) {
    const y = this.yarn.group.position;
    const dx = y.x - point.x;
    const dz = y.z - point.z;
    const len = Math.hypot(dx, dz) || 1;
    this.yarn.vx += (dx / len) * 1.9 + (Math.random() - 0.5) * 0.4;
    this.yarn.vz += (dz / len) * 1.5 + 0.3;
  }

  // ── Redimensionado (con encuadre optimizado para pantallas verticales) ─────
  resize() {
    if (!this.container || this.disposed) return;
    this.width = this.container.clientWidth || window.innerWidth;
    this.height = this.container.clientHeight || window.innerHeight;
    const aspect = this.width / Math.max(1, this.height);
    this.aspect = aspect;
    // En retrato abrimos el FOV progresivamente y moderamos la distancia para ver todo el cuarto nítido
    this.camera.fov = aspect >= 1.25 ? 38 : THREE.MathUtils.clamp(38 + (1.25 - aspect) * 26, 38, 58);
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.width, this.height);
    this.fitScale = aspect >= 1.45 ? 1 : 1 + Math.min(0.68, (1.45 - aspect) * 0.68);
    if (this.scene?.fog) {
      const portraitT = THREE.MathUtils.clamp((1.15 - aspect) / 0.7, 0, 1);
      this.scene.fog.density = 0.05 - portraitT * 0.018;
    }
  }

  // ── Bucle ──────────────────────────────────────────────────────────────────
  animate = () => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);
    if (!this.visible || document.hidden || this.contextLost) {
      this.timer.reset();
      return;
    }

    const dt = this.timer.tick();
    const t = this.timer.elapsed;
    this.frame++;
    const tel = this.getTelemetry ? this.getTelemetry() : null;
    const rms = tel?.rms || 0;
    const bass = tel?.bass || 0;

    // Picking de hover (1 vez por frame como máximo)
    if (this.pointerDirty && !this.drag.active) {
      this.pointerDirty = false;
      const hit = this.pick();
      const id = hit ? hit.object.userData.hotspotId : null;
      const label = hit ? hit.object.userData.label || '' : '';
      if (id !== this.hoveredId || label !== this.hoveredLabel) {
        this.hoveredId = id;
        this.hoveredLabel = label;
        this.onHoverHotspot?.(id, label);
      }
    }

    this.updateCamera(dt, t);
    this.updateCat(dt, t);
    this.updateProps(dt, t, rms, bass);

    this.renderer.render(this.scene, this.camera);
    this.projectAnchors();
  };

  updateCamera(dt, t) {
    let tp = this.baseCamPos;
    let tl = this.baseCamLook;
    if (this.transitionTarget?.focusPos) {
      tp = this.transitionTarget.focusPos;
      tl = this.transitionTarget.focusLook;
    }
    const focused = Boolean(this.transitionTarget);
    const portraitT = !focused ? THREE.MathUtils.clamp((1.0 - this.aspect) / 0.55, 0, 1) : 0;
    const px = focused || !this.pointerInside ? 0 : this.pointerNDC.x * 0.22;
    const py = focused || !this.pointerInside ? 0 : this.pointerNDC.y * 0.14;
    const yaw = focused ? 0 : Math.sin(this.drag.yaw) * (2.1 + portraitT * 0.85);
    const pitch = focused ? 0 : this.drag.pitch * 1.4;
    const breath = this.reducedMotion || focused ? 0 : Math.sin(t * 0.7) * 0.03;

    // Escalado por aspecto relativo al punto de mira (en móvil desplazamos la vista para despejar el HUD inferior)
    const fit = focused ? 1 : this.fitScale;
    const fitY = focused ? 1 : 1 + (this.fitScale - 1) * 0.42;
    const lookY = tl.y - portraitT * 0.24;
    const dx = (tp.x - tl.x) * fit;
    const dy = (tp.y - tl.y) * fitY;
    const dz = (tp.z - tl.z) * fit;

    const k = 1 - Math.exp(-dt * (focused ? 5.2 : 3.4));
    this.camPos.x += (tl.x + dx + px + yaw - this.camPos.x) * k;
    this.camPos.y += (lookY + dy + py + pitch + breath - this.camPos.y) * k;
    this.camPos.z += (tl.z + dz - Math.abs(yaw) * 0.22 - this.camPos.z) * k;
    this.tmpV.set(tl.x, lookY, tl.z);
    this.camLook.lerp(this.tmpV, k);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  updateCat(dt, t) {
    const cat = this.cat;

    // Mirada: puntero o ovillo en movimiento
    const yarnMoving = Math.hypot(this.yarn.vx, this.yarn.vz) > 0.1;
    if (yarnMoving) {
      this.lookWorld.copy(this.yarn.group.position);
    } else if (this.pointerInside) {
      this.raycaster.setFromCamera(this.pointerNDC, this.camera);
      if (this.raycaster.ray.intersectPlane(this.plane, this.tmpV)) this.lookWorld.lerp(this.tmpV, Math.min(1, dt * 7));
    }
    const hx = this.lookWorld.x - cat.position.x;
    const hy = this.lookWorld.y - 0.6;
    const yaw = THREE.MathUtils.clamp(Math.atan2(hx, 1.2), -0.75, 0.75);
    const pitch = THREE.MathUtils.clamp(-hy * 0.25, -0.35, 0.3);
    this.catHead.rotation.y += (yaw - this.catHead.rotation.y) * Math.min(1, dt * 6);
    this.catHead.rotation.x += (pitch - this.catHead.rotation.x) * Math.min(1, dt * 6);

    // Respiración + caricia (squash suave) + ronroneo
    this.petT = Math.max(0, this.petT - dt * 0.55);
    const breath = Math.sin(t * 1.8) * 0.012;
    const purr = this.petT > 0 ? Math.sin(t * 48) * 0.005 * this.petT : 0;
    this.catBody.scale.set(1 + breath * 0.4 + purr, 1 + breath - this.petT * 0.02, 1 + breath * 0.4);
    this.catHead.rotation.z = this.petT * 0.18 * Math.sin(t * 3) * 0.5 + this.petT * 0.08;

    // Parpadeo (ojos entrecerrados con caricia)
    this.blinkT -= dt;
    let eyeY = 1;
    if (this.blinkT < 0.14) {
      eyeY = Math.abs(this.blinkT - 0.07) / 0.07;
      if (this.blinkT < 0) this.blinkT = 2.4 + Math.random() * 3.5;
    }
    if (this.petT > 0.35) eyeY = Math.min(eyeY, 0.15);
    this.eyes.forEach((eg) => (eg.scale.y = Math.max(0.1, eyeY)));

    // Oreja que se mueve
    this.earT -= dt;
    if (this.earT < 0) this.earT = 2.5 + Math.random() * 4;
    const twitch = this.earT > 2.35 ? Math.sin((2.5 - this.earT) * 60) * 0.16 : 0;
    this.earR.rotation.z = -0.34 + twitch * 0.5;
    this.earL.rotation.z = 0.34;

    // Cola tubular continua balanceándose suavemente
    this.updateCatTail?.(t, this.petT);

    // Corazones
    this.heartPool.forEach((h) => {
      if (h.life <= 0) return;
      h.life -= dt * 0.8;
      h.sp.position.y += dt * 0.28;
      h.sp.position.x += h.vx * dt;
      h.sp.material.opacity = Math.max(0, Math.min(1, h.life * 1.6));
      if (h.life <= 0) h.sp.visible = false;
    });
  }

  updateProps(dt, t, rms, bass) {
    this.hemi.intensity = 0.46;
    this.moonLight.intensity = 0.9;
    this.deskSpot.intensity = 9.5 + this.matePulse * 2.5;

    const pcHover = this.hoveredId === 'pc' ? 0.9 : 0;
    this.ledBackLight.intensity = 1.45 + pcHover + bass * 0.8;
    this.ampGlow.intensity = 1.1 + rms * 1.4 + (this.hoveredId === 'audio' ? 0.65 : 0);
    this.turntableLight.intensity = 0.9 + (this.hoveredId === 'music' ? 0.8 : 0);

    // Tubos del ampli titilan con la señal
    this.tubeMats.forEach((m, i) => (m.opacity = 0.6 + rms * 0.8 + Math.sin(t * 3 + i) * 0.06));

    // Disco girando (33 rpm ≈ 3.5 rad/s) + aguja
    this.record.rotation.y -= dt * (3.2 + rms * 3);
    const targetArm = (rms > 0.02 ? 0.55 : 0.2) + Math.sin(t * 0.6) * 0.004;
    this.tonearm.rotation.y += (targetArm - this.tonearm.rotation.y) * Math.min(1, dt * 2);

    // Conos
    const pump = 1 + bass * 0.14;
    this.speakerCones.forEach((c) => c.scale.set(pump, 1 + bass * 0.35, pump));

    // Vapor
    this.matePulse *= 0.94;
    if (!this.reducedMotion) {
      const arr = this.steam.geometry.attributes.position.array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i + 1] += dt * (0.09 + this.matePulse * 0.18);
        arr[i] += Math.sin(t * 2 + i) * 0.0004;
        if (arr[i + 1] > 1.35) {
          arr[i + 1] = 1.02;
          arr[i] = 0.52 + (Math.random() - 0.5) * 0.04;
        }
      }
      this.steam.geometry.attributes.position.needsUpdate = true;
      this.steamMat.opacity = 0.22 + this.matePulse * 0.35;

      // Polvo suave
      this.dust.rotation.y = Math.sin(t * 0.12) * 0.04;
      this.dust.position.y = Math.sin(t * 0.3) * 0.03;

      // Luciérnagas nocturnas afuera de la ventana
      if (this.fireflies && this.fireflyMeta) {
        const ffArr = this.fireflies.geometry.attributes.position.array;
        for (let i = 0; i < this.fireflyMeta.length; i++) {
          const m = this.fireflyMeta[i];
          ffArr[i * 3] = m.x + Math.sin(t * m.speed * 0.6 + m.phase) * 0.08;
          ffArr[i * 3 + 1] = m.y + Math.sin(t * m.speed + m.phase * 1.4) * 0.12;
          ffArr[i * 3 + 2] = m.z + Math.cos(t * m.speed * 0.75 + m.phase) * 0.1;
        }
        this.fireflies.geometry.attributes.position.needsUpdate = true;
        this.fireflyMat.opacity = 0.45 + 0.3 * Math.sin(t * 1.6);
      }
    }
    this.shaftMat.uniforms.uTime.value = t;

    // Luces de hadas titilando (cada 3 frames)
    if (this.frame % 3 === 0 && this.fairy) {
      const { mesh, count, tmp } = this.fairy;
      for (let i = 0; i < count; i++) {
        const tw = 0.55 + 0.45 * Math.sin(t * (1.4 + (i % 5) * 0.35) + i * 1.7);
        tmp.setRGB(1.0 * (0.35 + tw), 0.78 * (0.35 + tw), 0.45 * (0.3 + tw));
        mesh.setColorAt(i, tmp);
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    // Acústica colgada se balancea suavemente al rasguearla
    if (this.acousticT > 0) {
      this.acousticT = Math.max(0, this.acousticT - dt * 1.4);
      this.acoustic.rotation.z = Math.sin(t * 28) * 0.012 * this.acousticT;
    } else if (this.acoustic) {
      this.acoustic.rotation.z = 0;
    }

    // Ovillo: física simple con rebote y rodado
    const y = this.yarn;
    if (Math.abs(y.vx) > 0.003 || Math.abs(y.vz) > 0.003) {
      const p = y.group.position;
      p.x += y.vx * dt;
      p.z += y.vz * dt;
      y.group.rotation.z -= (y.vx * dt) / 0.07;
      y.group.rotation.x += (y.vz * dt) / 0.07;
      if (p.x < -0.7 || p.x > 2.1) y.vx *= -0.6;
      if (p.z < -0.2 || p.z > 1.5) y.vz *= -0.6;
      p.x = THREE.MathUtils.clamp(p.x, -0.7, 2.1);
      p.z = THREE.MathUtils.clamp(p.z, -0.2, 1.5);
      const f = Math.pow(0.16, dt);
      y.vx *= f;
      y.vz *= f;
    }

    // Pantalla del monitor (~12 fps)
    if (this.frame % 5 === 0) {
      const label = this.hoveredId === 'pc' ? 'ENTER →' : rms > 0.03 ? 'AUDIO LIVE' : 'ONLINE';
      drawMonitor(this.screen.ctx, 640, 280, this.accentHex, t, rms, label);
      this.screen.tex.needsUpdate = true;
    }
  }

  projectAnchors() {
    if (!this.onUpdateAnchors) return;
    const coords = {};
    const isNarrow = this.width < 640;
    const padX = isNarrow ? 58 : 24;
    const topPad = isNarrow ? 72 : 24;
    const botPad = isNarrow ? Math.min(255, this.height * 0.34) : 24;

    for (const hs of STUDIO_HOTSPOTS) {
      if (!hs.pin) continue;
      if (hs.dynamicAnchor && this.catHead) {
        this.catHead.getWorldPosition(this.tmpV2);
        this.tmpV2.y += 0.22;
      } else {
        this.tmpV2.copy(hs.anchor);
      }
      this.tmpV2.project(this.camera);
      const rawX = (this.tmpV2.x * 0.5 + 0.5) * this.width;
      const rawY = (-this.tmpV2.y * 0.5 + 0.5) * this.height;
      const inFront = this.tmpV2.z < 1;
      const inView = rawX > -28 && rawX < this.width + 28 && rawY > -28 && rawY < this.height + 28;
      coords[hs.id] = {
        x: isNarrow ? THREE.MathUtils.clamp(rawX, padX, Math.max(padX, this.width - padX)) : rawX,
        y: isNarrow ? THREE.MathUtils.clamp(rawY, topPad, Math.max(topPad, this.height - botPad)) : rawY,
        visible: inFront && inView,
      };
    }
    this.onUpdateAnchors(coords);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    const disposed = new Set();
    this.scene.traverse((obj) => {
      if (obj.geometry && !disposed.has(obj.geometry)) {
        obj.geometry.dispose();
        disposed.add(obj.geometry);
      }
      const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
      mats.forEach((m) => {
        if (disposed.has(m)) return;
        disposed.add(m);
        ['map', 'emissiveMap'].forEach((k) => m[k]?.dispose?.());
        m.dispose();
      });
    });
    this.renderer.domElement?.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement?.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.renderer.dispose();
    this.renderer.forceContextLoss?.();
    if (this.renderer.domElement?.parentNode) this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
  }
}

