// Audio Lab 3D — 4 Modelos Finales Intercambiables + Partículas con Salto al Ritmo + 24 Ondas 3D Concéntricas
//  - CHLADNI:   Esfera Cimática Chladni 3D (filigrana nodal geométrica antialiasada sobre obsidiana pulida + patrón roseta en el ojo)
//  - AUTÓMATA:  Matriz 3×3×3 de 27 cubos de estados (expansión al bombo e iluminación algorítmica en cascada)
//  - LISSAJOUS: Poliedro Cristalino Facetado (icosaedro geodésico oscuro con aristas luminosas en precesión 3D)
//  - MOIRÉ:     Esfera Cinética Op-Art Moiré (doble esfera contrarrotante con interferencia óptica real 360°)

import * as THREE from 'three';

export const LAB_CAMERAS = {
  isometric: {
    id: 'isometric',
    label: '01 · Isométrica',
    radius: 10.4,
    theta: 0,
    phi: 1.04,
    fov: 42,
    target: [0, 0.08, 0],
  },
  zenith: {
    id: 'zenith',
    label: '02 · Cenital',
    radius: 12.8,
    theta: 0.02,
    phi: 0.14,
    fov: 45,
    target: [0, -0.35, 0],
  },
  low: {
    id: 'low',
    label: '03 · Rasante',
    radius: 9.2,
    theta: -0.58,
    phi: 1.4,
    fov: 40,
    target: [0, 0.24, 0],
  },
  orbital: {
    id: 'orbital',
    label: '04 · Orbital',
    radius: 9.9,
    theta: 0.72,
    phi: 1.14,
    fov: 43,
    target: [0, 0.12, 0],
  },
};

const MODE_LIST = ['chladni', 'automata', 'lissajous', 'interference'];

const MODE_VECTORS = {
  chladni: [1, 0, 0, 0],
  automata: [0, 1, 0, 0],
  lissajous: [0, 0, 1, 0],
  interference: [0, 0, 0, 1],
};

const HARMONIC_MODES = [
  [3, 2],
  [4, 3],
  [5, 2],
  [5, 3],
  [4, 5],
  [6, 3],
  [5, 4],
  [2, 5],
];

const INNER_EYE_RADIUS = 1.56;
const WAVE_Y = -0.78;
const CORE_Y = 0.94;
const RING_COUNT = 24;
const RING_SEGMENTS = 160;

// ─── SHADER 1: Modelo CHLADNI — Esfera Cimática 3D con Filigrana Nodal Antialiasada ───
const CHLADNI_SPHERE_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uN;
  uniform float uM;
  uniform float uBass;
  uniform float uMid;
  uniform float uTreble;
  uniform float uBeatJump;
  uniform float uSnare;

  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec3 vLocalDir;

  void main() {
    vec3 d = normalize(position);
    vLocalDir = d;

    float pi = 3.14159265;
    float s = 0.95;
    float fXY = cos(uN * pi * d.x * s) * cos(uM * pi * d.y * s)
              - cos(uM * pi * d.x * s) * cos(uN * pi * d.y * s);
    float fYZ = cos(uN * pi * d.y * s) * cos(uM * pi * d.z * s)
              - cos(uM * pi * d.y * s) * cos(uN * pi * d.z * s);
    float fZX = cos(uN * pi * d.z * s) * cos(uM * pi * d.x * s)
              - cos(uM * pi * d.z * s) * cos(uN * pi * d.x * s);
    float harmonic = (fXY + fYZ + fZX) * 0.35;

    // Respiración radial sutil al bombo + micro-relieve armónico Chladni
    float disp = uBass * 0.032 + uBeatJump * 0.034
               + harmonic * (uMid * 0.026 + uSnare * 0.028 + uTreble * 0.014);
    vec3 displaced = position + normal * disp;
    vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
    vViewPos = -mvPos.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const CHLADNI_SPHERE_FRAGMENT = /* glsl */ `
  uniform vec3 uAccent;
  uniform float uTime;
  uniform float uN;
  uniform float uM;
  uniform float uBass;
  uniform float uMid;
  uniform float uTreble;
  uniform float uRms;
  uniform float uBeatJump;
  uniform float uSnare;

  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec3 vLocalDir;

  void main() {
    vec3 N = normalize(vNormalView);
    vec3 V = normalize(vViewPos);
    vec3 L1 = normalize(vec3(0.55, 0.92, 0.72));
    vec3 L2 = normalize(vec3(-0.75, -0.35, 0.55));

    float diff1 = max(dot(N, L1), 0.0);
    float diff2 = max(dot(N, L2), 0.0);
    vec3 H1 = normalize(L1 + V);
    float spec = pow(max(dot(N, H1), 0.0), 68.0);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.3);

    // Ecuación cimática Chladni 3D sobre la esfera unitaria (rosetas y mallas armónicas simétricas)
    vec3 d = normalize(vLocalDir);
    float pi = 3.14159265;
    float s = 0.95;
    float fXY = cos(uN * pi * d.x * s) * cos(uM * pi * d.y * s)
              - cos(uM * pi * d.x * s) * cos(uN * pi * d.y * s);
    float fYZ = cos(uN * pi * d.y * s) * cos(uM * pi * d.z * s)
              - cos(uM * pi * d.y * s) * cos(uN * pi * d.z * s);
    float fZX = cos(uN * pi * d.z * s) * cos(uM * pi * d.x * s)
              - cos(uM * pi * d.z * s) * cos(uN * pi * d.x * s);
    float field = (fXY + fYZ + fZX) * 0.45 + 0.14 * sin(uTime * 1.45 + uSnare * 1.6);

    float fw = max(fwidth(field), 0.004);
    float primaryNode = 1.0 - smoothstep(0.015, 0.072 + fw * 2.0 + uBeatJump * 0.025, abs(field));
    float secondaryNode = 1.0 - smoothstep(0.012, 0.054 + fw * 1.8 + uSnare * 0.02, abs(abs(field) - 0.44));

    vec3 obsidian = vec3(0.028, 0.036, 0.056);
    vec3 titanium = vec3(0.18, 0.22, 0.31);
    vec3 ivory = vec3(0.98, 0.98, 0.96);

    vec3 col = mix(obsidian, titanium, diff1 * 0.85 + diff2 * 0.3);
    col += ivory * spec * (0.68 + uTreble * 0.45);
    col = mix(col, mix(ivory, uAccent, 0.68), fresnel * (0.45 + uRms * 0.55 + uBeatJump * 0.35 + uSnare * 0.25));

    // Filamentos nodales Chladni principales (bombo/graves) y secundarios (tambor/medios/agudos)
    float pGlow = primaryNode * (0.68 + uBass * 0.34 + uBeatJump * 0.38);
    float sGlow = secondaryNode * (0.3 + uMid * 0.4 + uSnare * 0.42 + uTreble * 0.22);
    col = mix(col, mix(uAccent, ivory, clamp(0.42 + uBeatJump * 0.24, 0.0, 0.82)), clamp(pGlow, 0.0, 0.94));
    col += mix(uAccent, ivory, uSnare * 0.28) * sGlow * 0.65;

    gl_FragColor = vec4(col, 1.0);
  }
`;

// ─── SHADER 2: Modelo MOIRÉ — Esfera Cinética Op-Art (doble esfera contrarrotante) ───
const MOIRE_VERTEX_SHADER = /* glsl */ `
  uniform float uPulse;
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec3 vLocalDir;

  void main() {
    vLocalDir = normalize(position);
    vec3 displaced = position + normal * uPulse;
    vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
    vViewPos = -mvPos.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const MOIRE_INNER_FRAGMENT = /* glsl */ `
  uniform vec3 uAccent;
  uniform float uTime;
  uniform float uBass;
  uniform float uBeatJump;
  uniform float uSnare;

  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec3 vLocalDir;

  void main() {
    vec3 N = normalize(vNormalView);
    vec3 V = normalize(vViewPos);
    vec3 L1 = normalize(vec3(0.55, 0.9, 0.72));
    float diff = max(dot(N, L1), 0.0);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.3);

    float density = 14.0 + uBass * 1.1 + uBeatJump * 0.9;
    float coord = (vLocalDir.y * 0.92 + vLocalDir.x * 0.38) * density - uTime * 0.82;
    float fw = max(fwidth(coord), 0.002);
    float bar = smoothstep(0.5 - fw * 1.4, 0.5 + fw * 1.4, fract(coord));

    vec3 dark = vec3(0.025, 0.032, 0.05);
    vec3 ivory = vec3(0.96, 0.96, 0.94);
    vec3 lit = mix(vec3(0.84, 0.88, 0.92), uAccent, clamp(0.38 + uBass * 0.48 + uBeatJump * 0.38, 0.0, 1.0));
    lit = mix(lit, ivory, uSnare * 0.45);
    vec3 col = mix(dark, lit, bar) * (0.54 + diff * 0.62 + uBeatJump * 0.25);
    col = mix(col, uAccent, fresnel * (0.45 + uBass * 0.38));

    gl_FragColor = vec4(col, 1.0);
  }
