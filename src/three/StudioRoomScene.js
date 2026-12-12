import * as THREE from 'three';

// Puntos interactivos dentro del Estudio 3D
export const STUDIO_HOTSPOTS = [
  {
    id: 'pc',
    code: '01',
    title: 'Workstation // Portfolio',
    subtitle: 'Entrar al portfolio completo & proyectos',
    anchor: new THREE.Vector3(-0.35, 1.72, -1.25),
    focusPos: new THREE.Vector3(-0.35, 1.58, 0.35),
    focusLook: new THREE.Vector3(-0.35, 1.48, -1.55),
  },
  {
    id: 'audio',
    code: '02',
    title: 'Guitarra & Ampli // Audio Lab',
    subtitle: 'Abrir pantalla sónica 3D interactiva',
    anchor: new THREE.Vector3(1.88, 1.28, -0.75),
    focusPos: new THREE.Vector3(1.15, 1.32, 1.15),
    focusLook: new THREE.Vector3(1.85, 0.95, -0.95),
  },
  {
    id: 'vinyls',
    code: '03',
    title: 'Vinilos // Rock Argentino',
    subtitle: 'Sonar riff en los monitores del estudio',
    anchor: new THREE.Vector3(1.65, 2.38, -1.92),
    focusPos: null,
    focusLook: null,
  },
  {
    id: 'mate',
    code: '04',
    title: 'Mate & Termo',
    subtitle: '80°C · Villa Mercedes, San Luis',
    anchor: new THREE.Vector3(0.58, 1.12, -0.92),
    focusPos: null,
    focusLook: null,
  },
];

// Crea textura dinámica Canvas 2D para la pantalla del monitor Ultrawide del escritorio
function createMonitorScreenCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 280;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  return { canvas, ctx, texture };
}

