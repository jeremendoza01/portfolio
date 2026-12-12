import * as THREE from 'three';

export const LAB_STRINGS = [
  { label: 'e', note: 'E4', z: -1.75, stiffness: 0.34, freqIdx: 5, mode: [7.0, 4.0] },
  { label: 'B', note: 'B3', z: -1.05, stiffness: 0.31, freqIdx: 4, mode: [6.0, 5.0] },
  { label: 'G', note: 'G3', z: -0.35, stiffness: 0.28, freqIdx: 3, mode: [5.0, 3.0] },
  { label: 'D', note: 'D3', z: 0.35, stiffness: 0.25, freqIdx: 2, mode: [4.0, 3.0] },
  { label: 'A', note: 'A2', z: 1.05, stiffness: 0.22, freqIdx: 1, mode: [3.0, 2.0] },
  { label: 'E', note: 'E2', z: 1.75, stiffness: 0.19, freqIdx: 0, mode: [2.0, 5.0] },
];

export const LAB_CAMERAS = {
  isometric: {
    id: 'isometric',
    label: '01 · ISOMÉTRICA',
    pos: new THREE.Vector3(0, 6.2, 8.6),
    look: new THREE.Vector3(0, 0.1, 0),
  },
  zenith: {
    id: 'zenith',
    label: '02 · CENITAL CHLADNI',
    pos: new THREE.Vector3(0, 11.4, 0.01),
    look: new THREE.Vector3(0, 0, 0),
  },
  macro: {
    id: 'macro',
    label: '03 · RASANTE',
    pos: new THREE.Vector3(-7.6, 1.85, 3.6),
    look: new THREE.Vector3(1.2, 0.25, -0.2),
  },
};

const FIELD_RADIUS = 5.1;
const STRING_SPAN_HALF = 4.55;
const STRING_SEGS = 96;

// Shader de Cimática Chladni 3D: ecuaciones reales de ondas estacionarias en placa circular
const CYMATIC_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uN;
  uniform float uM;
  uniform float uBass;
  uniform float uMid;
  uniform float uTreble;
  uniform float uRms;
  uniform vec2 uRippleOrigin;
  uniform float uRippleAge;
  uniform float uRippleAmp;
  uniform float uPixelRatio;

  attribute float aPhase;

  varying float vNodal;
  varying float vHeight;
  varying float vRadial;

  void main() {
    vec3 pos = position;
    float r = length(pos.xz) / ${FIELD_RADIUS.toFixed(2)};
    vRadial = r;

    // Coordenadas normalizadas [-1, 1] para ecuación de Chladni
    vec2 p = pos.xz / ${FIELD_RADIUS.toFixed(2)};
    float pi = 3.14159265;

    float c1 = cos(uN * pi * p.x) * cos(uM * pi * p.y);
    float c2 = cos(uM * pi * p.x) * cos(uN * pi * p.y);
    float chladni = c1 - c2;

    // Proximidad a la línea nodal (donde las partículas se concentran en cimática real)
    float nodalLine = 1.0 - smoothstep(0.0, 0.36 + uMid * 0.22, abs(chladni));
    vNodal = nodalLine;

    // Elevación topológica suave controlada (sobria, sin exageración)
    float energy = 0.08 + uRms * 0.72 + uBass * 0.55;
    float wave = chladni * energy * 0.52 * sin(uTime * 3.4 + aPhase * 0.35);

    // Onda circular desde el punto exacto donde el cursor pulsó una cuerda
    float dRipple = distance(pos.xz, uRippleOrigin);
    float ring = exp(-pow(dRipple - uRippleAge * 7.5, 2.0) * 2.2) * uRippleAmp;
    float rippleWave = sin(dRipple * 4.5 - uTime * 12.0) * ring * 0.38;

    float edgeDamp = smoothstep(1.0, 0.82, r);
    pos.y += (wave + rippleWave + nodalLine * (0.04 + uTreble * 0.16)) * edgeDamp;
    vHeight = pos.y;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float baseSize = mix(1.5, 3.1, nodalLine) + ring * 2.0 + uBass * 0.8;
    gl_PointSize = baseSize * uPixelRatio * (9.5 / max(2.5, -mvPosition.z));
  }
