import * as THREE from 'three';

// Personaje humanoide 3D esculpido, articulado y flotante inspirado en "Early Morning":
// - Cuerpo anatómico suave con shader stippled obsidian + brillo Fresnel reactivo al audio
// - Fragmentos cristalinos (InstancedMesh) fracturándose desde la espalda/columna y brillando al beat
// - Rayos volumétricos (god-rays GLSL) irradiando desde el dorso
// - 4 coreografías fluidas con interpolación suave: 'levitate' | 'pulse' | 'vortex' | 'meditate'

export const HUMANOID_ANIMS = [
  { id: 'levitate', label: 'Ingravidez', sub: 'Early Morning · Ascensión' },
  { id: 'pulse', label: 'Groove', sub: 'Pulso al ritmo del beat' },
  { id: 'vortex', label: 'Vórtice', sub: 'Espiral psicodélica 0-G' },
  { id: 'meditate', label: 'Octavia', sub: 'Trance armónico' },
];

// Shader orgánico oscuro punteado (stipple/film-grain) con rim luminoso y veta dorsal emisiva
const BODY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormalW;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;
  varying vec3 vWorldPos;

  void main() {
    vLocalPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const BODY_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uBass;
  uniform float uMid;
  uniform float uTreble;
  uniform float uRms;
  uniform float uPsych;
  uniform vec3 uPrimary;
  uniform vec3 uSecondary;
  uniform vec3 uCoreColor;

  varying vec3 vNormalW;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;
  varying vec3 vWorldPos;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  vec3 hsv2rgb(vec3 c) {
    vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
    vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
    return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
  }

  void main() {
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(vViewDir);
    float ndotv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 2.5);

    // Textura stipple / grano fino orgánico sobre la silueta (estética Early Morning)
    float grainA = hash(floor(vWorldPos * 38.0));
    float grainB = hash(floor(vWorldPos * 74.0 + vec3(0.0, uTime * 0.3, 0.0)));
    float stipple = mix(grainA, grainB, 0.45);

    // Iluminación direccional suave + contraluz dorsal dorada/psicodélica
    vec3 backLightDir = normalize(vec3(-0.75, 0.35, -0.55));
    float backRim = pow(clamp(dot(N, backLightDir) * 0.65 + 0.35, 0.0, 1.0), 2.2) * fresnel;

    // Color dinámico: en modo psicodélico rota prismáticamente con la altura y el tiempo
    vec3 psychCol = hsv2rgb(vec3(fract(vWorldPos.y * 0.22 - uTime * 0.14 + uMid * 0.3), 0.85, 1.0));
    vec3 glowA = mix(uPrimary, psychCol, uPsych * 0.8);
    vec3 glowB = mix(uSecondary, hsv2rgb(vec3(fract(vWorldPos.y * 0.18 + uTime * 0.11 + 0.5), 0.9, 1.0)), uPsych * 0.75);

    // Base obsidiana con moteado metálico/grafito
    vec3 base = uCoreColor * (0.55 + stipple * 0.72);
    // Sutil relieve anatómico frontal
    float keyLight = clamp(dot(N, normalize(vec3(0.45, 0.65, 0.7))), 0.0, 1.0);
    base += vec3(0.11, 0.11, 0.13) * keyLight * (0.5 + stipple * 0.5);

    // Energía reactiva al audio recorriendo el contorno y el dorso
    float pulse = 0.78 + uBass * 1.15 + uRms * 0.75;
    vec3 rimCol = mix(glowB, glowA, clamp(ndotv * 0.5 + backRim, 0.0, 1.0));
    vec3 col = base + rimCol * fresnel * (0.85 + uTreble * 0.95) * pulse;
    col += glowA * backRim * (1.15 + uBass * 1.35);

    // Bandas finas de energía subiendo por el cuerpo cuando suena la música
    float scan = sin(vWorldPos.y * 14.0 - uTime * 4.5) * 0.5 + 0.5;
    col += glowB * pow(scan, 8.0) * fresnel * (0.25 + uMid * 1.1);

    gl_FragColor = vec4(col, 1.0);
  }
