// Audio Lab 3D — 4 Modelos Finales Intercambiables + Partículas con Salto al Ritmo + 24 Ondas 3D Concéntricas
//  - CHLADNI:   Esfera Cimática Chladni 3D (filigrana nodal geométrica antialiasada sobre obsidiana pulida + patrón roseta en el ojo)
//  - AUTÓMATA:  Matriz 3×3×3 de 27 cubos de estados (expansión al bombo e iluminación algorítmica en cascada)
//  - LISSAJOUS: Poliedro Cristalino Facetado (icosaedro geodésico oscuro con aristas luminosas en precesión 3D)
//  - MOIRÉ:     Esfera Cinética Op-Art Moiré (doble esfera contrarrotante con interferencia óptica real 360°)

import * as THREE from 'three';
import { getQuality } from './quality';

export const LAB_CAMERAS = {
  isometric: {
    id: 'isometric',
    label: '01 · Isométrica',
    radius: 10.5,
    theta: 0,
    phi: 1.05,
    fov: 42,
    target: [0, -0.06, 0],
  },
  zenith: {
    id: 'zenith',
    label: '02 · Cenital',
    radius: 12.8,
    theta: 0,
    phi: 0.14,
    fov: 45,
    target: [0, -0.22, 0],
  },
  low: {
    id: 'low',
    label: '03 · Rasante',
    radius: 9.8,
    theta: 0,
    phi: 1.32,
    fov: 40,
    target: [0, -0.02, 0],
  },
  orbital: {
    id: 'orbital',
    label: '04 · Orbital',
    radius: 10.0,
    theta: 0.72,
    phi: 1.12,
    fov: 43,
    target: [0, -0.04, 0],
  },
  dynamic: {
    id: 'dynamic',
    label: '05 · Dinámica',
    radius: 9.8,
    theta: 0.35,
    phi: 1.08,
    fov: 42,
    target: [0, -0.04, 0],
  },
};

// Planos cinematográficos que recorre suavemente el modo 05 · Dinámica
const DYNAMIC_SHOTS = [
  { radius: 9.2, phi: 1.26, fov: 40, spin: 0.16, targetY: -0.02 }, // Rasante heroico
  { radius: 10.6, phi: 0.88, fov: 43, spin: 0.22, targetY: -0.05 }, // Grúa ascendente
  { radius: 12.2, phi: 0.32, fov: 45, spin: -0.14, targetY: -0.18 }, // Cenital mandala
  { radius: 8.6, phi: 1.12, fov: 41, spin: 0.19, targetY: 0.02 }, // Acercamiento orbital
];

const MODE_LIST = ['chladni', 'automata', 'lissajous', 'interference'];

const MODE_VECTORS = {
  chladni: [1, 0, 0, 0],
  automata: [0, 1, 0, 0],
  lissajous: [0, 0, 1, 0],
  interference: [0, 0, 0, 1],
};

export const LAB_ATMOSPHERES = [
  {
    id: 'fluid',
    label: 'Fluido',
    short: 'Flu',
    desc: 'tinta líquida iridiscente y mármol cósmico',
    weights: [1, 0, 0, 0],
    fogHex: 0x06060b,
    fogDensity: 0.014,
    hemiSky: 0xd8e4ff,
    hemiGround: 0x090710,
    beamStrength: 0.42,
  },
  {
    id: 'aurora',
    label: 'Aurora',
    short: 'Aur',
    desc: 'cortinas boreales y bruma polar',
    weights: [0, 1, 0, 0],
    fogHex: 0x050b13,
    fogDensity: 0.017,
    hemiSky: 0xbde8ff,
    hemiGround: 0x08131d,
    beamStrength: 0.72,
  },
  {
    id: 'nebula',
    label: 'Nebulosa',
    short: 'Neb',
    desc: 'nubes cósmicas y polvo estelar',
    weights: [0, 0, 1, 0],
    fogHex: 0x080614,
    fogDensity: 0.016,
    hemiSky: 0xdec8ff,
    hemiGround: 0x11081d,
    beamStrength: 0.56,
  },
  {
    id: 'void',
    label: 'Obsidiana',
    short: 'Obs',
    desc: 'tinta oscura minimalista',
    weights: [0, 0, 0, 1],
    fogHex: 0x050609,
    fogDensity: 0.019,
    hemiSky: 0xdce6f5,
    hemiGround: 0x0a0c12,
    beamStrength: 0.22,
  },
];

const ATMO_BY_ID = Object.fromEntries(LAB_ATMOSPHERES.map((a) => [a.id, a]));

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
const RING_SEGMENTS = 192;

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

    // Respiración radial exclusiva de bombo y bajo (sin influencia de medios/agudos)
    float disp = uBass * 0.036 + uBeatJump * 0.038 + harmonic * (uBass * 0.022 + uBeatJump * 0.018);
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
    col += ivory * spec * 0.68;
    col = mix(col, mix(ivory, uAccent, 0.7), fresnel * (0.42 + uBass * 0.42 + uBeatJump * 0.32));

    // Filamentos nodales Chladni guiados solo por bombo y bajo
    float pGlow = primaryNode * (0.68 + uBass * 0.38 + uBeatJump * 0.42);
    float sGlow = secondaryNode * (0.28 + uBass * 0.32 + uBeatJump * 0.22);
    col = mix(col, mix(uAccent, ivory, clamp(0.42 + uBeatJump * 0.24, 0.0, 0.82)), clamp(pGlow, 0.0, 0.94));
    col += uAccent * sGlow * 0.58;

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

    float density = 14.5 + uBeatJump * 0.9;
    float coord = (vLocalDir.y * 0.92 - vLocalDir.x * 0.38) * density + uTime * 0.82;
    float fw = max(fwidth(coord), 0.002);
    float bar = smoothstep(0.54 - fw * 1.4, 0.54 + fw * 1.4, fract(coord));

    if (bar < 0.05) discard;

    vec3 ivory = vec3(0.98, 0.98, 0.96);
    vec3 col = mix(uAccent, ivory, clamp(0.28 + fresnel * 0.45 + uBeatJump * 0.25, 0.0, 0.9));
    float alpha = bar * (0.46 + fresnel * 0.42 + uBeatJump * 0.28);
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
    float nodal = 1.0 - smoothstep(0.0, 0.42 + uBass * 0.16, abs(pattern));
    vNodal = nodal;

    float edgeDamp = smoothstep(1.0, 0.7, r);
    float bounceShape = 0.45 + 0.55 * sin(aPhase * 1.7 + r * 4.4);
    float beatBounce = uBeatJump * (0.28 + nodal * 0.48) * bounceShape;
    float lift = pattern * (0.05 + uBass * 0.24) * sin(uTime * 2.4 + aPhase * 0.35);

    pos.xz *= 1.0 + uBeatJump * 0.04 * edgeDamp;
    pos.y += (lift + beatBounce + nodal * (0.03 + uBass * 0.08)) * edgeDamp;
    vJump = clamp(uBeatJump * 0.82 + uBass * 0.38, 0.0, 1.0);

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    gl_PointSize = (1.8 + nodal * 2.6 + uBeatJump * 2.1 + uBass * 1.0) * uPixelRatio * (9.5 / max(2.5, -mvPos.z));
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
      energy = clamp(uBeatJump * 0.78 + uBass * 0.6, 0.0, 1.0);
      float radialBoost = 1.0 + uBeatJump * 0.04;
      pos.x *= radialBoost;
      pos.z *= radialBoost;
    } else if (aBand < 1.5) {
      jump = uMid * (0.58 + aSeed * 0.5) * (0.55 + 0.45 * sin(uTime * 3.0 + aSeed * 12.0))
           + uSnare * (0.42 + aSeed * 0.34);
      energy = clamp(uMid * 0.85 + uSnare * 0.65, 0.0, 1.0);
    } else {
      jump = uTreble * (0.48 + aSeed * 0.5) * (0.5 + 0.5 * cos(uTime * 5.2 + aSeed * 18.0));
      energy = clamp(uTreble * 1.05, 0.0, 1.0);
    }

    pos.y += jump + drift * 0.13;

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
    float coreGlow = exp(-r * r * 5.8) * (0.24 + uBass * 0.45 + uBeatJump * 0.5);
    float dish = smoothstep(1.0, 0.34, r) * 0.15;
    vec3 col = mix(vec3(0.05, 0.065, 0.10), uAccent, clamp(coreGlow * 1.55, 0.0, 1.0));
    float alpha = smoothstep(1.0, 0.72, r) * (dish + coreGlow * 0.72);
    gl_FragColor = vec4(col, alpha);
  }