`;

const CYMATIC_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uAccent;
  uniform float uRms;
  varying float vNodal;
  varying float vHeight;
  varying float vRadial;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;

    float circle = smoothstep(0.5, 0.12, d);
    float edgeFade = smoothstep(1.02, 0.88, vRadial);

    vec3 graphite = vec3(0.20, 0.22, 0.28);
    vec3 ivory = vec3(0.91, 0.91, 0.89);

    // Paleta arquitectónica sobria: grafito en valles, marfil en nodos Chladni, acento quirúrgico en crestas activas
    vec3 col = mix(graphite, ivory, pow(vNodal, 1.35));
    float peakHighlight = clamp(abs(vHeight) * 2.2 + vNodal * uRms * 0.85, 0.0, 1.0);
    col = mix(col, uAccent, peakHighlight * 0.72);

    float alpha = circle * edgeFade * mix(0.24, 0.92, vNodal);
    gl_FragColor = vec4(col, alpha);
  }
`;

export class CymaticAudioScene {
  constructor({ container, accentHex = '#c8ff2e', reducedMotion = false, onUserPluck, onModeReadout }) {
    this.container = container;
    this.reducedMotion = reducedMotion;
    this.onUserPluck = onUserPluck;
    this.onModeReadout = onModeReadout;

    this.width = container.clientWidth || window.innerWidth;
    this.height = container.clientHeight || window.innerHeight;
    this.disposed = false;
    this.cameraMode = 'isometric';

    this.accentColor = new THREE.Color(accentHex);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x07080b);
    this.scene.fog = new THREE.FogExp2(0x07080b, 0.032);

    this.camera = new THREE.PerspectiveCamera(40, this.width / Math.max(1, this.height), 0.1, 80);
    this.camPos = LAB_CAMERAS.isometric.pos.clone();
    this.camLook = LAB_CAMERAS.isometric.look.clone();
    this.camera.position.copy(this.camPos);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.width, this.height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    container.appendChild(this.renderer.domElement);

    // Estado Chladni (n, m) interpolado con suavidad
    this.targetN = 5.0;
    this.targetM = 3.0;
    this.currentN = 5.0;
    this.currentM = 3.0;

    // Estado de puntero y órbita
    this.pointerNDC = new THREE.Vector2(99, 99);
    this.prevPointerNDC = new THREE.Vector2(99, 99);
    this.hasPointer = false;
    this.prevSides = new Array(6).fill(null);
    this.drag = { active: false, yaw: 0, pitch: 0, lastX: 0, lastY: 0 };
    this.raycaster = new THREE.Raycaster();
    this.projA = new THREE.Vector3();
    this.projB = new THREE.Vector3();

    this.strings = [];
    this.stringEnergies = new Float32Array(6);

    this.buildResonatorChassis();
    this.buildCymaticField(dpr);
    this.buildPrecisionStrings();
    this.buildPolarSpectrumRing();