function drawMonitorScreen(ctx, w, h, accentHex, time, rms, activeLabel) {
  ctx.fillStyle = '#07080c';
  ctx.fillRect(0, 0, w, h);

  // Barra superior IDE
  ctx.fillStyle = '#0e1017';
  ctx.fillRect(0, 0, w, 28);
  const dots = ['#ff5f57', '#febc2e', '#28c840'];
  dots.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(18 + i * 14, 14, 4, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.fillStyle = '#7d8190';
  ctx.font = '11px monospace';
  ctx.fillText('jere.dev — studio://portfolio.jsx', 74, 18);

  // Sidebar
  ctx.fillStyle = '#0b0c12';
  ctx.fillRect(0, 28, 128, h - 28);
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.beginPath();
  ctx.moveTo(128, 28);
  ctx.lineTo(128, h);
  ctx.stroke();

  const files = ['inicio.jsx', 'proyectos.jsx', 'stackRig.jsx', 'audioLab.glsl', 'academia.md'];
  files.forEach((f, idx) => {
    ctx.fillStyle = idx === 0 ? accentHex : '#6b7080';
    ctx.font = idx === 0 ? 'bold 11px monospace' : '11px monospace';
    ctx.fillText((idx === 0 ? '▸ ' : '  ') + f, 12, 54 + idx * 22);
  });

  // Código simulado limpio
  const lines = [
    ['const ', '#8b92a8', 'developer ', '#ecebe6', '= ', accentHex, '"Jeremías Mendoza";', '#a5d6ff'],
    ['const ', '#8b92a8', 'stack ', '#ecebe6', '= ', accentHex, '["React", "Node", "Three.js"];', '#ecebe6'],
    ['const ', '#8b92a8', 'status ', '#ecebe6', '= ', accentHex, '"OPEN_TO_WORK";', accentHex],
  ];
  lines.forEach((tokens, row) => {
    let x = 148;
    const y = 62 + row * 24;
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

  // Panel derecho: onda sutil en tiempo real
  const wx = 148;
  const wy = 152;
  const ww = w - 172;
  const wh = 96;
  ctx.fillStyle = '#0b0d14';
  ctx.fillRect(wx, wy, ww, wh);
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.strokeRect(wx, wy, ww, wh);

  ctx.fillStyle = '#7d8190';
  ctx.font = '10px monospace';
  ctx.fillText(`CLICK PARA ENTRAR AL PORTFOLIO  ·  ${activeLabel}`, wx + 12, wy + 18);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  const amp = 8 + rms * 34;
  for (let i = 0; i <= 72; i++) {
    const px = wx + 10 + (i / 72) * (ww - 20);
    const env = Math.sin((i / 72) * Math.PI);
    const py =
      wy +
      58 +
      Math.sin(i * 0.32 - time * 4.2) * amp * env +
      Math.cos(i * 0.7 + time * 2.5) * (amp * 0.35) * env;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

// Geometría contorneada tipo Stratocaster para la guitarra eléctrica 3D
function createGuitarBodyGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.38);
  s.bezierCurveTo(0.24, -0.38, 0.32, -0.22, 0.27, -0.04);
  s.bezierCurveTo(0.22, 0.08, 0.21, 0.14, 0.26, 0.25);
  s.bezierCurveTo(0.3, 0.35, 0.22, 0.44, 0.14, 0.39);
  s.bezierCurveTo(0.09, 0.35, 0.07, 0.26, 0.03, 0.26);
  s.lineTo(-0.03, 0.26);
  s.bezierCurveTo(-0.07, 0.26, -0.1, 0.38, -0.16, 0.44);
  s.bezierCurveTo(-0.24, 0.49, -0.31, 0.38, -0.27, 0.24);
  s.bezierCurveTo(-0.22, 0.11, -0.22, 0.06, -0.28, -0.06);
  s.bezierCurveTo(-0.34, -0.22, -0.24, -0.38, 0, -0.38);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.014,
    bevelSegments: 3,
    curveSegments: 20,
  });
  geo.center();
  return geo;
}

export class StudioRoomScene {
  constructor({
    container,
    accentHex = '#c8ff2e',
    reducedMotion = false,
    onSelectHotspot,
    onHoverHotspot,
    onUpdateAnchors,
  }) {
    this.container = container;
    this.accentHex = accentHex;
    this.accentColor = new THREE.Color(accentHex);
    this.reducedMotion = reducedMotion;
    this.onSelectHotspot = onSelectHotspot;
    this.onHoverHotspot = onHoverHotspot;
    this.onUpdateAnchors = onUpdateAnchors;

    this.width = container.clientWidth || window.innerWidth;
    this.height = container.clientHeight || window.innerHeight;
    this.disposed = false;
    this.hoveredId = null;
    this.transitionTarget = null; // null | hotspot

    // Escena arquitectónica oscura y sobria
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x07080b);
    this.scene.fog = new THREE.FogExp2(0x07080b, 0.052);

    this.camera = new THREE.PerspectiveCamera(38, this.width / Math.max(1, this.height), 0.1, 50);
    // Entrada cinemática: arranca ligeramente más lejos y se acerca con suavidad al estudio
    this.baseCamPos = new THREE.Vector3(0.45, 2.08, 4.35);
    this.baseCamLook = new THREE.Vector3(0.18, 1.32, -1.05);
    this.camPos = new THREE.Vector3(1.1, 2.55, 5.6);
    this.camLook = new THREE.Vector3(0.18, 1.25, -1.05);
    this.camera.position.copy(this.camPos);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(this.width, this.height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    container.appendChild(this.renderer.domElement);

    // Puntero & rotación suave del diorama/habitación
    this.pointerNDC = new THREE.Vector2(0, 0);
    this.drag = { active: false, moved: false, startX: 0, startY: 0, lastX: 0, lastY: 0, yaw: 0, pitch: 0 };
    this.raycaster = new THREE.Raycaster();
    this.pickables = [];
    this.projectedVec = new THREE.Vector3();

    this.roomGroup = new THREE.Group();
    this.scene.add(this.roomGroup);

    this.setupLighting();
    this.buildArchitecture();
    this.buildDeskAndWorkstation();
    this.buildMateAndDeskProps();
    this.buildGuitarAndAmp();
    this.buildVinylFrames();
    this.buildDustMotes();

    this.clock = new THREE.Clock();
    this.screenRedrawAcc = 0;
    this.matePulse = 0;
    this.rafId = requestAnimationFrame(this.animate);
  }

  setAccent(hex) {
    this.accentHex = hex;
    this.accentColor.set(hex);
    if (this.ledStripMat) this.ledStripMat.color.copy(this.accentColor);
    if (this.ledBackLight) this.ledBackLight.color.copy(this.accentColor);
    if (this.keycapAccentMat) this.keycapAccentMat.emissive.copy(this.accentColor);
    if (this.pcCaseLedMat) this.pcCaseLedMat.color.copy(this.accentColor);
    if (this.screenObj) {
      drawMonitorScreen(
        this.screenObj.ctx,
        this.screenObj.canvas.width,
        this.screenObj.canvas.height,
        this.accentHex,
        this.clock?.elapsedTime || 0,
        0.1,
        'READY'
      );
      this.screenObj.texture.needsUpdate = true;
    }
  }

  setTelemetryGetter(fn) {
    this.getTelemetry = fn;
  }

  focusAndTrigger(hotspotId) {
    const hs = STUDIO_HOTSPOTS.find((h) => h.id === hotspotId);
    if (!hs) return;
    if (hs.focusPos) {
      this.transitionTarget = hs;
    }
  }

  resetCameraFocus() {
    this.transitionTarget = null;
  }

  pulseMate() {
    this.matePulse = 1.0;
  }

  setupLighting() {
    // Luz ambiental nocturna muy suave y controlada
    const hemi = new THREE.HemisphereLight(0x8fa8ff, 0x181512, 0.42);
    this.scene.add(hemi);

    // Lámpara cálida arquitectónica de escritorio (Key Light con sombras suaves)
    this.deskSpot = new THREE.SpotLight(0xffdfb3, 9.5, 9.5, Math.PI * 0.34, 0.65, 1.5);
    this.deskSpot.position.set(-0.95, 2.75, -0.45);
    this.deskSpot.target.position.set(-0.15, 0.9, -1.1);
    this.deskSpot.castShadow = true;
    this.deskSpot.shadow.mapSize.set(1024, 1024);
    this.deskSpot.shadow.bias = -0.0005;
    this.deskSpot.shadow.radius = 4;
    this.roomGroup.add(this.deskSpot, this.deskSpot.target);

    // Contraluz fría de ventana nocturna (izquierda)
    const windowLight = new THREE.DirectionalLight(0x6b8cff, 0.95);
    windowLight.position.set(-4.2, 3.4, 1.5);
    this.roomGroup.add(windowLight);

    // Tira LED sutil detrás del escritorio sincronizada con el acento del portfolio
    this.ledBackLight = new THREE.PointLight(this.accentColor, 1.5, 4.2, 2.0);
    this.ledBackLight.position.set(-0.35, 1.22, -1.78);
    this.roomGroup.add(this.ledBackLight);

    // Luz cálida ámbar proveniente de las válvulas del amplificador
    this.ampGlowLight = new THREE.PointLight(0xff8c2e, 1.15, 3.2, 2.0);
    this.ampGlowLight.position.set(1.85, 0.85, -0.75);
    this.roomGroup.add(this.ampGlowLight);
  }

  registerPickable(object3D, hotspotId) {
    object3D.traverse((child) => {
      if (child.isMesh) {
        child.userData.hotspotId = hotspotId;
        this.pickables.push(child);
      }
    });
  }

  buildArchitecture() {
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x111319,
      roughness: 0.68,
      metalness: 0.12,
    });
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x14161e,
      roughness: 0.88,
      metalness: 0.05,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x0b0c10,
      roughness: 0.5,
      metalness: 0.3,
    });
    const walnutMat = new THREE.MeshStandardMaterial({
      color: 0x2c1e16,
      roughness: 0.62,
      metalness: 0.08,
    });

    // Plataforma / Piso del estudio con bisel arquitectónico
    const floor = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.14, 4.6), floorMat);
    floor.position.set(0.15, -0.07, -0.2);
    floor.receiveShadow = true;
    this.roomGroup.add(floor);

    // Alfombra minimalista oscura bajo el escritorio y guitarra
    const rug = new THREE.Mesh(
      new THREE.BoxGeometry(3.7, 0.018, 2.5),
      new THREE.MeshStandardMaterial({ color: 0x191b24, roughness: 0.96 })
    );
    rug.position.set(0.3, 0.009, -0.35);
    rug.receiveShadow = true;
    this.roomGroup.add(rug);

    // Pared trasera
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.4, 0.14), wallMat);
    backWall.position.set(0.15, 1.63, -2.05);
    backWall.receiveShadow = true;
    this.roomGroup.add(backWall);

    // Pared lateral izquierda con ventana nocturna y persianas
    const leftWallBottom = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, 4.6), wallMat);
    leftWallBottom.position.set(-2.58, 0.45, -0.2);
    leftWallBottom.receiveShadow = true;
    this.roomGroup.add(leftWallBottom);

    const leftWallTop = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 4.6), wallMat);
    leftWallTop.position.set(-2.58, 2.97, -0.2);
    this.roomGroup.add(leftWallTop);

    const leftWallBackCol = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.65, 1.35), wallMat);
    leftWallBackCol.position.set(-2.58, 1.8, -1.82);
    this.roomGroup.add(leftWallBackCol);

    const leftWallFrontCol = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.65, 1.35), wallMat);
    leftWallFrontCol.position.set(-2.58, 1.8, 1.42);
    this.roomGroup.add(leftWallFrontCol);

    // Vidrio nocturno exterior + persianas horizontales minimalistas
    const nightGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 1.62),
      new THREE.MeshBasicMaterial({ color: 0x121c33, transparent: true, opacity: 0.65 })
    );
    nightGlass.rotation.y = Math.PI / 2;
    nightGlass.position.set(-2.56, 1.8, -0.2);
    this.roomGroup.add(nightGlass);

    for (let b = 0; b < 11; b++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.018, 1.86), trimMat);
      slat.position.set(-2.53, 1.08 + b * 0.14, -0.2);
      slat.rotation.z = 0.25;
      this.roomGroup.add(slat);
    }

    // Panel acústico de listones de nogal detrás del monitor
    const slatPanelBack = new THREE.Mesh(
      new THREE.BoxGeometry(2.35, 2.45, 0.03),
      new THREE.MeshStandardMaterial({ color: 0x0a0b0e, roughness: 0.95 })
    );
    slatPanelBack.position.set(-0.35, 1.55, -1.96);
    this.roomGroup.add(slatPanelBack);

    for (let i = 0; i < 19; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.065, 2.42, 0.045), walnutMat);
      slat.position.set(-1.44 + i * 0.12, 1.55, -1.94);
      slat.castShadow = true;
      slat.receiveShadow = true;
      this.roomGroup.add(slat);
    }

    // Zócalo inferior
    const baseboard = new THREE.Mesh(new THREE.BoxGeometry(5.45, 0.1, 0.04), trimMat);
    baseboard.position.set(0.18, 0.05, -1.96);
    this.roomGroup.add(baseboard);
  }

  buildDeskAndWorkstation() {
    const deskGroup = new THREE.Group();
    const darkWalnut = new THREE.MeshStandardMaterial({
      color: 0x231914,
      roughness: 0.48,
      metalness: 0.08,
    });
    const matteMetal = new THREE.MeshStandardMaterial({
      color: 0x16181f,
      roughness: 0.38,
      metalness: 0.72,
    });

    // Tablero del escritorio
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.065, 1.02), darkWalnut);
    deskTop.position.set(-0.35, 0.88, -1.28);
    deskTop.castShadow = true;
    deskTop.receiveShadow = true;
    deskGroup.add(deskTop);

    // Tira LED fina oculta en el borde trasero del escritorio
    this.ledStripMat = new THREE.MeshBasicMaterial({ color: this.accentColor });
    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.016, 0.02), this.ledStripMat);
    ledStrip.position.set(-0.35, 0.89, -1.79);
    deskGroup.add(ledStrip);

    // Patas metálicas minimalistas
    [
      [-1.45, -0.86],
      [-1.45, -1.7],
      [0.75, -0.86],
      [0.75, -1.7],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.86, 0.055), matteMetal);
      leg.position.set(lx, 0.43, lz);
      leg.castShadow = true;
      deskGroup.add(leg);
    });

    // Silla ergonómica minimalista (desplazada sutilmente hacia un lado para despejar la vista del monitor)
    const chairGroup = new THREE.Group();
    const chairMat = new THREE.MeshStandardMaterial({ color: 0x171922, roughness: 0.65, metalness: 0.2 });
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.07, 0.54), chairMat);
    seat.position.set(0, 0.52, 0);
    seat.castShadow = true;
    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.62, 0.06), chairMat);
    backrest.position.set(0, 0.86, 0.25);
    backrest.rotation.x = 0.08;
    backrest.castShadow = true;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.44, 12), matteMetal);
    stem.position.set(0, 0.26, 0);
    const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.03, 5), matteMetal);
    baseRing.position.set(0, 0.04, 0);
    chairGroup.add(seat, backrest, stem, baseRing);
    chairGroup.position.set(-0.78, 0, -0.35);
    chairGroup.rotation.y = 0.42;
    this.roomGroup.add(chairGroup);

    // --- WORKSTATION INTERACTIVA (PC + Monitor Ultrawide + Teclado) ---
    const pcHotspotGroup = new THREE.Group();

    // Brazo y soporte del monitor
    const standBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.018, 0.22), matteMetal);
    standBase.position.set(-0.35, 0.92, -1.52);
    const standNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.46, 16), matteMetal);
    standNeck.position.set(-0.35, 1.15, -1.56);
    pcHotspotGroup.add(standBase, standNeck);

    // Marco del Monitor Ultrawide
    const monitorFrame = new THREE.Mesh(
      new THREE.BoxGeometry(1.24, 0.56, 0.038),
      new THREE.MeshStandardMaterial({ color: 0x0d0f14, roughness: 0.35, metalness: 0.6 })
    );
    monitorFrame.position.set(-0.35, 1.44, -1.48);
    monitorFrame.castShadow = true;
    pcHotspotGroup.add(monitorFrame);

    // Pantalla viva con CanvasTexture
    this.screenObj = createMonitorScreenCanvas();
    drawMonitorScreen(
      this.screenObj.ctx,
      this.screenObj.canvas.width,
      this.screenObj.canvas.height,
      this.accentHex,
      0,
      0.08,
      'READY'
    );
    this.screenObj.texture.needsUpdate = true;

    const screenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.18, 0.51),
      new THREE.MeshBasicMaterial({ map: this.screenObj.texture })
    );
    screenMesh.position.set(-0.35, 1.44, -1.459);
    pcHotspotGroup.add(screenMesh);

    // Deskpad + Teclado mecánico compacto 65% + Mouse
    const deskPad = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 0.008, 0.42),
      new THREE.MeshStandardMaterial({ color: 0x11131a, roughness: 0.92 })
    );
    deskPad.position.set(-0.35, 0.918, -1.14);
    pcHotspotGroup.add(deskPad);

    const kbBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.024, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x1c1f2a, roughness: 0.4, metalness: 0.5 })
    );
    kbBody.position.set(-0.44, 0.93, -1.12);
    pcHotspotGroup.add(kbBody);

    this.keycapAccentMat = new THREE.MeshStandardMaterial({
      color: 0x222634,
      emissive: this.accentColor.clone(),
      emissiveIntensity: 0.45,
      roughness: 0.4,
    });
    const kbEscKey = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.012, 0.032), this.keycapAccentMat);
    kbEscKey.position.set(-0.64, 0.946, -1.17);
    const kbEnterKey = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.012, 0.032), this.keycapAccentMat);
    kbEnterKey.position.set(-0.25, 0.946, -1.11);
    pcHotspotGroup.add(kbEscKey, kbEnterKey);

    const mouseMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.075, 0.028, 0.115),
      new THREE.MeshStandardMaterial({ color: 0x191c26, roughness: 0.35, metalness: 0.4 })
    );
    mouseMesh.position.set(-0.04, 0.93, -1.12);
    pcHotspotGroup.add(mouseMesh);

    // Gabinete ITX minimalista bajo/sobre el borde izquierdo con sutil LED
    const pcCase = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.38, 0.42),
      new THREE.MeshStandardMaterial({ color: 0x12141b, roughness: 0.35, metalness: 0.65 })
    );
    pcCase.position.set(-1.32, 1.1, -1.42);
    pcCase.castShadow = true;
    this.pcCaseLedMat = new THREE.MeshBasicMaterial({ color: this.accentColor });
    const pcLed = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.26, 0.012), this.pcCaseLedMat);
    pcLed.position.set(-1.2, 1.1, -1.21);
    pcHotspotGroup.add(pcCase, pcLed);

    // Lámpara arquitectónica articulada de escritorio
    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.02, 20), matteMetal);
    lampBase.position.set(-1.05, 0.92, -1.55);
    const lampArm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.62, 10), matteMetal);
    lampArm1.position.set(-1.05, 1.22, -1.52);
    lampArm1.rotation.x = 0.14;
    const lampHead = new THREE.Mesh(
      new THREE.ConeGeometry(0.09, 0.14, 20, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x1c1e26, roughness: 0.4, metalness: 0.7, side: THREE.DoubleSide })
    );
    lampHead.position.set(-0.98, 1.52, -1.38);
    lampHead.rotation.z = -0.35;
    lampHead.rotation.x = 0.35;
    const lampBulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xffe6bf })
    );
    lampBulb.position.set(-0.97, 1.49, -1.36);
    deskGroup.add(lampBase, lampArm1, lampHead, lampBulb);

    // Monitores de estudio de campo cercano (Izquierdo y Derecho) con conos reactivos al audio
    this.speakerCones = [];
    [-1.02, 0.34].forEach((sx, idx) => {
      const spk = new THREE.Group();
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.21, 0.31, 0.23),
        new THREE.MeshStandardMaterial({ color: 0x13151c, roughness: 0.5, metalness: 0.35 })
      );
      box.castShadow = true;
      const woofer = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.048, 0.02, 24),
        new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.42, metalness: 0.45 })
      );
      woofer.rotation.x = Math.PI / 2;
      woofer.position.set(0, -0.035, 0.112);
      const tweeter = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 0.015, 18),
        matteMetal
      );
      tweeter.rotation.x = Math.PI / 2;
      tweeter.position.set(0, 0.085, 0.112);
      spk.add(box, woofer, tweeter);
      spk.position.set(sx, 1.07, -1.52);
      spk.rotation.y = idx === 0 ? 0.22 : -0.22;
      deskGroup.add(spk);
      this.speakerCones.push(woofer);
    });

    this.roomGroup.add(deskGroup);
    this.roomGroup.add(pcHotspotGroup);
    this.registerPickable(pcHotspotGroup, 'pc');
  }

  buildMateAndDeskProps() {
    const mateGroup = new THREE.Group();

    // Termo negro mate estilo Stanley
    const termoBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.056, 0.29, 22),
      new THREE.MeshStandardMaterial({ color: 0x18221e, roughness: 0.55, metalness: 0.25 })
    );
    termoBody.position.set(0.68, 1.06, -1.28);
    termoBody.castShadow = true;

    const termoTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046, 0.054, 0.065, 22),
      new THREE.MeshStandardMaterial({ color: 0xc8ccd4, roughness: 0.22, metalness: 0.88 })
    );
    termoTop.position.set(0.68, 1.235, -1.28);
    mateGroup.add(termoBody, termoTop);

    // Mate Imperial (cuero oscuro + virola de alpaca + yerba + bombilla)
    const calabaza = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.036, 0.095, 20),
      new THREE.MeshStandardMaterial({ color: 0x241610, roughness: 0.72 })
    );
    calabaza.position.set(0.52, 0.96, -1.04);
    calabaza.castShadow = true;

    const virola = new THREE.Mesh(
      new THREE.TorusGeometry(0.047, 0.006, 10, 24),
      new THREE.MeshStandardMaterial({ color: 0xd8dce3, roughness: 0.2, metalness: 0.92 })
    );
    virola.rotation.x = Math.PI / 2;
    virola.position.set(0.52, 1.008, -1.04);

    const yerba = new THREE.Mesh(
      new THREE.CircleGeometry(0.044, 18),
      new THREE.MeshStandardMaterial({ color: 0x3b4d23, roughness: 0.95 })
    );
    yerba.rotation.x = -Math.PI / 2;
    yerba.position.set(0.52, 1.006, -1.04);

    const bombilla = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0045, 0.0045, 0.13, 10),
      new THREE.MeshStandardMaterial({ color: 0xe2e6ee, roughness: 0.18, metalness: 0.95 })
    );
    bombilla.position.set(0.54, 1.045, -1.03);
    bombilla.rotation.z = -0.38;
    bombilla.rotation.x = 0.15;

    mateGroup.add(calabaza, virola, yerba, bombilla);

    // Vapor sutil ascendiendo del mate y termo
    const steamCount = 18;
    const steamPos = new Float32Array(steamCount * 3);
    for (let i = 0; i < steamCount; i++) {
      steamPos[i * 3] = 0.52 + (Math.random() - 0.5) * 0.05;
      steamPos[i * 3 + 1] = 1.03 + Math.random() * 0.28;
      steamPos[i * 3 + 2] = -1.04 + (Math.random() - 0.5) * 0.05;
    }
    const steamGeo = new THREE.BufferGeometry();
    steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPos, 3));
    this.steamMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.026,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    this.mateSteam = new THREE.Points(steamGeo, this.steamMat);
    this.roomGroup.add(this.mateSteam);

    this.roomGroup.add(mateGroup);
    this.registerPickable(mateGroup, 'mate');
  }

  buildGuitarAndAmp() {
    const musicGroup = new THREE.Group();

    // --- AMPLIFICADOR VALVULAR BOUTIQUE ---
    const ampGroup = new THREE.Group();
    const tolexMat = new THREE.MeshStandardMaterial({ color: 0x14151a, roughness: 0.78, metalness: 0.1 });
    const grilleMat = new THREE.MeshStandardMaterial({ color: 0x2c2823, roughness: 0.92, metalness: 0.08 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a84f, roughness: 0.3, metalness: 0.85 });

    const ampCab = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.58, 0.36), tolexMat);
    ampCab.position.set(0, 0.29, 0);
    ampCab.castShadow = true;
    ampCab.receiveShadow = true;
    ampGroup.add(ampCab);

    const ampGrille = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.38, 0.02), grilleMat);
    ampGrille.position.set(0, 0.24, 0.176);
    ampGroup.add(ampGrille);

    // Panel de control dorado + perillas + LED joya ámbar
    const ctrlPlate = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.075, 0.022), brassMat);
    ctrlPlate.position.set(0, 0.5, 0.176);
    ampGroup.add(ctrlPlate);

    for (let k = 0; k < 6; k++) {
      const knob = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.018, 0.02, 14),
        new THREE.MeshStandardMaterial({ color: 0x111115, roughness: 0.3 })
      );
      knob.rotation.x = Math.PI / 2;
      knob.position.set(-0.22 + k * 0.072, 0.5, 0.192);
      ampGroup.add(knob);
    }

    // Luz piloto de encendido y válvulas incandescentes sutiles
    this.ampJewelMat = new THREE.MeshBasicMaterial({ color: 0xff7b24 });
    const jewel = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 12), this.ampJewelMat);
    jewel.position.set(0.25, 0.5, 0.192);
    ampGroup.add(jewel);

    this.tubeMats = [];
    for (let t = 0; t < 3; t++) {
      const tMat = new THREE.MeshBasicMaterial({ color: 0xff9436, transparent: true, opacity: 0.75 });
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.065, 12), tMat);
      tube.position.set(-0.08 + t * 0.08, 0.61, -0.02);
      ampGroup.add(tube);
      this.tubeMats.push(tMat);
    }

    ampGroup.position.set(1.52, 0.0, -1.32);
    ampGroup.rotation.y = -0.36;
    musicGroup.add(ampGroup);

    // --- GUITARRA ELÉCTRICA CONTORNEADA EN SOPORTE ---
    const guitarStandGroup = new THREE.Group();
    const standMetal = new THREE.MeshStandardMaterial({ color: 0x181a22, roughness: 0.4, metalness: 0.75 });

    // Base soporte
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.52, 10), standMetal);
    legL.rotation.x = Math.PI / 2;
    legL.rotation.z = 0.28;
    legL.position.set(-0.14, 0.02, 0.05);
    const legR = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.52, 10), standMetal);
    legR.rotation.x = Math.PI / 2;
    legR.rotation.z = -0.28;
    legR.position.set(0.14, 0.02, 0.05);
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.85, 12), standMetal);
    spine.position.set(0, 0.42, -0.14);
    spine.rotation.x = -0.14;
    guitarStandGroup.add(legL, legR, spine);

    // Guitarra
    const guitar = new THREE.Group();
    const bodyGeo = createGuitarBodyGeometry();
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0x8b1e24, // Fiesta Red / Dakota Red clásico rockero sobrio
      roughness: 0.22,
      metalness: 0.12,
      clearcoat: 0.85,
      clearcoatRoughness: 0.15,
    });
    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    bodyMesh.castShadow = true;
    guitar.add(bodyMesh);

    // Pickguard crema/marfil
    const pgMesh = new THREE.Mesh(
      new THREE.CircleGeometry(0.18, 24),
      new THREE.MeshStandardMaterial({ color: 0xe6e1d6, roughness: 0.35 })
    );
    pgMesh.scale.set(0.95, 1.25, 1);
    pgMesh.position.set(0.02, 0.02, 0.043);
    guitar.add(pgMesh);

    // 3 micrófonos single-coil + puente metálico
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd8dce6, roughness: 0.18, metalness: 0.92 });
    [-0.08, 0.01, 0.1].forEach((py) => {
      const pickup = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.026, 0.014), chromeMat);
      pickup.position.set(0, py, 0.048);
      guitar.add(pickup);
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.055, 0.018), chromeMat);
    bridge.position.set(0, -0.18, 0.048);
    guitar.add(bridge);

    // Mástil de maple + diapasón de rosewood + pala
    const neck = new THREE.Mesh(
      new THREE.BoxGeometry(0.078, 0.82, 0.028),
      new THREE.MeshStandardMaterial({ color: 0xc89d66, roughness: 0.45 })
    );
    neck.position.set(0, 0.62, 0.015);
    neck.castShadow = true;
    guitar.add(neck);

    const fretboard = new THREE.Mesh(
      new THREE.BoxGeometry(0.074, 0.78, 0.01),
      new THREE.MeshStandardMaterial({ color: 0x261712, roughness: 0.55 })
    );
    fretboard.position.set(0, 0.61, 0.034);
    guitar.add(fretboard);

    const headstock = new THREE.Mesh(
      new THREE.BoxGeometry(0.095, 0.21, 0.022),
      new THREE.MeshStandardMaterial({ color: 0xc89d66, roughness: 0.45 })
    );
    headstock.position.set(0.012, 1.11, 0.015);
    headstock.rotation.z = -0.06;
    guitar.add(headstock);

    // 6 cuerdas metálicas finas a lo largo de la guitarra
    const stringMat = new THREE.LineBasicMaterial({ color: 0xe6e8ef, transparent: true, opacity: 0.78 });
    const strPositions = [];
    for (let s = 0; s < 6; s++) {
      const sx = -0.026 + s * 0.0104;
      strPositions.push(sx, -0.18, 0.058, sx, 1.05, 0.042);
    }
    const strGeo = new THREE.BufferGeometry();
    strGeo.setAttribute('position', new THREE.Float32BufferAttribute(strPositions, 3));
    guitar.add(new THREE.LineSegments(strGeo, stringMat));

    guitar.position.set(0, 0.52, -0.03);
    guitar.rotation.x = -0.18;
    guitarStandGroup.add(guitar);

    guitarStandGroup.position.set(2.08, 0.0, -0.52);
    guitarStandGroup.rotation.y = -0.68;
    this.guitarMeshGroup = guitar;
    musicGroup.add(guitarStandGroup);

    this.roomGroup.add(musicGroup);
    this.registerPickable(musicGroup, 'audio');
  }

  buildVinylFrames() {
    const vinylGroup = new THREE.Group();
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x11131a, roughness: 0.4, metalness: 0.5 });
    const discMat = new THREE.MeshStandardMaterial({ color: 0x090a0d, roughness: 0.22, metalness: 0.45 });
    const labelColors = [0xff8c2e, 0xd63636, 0x38bdf8]; // Canción Animal / Oktubre / Machine Head

    labelColors.forEach((col, i) => {
      const item = new THREE.Group();
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.028), frameMat);
      frame.castShadow = true;
      const backing = new THREE.Mesh(
        new THREE.PlaneGeometry(0.41, 0.41),
        new THREE.MeshStandardMaterial({ color: 0x181a24, roughness: 0.85 })
      );
      backing.position.z = 0.015;
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.165, 32), discMat);
      disc.position.z = 0.017;
      const groove = new THREE.Mesh(
        new THREE.RingGeometry(0.095, 0.145, 32),
        new THREE.MeshBasicMaterial({ color: 0x262936, transparent: true, opacity: 0.4 })
      );
      groove.position.z = 0.018;
      const label = new THREE.Mesh(
        new THREE.CircleGeometry(0.055, 24),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 })
      );
      label.position.z = 0.019;

      item.add(frame, backing, disc, groove, label);
      item.position.set(1.12 + i * 0.54, 2.15, -1.96);
      vinylGroup.add(item);
    });

    this.roomGroup.add(vinylGroup);
    this.registerPickable(vinylGroup, 'vinyls');
  }

  buildDustMotes() {
    const count = 90;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.35) * 4.2;
      pos[i * 3 + 1] = 0.3 + Math.random() * 2.5;
      pos[i * 3 + 2] = -2.0 + Math.random() * 2.6;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffe9c8,
      size: 0.018,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(geo, mat);
    this.roomGroup.add(this.dustPoints);
  }

  // Eventos de puntero: Raycasting 3D + rotación suave del estudio al arrastrar
  handlePointerMove(clientX, clientY, rect) {
    const ndcX = ((clientX - rect.left) / (rect.width || 1)) * 2 - 1;
    const ndcY = -(((clientY - rect.top) / (rect.height || 1)) * 2 - 1);
    this.pointerNDC.set(ndcX, ndcY);

    if (this.drag.active) {
      const dx = clientX - this.drag.lastX;
      const dy = clientY - this.drag.lastY;
      if (Math.hypot(clientX - this.drag.startX, clientY - this.drag.startY) > 5) {
        this.drag.moved = true;
      }
      this.drag.yaw = Math.max(-0.42, Math.min(0.42, this.drag.yaw - dx * 0.0032));
      this.drag.pitch = Math.max(-0.18, Math.min(0.24, this.drag.pitch + dy * 0.0024));
      this.drag.lastX = clientX;
      this.drag.lastY = clientY;
      return;
    }

    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickables, false);
    const nextHover = hits.length > 0 ? hits[0].object.userData.hotspotId : null;

    if (nextHover !== this.hoveredId) {
      this.hoveredId = nextHover;
      this.onHoverHotspot?.(nextHover);
    }
  }

  handlePointerDown(clientX, clientY) {
    this.drag.active = true;
    this.drag.moved = false;
    this.drag.startX = clientX;
    this.drag.startY = clientY;
    this.drag.lastX = clientX;
    this.drag.lastY = clientY;
  }

  handlePointerUp(clientX, clientY, rect) {
    const wasMoved = this.drag.moved;
    this.drag.active = false;
    if (wasMoved) return;

    const ndcX = ((clientX - rect.left) / (rect.width || 1)) * 2 - 1;
    const ndcY = -(((clientY - rect.top) / (rect.height || 1)) * 2 - 1);
    this.pointerNDC.set(ndcX, ndcY);
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickables, false);
    if (hits.length > 0) {
      const id = hits[0].object.userData.hotspotId;
      if (id) this.onSelectHotspot?.(id);
    }
  }

  resize() {
    if (!this.container || this.disposed) return;
    this.width = this.container.clientWidth || window.innerWidth;
    this.height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = this.width / Math.max(1, this.height);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.width, this.height);
  }

  animate = () => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const dt = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.elapsedTime;
    const tel = this.getTelemetry ? this.getTelemetry() : null;
    const rms = tel?.rms || 0;
    const bass = tel?.bass || 0;

    // 1. Movimiento cinemático de cámara (o zoom hacia objeto seleccionado)
    let targetPos = this.baseCamPos;
    let targetLook = this.baseCamLook;

    if (this.transitionTarget?.focusPos) {
      targetPos = this.transitionTarget.focusPos;
      targetLook = this.transitionTarget.focusLook;
    }

    const px = this.transitionTarget ? 0 : this.pointerNDC.x * 0.22;
    const py = this.transitionTarget ? 0 : this.pointerNDC.y * 0.14;
    const yawOffset = this.transitionTarget ? 0 : Math.sin(this.drag.yaw) * 2.1;
    const pitchOffset = this.transitionTarget ? 0 : this.drag.pitch * 1.4;
    const breath = this.reducedMotion || this.transitionTarget ? 0 : Math.sin(elapsed * 0.7) * 0.035;

    const lerp = 1 - Math.exp(-dt * (this.transitionTarget ? 5.2 : 3.4));
    this.camPos.x += (targetPos.x + px + yawOffset - this.camPos.x) * lerp;
    this.camPos.y += (targetPos.y + py + pitchOffset + breath - this.camPos.y) * lerp;
    this.camPos.z += (targetPos.z - Math.abs(yawOffset) * 0.22 - this.camPos.z) * lerp;
    this.camLook.lerp(targetLook, lerp);

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    // 2. Micro-animaciones físicas sutiles en la habitación
    // Vapor del mate
    this.matePulse *= 0.94;
    if (this.mateSteam && !this.reducedMotion) {
      const arr = this.mateSteam.geometry.attributes.position.array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i + 1] += dt * (0.09 + this.matePulse * 0.18);
        arr[i] += Math.sin(elapsed * 2 + i) * 0.0004;
        if (arr[i + 1] > 1.35) {
          arr[i + 1] = 1.02;
          arr[i] = 0.52 + (Math.random() - 0.5) * 0.04;
        }
      }
      this.mateSteam.geometry.attributes.position.needsUpdate = true;
      this.steamMat.opacity = 0.22 + this.matePulse * 0.35;
    }

    // Polvo flotando suavemente bajo la lámpara
    if (this.dustPoints && !this.reducedMotion) {
      this.dustPoints.rotation.y = Math.sin(elapsed * 0.12) * 0.04;
    }

    // Conos de los monitores y brillo valvular reaccionando sutilmente a la música
    if (this.speakerCones) {
      const pump = 1 + bass * 0.14;
      this.speakerCones.forEach((c) => c.scale.set(pump, 1 + bass * 0.35, pump));
    }
    if (this.ampGlowLight) {
      const hoverBoost = this.hoveredId === 'audio' ? 0.65 : 0;
      this.ampGlowLight.intensity = 1.1 + rms * 1.4 + hoverBoost;
    }
    if (this.deskSpot) {
      this.deskSpot.intensity = 9.5 + this.matePulse * 2.5;
    }
    if (this.ledBackLight) {
      const pcHover = this.hoveredId === 'pc' ? 0.9 : 0;
      this.ledBackLight.intensity = 1.45 + pcHover + bass * 0.8;
    }

    // Actualizar pantalla Canvas del monitor Ultrawide (~15 fps para máxima eficiencia)
    this.screenRedrawAcc += dt;
    if (this.screenRedrawAcc > 0.065 && this.screenObj) {
      this.screenRedrawAcc = 0;
      const statusTxt = this.hoveredId === 'pc' ? 'ENTER →' : rms > 0.03 ? 'AUDIO LIVE' : 'ONLINE';
      drawMonitorScreen(
        this.screenObj.ctx,
        this.screenObj.canvas.width,
        this.screenObj.canvas.height,
        this.accentHex,
        elapsed,
        rms,
        statusTxt
      );
      this.screenObj.texture.needsUpdate = true;
    }

    this.renderer.render(this.scene, this.camera);

    // 3. Proyectar posiciones 3D de los hotspots a coordenadas de pantalla 2D para los pines HUD finos
    if (this.onUpdateAnchors) {
      const coords = {};
      for (let i = 0; i < STUDIO_HOTSPOTS.length; i++) {
        const hs = STUDIO_HOTSPOTS[i];
        this.projectedVec.copy(hs.anchor).project(this.camera);
        coords[hs.id] = {
          x: (this.projectedVec.x * 0.5 + 0.5) * this.width,
          y: (-this.projectedVec.y * 0.5 + 0.5) * this.height,
          visible: this.projectedVec.z < 1,
        };
      }
      this.onUpdateAnchors(coords);
    }
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (obj.material.map) obj.material.map.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    this.renderer.dispose();
    if (this.renderer.domElement?.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }
}