`;

// ─── SHADER 6: Cúpula Atmosférica 360° (Fluido Iridiscente · Aurora · Nebulosa · Obsidiana) ───
const ATMO_DOME_VERTEX = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ATMO_DOME_FRAGMENT = /* glsl */ `
  uniform vec3 uAccent;
  uniform vec4 uAtmoWeights; // x: fluid, y: aurora, z: nebula, w: void
  uniform float uTime;
  uniform float uBass;
  uniform float uMid;
  uniform float uTreble;
  uniform float uBeatJump;
  uniform float uSnare;

  varying vec3 vDir;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = rot * p * 2.03 + vec2(17.3, 9.2);
      a *= 0.5;
    }
    return v;
  }

  // Polvo mineral / estrellas circulares nítidas (sin bloques cuadrados)
  float starLayer(vec2 p, float scale, float threshold, float t) {
    vec2 g = p * scale;
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    float rnd = hash21(id);
    if (rnd < threshold) return 0.0;
    vec2 jitter = vec2(hash21(id + 13.7), hash21(id + 47.3)) - 0.5;
    float dist = length(f - jitter * 0.55);
    float tw = 0.5 + 0.5 * sin(t * (1.5 + rnd * 3.2) + rnd * 62.8);
    return smoothstep(0.18, 0.02, dist) * tw;
  }

  void main() {
    vec3 d = normalize(vDir);
    float y = d.y;
    float az = atan(d.z, d.x);
    float skyMask = smoothstep(-0.18, 0.22, y);

    // Coordenadas esféricas 100% sin costuras para arte fluido acrílico / mármol líquido
    vec2 fp = vec2(d.x * 2.15 + d.z * 0.85, d.y * 2.35 - d.z * 0.95);
    float tf = uTime * 0.048;
    vec2 q = vec2(
      fbm(fp + vec2(0.0, tf)),
      fbm(fp + vec2(5.2, 1.3) - vec2(tf * 0.72, 0.0))
    );
    vec2 r = vec2(
      fbm(fp + 4.1 * q + vec2(1.7, 9.2) + vec2(tf * 0.85, -tf * 0.42)),
      fbm(fp + 4.1 * q + vec2(8.3, 2.8) + vec2(-tf * 0.48, tf * 0.68))
    );
    float warp = fbm(fp + 3.4 * r);
    float curl = fbm(fp * 2.6 + 4.8 * r - q * 1.9);

    // Polvo mineral cósmico circular fino (como destellos atrapados en tinta negra)
    float mineralDust = starLayer(fp, 22.0, 0.93, uTime) * 0.7
                      + starLayer(fp + 7.1, 46.0, 0.95, uTime * 1.3) * 0.55;
    float star = starLayer(vec2(az * 2.2, y * 4.4), 9.0, 0.92, uTime) * smoothstep(0.0, 0.28, y);

    // ── 0. FLUIDO IRIDISCENTE: tinta obsidiana + ríos acrílicos nítidos violeta / hielo / perla ──
    vec3 inkBase = vec3(0.015, 0.016, 0.022);

    // Campo de marmoleado con bordes nítidos tipo pintura acrílica vertida (acrylic pour)
    float field = warp * 0.72 + curl * 0.44 - 0.12;
    // Bahías de tinta negra recortando con fuerza el río luminoso
    float inkIsland = smoothstep(0.41, 0.51, field);
    // Vetas en capas (efecto marbling: filamentos oscuros y plateados entrelazados)
    float marbleBands = 0.5 + 0.5 * sin(warp * 15.0 + curl * 7.5 + r.x * 4.5);
    float crispVeins = smoothstep(0.74, 0.93, marbleBands) * smoothstep(0.24, 0.50, field);
    float darkTendrils = smoothstep(0.70, 0.87, sin(curl * 14.0 - warp * 9.0) * 0.5 + 0.5) * inkIsland;
    float riverMask = clamp(inkIsland * (1.0 - darkTendrils * 0.72), 0.0, 1.0);
    float pearlHighlight = smoothstep(0.56, 0.77, field + r.y * 0.14) * riverMask;
    float edgeGlow = smoothstep(0.33, 0.45, field) * (1.0 - smoothstep(0.48, 0.62, field));

    // Paleta iridiscente pura (como la referencia): violeta eléctrico → azul hielo → perla
    vec3 iridViolet = vec3(0.80, 0.36, 1.00);
    vec3 iridIce = vec3(0.44, 0.78, 1.00);
    vec3 iridPearl = vec3(0.96, 0.97, 1.00);
    float iridPhase = clamp(r.x * 0.95 + q.y * 0.42 - 0.12, 0.0, 1.0);
    vec3 marbleCol = mix(iridViolet, iridIce, smoothstep(0.15, 0.72, iridPhase));
    marbleCol = mix(marbleCol, iridPearl, clamp(pearlHighlight * 0.85, 0.0, 0.94));

    float fEnergy = 0.76 + uBass * 0.28 + uMid * 0.22 + uBeatJump * 0.26;
    vec3 fluidCol = inkBase
      + marbleCol * riverMask * 0.68 * fEnergy
      + mix(iridPearl, iridIce, 0.32) * crispVeins * (0.50 + uTreble * 0.42)
      + mix(iridViolet, uAccent, 0.20) * edgeGlow * (0.36 + uMid * 0.28)
      + mix(vec3(0.88, 0.92, 1.0), iridViolet, 0.3) * mineralDust * (0.44 + uTreble * 0.55);

    // ── 1. AURORA BOREAL: cortinas ondulantes en verde/cian/acento ──
    vec3 auroraBg = mix(vec3(0.018, 0.032, 0.058), vec3(0.035, 0.088, 0.125), smoothstep(0.65, -0.08, y));
    float fold1 = sin(az * 3.0 + uTime * 0.22 + q.x * 3.2);
    float fold2 = sin(az * 5.0 - uTime * 0.18 + r.y * 2.8);
    float curtain1 = exp(-pow((y - (0.28 + fold1 * 0.09)) * 7.0, 2.0));
    float curtain2 = exp(-pow((y - (0.44 + fold2 * 0.11)) * 6.0, 2.0));
    float rays = 0.55 + 0.45 * curl;
    vec3 auroraTeal = mix(vec3(0.10, 0.84, 0.72), uAccent, 0.46);
    vec3 auroraViolet = vec3(0.38, 0.24, 0.82);
    float aEnergy = 0.72 + uMid * 0.42 + uTreble * 0.35 + uBeatJump * 0.25;
    vec3 auroraCol = auroraBg
      + auroraTeal * curtain1 * rays * 0.38 * aEnergy
      + mix(auroraViolet, uAccent, 0.35) * curtain2 * rays * 0.28 * aEnergy
      + vec3(0.82, 0.94, 1.0) * star * 0.65;

    // ── 2. NEBULOSA CÓSMICA: nubes profundas + resplandor estelar ──
    vec3 nebBg = mix(vec3(0.024, 0.018, 0.052), vec3(0.068, 0.036, 0.125), smoothstep(0.75, -0.05, y));
    float dustBand = exp(-pow((y - 0.22 - sin(az * 2.0) * 0.16) * 3.4, 2.0));
    vec3 nebRose = mix(vec3(0.62, 0.22, 0.84), uAccent, 0.25);
    vec3 nebCyan = vec3(0.22, 0.52, 0.92);
    float nEnergy = 0.78 + uBass * 0.38 + uBeatJump * 0.34 + uMid * 0.2;
    vec3 nebulaCol = nebBg
      + nebRose * smoothstep(0.32, 0.82, warp) * (0.34 + dustBand * 0.28) * nEnergy
      + nebCyan * smoothstep(0.38, 0.85, q.x) * 0.24 * skyMask * (0.85 + uTreble * 0.45)
      + mix(vec3(1.0), uAccent, 0.22) * (star * 0.95 + mineralDust * 0.3);

    // ── 3. OBSIDIANA: tinta oscura minimalista con filamentos plateados muy sutiles ──
    vec3 voidCol = mix(vec3(0.024, 0.027, 0.040), vec3(0.012, 0.014, 0.021), smoothstep(-0.05, 0.6, y))
      + mix(vec3(0.82, 0.86, 0.96), uAccent, 0.35) * crispVeins * (0.14 + uBass * 0.14 + uBeatJump * 0.1)
      + vec3(0.85, 0.9, 1.0) * (star * 0.45 + mineralDust * 0.2);

    vec3 col = fluidCol * uAtmoWeights.x
             + auroraCol * uAtmoWeights.y
             + nebulaCol * uAtmoWeights.z
             + voidCol * uAtmoWeights.w;

    // Suelo oscuro suave para enmarcar las ondas 3D con máximo contraste
    float groundFade = smoothstep(-0.46, -0.06, y);
    col = mix(vec3(0.014, 0.016, 0.023), col, groundFade);

    gl_FragColor = vec4(col, 1.0);
  }