    this.clock = new THREE.Clock();
    this.rafId = requestAnimationFrame(this.animate);
  }

  setAccent(hex) {
    this.accentColor.set(hex);
    if (this.cymaticMat) this.cymaticMat.uniforms.uAccent.value.copy(this.accentColor);
    if (this.polarMat) this.polarMat.color.copy(this.accentColor);
    this.strings.forEach((s) => {
      s.activeColor.copy(this.accentColor);
    });
  }

  setCameraMode(mode) {
    if (LAB_CAMERAS[mode]) {
      this.cameraMode = mode;
      this.drag.yaw = 0;
      this.drag.pitch = 0;
    }
  }

  setChladniMode(n, m) {
    this.targetN = n;
    this.targetM = m;
    this.onModeReadout?.(`M(${n.toFixed(0)}, ${m.toFixed(0)})`);
  }

  setTelemetryGetter(fn) {
    this.getTelemetry = fn;
  }

  buildResonatorChassis() {
    // Aro exterior de precisión tipo instrumento acústico + marcas angulares finas
    const bezelGroup = new THREE.Group();

    const baseDisk = new THREE.Mesh(
      new THREE.CircleGeometry(FIELD_RADIUS + 0.15, 72),
      new THREE.MeshBasicMaterial({ color: 0x0a0c11 })
    );
    baseDisk.rotation.x = -Math.PI / 2;
    baseDisk.position.y = -0.04;
    bezelGroup.add(baseDisk);

    // Círculos concéntricos de calibración muy sutiles (1px)
    [1.7, 3.4, FIELD_RADIUS + 0.15, FIELD_RADIUS + 0.55].forEach((rad, idx) => {
      const pts = [];
      const segs = 96;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        pts.push(Math.cos(a) * rad, -0.01, Math.sin(a) * rad);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      const m = new THREE.LineBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: idx === 2 ? 0.18 : 0.06,
      });
      bezelGroup.add(new THREE.Line(g, m));
    });

    // 72 marcas de graduación radiales alrededor del plato cimático
    const tickPositions = [];
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const major = i % 6 === 0;
      const r0 = FIELD_RADIUS + 0.22;
      const r1 = r0 + (major ? 0.24 : 0.11);
      tickPositions.push(Math.cos(a) * r0, 0, Math.sin(a) * r0, Math.cos(a) * r1, 0, Math.sin(a) * r1);
    }
    const tickGeo = new THREE.BufferGeometry();
    tickGeo.setAttribute('position', new THREE.Float32BufferAttribute(tickPositions, 3));
    const tickMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16 });
    bezelGroup.add(new THREE.LineSegments(tickGeo, tickMat));

    this.scene.add(bezelGroup);
  }

  buildCymaticField(dpr) {
    // Distribución en espiral de Vogel (girasol) de 6200 micro-nodos: densidad isotrópica sin artefactos de cuadrícula
    const count = 6200;
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));

    for (let i = 0; i < count; i++) {
      const t = i / count;
      const r = Math.sqrt(t) * FIELD_RADIUS;
      const theta = i * goldenAngle;
      positions[i * 3] = Math.cos(theta) * r;
      positions[i * 3 + 1] = 0;
      positions[i * 3 + 2] = Math.sin(theta) * r;
      phases[i] = (i % 37) * 0.17;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.cymaticMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uN: { value: this.currentN },
        uM: { value: this.currentM },
        uBass: { value: 0 },
        uMid: { value: 0 },
        uTreble: { value: 0 },
        uRms: { value: 0 },
        uRippleOrigin: { value: new THREE.Vector2(0, 0) },
        uRippleAge: { value: 10 },
        uRippleAmp: { value: 0 },
        uPixelRatio: { value: dpr },
        uAccent: { value: this.accentColor.clone() },
      },
      vertexShader: CYMATIC_VERTEX_SHADER,
      fragmentShader: CYMATIC_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
    });

    this.cymaticPoints = new THREE.Points(geo, this.cymaticMat);
    this.scene.add(this.cymaticPoints);
  }

  buildPrecisionStrings() {
    this.colliders = [];
    const pinGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.58, 12);
    const pinMat = new THREE.MeshBasicMaterial({ color: 0x363a47 });
    const colGeo = new THREE.CylinderGeometry(0.28, 0.28, STRING_SPAN_HALF * 2, 8, 1, true);
    colGeo.rotateZ(Math.PI / 2);
    const colMat = new THREE.MeshBasicMaterial({ visible: false });

    LAB_STRINGS.forEach((cfg, idx) => {
      // Cuerda tensada a la cuerda del disco circular en su coordenada Z
      const halfSpan = Math.sqrt(Math.max(4, (FIELD_RADIUS - 0.25) ** 2 - cfg.z * cfg.z));
      const positions = new Float32Array((STRING_SEGS + 1) * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

      const restColor = new THREE.Color(0x7c8091);
      const mat = new THREE.LineBasicMaterial({
        color: restColor.clone(),
        transparent: true,
        opacity: 0.72,
      });

      const line = new THREE.Line(geo, mat);
      this.scene.add(line);

      // Postes puente izquierdo y derecho de titanio oscuro
      const pinL = new THREE.Mesh(pinGeo, pinMat);
      pinL.position.set(-halfSpan, 0.26, cfg.z);
      const pinR = new THREE.Mesh(pinGeo, pinMat);
      pinR.position.set(halfSpan, 0.26, cfg.z);
      this.scene.add(pinL, pinR);

      // Colisionador invisible para click 3D
      const collider = new THREE.Mesh(colGeo, colMat);
      collider.scale.x = halfSpan / STRING_SPAN_HALF;
      collider.position.set(0, 0.54, cfg.z);
      collider.userData.stringIdx = idx;
      collider.userData.halfSpan = halfSpan;
      this.scene.add(collider);
      this.colliders.push(collider);

      const sObj = {
        idx,
        cfg,
        halfSpan,
        geo,
        mat,
        restColor,
        activeColor: this.accentColor.clone(),
        ampY: 0,
        velY: 0,
        ampZ: 0,
        velZ: 0,
        pluckU: 0.5,
        energy: 0,
        lastMs: 0,
      };
      this.strings.push(sObj);
      this.updateStringLine(sObj, 0);
    });
  }

  buildPolarSpectrumRing() {
    const segs = 192;
    const positions = new Float32Array((segs + 1) * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.polarMat = new THREE.LineBasicMaterial({
      color: this.accentColor.clone(),
      transparent: true,
      opacity: 0.58,
    });
    this.polarLine = new THREE.Line(geo, this.polarMat);
    this.polarSegs = segs;
    this.scene.add(this.polarLine);
  }

  updateStringLine(s, time) {
    const arr = s.geo.attributes.position.array;
    for (let i = 0; i <= STRING_SEGS; i++) {
      const u = i / STRING_SEGS;
      const x = -s.halfSpan + u * (s.halfSpan * 2);
      const env = Math.sin(Math.PI * u);
      const skew = Math.exp(-Math.pow((u - s.pluckU) * 3.0, 2));
      const h2 = Math.sin(2 * Math.PI * u + time * 24) * 0.08 * s.energy;

      arr[i * 3] = x;
      arr[i * 3 + 1] = 0.54 + (s.ampY * (0.65 + 0.5 * skew) + h2) * env;
      arr[i * 3 + 2] = s.cfg.z + s.ampZ * env;
    }
    s.geo.attributes.position.needsUpdate = true;
  }

  exciteString(idx, velocity = 0.8, uRatio = 0.5) {
    const s = this.strings[idx];
    if (!s) return;
    const v = Math.max(0.2, Math.min(1.2, velocity));
    s.velY += (Math.random() > 0.5 ? 1 : -1) * v * 0.24;
    s.velZ += (Math.random() - 0.5) * v * 0.14;
    s.pluckU = Math.max(0.1, Math.min(0.9, uRatio));
    s.energy = Math.min(1.2, s.energy + v * 0.85);

    // Onda expansiva en el campo cimático justo debajo de donde vibró la cuerda
    const wx = -s.halfSpan + s.pluckU * (s.halfSpan * 2);
    this.cymaticMat.uniforms.uRippleOrigin.value.set(wx, s.cfg.z);
    this.cymaticMat.uniforms.uRippleAge.value = 0;
    this.cymaticMat.uniforms.uRippleAmp.value = Math.min(1.2, v);

    // Cambiar patrón armónico Chladni (n, m) según la cuerda excitada
    const [mn, mm] = s.cfg.mode;
    this.setChladniMode(mn, mm);
  }

  handlePointerMove(clientX, clientY, rect) {
    const ndcX = ((clientX - rect.left) / (rect.width || 1)) * 2 - 1;
    const ndcY = -(((clientY - rect.top) / (rect.height || 1)) * 2 - 1);

    if (this.drag.active) {
      const dx = clientX - this.drag.lastX;
      const dy = clientY - this.drag.lastY;
      this.drag.yaw = Math.max(-0.9, Math.min(0.9, this.drag.yaw - dx * 0.004));
      this.drag.pitch = Math.max(-0.4, Math.min(0.45, this.drag.pitch + dy * 0.003));
      this.drag.lastX = clientX;
      this.drag.lastY = clientY;
    }

    this.prevPointerNDC.copy(this.hasPointer ? this.pointerNDC : new THREE.Vector2(ndcX, ndcY));
    this.pointerNDC.set(ndcX, ndcY);

    const speed = this.pointerNDC.distanceTo(this.prevPointerNDC);
    const now = performance.now();

    this.strings.forEach((s, idx) => {
      this.projA.set(-s.halfSpan * 0.75, 0.54, s.cfg.z).project(this.camera);
      this.projB.set(s.halfSpan * 0.75, 0.54, s.cfg.z).project(this.camera);

      const lx = this.projB.x - this.projA.x;
      const ly = this.projB.y - this.projA.y;
      const lenSq = lx * lx + ly * ly || 0.0001;
      const px = ndcX - this.projA.x;
      const py = ndcY - this.projA.y;

      const cross = (lx * py - ly * px) / Math.sqrt(lenSq);
      const tProj = (px * lx + py * ly) / lenSq;
      const side = cross >= 0 ? 1 : -1;
      const prev = this.prevSides[idx];

      if (
        this.hasPointer &&
        prev !== null &&
        side !== prev &&
        Math.abs(cross) < 0.22 &&
        tProj >= -0.15 &&
        tProj <= 1.15
      ) {
        if (now - s.lastMs > 75) {
          s.lastMs = now;
          const vel = Math.max(0.35, Math.min(0.95, speed * 11));
          const u = Math.max(0.1, Math.min(0.9, tProj * 0.75 + 0.125));
          this.exciteString(idx, vel, u);
          this.onUserPluck?.(idx, vel, u);
        }
      }
      this.prevSides[idx] = side;
    });

    this.hasPointer = true;
  }

  handlePointerDown(clientX, clientY, rect) {
    const ndcX = ((clientX - rect.left) / (rect.width || 1)) * 2 - 1;
    const ndcY = -(((clientY - rect.top) / (rect.height || 1)) * 2 - 1);
    this.pointerNDC.set(ndcX, ndcY);

    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hits = this.raycaster.intersectObjects(this.colliders, false);
    if (hits.length > 0) {
      const hit = hits[0];
      const idx = hit.object.userData.stringIdx;
      const hs = hit.object.userData.halfSpan;
      const u = Math.max(0.08, Math.min(0.92, (hit.point.x + hs) / (hs * 2)));
      this.strings[idx].lastMs = performance.now();
      this.exciteString(idx, 0.92, u);
      this.onUserPluck?.(idx, 0.92, u);
      return idx;
    }

    this.drag.active = true;
    this.drag.lastX = clientX;
    this.drag.lastY = clientY;
    return -1;
  }

  handlePointerUp() {
    this.drag.active = false;
  }

  handlePointerLeave() {
    this.hasPointer = false;
    this.drag.active = false;
    this.prevSides.fill(null);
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

    const bass = tel?.bass || 0;
    const mid = tel?.highMid || 0;
    const treble = tel?.treble || 0;
    const rms = tel?.rms || 0;
    const bins = tel?.bins;

    // Si hay frecuencia dominante externa (ej. MP3 o Micrófono), modula suavemente el patrón Chladni
    if (tel?.peakFreq > 65 && rms > 0.08) {
      const semi = Math.round(12 * Math.log2(tel.peakFreq / 110)) % 12;
      const autoModes = [
        [3, 2],
        [4, 3],
        [5, 2],
        [5, 3],
        [6, 4],
        [7, 3],
        [7, 4],
        [5, 4],
        [6, 5],
        [8, 3],
        [7, 5],
        [9, 4],
      ];
      const [an, am] = autoModes[((semi % 12) + 12) % 12];
      this.targetN = an;
      this.targetM = am;
    }

    // Interpolación suave de modos Chladni (n, m)
    this.currentN += (this.targetN - this.currentN) * Math.min(1, dt * 3.2);
    this.currentM += (this.targetM - this.currentM) * Math.min(1, dt * 3.2);

    // 1. Cámara
    const preset = LAB_CAMERAS[this.cameraMode] || LAB_CAMERAS.isometric;
    const cosY = Math.cos(this.drag.yaw);
    const sinY = Math.sin(this.drag.yaw);
    const rx = preset.pos.x * cosY + preset.pos.z * sinY;
    const rz = -preset.pos.x * sinY + preset.pos.z * cosY;
    const ry = Math.max(0.9, preset.pos.y + this.drag.pitch * 4.2);

    const lerp = 1 - Math.exp(-dt * 4.5);
    this.camPos.x += (rx - this.camPos.x) * lerp;
    this.camPos.y += (ry - this.camPos.y) * lerp;
    this.camPos.z += (rz - this.camPos.z) * lerp;
    this.camLook.lerp(preset.look, lerp);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    // 2. Actualizar uniforms del campo cimático Chladni
    const u = this.cymaticMat.uniforms;
    u.uTime.value = elapsed;
    u.uN.value = this.currentN;
    u.uM.value = this.currentM;
    u.uBass.value = bass;
    u.uMid.value = mid;
    u.uTreble.value = treble;
    u.uRms.value = rms;
    u.uRippleAge.value += dt;
    u.uRippleAmp.value *= 0.94;

    // 3. Física de las 6 cuerdas finas
    for (let i = 0; i < this.strings.length; i++) {
      const s = this.strings[i];
      s.velY += -s.cfg.stiffness * s.ampY;
      s.velY *= 0.91;
      s.ampY += s.velY;

      s.velZ += -s.cfg.stiffness * s.ampZ;
      s.velZ *= 0.9;
      s.ampZ += s.velZ;

      s.energy *= 0.94;
      const bandVal = bins ? bins[Math.min(47, (5 - i) * 7 + 3)] : 0;
      const visE = Math.min(1, s.energy + (bandVal > 0.25 ? (bandVal - 0.25) * 0.7 : 0));
      this.stringEnergies[i] = visE;

      s.mat.color.copy(s.restColor).lerp(s.activeColor, Math.min(1, visE * 1.4));
      s.mat.opacity = 0.55 + visE * 0.45;
      this.updateStringLine(s, elapsed);
    }

    // 4. Anillo polar vectorial de espectro FFT (1px quirúrgico)
    if (this.polarLine) {
      const pArr = this.polarLine.geometry.attributes.position.array;
      const baseR = FIELD_RADIUS + 0.62;
      for (let i = 0; i <= this.polarSegs; i++) {
        const idxNorm = (i % this.polarSegs) / this.polarSegs;
        // Simetría especular limpia alrededor del círculo
        const mirror = idxNorm <= 0.5 ? idxNorm * 2 : (1 - idxNorm) * 2;
        const binF = mirror * 47;
        const b0 = Math.floor(binF);
        const b1 = Math.min(47, b0 + 1);
        const frac = binF - b0;
        const val = bins ? bins[b0] * (1 - frac) + bins[b1] * frac : 0;

        const rad = baseR + val * 0.95;
        const ang = idxNorm * Math.PI * 2;
        pArr[i * 3] = Math.cos(ang) * rad;
        pArr[i * 3 + 1] = val * 0.22;
        pArr[i * 3 + 2] = Math.sin(ang) * rad;
      }
      this.polarLine.geometry.attributes.position.needsUpdate = true;
      this.polarMat.opacity = 0.28 + Math.min(0.65, rms * 1.1);
    }

    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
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