`;

// Shader de rayos volumétricos (god-rays) irradiando desde la espalda del humanoide
const RAYS_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RAYS_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uBass;
  uniform float uMid;
  uniform float uRms;
  uniform float uPsych;
  uniform vec3 uPrimary;
  uniform vec3 uSecondary;

  varying vec2 vUv;

  vec3 hsv2rgb(vec3 c) {
    vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
    vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
    return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
  }

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    // El centro del abanico de rayos nace en la curvatura dorsal (levemente desplazado)
    p.x *= 1.15;
    float r = length(p);
    if (r > 1.0) discard;

    float ang = atan(p.y, p.x);

    // Múltiples armónicos angulares crean haces de luz orgánicos como el arte de Early Morning
    float ray1 = sin(ang * 14.0 + uTime * 0.45) * 0.5 + 0.5;
    float ray2 = sin(ang * 29.0 - uTime * 0.72 + 1.4) * 0.5 + 0.5;
    float ray3 = sin(ang * 7.0 + uTime * 0.25) * 0.5 + 0.5;
    float beams = pow(ray1 * 0.5 + ray2 * 0.35 + ray3 * 0.25, 2.2);

    // Concentramos intensidad hacia el dorso (lado -X / radial) y decaimiento suave hacia los bordes
    float radialFade = smoothstep(1.0, 0.12, r) * smoothstep(0.03, 0.2, r);
    float coreHalo = exp(-r * 3.1) * 0.72;

    float energy = 0.52 + uBass * 0.85 + uRms * 0.65;
    float intensity = (beams * radialFade * 0.78 + coreHalo) * energy;

    vec3 psychA = hsv2rgb(vec3(fract(ang / 6.2831 + uTime * 0.12), 0.9, 1.0));
    vec3 colA = mix(uPrimary, psychA, uPsych * 0.85);
    vec3 colB = mix(uSecondary, hsv2rgb(vec3(fract(r * 0.6 - uTime * 0.15 + 0.4), 0.85, 1.0)), uPsych * 0.75);

    vec3 col = mix(colB, colA, smoothstep(0.9, 0.15, r));
    col += vec3(1.0, 0.96, 0.84) * coreHalo * (0.35 + uBass * 0.4);

    float alpha = clamp(intensity * (0.58 + uMid * 0.35), 0.0, 0.92);
    gl_FragColor = vec4(col, alpha);
  }
`;

// Crea un segmento anatómico ahusado suave con perfil de torno (LatheGeometry, de abajo hacia arriba para normales salientes)
function createLimbMesh(length, topR, midR, botR, mat, segs = 16) {
  const pts = [
    new THREE.Vector2(0.001, -length),
    new THREE.Vector2(botR * 0.75, -length * 0.96),
    new THREE.Vector2(botR, -length * 0.88),
    new THREE.Vector2(midR, -length * 0.5),
    new THREE.Vector2(topR, -length * 0.12),
    new THREE.Vector2(topR * 0.72, -length * 0.04),
    new THREE.Vector2(0.001, 0),
  ];
  return new THREE.Mesh(new THREE.LatheGeometry(pts, segs), mat);
}

// Crea una geometría anatómica de torno desde puntos (radio, y)
function latheFromProfile(pairs, segs = 22) {
  const pts = pairs.map(([r, y]) => new THREE.Vector2(Math.max(0.0008, r), y));
  return new THREE.LatheGeometry(pts, segs);
}