`;

// ─── SHADER 7: Haces Volumétricos Atmosféricos ───
const ATMO_BEAM_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const ATMO_BEAM_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uIntensity;
  uniform float uSeed;

  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    vec3 N = normalize(vNormalView);
    vec3 V = normalize(vViewPos);
    float edgeSoft = pow(abs(dot(N, V)), 1.9);
    float vertical = smoothstep(0.0, 0.32, vUv.y) * smoothstep(1.0, 0.14, vUv.y);
    float shimmer = 0.72 + 0.28 * sin(vUv.x * 18.84 + uTime * 0.55 + uSeed * 6.28);
    float alpha = edgeSoft * vertical * shimmer * uIntensity * 0.14;
    if (alpha < 0.002) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

// ─── SHADER 8: Bokeh / Luciérnagas Ambientales (movimiento orgánico continuo) ───
const ATMO_MOTE_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uRms;
  attribute float aSeed;
  attribute float aSpeed;
  varying float vTwinkle;
  varying float vSeed;

  void main() {
    vec3 pos = position;
    float t = uTime * aSpeed + aSeed * 6.2831;
    pos.x += sin(t * 0.65) * 0.55;
    pos.z += cos(t * 0.58) * 0.55;
    pos.y = mod(pos.y + uTime * (0.14 + aSeed * 0.16) + 0.8, 6.8) - 0.8;

    vTwinkle = 0.45 + 0.55 * sin(uTime * (1.2 + aSeed * 2.4) + aSeed * 24.0);
    vSeed = aSeed;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    float sz = mix(3.2, 8.8, aSeed) * (1.0 + uRms * 0.35);
    gl_PointSize = sz * uPixelRatio * (10.0 / max(3.5, -mvPos.z));
  }
`;