`;

const MOIRE_OUTER_FRAGMENT = /* glsl */ `
  uniform vec3 uAccent;
  uniform float uTime;
  uniform float uMid;
  uniform float uTreble;
  uniform float uBeatJump;
  uniform float uSnare;

  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec3 vLocalDir;

  void main() {
    vec3 N = normalize(vNormalView);
    vec3 V = normalize(vViewPos);
    float fresnel = pow(1.0 - abs(dot(N, V)), 1.7);

    float density = 14.5 + uMid * 1.0 + uSnare * 1.1;
    float coord = (vLocalDir.y * 0.92 - vLocalDir.x * 0.38) * density + uTime * 0.85;
    float fw = max(fwidth(coord), 0.002);
    float bar = smoothstep(0.54 - fw * 1.4, 0.54 + fw * 1.4, fract(coord));

    if (bar < 0.05) discard;

    vec3 ivory = vec3(0.98, 0.98, 0.96);
    vec3 col = mix(uAccent, ivory, clamp(0.28 + fresnel * 0.45 + uSnare * 0.42 + uTreble * 0.25, 0.0, 0.95));
    float alpha = bar * (0.46 + fresnel * 0.42 + uMid * 0.26 + uBeatJump * 0.26 + uSnare * 0.22);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.96));
  }
`;

// ─── SHADER 3: Ojo Resonador Chladni Interior (nuevo patrón roseta-estrella + salto al ritmo) ───
const EYE_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uN;
  uniform float uM;
  uniform vec4 uModeWeights;
  uniform float uBass;
  uniform float uMid;
  uniform float uTreble;
  uniform float uRms;
  uniform float uBeatJump;
  uniform float uSnare;
  uniform float uPixelRatio;

  attribute float aPhase;

  varying float vNodal;
  varying float vRadial;
  varying float vJump;

  float softTanh(float x) {
    float e2 = exp(clamp(x * 2.0, -16.0, 16.0));
    return (e2 - 1.0) / (e2 + 1.0);
  }

  void main() {
    vec3 pos = position;
    float r = length(pos.xz) / ${INNER_EYE_RADIUS.toFixed(2)};
    vRadial = r;

    vec2 p = pos.xz / ${INNER_EYE_RADIUS.toFixed(2)};
    float ang = atan(pos.z, pos.x);
    float pi = 3.14159265;

    // Patrón Chladni polar-roseta combinando modos radiales de Bessel + estrella simétrica
    float chladniCart = cos(uN * pi * p.x) * cos(uM * pi * p.y)
                      - cos(uM * pi * p.x) * cos(uN * pi * p.y);
    float chladniPolar = cos(r * pi * (uM * 0.75 + 1.0)) * cos(uN * ang + uTime * 0.42 + uSnare * 0.8);
    float p0 = chladniPolar * 0.68 + chladniCart * 0.42;

    float p1 = softTanh(sin(r * 9.0 - uTime * 2.4 - uBeatJump * 1.4) * cos(ang * 4.0 + uTime * 0.8) * 2.2);
    float p2 = 0.7 * (sin(uN * 1.8 * p.x + uTime * 1.6) - cos(uM * 1.8 * p.y - uTime * 1.3));
    vec2 s1 = vec2(cos(uTime * 0.8), sin(uTime * 0.8)) * 0.45;
    float p3 = 0.55 * (sin(length(p - s1) * 10.0 - uTime * 3.2)
                     + sin(length(p + s1) * 10.0 - uTime * 3.2));

    float pattern = dot(uModeWeights, vec4(p0, p1, p2, p3));
    float nodal = 1.0 - smoothstep(0.0, 0.42 + uMid * 0.24 + uSnare * 0.14, abs(pattern));
    vNodal = nodal;

    float edgeDamp = smoothstep(1.0, 0.7, r);
    float bounceShape = 0.45 + 0.55 * sin(aPhase * 1.7 + r * 4.4);
    float beatBounce = uBeatJump * (0.26 + nodal * 0.46) * bounceShape;
    float snareRip = uSnare * 0.14 * sin(r * 9.0 - uTime * 6.5) * nodal;
    float lift = pattern * (0.06 + uBass * 0.22 + uRms * 0.14) * sin(uTime * 2.4 + aPhase * 0.35);

    pos.xz *= 1.0 + uBeatJump * 0.035 * edgeDamp;
    pos.y += (lift + beatBounce + snareRip + nodal * (0.04 + uTreble * 0.12)) * edgeDamp;
    vJump = clamp(uBeatJump * 0.75 + uSnare * 0.35 + uBass * 0.35, 0.0, 1.0);

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    gl_PointSize = (1.8 + nodal * 2.6 + uBeatJump * 2.0 + uSnare * 0.9 + uBass * 0.9) * uPixelRatio * (9.5 / max(2.5, -mvPos.z));
  }
`;

const EYE_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uAccent;
  varying float vNodal;
  varying float vRadial;
  varying float vJump;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;

    float disc = smoothstep(0.5, 0.08, d);
    float edgeFade = smoothstep(1.0, 0.8, vRadial);

    vec3 slate = vec3(0.28, 0.33, 0.44);
    vec3 ivory = vec3(0.98, 0.98, 0.95);

    vec3 col = mix(slate, ivory, pow(vNodal, 1.05));
    col = mix(col, uAccent, clamp(vNodal * 0.58 + vJump * 0.48, 0.0, 0.96));
    float alpha = disc * edgeFade * mix(0.32, 1.0, clamp(vNodal + vJump * 0.42, 0.0, 1.0));
    gl_FragColor = vec4(col, alpha);
  }
`;

// ─── SHADER 4: Partículas Aéreas con Salto y Destello por Banda ───
const SKY_PARTICLES_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uBass;
  uniform float uMid;
  uniform float uTreble;
  uniform float uRms;
  uniform float uBeatJump;
  uniform float uSnare;
  uniform float uPixelRatio;

  attribute float aSeed;
  attribute float aBand;

  varying float vBand;
  varying float vEnergy;

  void main() {
    vec3 pos = position;
    float drift = sin(uTime * (0.7 + aSeed * 0.5) + aSeed * 6.2831);

    float jump = 0.0;
    float energy = 0.0;
    if (aBand < 0.5) {
      jump = uBeatJump * (0.65 + aSeed * 0.65) + uBass * 0.48;
      energy = clamp(uBeatJump * 0.75 + uBass * 0.6, 0.0, 1.0);
    } else if (aBand < 1.5) {
      jump = uMid * (0.55 + aSeed * 0.48) * (0.55 + 0.45 * sin(uTime * 3.0 + aSeed * 12.0))
           + uSnare * (0.38 + aSeed * 0.32)
           + uBeatJump * 0.22;
      energy = clamp(uMid * 0.8 + uSnare * 0.6 + uBeatJump * 0.25, 0.0, 1.0);
    } else {
      jump = uTreble * (0.42 + aSeed * 0.45) * (0.5 + 0.5 * cos(uTime * 5.0 + aSeed * 18.0))
           + uSnare * 0.14;
      energy = clamp(uTreble * 0.95 + uRms * 0.3, 0.0, 1.0);
    }

    pos.y += jump + drift * 0.13;
    float radialBoost = 1.0 + uBeatJump * 0.035 + uSnare * 0.018;
    pos.x *= radialBoost;
    pos.z *= radialBoost;

    vBand = aBand;
    vEnergy = energy;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float baseSize = mix(2.1, 4.1, aSeed) + energy * 3.6;
    gl_PointSize = baseSize * uPixelRatio * (11.5 / max(3.0, -mvPos.z));
  }
`;

const SKY_PARTICLES_FRAGMENT = /* glsl */ `
  uniform vec3 uAccent;
  varying float vBand;
  varying float vEnergy;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;

    float core = smoothstep(0.24, 0.02, d);
    float halo = smoothstep(0.5, 0.08, d) * 0.65;
    float shape = max(core, halo);

    vec3 ivory = vec3(0.97, 0.96, 0.92);
    vec3 ice = vec3(0.62, 0.85, 0.98);
    vec3 baseCol = vBand < 0.5 ? ivory : (vBand < 1.5 ? uAccent : ice);
    vec3 col = mix(baseCol, ivory, core * 0.58);

    float alpha = shape * (0.28 + vEnergy * 0.72);
    gl_FragColor = vec4(col, alpha);
  }
`;