export class EtherealHumanoid {
  constructor({ quality, primaryHex = '#ffb638', secondaryHex = '#d9381e' }) {
    this.q = quality;
    this.group = new THREE.Group();
    this.animMode = 'levitate';

    this.primary = new THREE.Color(primaryHex);
    this.secondary = new THREE.Color(secondaryHex);
    this.coreColor = new THREE.Color(0x14151c);

    // Estado interpolado suave de las articulaciones
    this.pose = {
      bodyPitch: -0.32,
      bodyRoll: 0,
      bodyYaw: -0.45,
      floatY: 2.05,
      spineLowerX: -0.26,
      spineUpperX: -0.24,
      spineTwistY: 0,
      neckX: -0.42,
      headX: -0.32,
      lShX: -0.62,
      lShZ: 0.14,
      lElbX: -0.18,
      rShX: -0.68,
      rShZ: -0.14,
      rElbX: -0.22,
      lHipX: 0.24,
      lHipZ: 0.06,
      lKneeX: 0.34,
      lFootX: 0.58,
      rHipX: 0.16,
      rHipZ: -0.06,
      rKneeX: 0.28,
      rFootX: 0.62,
    };

    this.buildBodyMaterial();
    this.buildSkeleton();
    this.buildDorsalShards();
    this.buildGodRays();
    this.buildOrbitAura();
  }