const ATMO_MOTE_FRAGMENT = /* glsl */ `
  uniform vec3 uAccent;
  uniform vec3 uTint;
  varying float vTwinkle;
  varying float vSeed;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;
    float bokeh = smoothstep(0.5, 0.04, d);
    vec3 col = mix(uTint, uAccent, step(0.45, vSeed) * 0.72);
    float alpha = pow(bokeh, 1.65) * vTwinkle * 0.38;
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
    atmosphere = 'fluid',
    onCoreClick,
  }) {
    this.container = container;
    this.reducedMotion = reducedMotion;
    this.onCoreClick = onCoreClick;

    this.width = container.clientWidth || window.innerWidth;
    this.height = container.clientHeight || window.innerHeight;
    this.q = getQuality();
    this.disposed = false;
    this.contextLost = false;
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

    const initAtmo = ATMO_BY_ID[atmosphere] || LAB_ATMOSPHERES[0];
    this.atmosphereId = initAtmo.id;
    this.atmoWeights = new THREE.Vector4(...initAtmo.weights);
    this.atmoWeightsTarget = new THREE.Vector4(...initAtmo.weights);
    this.atmoFogTarget = new THREE.Color(initAtmo.fogHex);
    this.atmoHemiSkyTarget = new THREE.Color(initAtmo.hemiSky);
    this.atmoHemiGroundTarget = new THREE.Color(initAtmo.hemiGround);
    this.atmoFogDensityTarget = initAtmo.fogDensity;
    this.atmoBeamTarget = initAtmo.beamStrength;
    this.atmoBeamCurrent = initAtmo.beamStrength;
    this.tmpBeamColor = new THREE.Color();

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
    this.lastPulseMs = { kick: 0, snare: 0, hat: 0 };
    this.ivoryColor = new THREE.Color('#fbfbf8');

    this.pulses = [];
    this.scheduledPulses = [];
    this.getAudioClock = null;
    this.smoothedWave = new Float32Array(RING_SEGMENTS);
    this.ringLevels = new Float32Array(RING_COUNT);
    this.bassLayerLevels = new Float32Array(3);
    this.polarSegs = 192;
    this.polarSmoothed = new Float32Array(this.polarSegs + 1);
    this.bands = { subBass: 0, bass: 0, lowMid: 0, mid: 0, highMid: 0, treble: 0, rms: 0, centroid: 0.35 };

    // Estado de coreografía viva de cámara (siempre cede paso al arrastre manual)
    this.camMotionT = 0;
    this.camAnchor = {
      radius: initialCam.radius,
      theta: initialCam.theta,
      phi: initialCam.phi,
    };
    this.userOrbitPause = 0;
    this.dynamicShotIdx = 0;
    this.dynamicShotTimer = 0;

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
      const baseDens = this.atmoFogDensityTarget || 0.018;
      this.scene.fog.density = Math.max(0.008, baseDens - t * 0.005);
    }
  }

  initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = this.atmoFogTarget.clone();
    this.scene.fog = new THREE.FogExp2(this.atmoFogTarget.getHex(), this.atmoFogDensityTarget);
    this.updateResponsiveMetrics();

    this.camera = new THREE.PerspectiveCamera(
      this.fovDesired + this.portraitFovBoost,
      this.width / Math.max(1, this.height),
      0.1,
      120
    );
    this.applySphericalCamera(true);

    this.renderer = new THREE.WebGLRenderer({
      antialias: this.q.antialias,
      powerPreference: 'high-performance',
    });
    const dpr = this.q.dpr;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.width, this.height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.container.appendChild(this.renderer.domElement);

    this.onContextLost = (e) => {
      if (this.disposed) return;
      e.preventDefault();
      this.contextLost = true;
    };
    this.onContextRestored = () => {
      if (this.disposed) return;
      this.contextLost = false;
      this.lastTime = performance.now();
      this.resize();
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored, false);

    this.buildLights();
    this.buildAtmosphereDome();
    this.buildAtmosphereBeams();
    this.buildAtmosphereMotes(dpr);
    this.buildStageHalo();
    this.buildInnerChladniEye(dpr);
    this.buildConcentricWaves();
    this.buildPolarSpectrumRing();
    this.buildJumpingSkyParticles(dpr);
    this.buildFinalModels();
  }

  buildAtmosphereDome() {
    const geo = new THREE.SphereGeometry(48, 36, 22);
    this.atmoDomeMat = new THREE.ShaderMaterial({
      uniforms: {
        uAccent: { value: this.accentColor.clone() },
        uAtmoWeights: { value: this.atmoWeights },
        uTime: { value: 0 },
        uBass: { value: 0 },
        uMid: { value: 0 },
        uTreble: { value: 0 },
        uBeatJump: { value: 0 },
        uSnare: { value: 0 },
      },
      vertexShader: ATMO_DOME_VERTEX,
      fragmentShader: ATMO_DOME_FRAGMENT,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.atmoDome = new THREE.Mesh(geo, this.atmoDomeMat);
    this.atmoDome.renderOrder = -10;
    this.scene.add(this.atmoDome);
  }

  buildAtmosphereBeams() {
    this.atmoBeams = [];
    const configs = [
      { x: 0, y: 4.8, z: -4.2, rotZ: 0, rotX: 0.16, rTop: 1.0, rBot: 4.2, h: 13.5, seed: 0.1 },
      { x: -3.9, y: 4.6, z: -5.4, rotZ: 0.28, rotX: 0.14, rTop: 0.85, rBot: 3.4, h: 13.0, seed: 0.48 },
      { x: 3.9, y: 4.6, z: -5.4, rotZ: -0.28, rotX: 0.14, rTop: 0.85, rBot: 3.4, h: 13.0, seed: 0.82 },
    ];
    configs.forEach((cfg) => {
      const geo = new THREE.CylinderGeometry(cfg.rTop, cfg.rBot, cfg.h, 24, 1, true);
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: this.accentColor.clone() },
          uTime: { value: 0 },
          uIntensity: { value: this.atmoBeamCurrent },
          uSeed: { value: cfg.seed },
        },
        vertexShader: ATMO_BEAM_VERTEX,
        fragmentShader: ATMO_BEAM_FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        fog: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(cfg.x, cfg.y, cfg.z);
      mesh.rotation.set(cfg.rotX, 0, cfg.rotZ);
      this.scene.add(mesh);
      this.atmoBeams.push({ mesh, mat, baseRotZ: cfg.rotZ, seed: cfg.seed });
    });
  }

  buildAtmosphereMotes(dpr) {
    const count = this.q.mobile ? 48 : 96;
    const pos = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    const speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 3.4 + Math.random() * 10.5;
      pos[i * 3] = Math.cos(ang) * rad;
      pos[i * 3 + 1] = -0.6 + Math.random() * 6.4;
      pos[i * 3 + 2] = Math.sin(ang) * rad;
      seeds[i] = Math.random();
      speeds[i] = 0.28 + Math.random() * 0.52;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    this.atmoMoteMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: dpr },
        uRms: { value: 0 },
        uAccent: { value: this.accentColor.clone() },
        uTint: { value: this.atmoHemiSkyTarget.clone() },
      },
      vertexShader: ATMO_MOTE_VERTEX,
      fragmentShader: ATMO_MOTE_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.atmoMotes = new THREE.Points(geo, this.atmoMoteMat);
    this.scene.add(this.atmoMotes);
  }

  buildLights() {
    this.ambient = new THREE.HemisphereLight(
      this.atmoHemiSkyTarget.getHex(),
      this.atmoHemiGroundTarget.getHex(),
      0.95
    );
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
    const count = this.q.mobile ? 1200 : 2200;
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
    this.trebleBaseColor = new THREE.Color('#9ad4fa');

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
          ? 0.52 - bandLocal * 0.1
          : band === 'mid'
            ? 0.54 - bandLocal * 0.1
            : 0.45 - bandLocal * 0.1;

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
    const count = this.q.mobile ? 140 : 260;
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
    // Capas concéntricas de graves para el Autómata: 0 = núcleo sub-grave, 1 = caras (bombo), 2 = bordes/vértices (bajo)
    this.automataCubes.forEach((cube) => {
      cube.bassLayer = cube.dist < 0.5 ? 0 : cube.dist < 1.1 ? 1 : 2;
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
          this.camAnchor.radius = this.sphDesired.radius;
        }
        this.camMotionT = 0;
        this.userOrbitPause = 3.2;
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
      this.camAnchor.theta = this.sphDesired.theta;
      this.camAnchor.phi = this.sphDesired.phi;
      this.camMotionT = 0;
      this.userOrbitPause = 3.2;
      this.dragStart.x = e.clientX;
      this.dragStart.y = e.clientY;
    };

    this.onPointerUp = (e) => {
      const wasTracked = this.activePointers.has(e.pointerId);
      this.activePointers.delete(e.pointerId);

      // Un clic simple ya no dispara pulsos: la figura solo reacciona al audio
      void wasTracked;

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
      this.camAnchor.radius = this.sphDesired.radius;
      this.camMotionT = 0;
      this.userOrbitPause = 2.6;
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
    if (this.atmoDomeMat) this.atmoDomeMat.uniforms.uAccent.value.copy(this.accentColor);
    if (this.atmoMoteMat) this.atmoMoteMat.uniforms.uAccent.value.copy(this.accentColor);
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
    this.camAnchor.radius = cam.radius;
    this.camAnchor.theta = cam.theta;
    this.camAnchor.phi = cam.phi;
    this.userOrbitPause = 0;
    this.camMotionT = 0;
    this.dynamicShotIdx = 0;
    this.dynamicShotTimer = 0;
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

  setAtmosphere(atmoId) {
    const preset = ATMO_BY_ID[atmoId];
    if (!preset) return;
    this.atmosphereId = preset.id;
    this.atmoWeightsTarget.set(...preset.weights);
    this.atmoFogTarget.setHex(preset.fogHex);
    this.atmoHemiSkyTarget.setHex(preset.hemiSky);
    this.atmoHemiGroundTarget.setHex(preset.hemiGround);
    this.atmoFogDensityTarget = preset.fogDensity;
    this.atmoBeamTarget = preset.beamStrength;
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

  setAudioClockGetter(fn) {
    this.getAudioClock = fn;
  }

  // Programa un pulso visual sincronizado al reloj de hardware de Web Audio (latencia cero)
  schedulePulse(audioTime, strength = 0.85, modePair = null, origin = [0, 0], kind = 'kick', onFire = null) {
    this.scheduledPulses.push({ audioTime, strength, modePair, origin, kind, onFire });
    if (this.scheduledPulses.length > 96) this.scheduledPulses.shift();
  }

  clearScheduledPulses() {
    this.scheduledPulses.length = 0;
  }

  flushScheduledPulses() {
    if (!this.scheduledPulses.length || !this.getAudioClock) return;
    const clock = this.getAudioClock();
    if (!clock || !Number.isFinite(clock.now)) return;
    // Compensa outputLatency real (acotado a 60 ms para evitar drivers ruidosos) y adelanta ~8 ms de vsync
    const outLat = Math.min(0.06, Math.max(0, Number(clock.outputLatency) || 0));
    const triggerHorizon = clock.now - outLat + 0.008;
    for (let i = this.scheduledPulses.length - 1; i >= 0; i--) {
      const ev = this.scheduledPulses[i];
      if (ev.audioTime <= triggerHorizon) {
        this.scheduledPulses.splice(i, 1);
        if (ev.kind) {
          this.triggerPulse(ev.strength, ev.modePair, ev.origin, ev.kind, true);
        }
        ev.onFire?.();
      }
    }
  }

  triggerPulse(strength = 0.85, modePair = null, origin = [0, 0], kind = 'kick', force = false) {
    const now = performance.now();
    const minGap = kind === 'hat' ? 55 : kind === 'snare' ? 85 : 105;
    if (!force && now - (this.lastPulseMs[kind] || 0) < minGap) return;
    this.lastPulseMs[kind] = now;

    const amp = Math.min(0.95, Math.max(0.24, strength));
    // Cada tipo de golpe nace y vive exclusivamente dentro de su propia zona de ondas
    const zoneStart = kind === 'hat' ? 5.45 : kind === 'snare' ? 3.52 : 1.62;
    const zoneMaxR = kind === 'hat' ? 7.55 : kind === 'snare' ? 5.54 : 3.65;
    const customDist = Array.isArray(origin) ? Math.hypot(origin[0], origin[1]) : 0;
    const startR = kind === 'kick' && customDist > 0.2 ? Math.min(6.0, customDist) : zoneStart;

    this.pulses.push({
      radius: startR,
      maxRadius: kind === 'kick' && startR > 3.65 ? 7.8 : zoneMaxR,
      strength: amp,
      speed: kind === 'hat' ? 5.1 : kind === 'snare' ? 4.8 : 4.4,
      kind,
    });
    if (this.pulses.length > 12) this.pulses.shift();

    if (kind === 'hat') {
      // Solo afecta ondas externas de agudos (nunca la figura central)
      this.hatSpark = Math.min(0.95, Math.max(this.hatSpark, amp * 0.85));
    } else if (kind === 'snare') {
      // Solo afecta ondas intermedias de medios/tambor (nunca la figura central)
      this.snarePunch = Math.min(0.92, Math.max(this.snarePunch, amp * 0.78));
    } else {
      // Solo bombo / bajo impulsa la figura central, las ondas internas y un micro-empuje sutil de cámara
      this.beatJump = Math.min(0.75, Math.max(this.beatJump, amp * 0.62));
      this.beatVel = Math.min(2.6, Math.max(this.beatVel, amp * 1.5));
      this.torqueVel = Math.min(1.5, this.torqueVel + amp * 0.45);
      this.camPunch = Math.min(0.28, Math.max(this.camPunch, amp * 0.16));
    }

    if (Array.isArray(modePair) && modePair.length === 2) {
      this.setChladniMode(modePair[0], modePair[1]);
    }
  }

  updateCameraChoreography(dt, react) {
    if (this.reducedMotion || this.dragging) return;
    if (this.userOrbitPause > 0) {
      this.userOrbitPause = Math.max(0, this.userOrbitPause - dt);
      return;
    }

    this.camMotionT += dt;
    const mt = this.camMotionT;
    const musicFlow = 1 + this.bands.mid * 0.35 * react + this.bands.bass * 0.25 * react;
    const cineBoost = this.cineMode ? 1.35 : 1.0;

    if (this.cameraMode === 'isometric') {
      // Rotación suave + vaivén orgánico en elevación y respiración de zoom (sin saltos al retomar)
      this.camAnchor.theta += dt * 0.095 * musicFlow * cineBoost;
      this.sphDesired.theta = this.camAnchor.theta;
      this.sphDesired.phi = THREE.MathUtils.clamp(
        this.camAnchor.phi + Math.sin(mt * 0.42) * 0.065 + Math.sin(mt * 0.21) * 0.03,
        0.35,
        1.38
      );
      this.sphDesired.radius = THREE.MathUtils.clamp(
        this.camAnchor.radius + Math.sin(mt * 0.31) * 0.36,
        6.8,
        14.8
      );
    } else if (this.cameraMode === 'zenith') {
      // Giro hipnótico tipo caleidoscopio desde arriba con leve respiración de altura
      this.camAnchor.theta += dt * 0.15 * musicFlow * cineBoost;
      this.sphDesired.theta = this.camAnchor.theta;
      this.sphDesired.phi = THREE.MathUtils.clamp(this.camAnchor.phi + Math.sin(mt * 0.35) * 0.04, 0.12, 0.45);
      this.sphDesired.radius = THREE.MathUtils.clamp(
        this.camAnchor.radius + Math.sin(mt * 0.28) * 0.45,
        8.5,
        15.0
      );
    } else if (this.cameraMode === 'low') {
      // Barrido rasante estilo Steadicam sobre el horizonte de ondas
      this.sphDesired.theta = this.camAnchor.theta + Math.sin(mt * 0.26) * 0.68;
      this.sphDesired.phi = THREE.MathUtils.clamp(
        this.camAnchor.phi + Math.sin(mt * 0.52) * 0.048,
        1.14,
        1.42
      );
      this.sphDesired.radius = THREE.MathUtils.clamp(
        this.camAnchor.radius + Math.sin(mt * 0.34) * 0.38,
        7.4,
        13.2
      );
    } else if (this.cameraMode === 'orbital') {
      // Órbita 360° continua con grúa vertical sinusoidal anclada al ángulo actual
      this.camAnchor.theta += dt * 0.23 * musicFlow * cineBoost;
      this.sphDesired.theta = this.camAnchor.theta;
      this.sphDesired.phi = THREE.MathUtils.clamp(
        this.camAnchor.phi + Math.sin(mt * 0.28) * 0.24,
        0.52,
        1.34
      );
      this.sphDesired.radius = THREE.MathUtils.clamp(
        this.camAnchor.radius + Math.sin(mt * 0.24) * 0.68,
        7.6,
        13.8
      );
    } else if (this.cameraMode === 'dynamic') {
      // Director cinematográfico autónomo: alterna planos fluidos cada ~7.5 s
      this.dynamicShotTimer += dt * (0.9 + this.bands.rms * 0.35 * react);
      if (this.dynamicShotTimer >= 7.5) {
        this.dynamicShotTimer = 0;
        this.dynamicShotIdx = (this.dynamicShotIdx + 1) % DYNAMIC_SHOTS.length;
      }
      const shot = DYNAMIC_SHOTS[this.dynamicShotIdx];
      this.camAnchor.theta += dt * shot.spin * musicFlow * cineBoost;
      this.sphDesired.theta = this.camAnchor.theta;
      const blend = Math.min(1, dt * 1.15);
      this.sphDesired.phi += (shot.phi + Math.sin(mt * 0.45) * 0.04 - this.sphDesired.phi) * blend;
      this.sphDesired.radius += (shot.radius + Math.sin(mt * 0.38) * 0.3 - this.sphDesired.radius) * blend;
      this.fovDesired += (shot.fov - this.fovDesired) * blend;
      this.camDesiredTarget.y += (shot.targetY - this.camDesiredTarget.y) * blend;
    }
  }

  applySphericalCamera(immediate = false) {
    const k = immediate ? 1 : 0.075;
    this.sph.radius += (this.sphDesired.radius - this.sph.radius) * k;
    this.sph.theta += (this.sphDesired.theta - this.sph.theta) * k;
    this.sph.phi += (this.sphDesired.phi - this.sph.phi) * k;
    this.camTarget.lerp(this.camDesiredTarget, k);

    const targetFov = this.fovDesired + this.portraitFovBoost;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * k;
      this.camera.updateProjectionMatrix();
    }

    const r = Math.max(5.8, (this.sph.radius - this.camPunch * this.reactivity) * this.portraitRadiusScale);
    const sinPhi = Math.sin(this.sph.phi);
    // Compensa el dock inferior cuando no está en Modo Cine para que figura + ondas queden centradas en el espacio libre
    const dockShiftY = this.cineMode ? 0 : -0.16;
    const shiftY = (this.cineMode ? 0 : this.portraitShiftY) + dockShiftY;
    const ty = this.camTarget.y + shiftY;
    this.camera.position.set(
      this.camTarget.x + r * sinPhi * Math.sin(this.sph.theta),
      ty + r * Math.cos(this.sph.phi),
      this.camTarget.z + r * sinPhi * Math.cos(this.sph.theta)
    );
    this.camera.lookAt(this.camTarget.x, ty, this.camTarget.z);
  }

  updateConcentricWaves(tel, dt) {
    const { subBass, bass, mid, treble } = this.bands;
    const bands24 = tel?.bands24;
    const react = this.reactivity;

    const wC = this.modeWeights.x;
    const wA = this.modeWeights.y;
    const wL = this.modeWeights.z;
    const wI = this.modeWeights.w;

    for (let p = this.pulses.length - 1; p >= 0; p--) {
      const pulse = this.pulses[p];
      pulse.radius += dt * (pulse.speed || 4.4);
      const decayBase = pulse.kind === 'hat' ? 0.52 : pulse.kind === 'snare' ? 0.56 : 0.48;
      pulse.strength *= Math.pow(decayBase, dt);
      if (pulse.radius > (pulse.maxRadius || 7.9) || pulse.strength < 0.025) this.pulses.splice(p, 1);
    }

    const nHarm = Math.max(2, Math.min(6, Math.round(this.currentN)));

    for (let r = 0; r < this.rings.length; r++) {
      const ring = this.rings[r];
      const pos = ring.positions;
      const radBase = ring.radius;
      const radialNorm = (radBase - 1.72) / 5.53;

      // Energía independiente 1:1 para cada zona:
      // anillos 0-7 = graves/bombo | anillos 8-15 = medios/voces/tambor | anillos 16-23 = agudos/hi-hats
      const rawBand = bands24
        ? bands24[r]
        : ring.band === 'bass'
          ? bass
          : ring.band === 'mid'
            ? mid
            : treble;
      const prevL = this.ringLevels[r];
      const ringE = rawBand > prevL ? rawBand : prevL + (rawBand - prevL) * 0.14;
      this.ringLevels[r] = ringE;

      const bandEnergy = Math.min(1.0, ringE * react);
      const zoneEnergy = ring.band === 'bass' ? bass : ring.band === 'mid' ? mid : treble;

      // Envolvente senoidal suave dentro de cada zona de 8 anillos para que no haya cortes bruscos
      const edgeTaper = ring.index === 0 ? 0.95 : 0.7 + 0.3 * Math.sin(ring.bandLocal * Math.PI);

      // Cada zona solo recibe los pulsos de su propia familia sonora (cresta + valle suave de gota de agua)
      let zonePulseCrest = 0;
      let zonePulseGlow = 0;
      for (let p = 0; p < this.pulses.length; p++) {
        const pulse = this.pulses[p];
        const matchesZone =
          (ring.band === 'bass' && pulse.kind === 'kick') ||
          (ring.band === 'mid' && pulse.kind === 'snare') ||
          (ring.band === 'treble' && pulse.kind === 'hat');
        if (!matchesZone) continue;
        const d = ring.radius - pulse.radius;
        const env = Math.exp(-(d * d) * 1.9) * pulse.strength;
        zonePulseGlow += env;
        zonePulseCrest += env * (0.68 + 0.32 * Math.cos(d * 2.7));
      }
      const pulseAmp = zonePulseCrest * react;
      const pulseGlow = zonePulseGlow * react;

      const opBoost =
        ring.band === 'bass'
          ? bandEnergy * 0.4 + pulseGlow * 0.28
          : ring.band === 'mid'
            ? bandEnergy * 0.48 + pulseGlow * 0.34
            : bandEnergy * 0.54 + pulseGlow * 0.38;
      ring.mat.opacity = Math.min(0.98, ring.baseOpacity + opBoost);

      // Color reactivo independiente por zona con iluminación clara al sonar su frecuencia
      if (ring.band === 'bass') {
        ring.mat.color
          .copy(this.bassBaseColor)
          .lerp(this.accentColor, Math.min(0.58, bandEnergy * 0.44 + zonePulseGlow * 0.4));
      } else if (ring.band === 'mid') {
        ring.mat.color
          .copy(this.accentColor)
          .lerp(this.ivoryColor, Math.min(0.54, bandEnergy * 0.38 + zonePulseGlow * 0.44));
      } else {
        ring.mat.color
          .copy(this.trebleBaseColor)
          .lerp(this.accentColor, Math.min(0.58, bandEnergy * 0.48 + zonePulseGlow * 0.4))
          .lerp(this.ivoryColor, Math.min(0.46, bandEnergy * 0.24 + this.hatSpark * 0.38));
      }

      // Respiración radial 100% uniforme en los 360° (mantiene círculos concéntricos perfectos sin deformar ni cruzar anillos)
      const rr = radBase * (1 + (bandEnergy * 0.009 + pulseGlow * 0.012) * edgeTaper);

      // Onda circular base + reposo limpio para que cada zona destaque apenas entra su frecuencia
      const idleRipple = Math.sin(radBase * 1.45 - this.t * 0.95) * 0.014;
      const modeDrive = (0.016 + (zoneEnergy * 0.15 + bandEnergy * 0.14) * react) * edgeTaper;
      const chladniEnv = Math.sin(radialNorm * Math.PI * 2.5 - this.t * 1.05);
      const autoEnv = Math.sin(radBase * 1.6 - this.t * 2.2);

      for (let s = 0; s < RING_SEGMENTS; s++) {
        const ang = ring.angles[s];
        const ca = ring.cosA[s];
        const sa = ring.sinA[s];

        // Modulación armónica suave y periódica (cero recortes cuadrados, cero costuras en 0/2π)
        const mChladni = Math.cos(ang * nHarm - this.t * 0.55) * chladniEnv;
        const mAuto = autoEnv * (0.78 + 0.22 * Math.cos(ang * 4.0));
        const mLiss = Math.sin(ang * 2.0 + this.t * 1.15 + radialNorm * 2.2);
        const mMoire = Math.cos(ang * 3.0 - this.t * 0.95 + radBase * 0.8);
        const modeY = (wC * mChladni + wA * mAuto + wL * mLiss + wI * mMoire) * modeDrive;

        let bandY = 0;
        if (ring.band === 'bass') {
          // ZONA 1 (Interna, anillos 0-7): ondas circulares suaves exclusivas de bombo y bajo
          const radialWave = Math.cos((radBase - 1.72) * 2.2 - this.t * 3.0);
          const gentleHarm = Math.cos(ang * 2.0 - this.t * 0.95 + ring.index * 0.22);
          const drive = (bandEnergy * 0.34 + subBass * 0.15 * react) * edgeTaper;
          bandY = (radialWave * 0.68 + gentleHarm * 0.32) * drive + pulseAmp * 0.32 * edgeTaper;
        } else if (ring.band === 'mid') {
          // ZONA 2 (Intermedia, anillos 8-15): ondulación armónica expresiva para voces, guitarras y tambor
          const radialWave = Math.sin((radBase - 3.55) * 2.8 - this.t * 3.8);
          const harmMid =
            Math.sin(ang * 3.0 + this.t * 1.45 - ring.bandLocal * 1.4) * 0.62 +
            Math.cos(ang * 4.0 - this.t * 1.1 + ring.bandLocal * 1.1) * 0.38;
          const drive =
            (bandEnergy * 0.48 + mid * 0.12 * react + this.snarePunch * 0.2 * react) * edgeTaper;
          const pulseShape = 0.72 + 0.28 * harmMid;
          bandY = (radialWave * 0.48 + harmMid * 0.52) * drive + pulseAmp * 0.36 * pulseShape * edgeTaper;
        } else {
          // ZONA 3 (Externa, anillos 16-23): ondulación cristalina multi-cresta para agudos, hi-hats y platillos
          const radialWave = Math.sin((radBase - 5.45) * 3.4 - this.t * 4.8);
          const harmHigh =
            Math.sin(ang * 6.0 + this.t * 2.1 + ring.bandLocal * 1.7) * 0.58 +
            Math.cos(ang * 8.0 - this.t * 1.65 - ring.bandLocal * 1.3) * 0.42;
          const drive =
            (bandEnergy * 0.52 + treble * 0.14 * react + this.hatSpark * 0.24 * react) * edgeTaper;
          const pulseShape = 0.7 + 0.3 * harmHigh;
          bandY = (radialWave * 0.44 + harmHigh * 0.56) * drive + pulseAmp * 0.38 * pulseShape * edgeTaper;
        }

        const totalY = Math.tanh((idleRipple + bandY + modeY) * 1.05) * 0.56;
        const idx3 = s * 3;
        pos[idx3] = ca * rr;
        pos[idx3 + 1] = WAVE_Y + totalY;
        pos[idx3 + 2] = sa * rr;
      }

      ring.geo.attributes.position.needsUpdate = true;
    }
  }

  updateFinalModels(tel, dt) {
    // LA FIGURA CENTRAL RESPONDE EXCLUSIVAMENTE A BOMBO Y BAJO (subBass, bass, beatJump)
    const { subBass, bass } = this.bands;
    const react = this.reactivity;
    const bassLayers = tel?.bassLayers;
    const kickBoost = this.beatJump * react;
    const bassDrive = bass * react;
    const subDrive = subBass * react;

    for (let l = 0; l < 3; l++) {
      const rawL = bassLayers ? bassLayers[l] : bass;
      const prev = this.bassLayerLevels[l];
      this.bassLayerLevels[l] = rawL > prev ? rawL : prev + (rawL - prev) * 0.14;
    }

    const pulseScale = 1.0 + bassDrive * 0.055 + kickBoost * 0.05;

    this.modelRoot.position.y =
      CORE_Y + Math.sin(this.t * 1.1) * 0.045 + kickBoost * 0.075 + subDrive * 0.035;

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

    // Modelo 0: Esfera Cimática Chladni 3D — solo bombo y bajo
    if (this.models[0].visible) {
      const u = this.chladniCoreMat.uniforms;
      u.uTime.value = this.t;
      u.uN.value = this.currentN;
      u.uM.value = this.currentM;
      u.uBass.value = bassDrive;
      u.uMid.value = 0;
      u.uTreble.value = 0;
      u.uRms.value = bassDrive;
      u.uBeatJump.value = kickBoost;
      u.uSnare.value = 0;
      this.models[0].rotation.y += dt * (0.2 + bassDrive * 0.16 + this.torqueVel * 0.14);
      this.models[0].rotation.x = Math.sin(this.t * 0.42) * 0.32;
    }

    // Modelo 1: Matriz 3×3×3 de 27 cubos (Autómata) — solo bombo y bajo por capas concéntricas
    if (this.models[1].visible) {
      this.models[1].rotation.y += dt * (0.2 + bassDrive * 0.16 + this.torqueVel * 0.14);
      this.models[1].rotation.x = Math.sin(this.t * 0.58) * 0.32;
      this.models[1].rotation.z = Math.cos(this.t * 0.4) * 0.07;

      const baseSpread = 0.405 + bassDrive * 0.065 + kickBoost * 0.068;
      const wavePhase = this.t * 2.6;

      this.automataCubes.forEach((c) => {
        const layerE = Math.min(1.0, this.bassLayerLevels[c.bassLayer] * react);
        const ambientWave = 0.5 + 0.5 * Math.sin(wavePhase - c.dist * 2.1 + c.iy * 0.9);

        const cubeSpread = baseSpread + layerE * 0.032;
        c.cell.position.set(c.ix * cubeSpread, c.iy * cubeSpread, c.iz * cubeSpread);

        const s = 0.88 + ambientWave * 0.06 + layerE * 0.13 + kickBoost * 0.05;
        c.cell.scale.setScalar(s);
        c.cell.rotation.set(0, 0, 0);

        // Contraste obsidiana oscuro + destello limpio al golpe del bombo/bajo
        const selective = Math.pow(layerE, 1.65);
        const glow = 0.04 + Math.pow(ambientWave, 2.8) * 0.14 + selective * 0.52 + kickBoost * 0.2;
        c.mat.emissiveIntensity = Math.min(0.82, glow);
        c.mat.emissive
          .copy(this.accentColor)
          .lerp(this.ivoryColor, Math.min(0.3, Math.max(0, (selective - 0.45) * 0.5 + kickBoost * 0.2)));
      });
      this.automataEdgeMat.opacity = Math.min(0.95, 0.48 + bassDrive * 0.3 + kickBoost * 0.2);
    }

    // Modelo 2: Poliedro Cristalino Facetado (Lissajous) — solo bombo y bajo
    if (this.models[2].visible) {
      this.models[2].rotation.y += dt * (0.24 + bassDrive * 0.18 + this.torqueVel * 0.18);
      this.models[2].rotation.x = Math.sin(this.t * 0.95) * 0.5;
      this.models[2].rotation.z = Math.cos(this.t * 0.68) * 0.36;

      if (this.crystalBody) {
        const sc = 1 + bassDrive * 0.06 + kickBoost * 0.055;
        this.crystalBody.scale.set(sc, sc + subDrive * 0.03, sc);
      }
      if (this.crystalHalo) {
        const hs = 1 + bassDrive * 0.075 + kickBoost * 0.065;
        this.crystalHalo.scale.setScalar(hs);
        this.crystalHalo.rotation.y -= dt * (0.28 + bassDrive * 0.3);
        this.crystalHalo.rotation.x += dt * 0.16;
        this.crystalHaloMat.opacity = Math.min(0.65, 0.16 + bassDrive * 0.32 + kickBoost * 0.24);
      }
      this.crystalMat.emissiveIntensity = 0.06 + bassDrive * 0.26 + kickBoost * 0.24;
      this.crystalEdgeMat.opacity = Math.min(0.96, 0.58 + bassDrive * 0.28 + kickBoost * 0.18);
    }

    // Modelo 3: Esfera Cinética Op-Art Moiré — solo bombo y bajo
    if (this.models[3].visible) {
      this.moireInnerMat.uniforms.uTime.value = this.t;
      this.moireInnerMat.uniforms.uPulse.value = subDrive * 0.028 - kickBoost * 0.012;
      this.moireInnerMat.uniforms.uBass.value = bassDrive;
      this.moireInnerMat.uniforms.uBeatJump.value = kickBoost;
      this.moireInnerMat.uniforms.uSnare.value = 0;

      this.moireOuterMat.uniforms.uTime.value = this.t;
      this.moireOuterMat.uniforms.uPulse.value = bassDrive * 0.038 + kickBoost * 0.048;
      this.moireOuterMat.uniforms.uMid.value = 0;
      this.moireOuterMat.uniforms.uTreble.value = 0;
      this.moireOuterMat.uniforms.uBeatJump.value = kickBoost;
      this.moireOuterMat.uniforms.uSnare.value = 0;

      const spin = 0.26 + bassDrive * 0.22 + kickBoost * 0.2 + this.torqueVel * 0.18;
      this.moireInner.rotation.y += dt * spin;
      this.moireInner.rotation.z += dt * 0.12;
      this.moireOuter.rotation.y -= dt * spin * 1.16;
      this.moireOuter.rotation.z -= dt * 0.16;
    }

    this.coreGlow.intensity = 1.2 + bassDrive * 1.45 + kickBoost * 1.2;
    this.rimLight.intensity = 1.25 + bassDrive * 0.55 + kickBoost * 0.45;
  }

  animate = () => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);
    if (document.hidden || this.contextLost) {
      this.lastTime = performance.now();
      return;
    }

    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.t += dt;

    // Disparar pulsos programados al reloj exacto de Web Audio antes del cálculo visual (latencia 0 ms)
    this.flushScheduledPulses();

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

    if (snareHit > 0.16) {
      this.triggerPulse(0.32 + snareHit * 0.48, null, [0, 0], 'snare');
    }

    if (hatHit > 0.15) {
      this.triggerPulse(0.3 + hatHit * 0.5, null, [0, 0], 'hat');
    }

    // Decaimiento suave instantáneo (ataque en frame 0, caída fluida sin rebotes bruscos)
    this.beatJump = Math.max(0, Math.min(0.75, (this.beatJump + this.beatVel * dt * 0.35) * Math.pow(0.035, dt)));
    this.beatVel *= Math.pow(0.015, dt);

    this.snarePunch *= Math.pow(0.055, dt);
    this.hatSpark *= Math.pow(0.045, dt);
    this.torqueVel *= Math.pow(0.12, dt);
    this.camPunch *= Math.pow(0.08, dt);
    this.snareWavePhase += dt * (3.6 + this.snarePunch * 6.0);

    // Envolvente de latencia cero: ataque instantáneo (1.0 en frame 0) + caída fluida
    const smoothBand = (cur, raw, release = 0.13) => {
      const comp = Math.tanh((raw || 0) * 1.12);
      return comp > cur ? comp : cur + (comp - cur) * release;
    };

    this.bands.subBass = smoothBand(this.bands.subBass, rawSub, 0.14);
    this.bands.bass = smoothBand(this.bands.bass, rawBass, 0.14);
    this.bands.lowMid = smoothBand(this.bands.lowMid, rawLowMid, 0.13);
    this.bands.mid = smoothBand(this.bands.mid, rawMid, 0.13);
    this.bands.highMid = smoothBand(this.bands.highMid, rawHighMid, 0.14);
    this.bands.treble = smoothBand(this.bands.treble, rawTreble, 0.15);
    this.bands.rms = smoothBand(this.bands.rms, rawRms, 0.13);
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

    // Crossfade suave entre las 4 atmósferas (cúpula, niebla, luces y haces volumétricos)
    const atmoK = Math.min(1, dt * 2.4);
    this.atmoWeights.lerp(this.atmoWeightsTarget, atmoK);
    this.atmoBeamCurrent += (this.atmoBeamTarget - this.atmoBeamCurrent) * atmoK;
    if (this.scene?.background) this.scene.background.lerp(this.atmoFogTarget, atmoK);
    if (this.scene?.fog) {
      this.scene.fog.color.lerp(this.atmoFogTarget, atmoK);
      const targetDens = Math.max(0.008, this.atmoFogDensityTarget - this.portraitT * 0.005);
      this.scene.fog.density += (targetDens - this.scene.fog.density) * atmoK;
    }
    if (this.ambient) {
      this.ambient.color.lerp(this.atmoHemiSkyTarget, atmoK);
      this.ambient.groundColor.lerp(this.atmoHemiGroundTarget, atmoK);
    }

    this.updateCameraChoreography(dt, react);
    this.applySphericalCamera();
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
      eu.uMid.value = 0;
      eu.uTreble.value = 0;
      eu.uRms.value = this.bands.bass * react;
      eu.uBeatJump.value = kickU;
      eu.uSnare.value = 0;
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

    if (this.atmoDomeMat) {
      const du = this.atmoDomeMat.uniforms;
      du.uTime.value = this.reducedMotion ? 0 : this.t;
      du.uBass.value = this.bands.bass * react;
      du.uMid.value = this.bands.mid * react;
      du.uTreble.value = this.bands.treble * react;
      du.uBeatJump.value = kickU;
      du.uSnare.value = snareU;
    }

    if (this.atmoBeams?.length) {
      this.tmpBeamColor.copy(this.accentColor).lerp(this.atmoHemiSkyTarget, 0.35);
      const beamDrive = this.atmoBeamCurrent * (0.85 + this.bands.bass * 0.55 * react + kickU * 0.45);
      for (let i = 0; i < this.atmoBeams.length; i++) {
        const b = this.atmoBeams[i];
        b.mat.uniforms.uColor.value.copy(this.tmpBeamColor);
        b.mat.uniforms.uTime.value = this.reducedMotion ? 0 : this.t;
        b.mat.uniforms.uIntensity.value = beamDrive;
        if (!this.reducedMotion) {
          b.mesh.rotation.z = b.baseRotZ + Math.sin(this.t * 0.24 + b.seed * 6.28) * 0.045;
        }
      }
    }

    if (this.atmoMoteMat) {
      this.atmoMoteMat.uniforms.uTime.value = this.reducedMotion ? 0 : this.t;
      this.atmoMoteMat.uniforms.uRms.value = this.bands.rms * react;
      this.atmoMoteMat.uniforms.uTint.value.lerp(this.atmoHemiSkyTarget, atmoK);
      if (!this.reducedMotion) {
        this.atmoMotes.rotation.y -= dt * (0.018 + this.bands.treble * 0.03 * react);
      }
    }

    if (this.stageUniforms) {
      this.stageUniforms.uBass.value = this.bands.bass * react;
      this.stageUniforms.uRms.value = this.bands.bass * react;
      this.stageUniforms.uBeatJump.value = kickU;
      this.stageUniforms.uSnare.value = 0;
    }

    if (this.polarLine) {
      const pArr = this.polarLine.geometry.attributes.position.array;
      const baseR = 7.46;
      // Anillo polar exterior suave y concéntrico dedicado 100% a agudos ecualizados (bins 32..47 = 3.8–13.5 kHz)
      for (let i = 0; i <= this.polarSegs; i++) {
        const idxNorm = (i % this.polarSegs) / this.polarSegs;
        const mirror = idxNorm <= 0.5 ? idxNorm * 2 : (1 - idxNorm) * 2;
        const binF = 32 + mirror * 15;
        const b0 = Math.floor(binF);
        const b1 = Math.min(47, b0 + 1);
        const frac = binF - b0;
        const rawVal = bins ? bins[b0] * (1 - frac) + bins[b1] * frac : 0;

        const cur = this.polarSmoothed[i];
        this.polarSmoothed[i] = rawVal > cur ? rawVal : cur + (rawVal - cur) * 0.14;
      }
      // Suavizado circular de 5 puntos para curvas sedosas sin picos quebrados
      for (let i = 0; i <= this.polarSegs; i++) {
        const n = this.polarSegs;
        const k = i % n;
        const avg =
          this.polarSmoothed[(k - 2 + n) % n] * 0.15 +
          this.polarSmoothed[(k - 1 + n) % n] * 0.22 +
          this.polarSmoothed[k] * 0.26 +
          this.polarSmoothed[(k + 1) % n] * 0.22 +
          this.polarSmoothed[(k + 2) % n] * 0.15;
        const val = avg * react;

        const rad = baseR + val * 0.48;
        const ang = (k / n) * Math.PI * 2;
        pArr[i * 3] = Math.cos(ang) * rad;
        pArr[i * 3 + 1] = WAVE_Y + val * 0.32;
        pArr[i * 3 + 2] = Math.sin(ang) * rad;
      }
      this.polarLine.geometry.attributes.position.needsUpdate = true;
      this.polarMat.opacity = Math.min(
        0.94,
        0.28 + this.bands.treble * 0.64 * react + this.hatSpark * 0.24 * react
      );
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
      dom.removeEventListener('webglcontextlost', this.onContextLost);
      dom.removeEventListener('webglcontextrestored', this.onContextRestored);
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
    this.renderer?.forceContextLoss?.();
    if (dom?.parentNode) dom.parentNode.removeChild(dom);
  }
}