// ─── SHADER 5: Halo de escenario sin depthWrite ───
const STAGE_HALO_FRAGMENT = /* glsl */ `
  uniform vec3 uAccent;
  uniform float uBass;
  uniform float uRms;
  uniform float uBeatJump;
  uniform float uSnare;
  varying vec2 vPos;
  void main() {
    float r = length(vPos) / 7.6;
    float coreGlow = exp(-r * r * 5.6) * (0.26 + uBass * 0.45 + uBeatJump * 0.52 + uRms * 0.25);
    float ringWave = exp(-pow((r - 0.55) * 4.5, 2.0)) * uSnare * 0.22;
    float dish = smoothstep(1.0, 0.32, r) * 0.16;
    vec3 col = mix(vec3(0.05, 0.065, 0.10), uAccent, clamp((coreGlow + ringWave) * 1.6, 0.0, 1.0));
    float alpha = smoothstep(1.0, 0.7, r) * (dish + (coreGlow + ringWave) * 0.76);
    gl_FragColor = vec4(col, alpha);
  }
`;

export class CymaticAudioScene {
  constructor({
    container,
    accentHex = '#c8ff2e',
    reducedMotion = false,
    cameraMode = 'isometric',
    animMode = 'chladni',
    onCoreClick,
  }) {
    this.container = container;
    this.reducedMotion = reducedMotion;
    this.onCoreClick = onCoreClick;

    this.width = container.clientWidth || window.innerWidth;
    this.height = container.clientHeight || window.innerHeight;
    this.disposed = false;
    this.cineMode = false;
    this.t = 0;
    this.lastTime = performance.now();
    this.lastAutoModeTime = 0;

    this.accentColor = new THREE.Color(accentHex);

    const initialCam = LAB_CAMERAS[cameraMode] || LAB_CAMERAS.isometric;
    this.cameraMode = initialCam.id;
    this.camTarget = new THREE.Vector3(...initialCam.target);
    this.camDesiredTarget = new THREE.Vector3(...initialCam.target);
    this.sph = { radius: initialCam.radius, theta: initialCam.theta, phi: initialCam.phi };
    this.sphDesired = { radius: initialCam.radius, theta: initialCam.theta, phi: initialCam.phi };
    this.fovDesired = initialCam.fov;

    this.animMode = MODE_VECTORS[animMode] ? animMode : 'chladni';
    this.activeModelIdx = MODE_LIST.indexOf(this.animMode);
    const initVec = MODE_VECTORS[this.animMode];
    this.modeWeights = new THREE.Vector4(...initVec);
    this.modeWeightsTarget = new THREE.Vector4(...initVec);
    this.modelScales = MODE_LIST.map((_, i) => (i === this.activeModelIdx ? 1 : 0));

    this.targetN = 4.0;
    this.targetM = 3.0;
    this.currentN = 4.0;
    this.currentM = 3.0;

    // Detector de transientes + física de resorte suave y equilibrada
    this.reactivity = 0.72; // 0.45 (Sutil) | 0.72 (Equilibrada) | 1.0 (Dinámica)
    this.bassAvg = 0;
    this.beatJump = 0;
    this.beatVel = 0;
    this.snarePunch = 0;
    this.hatSpark = 0;
    this.snareWavePhase = 0;
    this.torqueVel = 0;
    this.camPunch = 0;
    this.lastPulseMs = { kick: 0, snare: 0 };
    this.ivoryColor = new THREE.Color('#fbfbf8');

    this.pulses = [];
    this.smoothedWave = new Float32Array(RING_SEGMENTS);
    this.ringLevels = new Float32Array(RING_COUNT);
    this.cubeLevels = new Float32Array(27);
    this.polarSegs = 192;
    this.polarSmoothed = new Float32Array(this.polarSegs + 1);
    this.bands = { subBass: 0, bass: 0, lowMid: 0, mid: 0, highMid: 0, treble: 0, rms: 0, centroid: 0.35 };

    this.dragging = false;
    this.dragMoved = false;
    this.dragStart = { x: 0, y: 0 };
    this.activePointers = new Map();
    this.pinchDist = 0;
    this.portraitT = 0;
    this.portraitRadiusScale = 1;
    this.portraitFovBoost = 0;
    this.portraitShiftY = 0;
    this.pointerNDC = new THREE.Vector2();
    this.raycaster = new THREE.Raycaster();
    this.wavePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -WAVE_Y);
    this.hitPoint = new THREE.Vector3();