  buildBodyMaterial() {
    this.bodyMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uBass: { value: 0 },
        uMid: { value: 0 },
        uTreble: { value: 0 },
        uRms: { value: 0 },
        uPsych: { value: 0 },
        uPrimary: { value: this.primary.clone() },
        uSecondary: { value: this.secondary.clone() },
        uCoreColor: { value: this.coreColor.clone() },
      },
      vertexShader: BODY_VERTEX_SHADER,
      fragmentShader: BODY_FRAGMENT_SHADER,
    });
  }

  buildSkeleton() {
    const m = this.bodyMat;
    this.rig = new THREE.Group();
    this.group.add(this.rig);

    // 1. Pelvis esculpida (pivote raíz del cuerpo)
    const pelvisGeo = latheFromProfile([
      [0.01, -0.13],
      [0.145, -0.09],
      [0.178, -0.01],
      [0.162, 0.08],
      [0.125, 0.15],
      [0.01, 0.16],
    ]);
    pelvisGeo.scale(1.08, 1.0, 0.72);
    this.pelvis = new THREE.Group();
    this.pelvis.add(new THREE.Mesh(pelvisGeo, m));
    this.rig.add(this.pelvis);

    // 2. Cintura / abdomen (columna inferior)
    this.spineLower = new THREE.Group();
    this.spineLower.position.set(0, 0.13, 0);
    const waistGeo = latheFromProfile([
      [0.01, 0.0],
      [0.128, 0.02],
      [0.118, 0.13],
      [0.135, 0.26],
      [0.01, 0.27],
    ]);
    waistGeo.scale(1.06, 1.0, 0.7);
    this.spineLower.add(new THREE.Mesh(waistGeo, m));
    this.pelvis.add(this.spineLower);

    // 3. Torso / caja torácica y hombros esculpidos
    this.spineUpper = new THREE.Group();
    this.spineUpper.position.set(0, 0.24, 0);
    const chestGeo = latheFromProfile([
      [0.01, -0.02],
      [0.132, 0.02],
      [0.176, 0.16],
      [0.205, 0.30],
      [0.162, 0.39],
      [0.075, 0.43],
      [0.01, 0.44],
    ]);
    chestGeo.scale(1.14, 1.0, 0.68);
    this.spineUpper.add(new THREE.Mesh(chestGeo, m));

    // Clavículas / trapecio suave
    const shoulders = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.31, 8, 14), m);
    shoulders.rotation.z = Math.PI / 2;
    shoulders.position.set(0, 0.36, 0);
    shoulders.scale.set(1, 1, 0.82);
    this.spineUpper.add(shoulders);
    this.spineLower.add(this.spineUpper);

    // 4. Cuello y cabeza esculpida (cráneo + mandíbula elegante)
    this.neck = new THREE.Group();
    this.neck.position.set(0, 0.41, 0.01);
    const neckGeo = latheFromProfile([
      [0.068, 0.0],
      [0.052, 0.07],
      [0.055, 0.14],
    ], 14);
    this.neck.add(new THREE.Mesh(neckGeo, m));
    this.spineUpper.add(this.neck);

    this.head = new THREE.Group();
    this.head.position.set(0, 0.13, 0.015);
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.118, 22, 18), m);
    cranium.scale.set(0.86, 1.12, 0.96);
    cranium.position.set(0, 0.11, 0);
    const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.082, 16, 14), m);
    jaw.scale.set(0.82, 0.92, 0.95);
    jaw.position.set(0, 0.045, 0.042);
    this.head.add(cranium, jaw);
    this.neck.add(this.head);

    // 5. Brazos articulados (hombro → bíceps → codo → antebrazo → mano con dedos)
    const buildArm = (side) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.225, 0.355, 0);
      const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.066, 14, 12), m);
      shoulder.add(deltoid);

      const upperArm = createLimbMesh(0.36, 0.056, 0.048, 0.041, m, 14);
      shoulder.add(upperArm);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.355, 0);
      const forearm = createLimbMesh(0.34, 0.043, 0.036, 0.026, m, 14);
      elbow.add(forearm);

      // Mano estilizada + 5 dedos delgados (como la mano colgante en Early Morning)
      const hand = new THREE.Group();
      hand.position.set(0, -0.34, 0);
      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.082, 0.022), m);
      palm.position.set(0, -0.042, 0);
      hand.add(palm);
      for (let f = 0; f < 5; f++) {
        const len = f === 0 ? 0.052 : f === 2 ? 0.088 : 0.076;
        const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.0065, len, 4, 6), m);
        const fx = f === 0 ? side * -0.032 : (-0.021 + (f - 1) * 0.014) * side;
        const fy = f === 0 ? -0.052 : -0.082 - len * 0.45;
        finger.position.set(fx, fy, 0.003);
        finger.rotation.z = f === 0 ? side * -0.45 : (f - 2.5) * 0.09 * side;
        hand.add(finger);
      }
      elbow.add(hand);
      shoulder.add(elbow);
      this.spineUpper.add(shoulder);
      return { shoulder, elbow, hand };
    };
    this.leftArm = buildArm(-1);
    this.rightArm = buildArm(1);

    // 6. Piernas largas estilizadas (cadera → muslo → rodilla → pantorrilla → pie en punta)
    const buildLeg = (side) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.112, -0.06, 0);
      const hipBall = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 12), m);
      hip.add(hipBall);

      const thigh = createLimbMesh(0.52, 0.086, 0.072, 0.054, m, 16);
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.set(0, -0.515, 0);
      const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), m);
      knee.add(kneeCap);

      const shin = createLimbMesh(0.51, 0.055, 0.048, 0.031, m, 16);
      knee.add(shin);

      const foot = new THREE.Group();
      foot.position.set(0, -0.51, 0);
      const footMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.135, 6, 10), m);
      footMesh.rotation.x = Math.PI / 2 - 0.15;
      footMesh.position.set(0, -0.022, 0.058);
      foot.add(footMesh);

      knee.add(foot);
      hip.add(knee);
      this.pelvis.add(hip);
      return { hip, knee, foot };
    };
    this.leftLeg = buildLeg(-1);
    this.rightLeg = buildLeg(1);
  }

  // Fragmentos cristalinos fracturándose desde la espalda, hombros y piernas (efecto Early Morning)
  buildDorsalShards() {
    const count = this.q.mobile ? 110 : this.q.low ? 165 : 230;
    const shardGeo = new THREE.OctahedronGeometry(0.055, 0);
    // Estiramos ligeramente para que parezcan esquirlas cristalinas facetadas
    shardGeo.scale(0.85, 1.45, 0.55);

    this.shardMat = new THREE.MeshStandardMaterial({
      color: 0xffc65c,
      emissive: 0xff7b1c,
      emissiveIntensity: 1.55,
      roughness: 0.18,
      metalness: 0.35,
      flatShading: true,
    });

    this.shards = new THREE.InstancedMesh(shardGeo, this.shardMat, count);
    this.shards.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.shardMeta = [];

    const tmpColor = new THREE.Color();
    for (let i = 0; i < count; i++) {
      // Distribución orgánica a lo largo del dorso: desde cráneo (+0.9) → espalda → cintura → muslos → tobillos (-1.12)
      const u = i / count;
      const y = -1.08 + u * 1.98;
      // Curva dorsal que sigue la silueta arqueada del cuerpo
      const spineArchZ = -0.14 - Math.sin(u * Math.PI) * 0.16;
      const spreadX = (Math.random() - 0.5) * (0.28 + Math.sin(u * Math.PI) * 0.24);
      const trailZ = spineArchZ - Math.random() * (0.14 + Math.sin(u * Math.PI) * 0.26);
      const scale = (0.35 + Math.random() * 0.95) * (0.55 + Math.sin(u * Math.PI) * 0.65);

      this.shardMeta.push({
        base: new THREE.Vector3(spreadX, y, trailZ),
        dir: new THREE.Vector3(spreadX * 0.9, (Math.random() - 0.35) * 0.45, -0.7 - Math.random() * 0.9).normalize(),
        scale,
        phase: Math.random() * Math.PI * 2,
        rotSpeed: 0.4 + Math.random() * 1.6,
        hueShift: (Math.random() - 0.5) * 0.14,
        band: i % 3, // 0: bass, 1: mid, 2: treble
      });

      tmpColor.setHSL(0.08 + (Math.random() * 0.08), 0.95, 0.55 + Math.random() * 0.18);
      this.shards.setColorAt(i, tmpColor);
    }
    this.shards.instanceColor.needsUpdate = true;
    this.shardDummy = new THREE.Object3D();
    this.shardColor = new THREE.Color();
    this.rig.add(this.shards);
  }

  // Abanico volumétrico de rayos de luz irradiando desde la espalda
  buildGodRays() {
    this.raysMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uBass: { value: 0 },
        uMid: { value: 0 },
        uRms: { value: 0 },
        uPsych: { value: 0 },
        uPrimary: { value: this.primary.clone() },
        uSecondary: { value: this.secondary.clone() },
      },
      vertexShader: RAYS_VERTEX_SHADER,
      fragmentShader: RAYS_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    const plane = new THREE.PlaneGeometry(3.5, 4.3);
    this.raysA = new THREE.Mesh(plane, this.raysMat);
    this.raysA.position.set(0, 0.02, -0.26);

    // Segundo plano cruzado en ángulo para dar sensación volumétrica real al rotar la cámara 360°
    this.raysB = new THREE.Mesh(plane, this.raysMat);
    this.raysB.position.set(0, 0.02, -0.26);
    this.raysB.rotation.y = Math.PI * 0.42;

    this.rig.add(this.raysA, this.raysB);
  }

  // Anillos orbitales de energía sutiles alrededor del personaje (se encienden con el beat y en modo psicodélico)
  buildOrbitAura() {
    this.auraGroup = new THREE.Group();
    this.auraRings = [];

    const specs = [
      { r: 1.45, tube: 0.008, rx: 1.15, rz: 0.25, opacity: 0.48 },
      { r: 1.85, tube: 0.006, rx: 1.38, rz: -0.45, opacity: 0.34 },
      { r: 2.25, tube: 0.005, rx: 0.95, rz: 0.65, opacity: 0.24 },
    ];

    specs.forEach((sp) => {
      const mat = new THREE.MeshBasicMaterial({
        color: this.primary.clone(),
        transparent: true,
        opacity: sp.opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(sp.r, sp.tube, 8, 96), mat);
      ring.rotation.set(sp.rx, 0, sp.rz);
      this.auraGroup.add(ring);
      this.auraRings.push({ mesh: ring, mat, baseOp: sp.opacity, spec: sp });
    });

    this.group.add(this.auraGroup);
  }

  setAnimation(animId) {
    if (HUMANOID_ANIMS.some((a) => a.id === animId)) {
      this.animMode = animId;
    }
  }

  setPalette({ primary, secondary, core = '#14151c', psych = 0 }) {
    this.primary.set(primary);
    this.secondary.set(secondary);
    this.coreColor.set(core);
    this.psychAmount = psych;

    this.bodyMat.uniforms.uPrimary.value.copy(this.primary);
    this.bodyMat.uniforms.uSecondary.value.copy(this.secondary);
    this.bodyMat.uniforms.uCoreColor.value.copy(this.coreColor);
    this.bodyMat.uniforms.uPsych.value = psych;

    this.raysMat.uniforms.uPrimary.value.copy(this.primary);
    this.raysMat.uniforms.uSecondary.value.copy(this.secondary);
    this.raysMat.uniforms.uPsych.value = psych;

    this.shardMat.color.copy(this.primary);
    this.shardMat.emissive.copy(this.secondary);

    if (this.shards && this.shardMeta) {
      const cA = this.primary;
      const cB = this.secondary;
      for (let i = 0; i < this.shardMeta.length; i++) {
        this.shardColor.copy(cA).lerp(cB, (i * 0.37) % 1);
        this.shards.setColorAt(i, this.shardColor);
      }
      if (this.shards.instanceColor) this.shards.instanceColor.needsUpdate = true;
    }

    this.auraRings.forEach((r, idx) => {
      r.mat.color.copy(idx % 2 === 0 ? this.primary : this.secondary);
    });
  }

  update(dt, t, { bass = 0, mid = 0, treble = 0, rms = 0, impulse = 0 }) {
    const psych = this.psychAmount || 0;

    // Uniforms de shaders del cuerpo y rayos
    this.bodyMat.uniforms.uTime.value = t;
    this.bodyMat.uniforms.uBass.value = bass;
    this.bodyMat.uniforms.uMid.value = mid;
    this.bodyMat.uniforms.uTreble.value = treble;
    this.bodyMat.uniforms.uRms.value = rms;

    this.raysMat.uniforms.uTime.value = t;
    this.raysMat.uniforms.uBass.value = bass;
    this.raysMat.uniforms.uMid.value = mid;
    this.raysMat.uniforms.uRms.value = rms;

    // Calculamos pose objetivo según la coreografía activa
    const target = this.computeTargetPose(t, bass, mid, treble, rms, impulse);
    const smooth = 1 - Math.exp(-dt * 4.2);
    for (const k of Object.keys(this.pose)) {
      this.pose[k] += (target[k] - this.pose[k]) * smooth;
    }

    const p = this.pose;
    this.rig.position.set(0, p.floatY, 0);
    this.rig.rotation.set(p.bodyPitch, p.bodyYaw, p.bodyRoll);

    this.spineLower.rotation.set(p.spineLowerX, p.spineTwistY * 0.5, 0);
    this.spineUpper.rotation.set(p.spineUpperX, p.spineTwistY, 0);
    this.neck.rotation.set(p.neckX, 0, 0);
    this.head.rotation.set(p.headX, Math.sin(t * 0.7) * 0.08, 0);

    this.leftArm.shoulder.rotation.set(p.lShX, 0, p.lShZ);
    this.leftArm.elbow.rotation.set(p.lElbX, 0, 0);
    this.rightArm.shoulder.rotation.set(p.rShX, 0, p.rShZ);
    this.rightArm.elbow.rotation.set(p.rElbX, 0, 0);

    this.leftLeg.hip.rotation.set(p.lHipX, 0, p.lHipZ);
    this.leftLeg.knee.rotation.set(p.lKneeX, 0, 0);
    this.leftLeg.foot.rotation.set(p.lFootX, 0, 0);

    this.rightLeg.hip.rotation.set(p.rHipX, 0, p.rHipZ);
    this.rightLeg.knee.rotation.set(p.rKneeX, 0, 0);
    this.rightLeg.foot.rotation.set(p.rFootX, 0, 0);

    // Fragmentos cristalinos fracturándose y latiendo con cada banda de frecuencia
    const dummy = this.shardDummy;
    const burst = bass * 0.58 + impulse * 0.65 + rms * 0.35;
    this.shardMat.emissiveIntensity = 1.25 + bass * 1.9 + impulse * 1.4;

    const baseHsl = {};
    this.primary.getHSL(baseHsl);

    for (let i = 0; i < this.shardMeta.length; i++) {
      const m = this.shardMeta[i];
      const bandVal = m.band === 0 ? bass : m.band === 1 ? mid : treble;
      const drift = Math.sin(t * 1.6 + m.phase) * 0.055 + burst * (0.14 + bandVal * 0.55);

      dummy.position.set(
        m.base.x + m.dir.x * drift,
        m.base.y + Math.cos(t * 1.2 + m.phase) * 0.04 + m.dir.y * drift * 0.5,
        m.base.z + m.dir.z * drift
      );
      dummy.rotation.set(
        t * m.rotSpeed * 0.45 + m.phase,
        t * m.rotSpeed * 0.65,
        m.phase * 0.7
      );
      const sc = m.scale * (0.85 + bandVal * 0.65 + impulse * 0.35);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      this.shards.setMatrixAt(i, dummy.matrix);

      // En modo psicodélico cada esquirla rota el matiz en vivo
      if (psych > 0.05) {
        const h = (baseHsl.h + m.hueShift + t * 0.14 + i * 0.004) % 1;
        this.shardColor.setHSL((h + 1) % 1, 0.92, 0.56 + bandVal * 0.2);
        this.shards.setColorAt(i, this.shardColor);
      }
    }
    this.shards.instanceMatrix.needsUpdate = true;
    if (psych > 0.05 && this.shards.instanceColor) this.shards.instanceColor.needsUpdate = true;

    // Anillos orbitales de energía acompañan al cuerpo
    this.auraGroup.position.y = p.floatY + 0.05;
    this.auraRings.forEach((r, idx) => {
      const dir = idx % 2 === 0 ? 1 : -1;
      r.mesh.rotation.y += dt * (0.28 + idx * 0.12 + rms * 0.9) * dir;
      r.mesh.rotation.z = r.spec.rz + Math.sin(t * 0.7 + idx) * 0.18;
      const sc = 1 + bass * (0.16 + idx * 0.06) + impulse * 0.14;
      r.mesh.scale.setScalar(sc);
      r.mat.opacity = Math.min(0.95, r.baseOp + rms * 0.42 + psych * 0.18);
      if (psych > 0.05) {
        r.mat.color.setHSL((t * 0.1 + idx * 0.28) % 1, 0.9, 0.62);
      }
    });
  }

  computeTargetPose(t, bass, mid, treble, rms, impulse) {
    const breath = Math.sin(t * 1.15);
    const beatLift = bass * 0.26 + impulse * 0.22;

    if (this.animMode === 'pulse') {
      // 02 · GROOVE: baila/conduce ondas en ingravidez al pulso del beat
      const groove = Math.sin(t * 3.1);
      const sway = Math.cos(t * 1.55);
      return {
        bodyPitch: -0.06 + bass * 0.14,
        bodyRoll: sway * 0.09,
        bodyYaw: Math.sin(t * 0.55) * 0.42,
        floatY: 2.02 + Math.abs(groove) * 0.12 + beatLift,
        spineLowerX: -0.05 + groove * 0.08,
        spineUpperX: -0.08 - bass * 0.16,
        spineTwistY: sway * 0.26,
        neckX: -0.05 + groove * 0.1,
        headX: 0.08 + bass * 0.22,
        lShX: -0.52 + Math.sin(t * 2.4) * 0.42,
        lShZ: 0.58 + mid * 0.55,
        lElbX: -0.85 - treble * 0.38,
        rShX: -0.52 + Math.cos(t * 2.4) * 0.42,
        rShZ: -0.58 - mid * 0.55,
        rElbX: -0.85 - treble * 0.38,
        lHipX: -0.18 + Math.sin(t * 2.2) * 0.22,
        lHipZ: 0.1,
        lKneeX: 0.35 + Math.max(0, Math.sin(t * 2.2)) * 0.35,
        lFootX: 0.45,
        rHipX: -0.18 - Math.sin(t * 2.2) * 0.22,
        rHipZ: -0.1,
        rKneeX: 0.35 + Math.max(0, -Math.sin(t * 2.2)) * 0.35,
        rFootX: 0.45,
      };
    }

    if (this.animMode === 'vortex') {
      // 03 · VÓRTICE: espiral psicodélica con brazos abiertos canalizando el campo
      return {
        bodyPitch: -0.22 + Math.sin(t * 0.9) * 0.16,
        bodyRoll: Math.sin(t * 0.7) * 0.22,
        bodyYaw: t * 0.55,
        floatY: 2.18 + Math.sin(t * 1.4) * 0.22 + beatLift,
        spineLowerX: -0.16 - bass * 0.12,
        spineUpperX: -0.18 - mid * 0.18,
        spineTwistY: Math.sin(t * 1.3) * 0.35,
        neckX: -0.26,
        headX: -0.22 - rms * 0.18,
        lShX: -0.15 + Math.sin(t * 1.7) * 0.3,
        lShZ: 1.32 + bass * 0.25,
        lElbX: -0.25 - mid * 0.35,
        rShX: -0.15 - Math.sin(t * 1.7) * 0.3,
        rShZ: -1.32 - bass * 0.25,
        rElbX: -0.25 - mid * 0.35,
        lHipX: -0.08 + Math.sin(t * 1.2) * 0.24,
        lHipZ: 0.14,
        lKneeX: 0.22 + Math.cos(t * 1.2) * 0.18,
        lFootX: 0.65,
        rHipX: 0.22 - Math.sin(t * 1.2) * 0.24,
        rHipZ: -0.12,
        rKneeX: 0.46,
        rFootX: 0.68,
      };
    }

    if (this.animMode === 'meditate') {
      // 04 · OCTAVIA: postura etérea en loto suspendido sobre las ondas
      return {
        bodyPitch: 0.04 + breath * 0.03,
        bodyRoll: Math.sin(t * 0.45) * 0.04,
        bodyYaw: Math.sin(t * 0.3) * 0.25,
        floatY: 2.0 + breath * 0.14 + beatLift * 0.7,
        spineLowerX: 0.02,
        spineUpperX: -0.04 - bass * 0.08,
        spineTwistY: Math.sin(t * 0.5) * 0.08,
        neckX: 0.06,
        headX: 0.08 + breath * 0.05,
        lShX: -0.32,
        lShZ: 0.52 + bass * 0.16,
        lElbX: -1.18 + mid * 0.18,
        rShX: -0.32,
        rShZ: -0.52 - bass * 0.16,
        rElbX: -1.18 + mid * 0.18,
        lHipX: -1.12,
        lHipZ: 0.68,
        lKneeX: 1.85,
        lFootX: 0.35,
        rHipX: -1.12,
        rHipZ: -0.68,
        rKneeX: 1.85,
        rFootX: 0.35,
      };
    }

    // 01 · LEVITATE (Default — pose "Early Morning" arqueada en ingravidez con brazos colgantes)
    return {
      bodyPitch: -0.26 - breath * 0.06 - bass * 0.1,
      bodyRoll: Math.sin(t * 0.45) * 0.06,
      bodyYaw: -0.78 + Math.sin(t * 0.32) * 0.24,
      floatY: 2.06 + breath * 0.16 + beatLift,
      spineLowerX: -0.24 - bass * 0.12,
      spineUpperX: -0.28 - mid * 0.14,
      spineTwistY: Math.sin(t * 0.55) * 0.1,
      neckX: -0.36 - bass * 0.1,
      headX: -0.34 - treble * 0.14,
      // Brazos colgando con gravedad cero suave por delante del torso arqueado (pose Early Morning)
      lShX: -0.66 + breath * 0.08 - mid * 0.1,
      lShZ: 0.12 + bass * 0.08,
      lElbX: -0.14 - treble * 0.15,
      rShX: -0.74 - breath * 0.06 - mid * 0.1,
      rShZ: -0.12 - bass * 0.08,
      rElbX: -0.18 - treble * 0.15,
      // Piernas extendidas hacia abajo con leve flexión etérea y pies en punta
      lHipX: 0.16 + breath * 0.06,
      lHipZ: 0.04,
      lKneeX: 0.28 + bass * 0.12,
      lFootX: 0.62,
      rHipX: 0.24 - breath * 0.06,
      rHipZ: -0.05,
      rKneeX: 0.38 + mid * 0.1,
      rFootX: 0.68,
    };
  }
}