    this.initScene();
    this.bindEvents();
    this.animate();
  }

  updateResponsiveMetrics() {
    const aspect = this.width / Math.max(1, this.height);
    const t = THREE.MathUtils.clamp((1.15 - aspect) / 0.7, 0, 1);
    this.portraitT = t;
    this.portraitRadiusScale = 1 + t * 0.72;
    this.portraitFovBoost = t * 14;
    this.portraitShiftY = t * -0.42;
    if (this.scene?.fog) {
      this.scene.fog.density = 0.019 - t * 0.006;
    }
  }

  initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x06070a);
    this.scene.fog = new THREE.FogExp2(0x06070a, 0.019);
    this.updateResponsiveMetrics();

    this.camera = new THREE.PerspectiveCamera(
      this.fovDesired + this.portraitFovBoost,
      this.width / Math.max(1, this.height),
      0.1,
      120
    );
    this.applySphericalCamera(true);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.width, this.height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.container.appendChild(this.renderer.domElement);

    this.buildLights();
    this.buildStageHalo();
    this.buildInnerChladniEye(dpr);
    this.buildConcentricWaves();
    this.buildPolarSpectrumRing();
    this.buildJumpingSkyParticles(dpr);
    this.buildFinalModels();
  }

  buildLights() {
    this.ambient = new THREE.HemisphereLight(0xdce6f5, 0x0b0e16, 0.95);
    this.scene.add(this.ambient);

    this.keyLight = new THREE.DirectionalLight(0xffffff, 2.0);
    this.keyLight.position.set(4.5, 8.0, 5.5);
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(this.accentColor, 1.35);
    this.rimLight.position.set(-5.0, 3.2, -4.5);
    this.scene.add(this.rimLight);

    this.coreGlow = new THREE.PointLight(this.accentColor, 1.4, 9, 1.8);
    this.coreGlow.position.set(0, CORE_Y, 0);
    this.scene.add(this.coreGlow);
  }

  buildStageHalo() {
    const geo = new THREE.CircleGeometry(7.6, 96);
    geo.rotateX(-Math.PI / 2);

    this.stageUniforms = {
      uAccent: { value: this.accentColor.clone() },
      uBass: { value: 0 },
      uRms: { value: 0 },
      uBeatJump: { value: 0 },
      uSnare: { value: 0 },
    };

    const mat = new THREE.ShaderMaterial({
      uniforms: this.stageUniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec2 vPos;
        void main() {
          vPos = position.xz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: STAGE_HALO_FRAGMENT,
    });

    const disc = new THREE.Mesh(geo, mat);
    disc.position.y = WAVE_Y - 0.68;
    this.scene.add(disc);
  }

  buildInnerChladniEye(dpr) {
    const count = 2200;
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));

    for (let i = 0; i < count; i++) {
      const t = i / count;
      const r = Math.sqrt(t) * INNER_EYE_RADIUS;
      const theta = i * goldenAngle;
      positions[i * 3] = Math.cos(theta) * r;
      positions[i * 3 + 1] = WAVE_Y;
      positions[i * 3 + 2] = Math.sin(theta) * r;
      phases[i] = (i % 37) * 0.19;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.eyeMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uN: { value: this.currentN },
        uM: { value: this.currentM },
        uModeWeights: { value: this.modeWeights },
        uBass: { value: 0 },
        uMid: { value: 0 },
        uTreble: { value: 0 },
        uRms: { value: 0 },
        uBeatJump: { value: 0 },
        uSnare: { value: 0 },
        uPixelRatio: { value: dpr },
        uAccent: { value: this.accentColor.clone() },
      },
      vertexShader: EYE_VERTEX_SHADER,
      fragmentShader: EYE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
    });

    this.eyePoints = new THREE.Points(geo, this.eyeMat);
    this.scene.add(this.eyePoints);
  }

  buildConcentricWaves() {
    this.waveGroup = new THREE.Group();
    this.scene.add(this.waveGroup);
    this.rings = [];

    this.bassBaseColor = new THREE.Color('#f4f1e6');
    this.trebleBaseColor = new THREE.Color('#8ec5e8');

    for (let i = 0; i < RING_COUNT; i++) {
      const band = i < 8 ? 'bass' : i < 16 ? 'mid' : 'treble';
      const norm = i / (RING_COUNT - 1);
      const radius = 1.72 + norm * 5.53;

      const positions = new Float32Array(RING_SEGMENTS * 3);
      const angles = new Float32Array(RING_SEGMENTS);
      const cosA = new Float32Array(RING_SEGMENTS);
      const sinA = new Float32Array(RING_SEGMENTS);

      for (let s = 0; s < RING_SEGMENTS; s++) {
        const ang = (s / RING_SEGMENTS) * Math.PI * 2;
        angles[s] = ang;
        cosA[s] = Math.cos(ang);
        sinA[s] = Math.sin(ang);
        positions[s * 3] = cosA[s] * radius;
        positions[s * 3 + 1] = WAVE_Y;
        positions[s * 3 + 2] = sinA[s] * radius;
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

      const bandLocal = band === 'bass' ? i / 7 : band === 'mid' ? (i - 8) / 7 : (i - 16) / 7;
      const baseColor =
        band === 'bass' ? this.bassBaseColor : band === 'mid' ? this.accentColor : this.trebleBaseColor;
      const baseOpacity =
        band === 'bass'
          ? 0.62 - bandLocal * 0.14
          : band === 'mid'
            ? 0.68 - bandLocal * 0.16
            : 0.44 - bandLocal * 0.22;

      const mat = new THREE.LineBasicMaterial({
        color: baseColor.clone(),
        transparent: true,
        opacity: baseOpacity,
      });

      const line = new THREE.LineLoop(geo, mat);
      this.waveGroup.add(line);

      this.rings.push({
        index: i,
        band,
        bandLocal,
        radius,
        positions,
        angles,
        cosA,
        sinA,
        geo,
        mat,
        baseOpacity,
      });
    }
  }

  buildPolarSpectrumRing() {
    const segs = this.polarSegs;
    const positions = new Float32Array((segs + 1) * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.polarMat = new THREE.LineBasicMaterial({
      color: this.accentColor.clone(),
      transparent: true,
      opacity: 0.52,
    });
    this.polarLine = new THREE.Line(geo, this.polarMat);
    this.scene.add(this.polarLine);
  }

  buildJumpingSkyParticles(dpr) {
    const count = 260;
    const pos = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    const bands = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const band = i % 3;
      const dist = band === 0 ? 4.2 + Math.random() * 4.5 : band === 1 ? 6.0 + Math.random() * 5.8 : 7.5 + Math.random() * 7.5;
      const yBase = band === 0 ? 0.15 + Math.random() * 1.8 : band === 1 ? 0.8 + Math.random() * 2.8 : 1.4 + Math.random() * 4.2;
      pos[i * 3] = Math.cos(ang) * dist;
      pos[i * 3 + 1] = yBase;
      pos[i * 3 + 2] = Math.sin(ang) * dist;
      seeds[i] = Math.random();
      bands[i] = band;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    geo.setAttribute('aBand', new THREE.BufferAttribute(bands, 1));

    this.skyMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uBass: { value: 0 },
        uMid: { value: 0 },
        uTreble: { value: 0 },
        uRms: { value: 0 },
        uBeatJump: { value: 0 },
        uSnare: { value: 0 },
        uPixelRatio: { value: dpr },
        uAccent: { value: this.accentColor.clone() },
      },
      vertexShader: SKY_PARTICLES_VERTEX,
      fragmentShader: SKY_PARTICLES_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.skyParticles = new THREE.Points(geo, this.skyMat);
    this.scene.add(this.skyParticles);
  }

  // 4 modelos elegidos: Chladni (esfera nodal 3D), Autómata (matriz 3x3x3), Lissajous (cristal), Moiré (doble esfera Op-Art)
  buildFinalModels() {
    this.modelRoot = new THREE.Group();
    this.modelRoot.position.set(0, CORE_Y, 0);
    this.scene.add(this.modelRoot);

    this.models = [];

    // ── MODELO 0 (CHLADNI): Esfera Cimática Chladni 3D (filigrana geométrica sobre esfera pulida) ──
    const gChladni = new THREE.Group();
    this.chladniCoreMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uN: { value: this.currentN },
        uM: { value: this.currentM },
        uBass: { value: 0 },
        uMid: { value: 0 },
        uTreble: { value: 0 },
        uRms: { value: 0 },
        uBeatJump: { value: 0 },
        uSnare: { value: 0 },
        uAccent: { value: this.accentColor.clone() },
      },
      vertexShader: CHLADNI_SPHERE_VERTEX,
      fragmentShader: CHLADNI_SPHERE_FRAGMENT,
    });
    const chladniSphere = new THREE.Mesh(new THREE.SphereGeometry(1.06, 72, 54), this.chladniCoreMat);
    gChladni.add(chladniSphere);
    this.modelRoot.add(gChladni);
    this.models.push(gChladni);

    // ── MODELO 1 (AUTÓMATA): Matriz 3×3×3 de 27 cubos mapeados 1:1 a bandas de frecuencia ──
    const gAutomata = new THREE.Group();
    const cubeGeo = new THREE.BoxGeometry(0.32, 0.32, 0.32);
    const cubeEdgesGeo = new THREE.EdgesGeometry(cubeGeo);
    this.automataCubes = [];
    this.automataEdgeMat = new THREE.LineBasicMaterial({
      color: this.accentColor.clone(),
      transparent: true,
      opacity: 0.72,
    });

    let cubeIdx = 0;
    for (let ix = -1; ix <= 1; ix++) {
      for (let iy = -1; iy <= 1; iy++) {
        for (let iz = -1; iz <= 1; iz++) {
          const mat = new THREE.MeshPhysicalMaterial({
            color: new THREE.Color('#0c101a'),
            emissive: this.accentColor.clone(),
            emissiveIntensity: 0.06,
            metalness: 0.78,
            roughness: 0.2,
            clearcoat: 0.9,
          });
          const cell = new THREE.Group();
          const mesh = new THREE.Mesh(cubeGeo, mat);
          const edges = new THREE.LineSegments(cubeEdgesGeo, this.automataEdgeMat);
          edges.scale.setScalar(1.008);
          cell.add(mesh, edges);
          cell.position.set(ix * 0.42, iy * 0.42, iz * 0.42);
          gAutomata.add(cell);
          this.automataCubes.push({
            cell,
            mat,
            ix,
            iy,
            iz,
            idx: cubeIdx++,
            bandIdx: 0,
            dist: Math.hypot(ix, iy, iz),
          });
        }
      }
    }
    // Orden radial por frecuencia: sub-graves en el núcleo central → graves/medios en caras/aristas → agudos en vértices
    const sortedByRadius = [...this.automataCubes].sort((a, b) => a.dist - b.dist || a.iy - b.iy);
    sortedByRadius.forEach((cube, rank) => {
      cube.bandIdx = rank;
    });

    this.modelRoot.add(gAutomata);
    this.models.push(gAutomata);

    // ── MODELO 2 (LISSAJOUS): Poliedro Cristalino Facetado + halo geométrico reactivo ──
    const gLissajous = new THREE.Group();
    const crystalGeo = new THREE.IcosahedronGeometry(1.14, 1);
    this.crystalMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#0b0f19'),
      emissive: this.accentColor.clone(),
      emissiveIntensity: 0.08,
      metalness: 0.82,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      flatShading: true,
    });
    const crystalMesh = new THREE.Mesh(crystalGeo, this.crystalMat);
    this.crystalEdgeMat = new THREE.LineBasicMaterial({
      color: this.accentColor.clone(),
      transparent: true,
      opacity: 0.85,
    });
    const crystalEdges = new THREE.LineSegments(new THREE.EdgesGeometry(crystalGeo), this.crystalEdgeMat);
    crystalEdges.scale.setScalar(1.006);

    const haloGeo = new THREE.IcosahedronGeometry(1.36, 0);
    this.crystalHaloMat = new THREE.LineBasicMaterial({
      color: this.accentColor.clone(),
      transparent: true,
      opacity: 0.28,
    });
    this.crystalHalo = new THREE.LineSegments(new THREE.EdgesGeometry(haloGeo), this.crystalHaloMat);

    this.crystalBody = new THREE.Group();
    this.crystalBody.add(crystalMesh, crystalEdges);
    gLissajous.add(this.crystalBody, this.crystalHalo);
    this.modelRoot.add(gLissajous);
    this.models.push(gLissajous);

    // ── MODELO 3 (MOIRÉ): Esfera Cinética Op-Art Moiré (doble esfera contrarrotante 360°) ──
    const gMoire = new THREE.Group();
    this.moireInnerMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPulse: { value: 0 },
        uBass: { value: 0 },
        uBeatJump: { value: 0 },
        uSnare: { value: 0 },
        uAccent: { value: this.accentColor.clone() },
      },
      vertexShader: MOIRE_VERTEX_SHADER,
      fragmentShader: MOIRE_INNER_FRAGMENT,
    });
    this.moireOuterMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPulse: { value: 0 },
        uMid: { value: 0 },
        uTreble: { value: 0 },
        uBeatJump: { value: 0 },
        uSnare: { value: 0 },
        uAccent: { value: this.accentColor.clone() },
      },
      vertexShader: MOIRE_VERTEX_SHADER,
      fragmentShader: MOIRE_OUTER_FRAGMENT,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.moireInner = new THREE.Mesh(new THREE.SphereGeometry(0.92, 64, 48), this.moireInnerMat);
    this.moireOuter = new THREE.Mesh(new THREE.SphereGeometry(1.12, 64, 48), this.moireOuterMat);
    gMoire.add(this.moireInner, this.moireOuter);
    this.modelRoot.add(gMoire);
    this.models.push(gMoire);

    this.models.forEach((m, i) => {
      const s = this.modelScales[i];
      m.visible = s > 0.01;
      m.scale.setScalar(Math.max(0.001, s));
    });
  }

  bindEvents() {
    const dom = this.renderer.domElement;

    this.onPointerDown = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.activePointers.size === 1) {
        this.dragging = true;
        this.dragMoved = false;
        this.dragStart.x = e.clientX;
        this.dragStart.y = e.clientY;
      } else if (this.activePointers.size === 2) {
        this.dragging = false;
        this.dragMoved = true;
        const pts = Array.from(this.activePointers.values());
        this.pinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
    };

    this.onPointerMove = (e) => {
      if (!this.activePointers.has(e.pointerId)) return;
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.activePointers.size === 2) {
        const pts = Array.from(this.activePointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (this.pinchDist > 0) {
          const delta = this.pinchDist - dist;
          this.sphDesired.radius = Math.max(6.2, Math.min(15.2, this.sphDesired.radius + delta * 0.025));
        }
        this.pinchDist = dist;
        this.dragMoved = true;
        return;
      }

      if (!this.dragging) return;
      const dx = e.clientX - this.dragStart.x;
      const dy = e.clientY - this.dragStart.y;
      if (Math.hypot(dx, dy) > 4) this.dragMoved = true;

      this.sphDesired.theta -= dx * 0.0065;
      this.sphDesired.phi = Math.max(0.12, Math.min(1.48, this.sphDesired.phi - dy * 0.0055));
      this.dragStart.x = e.clientX;
      this.dragStart.y = e.clientY;
    };

    this.onPointerUp = (e) => {
      const wasTracked = this.activePointers.has(e.pointerId);
      this.activePointers.delete(e.pointerId);

      if (wasTracked && this.dragging && !this.dragMoved && this.activePointers.size === 0) {
        const rect = dom.getBoundingClientRect();
        this.pointerNDC.x = ((e.clientX - rect.left) / (rect.width || 1)) * 2 - 1;
        this.pointerNDC.y = -((e.clientY - rect.top) / (rect.height || 1)) * 2 + 1;
        this.raycaster.setFromCamera(this.pointerNDC, this.camera);

        let origin = [0, 0];
        if (this.raycaster.ray.intersectPlane(this.wavePlane, this.hitPoint)) {
          const dist = Math.hypot(this.hitPoint.x, this.hitPoint.z);
          if (dist <= 6.5) origin = [this.hitPoint.x, this.hitPoint.z];
        }
        this.triggerPulse(0.95, null, origin);
        this.onCoreClick?.();
      }

      if (this.activePointers.size === 1) {
        const [pt] = this.activePointers.values();
        this.dragStart.x = pt.x;
        this.dragStart.y = pt.y;
        this.dragging = true;
        this.pinchDist = 0;
      } else {
        this.dragging = false;
        this.pinchDist = 0;
      }
    };

    this.onPointerCancel = (e) => {
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size === 0) {
        this.dragging = false;
        this.pinchDist = 0;
      }
    };

    this.onWheel = (e) => {
      e.preventDefault();
      this.sphDesired.radius = Math.max(6.2, Math.min(15.2, this.sphDesired.radius + e.deltaY * 0.006));
    };

    this.onResize = () => this.resize();

    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerCancel);
    dom.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('resize', this.onResize);
  }

  resize() {
    if (!this.container || this.disposed) return;
    this.width = this.container.clientWidth || window.innerWidth;
    this.height = this.container.clientHeight || window.innerHeight;
    this.updateResponsiveMetrics();
    this.camera.aspect = this.width / Math.max(1, this.height);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.width, this.height);
  }

  setAccent(hex) {
    this.accentColor.set(hex);
    if (this.chladniCoreMat) this.chladniCoreMat.uniforms.uAccent.value.copy(this.accentColor);
    if (this.moireInnerMat) this.moireInnerMat.uniforms.uAccent.value.copy(this.accentColor);
    if (this.moireOuterMat) this.moireOuterMat.uniforms.uAccent.value.copy(this.accentColor);
    if (this.eyeMat) this.eyeMat.uniforms.uAccent.value.copy(this.accentColor);
    if (this.skyMat) this.skyMat.uniforms.uAccent.value.copy(this.accentColor);
    if (this.stageUniforms) this.stageUniforms.uAccent.value.copy(this.accentColor);
    if (this.polarMat) this.polarMat.color.copy(this.accentColor);
    if (this.rimLight) this.rimLight.color.copy(this.accentColor);
    if (this.coreGlow) this.coreGlow.color.copy(this.accentColor);

    if (this.automataEdgeMat) this.automataEdgeMat.color.copy(this.accentColor);
    this.automataCubes?.forEach((c) => c.mat.emissive.copy(this.accentColor));

    if (this.crystalMat) this.crystalMat.emissive.copy(this.accentColor);
    if (this.crystalEdgeMat) this.crystalEdgeMat.color.copy(this.accentColor);
    if (this.crystalHaloMat) this.crystalHaloMat.color.copy(this.accentColor);

    this.rings?.forEach((ring) => {
      if (ring.band === 'mid') ring.mat.color.copy(this.accentColor);
    });
  }

  setCameraMode(modeId) {
    const cam = LAB_CAMERAS[modeId];
    if (!cam) return;
    this.cameraMode = cam.id;
    this.sphDesired.radius = cam.radius;
    this.sphDesired.theta = cam.theta;
    this.sphDesired.phi = cam.phi;
    this.fovDesired = cam.fov;
    this.camDesiredTarget.set(...cam.target);
  }

  setAnimMode(modeId) {
    const idx = MODE_LIST.indexOf(modeId);
    if (idx === -1) return;
    this.animMode = modeId;
    this.activeModelIdx = idx;
    this.modeWeightsTarget.set(...MODE_VECTORS[modeId]);
    this.beatVel += 4.2;
  }

  setCinematicMode(enabled) {
    this.cineMode = Boolean(enabled);
  }

  setReactivity(level = 0.72) {
    this.reactivity = Math.max(0.3, Math.min(1.35, Number(level) || 0.72));
  }

  setChladniMode(n, m) {
    this.targetN = n;
    this.targetM = m;
  }

  setTelemetryGetter(fn) {
    this.getTelemetry = fn;
  }

  setWaveGetter(fn) {
    this.getWave = fn;
  }

  triggerPulse(strength = 0.85, modePair = null, origin = [0, 0], kind = 'kick') {
    const now = performance.now();
    const minGap = kind === 'snare' ? 115 : 130;
    if (now - (this.lastPulseMs[kind] || 0) < minGap) return;
    this.lastPulseMs[kind] = now;

    const amp = Math.min(0.95, Math.max(0.24, strength));
    const startR = Array.isArray(origin) ? Math.min(6.0, Math.hypot(origin[0], origin[1])) : 0;
    this.pulses.push({
      radius: Math.max(kind === 'snare' ? 2.2 : 1.55, startR),
      strength: amp,
      speed: kind === 'snare' ? 5.6 : 4.6,
      kind,
    });
    if (this.pulses.length > 5) this.pulses.shift();

    if (kind === 'snare') {
      // Ataque instantáneo en el mismo frame (sin rampa de retraso)
      this.snarePunch = Math.min(0.82, Math.max(this.snarePunch, amp * 0.62));
      this.torqueVel = Math.min(1.6, this.torqueVel + amp * 0.55);
    } else {
      // Inyección directa en frame 0 + caída suave (elimina los 70–100 ms de rampa del resorte)
      this.beatJump = Math.min(0.72, Math.max(this.beatJump, amp * 0.58));
      this.beatVel = Math.min(2.4, Math.max(this.beatVel, amp * 1.4));
    }

    if (Array.isArray(modePair) && modePair.length === 2) {
      this.setChladniMode(modePair[0], modePair[1]);
    }
  }

  applySphericalCamera(immediate = false) {
    const k = immediate ? 1 : 0.08;
    this.sph.radius += (this.sphDesired.radius - this.sph.radius) * k;
    this.sph.theta += (this.sphDesired.theta - this.sph.theta) * k;
    this.sph.phi += (this.sphDesired.phi - this.sph.phi) * k;
    this.camTarget.lerp(this.camDesiredTarget, k);

    const targetFov = this.fovDesired + this.portraitFovBoost;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * k;
      this.camera.updateProjectionMatrix();
    }

    const r = Math.max(5.8, this.sph.radius * this.portraitRadiusScale);
    const sinPhi = Math.sin(this.sph.phi);
    const shiftY = this.cineMode ? 0 : this.portraitShiftY;
    const ty = this.camTarget.y + shiftY;
    this.camera.position.set(
      this.camTarget.x + r * sinPhi * Math.sin(this.sph.theta),
      ty + r * Math.cos(this.sph.phi),
      this.camTarget.z + r * sinPhi * Math.cos(this.sph.theta)
    );
    this.camera.lookAt(this.camTarget.x, ty, this.camTarget.z);
  }

  updateSmoothedWaveform(rawWave, midLevel) {
    if (!rawWave || rawWave.length < RING_SEGMENTS) {
      for (let i = 0; i < RING_SEGMENTS; i++) this.smoothedWave[i] *= 0.88;
      return;
    }
    const step = rawWave.length / RING_SEGMENTS;
    const react = this.reactivity;
    for (let i = 0; i < RING_SEGMENTS; i++) {
      // Ventana suave de 5 muestras para ondas fluidas y limpias sin serruchos
      let acc = 0;
      for (let k = -2; k <= 2; k++) {
        const idx = Math.floor(((i + k + RING_SEGMENTS) % RING_SEGMENTS) * step);
        acc += (rawWave[idx] - 128) / 128;
      }
      const target = (acc / 5) * (0.42 + midLevel * 0.56) * react;
      const cur = this.smoothedWave[i];
      // Ataque inmediato para eliminar retraso + decaimiento suave
      const rate = Math.abs(target) > Math.abs(cur) ? 0.78 : 0.22;
      this.smoothedWave[i] = cur + (target - cur) * rate;
    }
  }

  updateConcentricWaves(tel, dt) {
    const { subBass, bass, mid, treble, rms } = this.bands;
    const bands24 = tel?.bands24;
    const react = this.reactivity;

    const wC = this.modeWeights.x;
    const wA = this.modeWeights.y;
    const wL = this.modeWeights.z;
    const wI = this.modeWeights.w;

    const srcRad = 3.2;
    const s1x = Math.cos(this.t * 0.55) * srcRad;
    const s1z = Math.sin(this.t * 0.55) * srcRad;
    const s2x = -s1x;
    const s2z = -s1z;

    for (let p = this.pulses.length - 1; p >= 0; p--) {
      const pulse = this.pulses[p];
      pulse.radius += dt * (pulse.speed || 4.6);
      pulse.strength *= Math.pow(pulse.kind === 'snare' ? 0.46 : 0.54, dt);
      if (pulse.radius > 8.0 || pulse.strength < 0.025) this.pulses.splice(p, 1);
    }

    const nHarm = Math.round(this.currentN);
    const mHarm = Math.round(this.currentM);

    for (let r = 0; r < this.rings.length; r++) {
      const ring = this.rings[r];
      const pos = ring.positions;
      const radBase = ring.radius;
      const radialNorm = (radBase - 1.72) / 5.53;

      // Energía dedicada 1:1 desde las 24 bandas logarítmicas de audioMotion-analyzer con transición sedosa
      const rawBand = bands24
        ? bands24[r]
        : ring.band === 'bass'
          ? bass
          : ring.band === 'mid'
            ? mid
            : treble;
      const prevL = this.ringLevels[r];
      // Ataque instantáneo (0.86) + caída sedosa (0.12): respuesta inmediata pero siempre suave
      const envRate = rawBand > prevL ? 0.86 : 0.12;
      const ringE = prevL + (rawBand - prevL) * envRate;
      this.ringLevels[r] = ringE;

      const bandEnergy = Math.min(1.0, ringE * react);

      let kickPulseAmp = 0;
      let snarePulseAmp = 0;
      for (let p = 0; p < this.pulses.length; p++) {
        const pulse = this.pulses[p];
        const d = ring.radius - pulse.radius;
        const w = Math.exp(-(d * d) * (pulse.kind === 'snare' ? 1.25 : 0.85)) * pulse.strength;
        if (pulse.kind === 'snare') snarePulseAmp += w;
        else kickPulseAmp += w;
      }
      const pulseAmp = (kickPulseAmp + snarePulseAmp * 0.72) * react;

      ring.mat.opacity = Math.min(0.96, ring.baseOpacity + bandEnergy * 0.34 + pulseAmp * 0.28);

      // Brillo cromático delicado por anillo al ritmo de su banda y de las ondas expansivas
      if (ring.band === 'bass') {
        ring.mat.color
          .copy(this.bassBaseColor)
          .lerp(this.accentColor, Math.min(0.54, bandEnergy * 0.42 + kickPulseAmp * 0.35));
      } else if (ring.band === 'mid') {
        ring.mat.color
          .copy(this.accentColor)
          .lerp(this.ivoryColor, Math.min(0.38, bandEnergy * 0.22 + snarePulseAmp * 0.32 + kickPulseAmp * 0.16));
      } else {
        ring.mat.color
          .copy(this.trebleBaseColor)
          .lerp(this.accentColor, Math.min(0.48, bandEnergy * 0.38 + snarePulseAmp * 0.3))
          .lerp(this.ivoryColor, Math.min(0.26, this.hatSpark * 0.28));
      }

      const autoFront = Math.tanh(Math.sin(radBase * 1.55 - this.t * (2.5 + rms * 0.7)) * 2.6);
      const autoLift = wA * autoFront * (0.14 + rms * 0.28 * react + this.beatJump * 0.14);
      const chladniRad = Math.sin(radialNorm * Math.PI * (2.0 + mHarm * 0.4) - this.t * 1.15);

      for (let s = 0; s < RING_SEGMENTS; s++) {
        const ang = ring.angles[s];
        const ca = ring.cosA[s];
        const sa = ring.sinA[s];

        const modeC =
          (Math.cos(ang * nHarm - this.t * 0.65) * 0.7 + Math.cos(ang * (nHarm + 2) + this.t * 0.45) * 0.3) *
          chladniRad *
          (0.18 + (rms * 0.32 + bandEnergy * 0.24) * react);
        const modeA = autoLift * (0.64 + 0.36 * Math.tanh(Math.cos(ang * 4.0 + radBase * 0.4) * 2.4));
        const modeL_y =
          Math.sin(ang * 2.0 + this.t * 1.4 + radialNorm * 3.2) * (0.18 + (mid * 0.3 + bandEnergy * 0.2) * react) +
          Math.cos(ang * 3.0 - this.t * 0.9) * (0.09 + bass * 0.2 * react);
        const modeL_r = Math.cos(ang * 2.0 - this.t * 1.1 + radialNorm * 2.5) * (0.1 + (mid * 0.18 + bandEnergy * 0.12) * react);

        let modeI = 0;
        if (wI > 0.01) {
          const px = ca * radBase;
          const pz = sa * radBase;
          const d1 = Math.hypot(px - s1x, pz - s1z);
          const d2 = Math.hypot(px - s2x, pz - s2z);
          modeI = (Math.sin(d1 * 2.5 - this.t * 3.2) + Math.sin(d2 * 2.5 - this.t * 3.2)) * (0.1 + (rms * 0.2 + bandEnergy * 0.14) * react);
        }

        const modeY = wC * modeC + wA * modeA + wL * modeL_y + wI * modeI;
        const modeR = wL * modeL_r;

        let bandY = 0;
        let bandR = 0;
        if (ring.band === 'bass') {
          const swell =
            Math.cos(ang * 2.0 - this.t * 1.2 + ring.index * 0.3) * 0.64 +
            Math.sin(ang * 3.0 + this.t * 0.85) * 0.36;
          const amp = (0.07 + bandEnergy * 0.42 + subBass * 0.2 * react) * (1 - ring.bandLocal * 0.16);
          bandY = swell * amp + bandEnergy * 0.14 + kickPulseAmp * 0.34 * react + snarePulseAmp * 0.1 * react;
          bandR = swell * amp * 0.18 + kickPulseAmp * 0.12 * react;
        } else if (ring.band === 'mid') {
          const mel =
            Math.sin(ang * 4.0 + this.t * 1.6 - ring.index * 0.28) * 0.56 +
            Math.cos(ang * 6.0 - this.t * 1.05) * 0.28;
          const waveTap = this.smoothedWave[s];
          bandY =
            mel * (0.05 + bandEnergy * 0.28) +
            waveTap * (0.3 + mid * 0.26) +
            kickPulseAmp * 0.26 * react +
            snarePulseAmp * 0.24 * react;
          bandR = waveTap * 0.16 + mel * 0.07 + pulseAmp * 0.1;
        } else {
          const shimmer =
            Math.sin(ang * 10.0 + this.t * 2.6 + ring.index * 0.45) * 0.58 +
            Math.cos(ang * 14.0 - this.t * 1.9) * 0.42;
          const amp = (0.025 + bandEnergy * 0.22 + this.hatSpark * 0.12 * react) * (1 - ring.bandLocal * 0.3);
          bandY = shimmer * amp + kickPulseAmp * 0.16 * react + snarePulseAmp * 0.18 * react;
          bandR = shimmer * amp * 0.12 + pulseAmp * 0.08;
        }

        const totalY = Math.tanh((bandY + modeY) * 0.98) * 0.82;
        const rr = radBase + Math.max(-0.26, Math.min(0.28, bandR + modeR));
        const idx3 = s * 3;
        pos[idx3] = ca * rr;
        pos[idx3 + 1] = WAVE_Y + totalY;
        pos[idx3 + 2] = sa * rr;
      }

      ring.geo.attributes.position.needsUpdate = true;
    }
  }

  updateFinalModels(tel, dt) {
    const { subBass, bass, mid, treble, rms } = this.bands;
    const react = this.reactivity;
    const bands27 = tel?.bands27;
    const kickBoost = this.beatJump * react;
    const snareBoost = this.snarePunch * react;

    const pulseScale = 1.0 + bass * 0.045 * react + kickBoost * 0.04;

    this.modelRoot.position.y =
      CORE_Y + Math.sin(this.t * 1.15) * 0.05 + kickBoost * 0.065 + subBass * 0.03 * react;

    for (let i = 0; i < this.models.length; i++) {
      const target = i === this.activeModelIdx ? 1 : 0;
      this.modelScales[i] += (target - this.modelScales[i]) * Math.min(1, dt * 6.0);
      const rawS = this.modelScales[i];
      const eased = rawS * rawS * (3 - 2 * rawS);
      const grp = this.models[i];
      grp.visible = eased > 0.015;
      if (grp.visible) {
        grp.scale.setScalar(Math.max(0.001, eased * pulseScale));
      }
    }

    // Modelo 0: Esfera Cimática Chladni 3D
    if (this.models[0].visible) {
      const u = this.chladniCoreMat.uniforms;
      u.uTime.value = this.t;
      u.uN.value = this.currentN;
      u.uM.value = this.currentM;
      u.uBass.value = bass * react;
      u.uMid.value = mid * react;
      u.uTreble.value = treble * react;
      u.uRms.value = rms * react;
      u.uBeatJump.value = kickBoost;
      u.uSnare.value = snareBoost;
      this.models[0].rotation.y += dt * (0.22 + mid * 0.24 * react + this.torqueVel * 0.16);
      this.models[0].rotation.x = Math.sin(this.t * 0.45) * 0.34 + snareBoost * 0.05;
    }

    // Modelo 1: Matriz 3×3×3 de 27 cubos (geometría precisa + respiración sutil y luz selectiva por banda)
    if (this.models[1].visible) {
      this.models[1].rotation.y += dt * (0.22 + mid * 0.24 * react + this.torqueVel * 0.18);
      this.models[1].rotation.x = Math.sin(this.t * 0.62) * 0.34 + snareBoost * 0.04;
      this.models[1].rotation.z = Math.cos(this.t * 0.42) * 0.08;

      const baseSpread = 0.405 + bass * 0.06 * react + kickBoost * 0.06;
      const wavePhase = this.t * 2.9;

      this.automataCubes.forEach((c) => {
        const rawCube = bands27 ? bands27[c.bandIdx] : rms;
        const prevC = this.cubeLevels[c.idx];
        const cubeE = prevC + (rawCube - prevC) * (rawCube > prevC ? 0.86 : 0.13);
        this.cubeLevels[c.idx] = cubeE;

        const scaledE = Math.min(1.0, cubeE * react);
        const ambientWave = 0.5 + 0.5 * Math.sin(wavePhase - c.dist * 2.1 + c.iy * 0.9);
        const diagWave = Math.max(0, Math.sin(this.snareWavePhase - (c.ix + c.iy + c.iz) * 0.9)) * snareBoost;

        const cubeSpread = baseSpread + scaledE * 0.036 + diagWave * 0.025;
        c.cell.position.set(c.ix * cubeSpread, c.iy * cubeSpread, c.iz * cubeSpread);

        const s = 0.88 + ambientWave * 0.07 + scaledE * 0.14 + kickBoost * 0.045 + diagWave * 0.05;
        c.cell.scale.setScalar(s);
        c.cell.rotation.set(0, 0, 0);

        // Contraste obsidiana oscuro + destello selectivo solo en las bandas activas
        const selectiveE = Math.pow(scaledE, 1.75);
        const glow = 0.04 + Math.pow(ambientWave, 2.6) * 0.18 + selectiveE * 0.52 + diagWave * 0.34 + kickBoost * 0.14;
        c.mat.emissiveIntensity = Math.min(0.85, glow);
        c.mat.emissive
          .copy(this.accentColor)
          .lerp(this.ivoryColor, Math.min(0.32, Math.max(0, (selectiveE - 0.45) * 0.55 + diagWave * 0.25)));
      });
      this.automataEdgeMat.opacity = Math.min(0.95, 0.48 + rms * 0.3 * react + kickBoost * 0.16 + snareBoost * 0.14);
    }

    // Modelo 2: Poliedro Cristalino Facetado (Lissajous) — respiración armónica limpia + halo sutil
    if (this.models[2].visible) {
      this.models[2].rotation.y += dt * (0.26 + mid * 0.28 * react + this.torqueVel * 0.24);
      this.models[2].rotation.x = Math.sin(this.t * 1.05) * 0.52 + snareBoost * 0.08;
      this.models[2].rotation.z = Math.cos(this.t * 0.72) * 0.38;

      if (this.crystalBody) {
        const sx = 1 + bass * 0.055 * react + kickBoost * 0.04;
        const sy = 1 + mid * 0.06 * react + kickBoost * 0.05;
        const sz = 1 + treble * 0.055 * react + snareBoost * 0.05;
        this.crystalBody.scale.set(sx, sy, sz);
      }
      if (this.crystalHalo) {
        const hs = 1 + treble * 0.075 * react + snareBoost * 0.08 + kickBoost * 0.035;
        this.crystalHalo.scale.setScalar(hs);
        this.crystalHalo.rotation.y -= dt * (0.34 + treble * 0.65 * react + snareBoost * 0.48);
        this.crystalHalo.rotation.x += dt * (0.2 + mid * 0.3 * react);
        this.crystalHaloMat.opacity = Math.min(0.68, 0.16 + treble * 0.32 * react + snareBoost * 0.24);
      }
      this.crystalMat.emissiveIntensity = 0.06 + bass * 0.22 * react + kickBoost * 0.2 + snareBoost * 0.14;
      this.crystalEdgeMat.opacity = Math.min(0.96, 0.58 + rms * 0.28 * react + snareBoost * 0.18);
    }

    // Modelo 3: Esfera Cinética Op-Art Moiré (brecha óptica sutil + contrarrotación fluida)
    if (this.models[3].visible) {
      this.moireInnerMat.uniforms.uTime.value = this.t;
      this.moireInnerMat.uniforms.uPulse.value = subBass * 0.026 * react - kickBoost * 0.012;
      this.moireInnerMat.uniforms.uBass.value = bass * react;
      this.moireInnerMat.uniforms.uBeatJump.value = kickBoost;
      this.moireInnerMat.uniforms.uSnare.value = snareBoost;

      this.moireOuterMat.uniforms.uTime.value = this.t;
      this.moireOuterMat.uniforms.uPulse.value = bass * 0.036 * react + kickBoost * 0.045 + snareBoost * 0.022;
      this.moireOuterMat.uniforms.uMid.value = mid * react;
      this.moireOuterMat.uniforms.uTreble.value = treble * react;
      this.moireOuterMat.uniforms.uBeatJump.value = kickBoost;
      this.moireOuterMat.uniforms.uSnare.value = snareBoost;

      const spin = 0.28 + mid * 0.28 * react + kickBoost * 0.18 + this.torqueVel * 0.22;
      this.moireInner.rotation.y += dt * spin;
      this.moireInner.rotation.z += dt * (0.14 + snareBoost * 0.12);
      this.moireOuter.rotation.y -= dt * (spin * 1.18 + snareBoost * 0.22);
      this.moireOuter.rotation.z -= dt * (0.18 + kickBoost * 0.1);
    }

    this.coreGlow.intensity = 1.2 + bass * 1.35 * react + kickBoost * 1.05 + snareBoost * 0.55;
    this.rimLight.intensity = 1.25 + mid * 0.55 * react + snareBoost * 0.5;
  }

  animate = () => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.t += dt;

    const tel = this.getTelemetry ? this.getTelemetry(now) : null;
    const rawWave = this.getWave ? this.getWave() : null;
    const bins = tel?.bins48 || tel?.bins;
    const rawSub = tel?.subBass ?? tel?.bass ?? 0;
    const rawBass = tel?.bass || 0;
    const rawLowMid = tel?.lowMid || 0;
    const rawMid = tel?.mid ?? ((tel?.lowMid || 0) + (tel?.highMid || 0)) * 0.5;
    const rawHighMid = tel?.highMid || 0;
    const rawTreble = tel?.treble || 0;
    const rawRms = tel?.rms || 0;
    const react = this.reactivity;

    // ─── Transientes musicales sutiles (audioMotion DSP + respaldo por flujo de graves) ───
    const kickHit = tel?.kickHit || 0;
    const snareHit = tel?.snareHit || 0;
    const hatHit = tel?.hatHit || 0;

    if (kickHit > 0.18) {
      this.triggerPulse(0.32 + kickHit * 0.5, null, [0, 0], 'kick');
    } else {
      this.bassAvg = this.bassAvg * 0.91 + rawBass * 0.09;
      const bassTransient = rawBass - this.bassAvg;
      if (bassTransient > 0.07 && rawBass > 0.2) {
        this.beatJump = Math.min(0.7, Math.max(this.beatJump, bassTransient * 2.2));
      }
    }

    if (snareHit > 0.22) {
      this.triggerPulse(0.26 + snareHit * 0.4, null, [0, 0], 'snare');
    }

    if (hatHit > 0.2) {
      this.hatSpark = Math.min(0.85, Math.max(this.hatSpark, hatHit * 0.65));
    }

    // Decaimiento suave instantáneo (ataque en frame 0, caída fluida sin rebotes bruscos)
    this.beatJump = Math.max(0, Math.min(0.75, (this.beatJump + this.beatVel * dt * 0.35) * Math.pow(0.035, dt)));
    this.beatVel *= Math.pow(0.015, dt);

    this.snarePunch *= Math.pow(0.055, dt);
    this.hatSpark *= Math.pow(0.045, dt);
    this.torqueVel *= Math.pow(0.12, dt);
    this.camPunch *= Math.pow(0.08, dt);
    this.snareWavePhase += dt * (3.6 + this.snarePunch * 6.0);

    // Envolvente de latencia cero: ataque instantáneo (0.88) + caída fluida (0.12)
    const smoothBand = (cur, raw, attack = 0.88, release = 0.12) => {
      const comp = Math.tanh((raw || 0) * 1.12);
      const rate = comp > cur ? attack : release;
      return cur + (comp - cur) * rate;
    };

    this.bands.subBass = smoothBand(this.bands.subBass, rawSub, 0.92, 0.13);
    this.bands.bass = smoothBand(this.bands.bass, rawBass, 0.9, 0.13);
    this.bands.lowMid = smoothBand(this.bands.lowMid, rawLowMid, 0.86, 0.12);
    this.bands.mid = smoothBand(this.bands.mid, rawMid, 0.88, 0.12);
    this.bands.highMid = smoothBand(this.bands.highMid, rawHighMid, 0.88, 0.13);
    this.bands.treble = smoothBand(this.bands.treble, rawTreble, 0.9, 0.14);
    this.bands.rms = smoothBand(this.bands.rms, rawRms, 0.85, 0.12);
    this.bands.centroid = tel?.centroid ?? this.bands.centroid;

    // Evolución armónica gradual de patrones Chladni con la música
    if (
      ((tel?.peakFreq > 65 && rawRms > 0.12) || kickHit > 0.6) &&
      now - this.lastAutoModeTime > 2400
    ) {
      this.lastAutoModeTime = now;
      const refFreq = tel?.peakFreq > 65 ? tel.peakFreq : 110 * (1 + this.bands.centroid * 3);
      const semi = Math.round(12 * Math.log2(refFreq / 110));
      const idx = ((semi % HARMONIC_MODES.length) + HARMONIC_MODES.length) % HARMONIC_MODES.length;
      const [an, am] = HARMONIC_MODES[idx];
      this.targetN = an;
      this.targetM = am;
    }

    this.currentN += (this.targetN - this.currentN) * Math.min(1, dt * 1.2);
    this.currentM += (this.targetM - this.currentM) * Math.min(1, dt * 1.2);
    this.modeWeights.lerp(this.modeWeightsTarget, Math.min(1, dt * 3.0));

    if ((this.cineMode || this.cameraMode === 'orbital') && !this.dragging && !this.reducedMotion) {
      this.sphDesired.theta += dt * (this.cineMode ? 0.15 : 0.1 + this.bands.mid * 0.04 * react);
    }

    this.applySphericalCamera();
    this.updateSmoothedWaveform(rawWave, this.bands.mid);
    this.updateConcentricWaves(tel, dt);
    this.updateFinalModels(tel, dt);

    const kickU = this.beatJump * react;
    const snareU = this.snarePunch * react;

    if (this.eyeMat) {
      const eu = this.eyeMat.uniforms;
      eu.uTime.value = this.t;
      eu.uN.value = this.currentN;
      eu.uM.value = this.currentM;
      eu.uBass.value = this.bands.bass * react;
      eu.uMid.value = this.bands.mid * react;
      eu.uTreble.value = this.bands.treble * react;
      eu.uRms.value = this.bands.rms * react;
      eu.uBeatJump.value = kickU;
      eu.uSnare.value = snareU;
    }

    if (this.skyMat) {
      const su = this.skyMat.uniforms;
      su.uTime.value = this.t;
      su.uBass.value = this.bands.bass * react;
      su.uMid.value = this.bands.mid * react;
      su.uTreble.value = this.bands.treble * react;
      su.uRms.value = this.bands.rms * react;
      su.uBeatJump.value = kickU;
      su.uSnare.value = snareU;
      this.skyParticles.rotation.y += dt * (0.035 + this.bands.mid * 0.05 * react);
    }

    if (this.stageUniforms) {
      this.stageUniforms.uBass.value = this.bands.bass * react;
      this.stageUniforms.uRms.value = this.bands.rms * react;
      this.stageUniforms.uBeatJump.value = kickU;
      this.stageUniforms.uSnare.value = snareU;
    }

    if (this.polarLine) {
      const pArr = this.polarLine.geometry.attributes.position.array;
      const baseR = 7.42;
      for (let i = 0; i <= this.polarSegs; i++) {
        const idxNorm = (i % this.polarSegs) / this.polarSegs;
        const mirror = idxNorm <= 0.5 ? idxNorm * 2 : (1 - idxNorm) * 2;
        const binF = mirror * 47;
        const b0 = Math.floor(binF);
        const b1 = Math.min(47, b0 + 1);
        const frac = binF - b0;
        const rawVal = bins ? bins[b0] * (1 - frac) + bins[b1] * frac : 0;

        const cur = this.polarSmoothed[i];
        this.polarSmoothed[i] = cur + (rawVal - cur) * (rawVal > cur ? 0.85 : 0.13);
        const val = this.polarSmoothed[i] * react;

        const rad = baseR + val * 0.92;
        const ang = idxNorm * Math.PI * 2;
        pArr[i * 3] = Math.cos(ang) * rad;
        pArr[i * 3 + 1] = WAVE_Y + val * 0.32;
        pArr[i * 3 + 2] = Math.sin(ang) * rad;
      }
      this.polarLine.geometry.attributes.position.needsUpdate = true;
      this.polarMat.opacity = Math.min(0.92, 0.3 + this.bands.rms * 0.65 * react + kickU * 0.16);
    }

    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);

    const dom = this.renderer?.domElement;
    if (dom) {
      dom.removeEventListener('pointerdown', this.onPointerDown);
      dom.removeEventListener('wheel', this.onWheel);
    }
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerCancel);
    window.removeEventListener('resize', this.onResize);

    this.scene?.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    this.renderer?.dispose();
    if (dom?.parentNode) dom.parentNode.removeChild(dom);
  }
}
