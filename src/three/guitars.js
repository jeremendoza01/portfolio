import * as THREE from 'three';

// Constructores 3D de luthier (1 unidad ≈ 1 metro) fieles a las referencias en /context:
// 1. Fender Stratocaster 3-Tone Sunburst (mástil y diapasón de arce, puntos negros, pala 70s)
//    — soporta montaje en soporte de piso A-frame de estudio o colgada en pared.
// 2. Electro-acústica Stagg Cutaway Rojo Carmesí (doble binding crema 3D, preamp EQ lateral,
//    interior de abeto visible en la boca, diapasón con binding y clavijero 3+3 cromado).

const std = (color, rough = 0.5, metal = 0.1, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });

function makeCanvasTex(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Coordenadas UV planares normalizadas [0..1] desde el bounding box del cuerpo
function normalizePlanarUVs(geometry) {
  geometry.computeBoundingBox();
  const bb = geometry.boundingBox;
  const dx = bb.max.x - bb.min.x || 1;
  const dy = bb.max.y - bb.min.y || 1;
  const pos = geometry.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uvs[i * 2] = (pos.getX(i) - bb.min.x) / dx;
    uvs[i * 2 + 1] = (pos.getY(i) - bb.min.y) / dy;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return bb;
}

// Soporte de pared acolchado estilo estudio (placa de nogal atornillada a pared + brazo + horquilla en U)
function createWallHanger({ neckY, neckZ, wallZ }) {
  const hanger = new THREE.Group();
  const wood = std(0x2d1e15, 0.52, 0.06);
  const rubber = std(0x131419, 0.86, 0.14);
  const steel = std(0x3b404c, 0.32, 0.86);

  const plaqueThick = 0.022;
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.12, plaqueThick), wood);
  plaque.position.set(0, neckY, wallZ + plaqueThick * 0.5);

  // Tapa metálica de montaje sobre la madera
  const mountCap = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.02, 0.012, 16), steel);
  mountCap.rotation.x = Math.PI / 2;
  mountCap.position.set(0, neckY, wallZ + plaqueThick + 0.004);

  const stemStart = wallZ + plaqueThick;
  const stemEnd = neckZ - 0.012;
  const stemLen = Math.max(0.025, stemEnd - stemStart);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.008, stemLen, 12), steel);
  stem.rotation.x = Math.PI / 2;
  stem.position.set(0, neckY, stemStart + stemLen * 0.5);

  // Horquilla acolchada en U que abraza el mástil justo debajo de la cejuela sin flotar
  const forkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.031, neckY + 0.011, neckZ + 0.034),
    new THREE.Vector3(-0.028, neckY + 0.001, neckZ + 0.004),
    new THREE.Vector3(0, neckY - 0.002, stemEnd),
    new THREE.Vector3(0.028, neckY + 0.001, neckZ + 0.004),
    new THREE.Vector3(0.031, neckY + 0.011, neckZ + 0.034),
  ]);
  const yoke = new THREE.Mesh(new THREE.TubeGeometry(forkCurve, 26, 0.0075, 8, false), rubber);

  // Topes de goma redondeados en las puntas
  [-0.031, 0.031].forEach((tx) => {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 10), rubber);
    cap.position.set(tx, neckY + 0.011, neckZ + 0.034);
    hanger.add(cap);
  });

  hanger.add(plaque, mountCap, stem, yoke);
  return hanger;
}

// Soporte de piso plegable A-Frame de estudio (base estable en y = 0 + contacto exacto a -12.6°)
function createAFrameStand() {
  const stand = new THREE.Group();
  const frameMat = std(0x14161c, 0.42, 0.72);
  const foamMat = std(0x101116, 0.92, 0.05);
  const chrome = std(0xcfd5e0, 0.2, 0.9);

  // Dos bastidores laterales en A alineados exactamente con el respaldo (+0.024) y el apoyo inferior (+0.125)
  [-0.136, 0.136].forEach((sx) => {
    // Pata delantera con inclinación natural de -12.6°
    const frontLegCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx, 0.012, 0.16),
      new THREE.Vector3(sx * 0.88, 0.21, 0.088),
      new THREE.Vector3(sx * 0.76, 0.398, 0.022),
    ]);
    const frontLeg = new THREE.Mesh(new THREE.TubeGeometry(frontLegCurve, 12, 0.0095, 8, false), frameMat);

    // Pata trasera de apoyo formando el triángulo estable
    const rearLegCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.76, 0.398, 0.022),
      new THREE.Vector3(sx * 0.9, 0.205, -0.078),
      new THREE.Vector3(sx, 0.012, -0.178),
    ]);
    const rearLeg = new THREE.Mesh(new THREE.TubeGeometry(rearLegCurve, 12, 0.009, 8, false), frameMat);

    // Horquillas inferiores acolchadas donde apoya el borde inferior del cuerpo (y ≈ 0.105, z ≈ 0.125)
    const cradleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.9, 0.112, 0.108),
      new THREE.Vector3(sx * 0.9, 0.095, 0.145),
      new THREE.Vector3(sx * 0.9, 0.11, 0.178),
      new THREE.Vector3(sx * 0.9, 0.142, 0.188),
    ]);
    const cradle = new THREE.Mesh(new THREE.TubeGeometry(cradleCurve, 16, 0.012, 10, false), foamMat);

    // Pies de goma antideslizantes apoyados en y = 0
    [0.16, -0.178].forEach((fz) => {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.02, 12), foamMat);
      foot.position.set(sx, 0.01, fz);
      stand.add(foot);
    });

    // Perno bisagra superior
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.026, 10), chrome);
    pin.rotation.z = Math.PI / 2;
    pin.position.set(sx * 0.76, 0.398, 0.022);

    stand.add(frontLeg, rearLeg, cradle, pin);
  });

  // Travesaño trasero superior con funda de espuma tocando el dorso del cuerpo (z_front ≈ +0.037)
  const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.225, 12), foamMat);
  topBar.rotation.z = Math.PI / 2;
  topBar.position.set(0, 0.388, 0.024);

  const midBar = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.24, 10), frameMat);
  midBar.rotation.z = Math.PI / 2;
  midBar.position.set(0, 0.16, -0.092);

  stand.add(topBar, midBar);
  return stand;
}

// Forma de cápsula/estadio 2D para cubiertas de pastillas single-coil
function makeStadiumShape(w, h) {
  const s = new THREE.Shape();
  const r = h / 2;
  const hw = w / 2 - r;
  s.absarc(-hw, 0, r, Math.PI / 2, (Math.PI * 3) / 2, false);
  s.lineTo(hw, -r);
  s.absarc(hw, 0, r, -Math.PI / 2, Math.PI / 2, false);
  s.closePath();
  return s;
}

// Mástil ahusado realista (de la cejuela al talón)
function createTaperedBoard(length, nutW, heelW, thickness, material) {
  const shape = new THREE.Shape();
  const halfL = length / 2;
  shape.moveTo(-heelW / 2, -halfL);
  shape.lineTo(heelW / 2, -halfL);
  shape.lineTo(nutW / 2, halfL);
  shape.lineTo(-nutW / 2, halfL);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.0014,
    bevelSize: 0.001,
    bevelSegments: 2,
  });
  geo.center();
  return new THREE.Mesh(geo, material);
}

// Crea una banda 3D de binding siguiendo el contorno de un THREE.Shape (visible desde cualquier ángulo)
function createBindingRim(shape, { offsetX = 0, offsetY = 0, z = 0, width = 0.0036, depth = 0.0032, color = 0xf5eedc }) {
  const pts = shape.getPoints(96);
  const path = new THREE.CatmullRomCurve3(
    pts.map((p) => new THREE.Vector3(p.x + offsetX, p.y + offsetY, z)),
    true,
    'centripetal'
  );
  const geo = new THREE.TubeGeometry(path, 128, width * 0.52, 6, true);
  // Aplanamos levemente en Z para que abrace el borde como filete de luthier
  geo.scale(1, 1, depth / Math.max(0.001, width));
  return new THREE.Mesh(geo, std(color, 0.34, 0.03));
}

// ───────────────────────────────────────────────────────────────────────────────
// 1. GUITARRA ELÉCTRICA: FENDER STRATOCASTER 3-TONE SUNBURST + DIAPASÓN DE ARCE
//    Fiel a context/stratocaster.jpg:
//    - Sunburst siguiendo la silueta exacta (centro ámbar-tabaco cálido → bordes negro espresso)
//    - Golpeador blanco-pergamino 3 capas con 11 tornillos + 3 single-coil con polos escalonados
//    - Puente trémolo sincronizado + palanca + jack hundido diagonal cromado
//    - Mástil y diapasón 100% arce dorado con puntos NEGROS + tapón de alma de nogal
//    - Pala ancha estilo 70s con 6 clavijas en línea cromadas, 2 bajacuerdas y decal
// ───────────────────────────────────────────────────────────────────────────────
export function buildElectricStratGuitar({ mount = 'stand', withWallHanger = false } = {}) {
  const root = new THREE.Group();
  const guitar = new THREE.Group();

  // Silueta oficial Stratocaster con cintura desplazada (offset) y cuerno superior largo
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(0.015, -0.232);
  // Lóbulo inferior derecho (levemente más bajo y lleno, asimetría clásica Fender)
  bodyShape.bezierCurveTo(0.118, -0.236, 0.168, -0.175, 0.164, -0.095);
  // Cintura derecha (más baja que la izquierda)
  bodyShape.bezierCurveTo(0.159, -0.035, 0.114, -0.004, 0.118, 0.056);
  // Cuerno inferior derecho (agudos)
  bodyShape.bezierCurveTo(0.122, 0.108, 0.148, 0.144, 0.122, 0.166);
  bodyShape.bezierCurveTo(0.098, 0.184, 0.072, 0.15, 0.056, 0.12);
  bodyShape.bezierCurveTo(0.046, 0.102, 0.034, 0.108, 0.029, 0.13);
  // Bolsillo del mástil
  bodyShape.lineTo(-0.029, 0.13);
  // Cuerno superior izquierdo (graves — largo, estilizado y curvado hacia adentro)
  bodyShape.bezierCurveTo(-0.042, 0.134, -0.058, 0.194, -0.095, 0.228);
  bodyShape.bezierCurveTo(-0.126, 0.252, -0.156, 0.214, -0.144, 0.152);
  // Cintura izquierda (más alta que la derecha)
  bodyShape.bezierCurveTo(-0.134, 0.102, -0.11, 0.068, -0.121, 0.018);
  // Lóbulo inferior izquierdo
  bodyShape.bezierCurveTo(-0.136, -0.045, -0.172, -0.102, -0.16, -0.162);
  bodyShape.bezierCurveTo(-0.146, -0.212, -0.078, -0.228, 0.015, -0.232);

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.0085,
    bevelSize: 0.0085,
    bevelSegments: 6,
    curveSegments: 40,
  });
  bodyGeo.translate(0, 0, -0.016);
  const bb = normalizePlanarUVs(bodyGeo);

  // Textura 3-Tone Tobacco/Amber Sunburst pintada siguiendo la SILUETA EXACTA del cuerpo
  const bodyPts = bodyShape.getPoints(96);
  const sunburstTex = makeCanvasTex(512, 640, (ctx, w, h) => {
    const dx = bb.max.x - bb.min.x;
    const dy = bb.max.y - bb.min.y;
    const toPx = (x, y) => [((x - bb.min.x) / dx) * w, (1 - (y - bb.min.y) / dy) * h];

    // Base negro espresso brillante en bordes y cuernos
    ctx.fillStyle = '#0c0605';
    ctx.fillRect(0, 0, w, h);

    // Dibuja el contorno desplazado hacia adentro con difuminado para lograr el degradado perimetral real
    const drawInset = (scaleX, scaleY, shiftY, blur, color) => {
      ctx.save();
      ctx.filter = `blur(${blur}px)`;
      ctx.fillStyle = color;
      ctx.beginPath();
      bodyPts.forEach((p, idx) => {
        const sx = p.x * scaleX;
        const sy = (p.y - shiftY) * scaleY + shiftY;
        const [px, py] = toPx(sx, sy);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    // Transición tabaco oscuro → castaño cálido → ámbar dorado central (como context/stratocaster.jpg)
    drawInset(0.84, 0.84, -0.045, 22, '#3d1508');
    drawInset(0.71, 0.72, -0.055, 20, '#7c350f');
    drawInset(0.56, 0.57, -0.06, 18, '#b5631c');
    drawInset(0.38, 0.4, -0.065, 16, '#cc7b26');

    // Vetas verticales realistas de madera de aliso bajo la laca
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    for (let x = 0; x < w; x += 2.5) {
      const wave = Math.sin(x * 0.065) * 16 + Math.cos(x * 0.025) * 9;
      ctx.strokeStyle = x % 5 === 0 ? 'rgba(48, 22, 8, 0.24)' : 'rgba(92, 46, 18, 0.12)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + wave, h * 0.35, x - wave, h * 0.7, x + wave * 0.5, h);
      ctx.stroke();
    }
    ctx.restore();
  });

  const bodyMat = new THREE.MeshPhysicalMaterial({
    map: sunburstTex,
    roughness: 0.14,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  guitar.add(new THREE.Mesh(bodyGeo, bodyMat));

  const frontZ = 0.0245;

  // Golpeador Stratocaster blanco-pergamino 3 capas (blanco/negro/blanco) con contorno fiel
  const pgShape = new THREE.Shape();
  pgShape.moveTo(-0.028, 0.13);
  pgShape.lineTo(0.028, 0.13);
  pgShape.bezierCurveTo(0.046, 0.104, 0.072, 0.118, 0.092, 0.136);
  pgShape.bezierCurveTo(0.11, 0.114, 0.102, 0.066, 0.108, 0.012);
  pgShape.bezierCurveTo(0.118, -0.048, 0.136, -0.108, 0.104, -0.16);
  pgShape.bezierCurveTo(0.084, -0.186, 0.056, -0.168, 0.05, -0.134);
  pgShape.lineTo(0.046, -0.096);
  pgShape.lineTo(-0.048, -0.096);
  pgShape.bezierCurveTo(-0.062, -0.062, -0.092, -0.036, -0.106, 0.022);
  pgShape.bezierCurveTo(-0.116, 0.074, -0.098, 0.13, -0.066, 0.158);
  pgShape.bezierCurveTo(-0.048, 0.162, -0.036, 0.138, -0.028, 0.13);

  const parchmentMat = std(0xf4f2e8, 0.28, 0.03);
  const vintageCreamMat = std(0xf1ead6, 0.32, 0.04);
  const chromeMat = std(0xe5e9f2, 0.12, 0.96);
  const darkChromeMat = std(0x22252e, 0.28, 0.8);
  const blackMat = std(0x131418, 0.45, 0.18);

  const pgMidBlack = new THREE.Mesh(
    new THREE.ExtrudeGeometry(pgShape, { depth: 0.0022, bevelEnabled: false }),
    blackMat
  );
  pgMidBlack.position.set(0, 0, frontZ - 0.0004);

  const pgTop = new THREE.Mesh(
    new THREE.ExtrudeGeometry(pgShape, {
      depth: 0.0025,
      bevelEnabled: true,
      bevelThickness: 0.0007,
      bevelSize: 0.0007,
      bevelSegments: 2,
    }),
    parchmentMat
  );
  pgTop.position.set(0, 0, frontZ + 0.0009);
  guitar.add(pgMidBlack, pgTop);

  // 11 tornillos cromados reales del golpeador Fender
  const screwGeo = new THREE.CylinderGeometry(0.0021, 0.0021, 0.0016, 8);
  screwGeo.rotateX(Math.PI / 2);
  [
    [-0.062, 0.146], [-0.095, 0.088], [-0.097, 0.022], [-0.078, -0.044], [-0.046, -0.086],
    [0.046, -0.088], [0.062, -0.156], [0.102, -0.142], [0.112, -0.048], [0.099, 0.058], [0.082, 0.122],
  ].forEach(([sx, sy]) => {
    const sc = new THREE.Mesh(screwGeo, chromeMat);
    sc.position.set(sx, sy, frontZ + 0.0042);
    guitar.add(sc);
  });

  // 3 Pastillas Single-Coil con cubiertas redondeadas tipo estadio, 6 polos escalonados y 2 tornillos
  const puGeo = new THREE.ExtrudeGeometry(makeStadiumShape(0.072, 0.0175), {
    depth: 0.01,
    bevelEnabled: true,
    bevelThickness: 0.0014,
    bevelSize: 0.0012,
    bevelSegments: 2,
  });
  puGeo.center();
  const poleGeo = new THREE.CylinderGeometry(0.0023, 0.0023, 0.0045, 10);
  poleGeo.rotateX(Math.PI / 2);
  const staggerZ = [0.0052, 0.0056, 0.0065, 0.0063, 0.0051, 0.0056];

  [
    { y: 0.064, rot: 0.0 },
    { y: 0.006, rot: 0.0 },
    { y: -0.055, rot: -0.18 }, // Pastilla del puente inclinada clásica Strat
  ].forEach((p) => {
    const pu = new THREE.Group();
    pu.add(new THREE.Mesh(puGeo, parchmentMat));
    for (let i = 0; i < 6; i++) {
      const pole = new THREE.Mesh(poleGeo, chromeMat);
      pole.position.set(-0.025 + i * 0.01, 0, staggerZ[i]);
      pu.add(pole);
    }
    [-0.04, 0.04].forEach((mx) => {
      const ms = new THREE.Mesh(screwGeo, chromeMat);
      ms.position.set(mx, 0, -0.001);
      pu.add(ms);
    });
    pu.position.set(0, p.y, frontZ + 0.0072);
    pu.rotation.z = p.rot;
    guitar.add(pu);
  });

  // Selector de 5 posiciones + 3 perillas vintage top-hat (Volumen, Tono 1, Tono 2)
  const swSlot = new THREE.Mesh(new THREE.BoxGeometry(0.0038, 0.03, 0.002), blackMat);
  swSlot.position.set(0.078, -0.04, frontZ + 0.0043);
  swSlot.rotation.z = -0.24;
  const swTip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0042, 0.008, 4, 8), vintageCreamMat);
  swTip.position.set(0.08, -0.034, frontZ + 0.0115);
  swTip.rotation.set(0.18, 0, -0.24);
  guitar.add(swSlot, swTip);

  [
    [0.062, -0.075],
    [0.082, -0.115],
    [0.096, -0.153],
  ].forEach(([kx, ky]) => {
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.0135, 0.0038, 20), vintageCreamMat);
    skirt.rotation.x = Math.PI / 2;
    skirt.position.set(kx, ky, frontZ + 0.0056);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0096, 0.0106, 0.011, 20), vintageCreamMat);
    cap.rotation.x = Math.PI / 2;
    cap.position.set(kx, ky, frontZ + 0.0108);
    guitar.add(skirt, cap);
  });

  // Puente trémolo sincronizado cromado con 6 tornillos pivote, 6 selletas individuales y palanca
  const bridgeGroup = new THREE.Group();
  const bridgePlate = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.042, 0.0055), chromeMat);
  bridgeGroup.add(bridgePlate);
  for (let i = 0; i < 6; i++) {
    const sx = -0.0265 + i * 0.0106;
    const pivot = new THREE.Mesh(screwGeo, chromeMat);
    pivot.position.set(sx, 0.016, 0.0035);
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.0094, 0.019, 0.0085), chromeMat);
    saddle.position.set(sx, -0.003 + (i % 2) * 0.0022, 0.0055);
    bridgeGroup.add(pivot, saddle);
  }
  const whammyCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.035, -0.014, 0.004),
    new THREE.Vector3(0.035, -0.014, 0.028),
    new THREE.Vector3(0.048, 0.025, 0.033),
    new THREE.Vector3(0.036, 0.072, 0.028),
  ]);
  const whammy = new THREE.Mesh(new THREE.TubeGeometry(whammyCurve, 18, 0.0021, 8, false), chromeMat);
  const whammyTip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0038, 0.015, 4, 8), vintageCreamMat);
  whammyTip.position.set(0.035, 0.08, 0.027);
  whammyTip.rotation.z = 0.22;
  bridgeGroup.add(whammy, whammyTip);
  bridgeGroup.position.set(0, -0.128, frontZ + 0.0038);
  guitar.add(bridgeGroup);

  // Jack plate hundido cromado tipo "bote" diagonal característico de la Stratocaster
  const jackGroup = new THREE.Group();
  const jackPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.0155, 0.0045, 22), chromeMat);
  jackPlate.rotation.x = Math.PI / 2;
  jackPlate.scale.set(0.68, 1.95, 1);
  const jackCavity = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.008, 0.0052, 16), darkChromeMat);
  jackCavity.rotation.x = Math.PI / 2;
  jackCavity.scale.set(0.65, 1.6, 1);
  jackCavity.position.set(0, 0.002, 0.0005);
  const jackNut = new THREE.Mesh(new THREE.CylinderGeometry(0.0052, 0.0052, 0.006, 6), chromeMat);
  jackNut.rotation.x = Math.PI / 2;
  jackNut.position.set(0, -0.008, 0.003);
  jackGroup.add(jackPlate, jackCavity, jackNut);
  jackGroup.position.set(0.03, -0.188, frontZ + 0.0012);
  jackGroup.rotation.z = 0.62;
  guitar.add(jackGroup);

  // Botones de correa cromados (base inferior + punta del cuerno superior)
  const strapBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.0058, 0.0042, 0.01, 12), chromeMat);
  strapBtn.position.set(0.012, -0.238, 0);
  const strapTop = strapBtn.clone();
  strapTop.position.set(-0.118, 0.232, 0);
  strapTop.rotation.z = 0.56;
  guitar.add(strapBtn, strapTop);

  // --- MÁSTIL Y DIAPASÓN 100% DE ARCE DORADO CON PUNTOS NEGROS (context/stratocaster.jpg) ---
  const neckLen = 0.478;
  const neckStartY = 0.122;
  const neckEndY = neckStartY + neckLen; // y = 0.600 (cejuela)
  const nutW = 0.0425;
  const heelW = 0.056;

  const mapleTex = makeCanvasTex(128, 512, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#d39d4e');
    grad.addColorStop(0.5, '#e8bc6e');
    grad.addColorStop(1, '#d39d4e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'multiply';
    for (let x = 0; x < w; x += 3) {
      ctx.strokeStyle = x % 6 === 0 ? 'rgba(135, 85, 32, 0.14)' : 'rgba(165, 110, 48, 0.08)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + Math.sin(x * 0.2) * 3, h * 0.4, x - Math.sin(x * 0.2) * 3, h * 0.7, x, h);
      ctx.stroke();
    }
  });

  const mapleNeckMat = new THREE.MeshPhysicalMaterial({
    map: mapleTex,
    roughness: 0.24,
    metalness: 0.02,
    clearcoat: 0.68,
    clearcoatRoughness: 0.16,
  });

  const neckBack = createTaperedBoard(neckLen, nutW, heelW, 0.0175, mapleNeckMat);
  neckBack.position.set(0, neckStartY + neckLen / 2, 0.0075);
  guitar.add(neckBack);

  const fretboard = createTaperedBoard(neckLen + 0.01, nutW, heelW, 0.0055, mapleNeckMat);
  fretboard.position.set(0, neckStartY + neckLen / 2, 0.0205);
  guitar.add(fretboard);

  // Cejuela de hueso marfil + tapón de alma de nogal oscuro sobre la cejuela
  const nut = new THREE.Mesh(new THREE.BoxGeometry(nutW, 0.0046, 0.0068), vintageCreamMat);
  nut.position.set(0, neckEndY, 0.0245);
  const trussPlug = new THREE.Mesh(new THREE.CapsuleGeometry(0.0036, 0.0085, 4, 8), std(0x2d180e, 0.55, 0.05));
  trussPlug.position.set(0, neckEndY + 0.009, 0.0178);
  guitar.add(nut, trussPlug);

  // 21 trastes logarítmicos + incrustaciones circulares NEGRAS (fiel a stratocaster.jpg)
  const scaleLen = 0.648;
  const fretPts = [];
  const inlayGeo = new THREE.CircleGeometry(0.0033, 14);
  const blackInlayMat = new THREE.MeshBasicMaterial({ color: 0x16120f });

  for (let n = 1; n <= 21; n++) {
    const y = neckEndY - scaleLen * (1 - Math.pow(2, -n / 12));
    if (y < neckStartY - 0.006) break;
    const t = (neckEndY - y) / neckLen;
    const hw = (nutW + (heelW - nutW) * t) * 0.49;
    fretPts.push(-hw, y, 0.0243, hw, y, 0.0243);

    const prevY = neckEndY - scaleLen * (1 - Math.pow(2, -(n - 1) / 12));
    const midY = (y + prevY) / 2;
    if ([3, 5, 7, 9, 15, 17, 19, 21].includes(n)) {
      const dot = new THREE.Mesh(inlayGeo, blackInlayMat);
      dot.position.set(0, midY, 0.0245);
      guitar.add(dot);
    } else if (n === 12) {
      [-0.0108, 0.0108].forEach((dx) => {
        const dot = new THREE.Mesh(inlayGeo, blackInlayMat);
        dot.position.set(dx, midY, 0.0245);
        guitar.add(dot);
      });
    }
  }
  const fretGeo = new THREE.BufferGeometry();
  fretGeo.setAttribute('position', new THREE.Float32BufferAttribute(fretPts, 3));
  guitar.add(new THREE.LineSegments(fretGeo, new THREE.LineBasicMaterial({ color: 0xd9dee8 })));

  // --- PALA ANCHA ESTILO FENDER STRATOCASTER 70s (6 CLAVIJAS EN LÍNEA) ---
  const hsShape = new THREE.Shape();
  hsShape.moveTo(-nutW / 2, 0);
  hsShape.lineTo(nutW / 2, 0);
  // Curva cóncava derecha hacia la barriga ancha estilo 70s
  hsShape.bezierCurveTo(0.026, 0.026, 0.044, 0.044, 0.052, 0.068);
  hsShape.bezierCurveTo(0.059, 0.094, 0.046, 0.132, 0.044, 0.158);
  // Punta bulbosa redondeada icónica de Fender 70s
  hsShape.bezierCurveTo(0.044, 0.194, 0.01, 0.214, -0.016, 0.196);
  hsShape.bezierCurveTo(-0.036, 0.182, -0.034, 0.146, -0.028, 0.098);
  hsShape.bezierCurveTo(-0.024, 0.058, -0.023, 0.024, -nutW / 2, 0);

  const hsGeo = new THREE.ExtrudeGeometry(hsShape, {
    depth: 0.0145,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 3,
    curveSegments: 28,
  });
  normalizePlanarUVs(hsGeo);
  const hsMesh = new THREE.Mesh(hsGeo, mapleNeckMat);
  hsMesh.position.set(0, neckEndY - 0.002, 0.001);
  guitar.add(hsMesh);

  // Decal negro clásico en la pala (Fender STRATOCASTER)
  const logoTex = makeCanvasTex(320, 110, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#15100b';
    ctx.font = 'italic 700 42px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Fender', 18, h * 0.48);
    ctx.font = '700 18px "Arial Narrow", sans-serif';
    ctx.fillText('STRATOCASTER', 152, h * 0.56);
  });
  const logo = new THREE.Mesh(
    new THREE.PlaneGeometry(0.112, 0.036),
    new THREE.MeshBasicMaterial({ map: logoTex, transparent: true })
  );
  logo.position.set(0.014, neckEndY + 0.106, 0.0182);
  logo.rotation.z = Math.PI / 2 - 0.15;
  guitar.add(logo);

  // 2 Bajacuerdas (string trees) cromados en la pala
  [
    [0.008, neckEndY + 0.068],
    [0.002, neckEndY + 0.108],
  ].forEach(([tx, ty]) => {
    const tree = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.0045, 0.0055), chromeMat);
    tree.position.set(tx, ty, 0.02);
    guitar.add(tree);
  });

  // 6 clavijas en línea cromadas (bujes frontales + postes + paletas metálicas en el borde izquierdo)
  const strPts = [];
  for (let i = 0; i < 6; i++) {
    const py = neckEndY + 0.03 + i * 0.0255;
    const px = -0.0145 - i * 0.0014;
    const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.0056, 0.0056, 0.003, 6), chromeMat);
    ferrule.rotation.x = Math.PI / 2;
    ferrule.position.set(px, py, 0.018);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.0034, 0.015, 10), chromeMat);
    post.rotation.x = Math.PI / 2;
    post.position.set(px, py, 0.022);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0024, 0.0024, 0.018, 8), chromeMat);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.set(px - 0.016, py, 0.008);
    const btn = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.0115, 0.005), chromeMat);
    btn.position.set(px - 0.028, py, 0.008);
    guitar.add(ferrule, post, shaft, btn);

    // Cuerda tensada: selleta → cejuela → clavija
    const xb = -0.0265 + i * 0.0106;
    const xn = -0.017 + i * 0.0068;
    strPts.push(xb, -0.128, frontZ + 0.0125, xn, neckEndY, 0.0285, xn, neckEndY, 0.0285, px, py, 0.026);
  }
  const strGeo = new THREE.BufferGeometry();
  strGeo.setAttribute('position', new THREE.Float32BufferAttribute(strPts, 3));
  guitar.add(
    new THREE.LineSegments(strGeo, new THREE.LineBasicMaterial({ color: 0xecf0f8, transparent: true, opacity: 0.88 }))
  );

  // Montaje en soporte de piso A-frame (perspectiva natural reclinada) o soporte de pared
  const useStand = mount === 'stand' && !withWallHanger;
  if (useStand) {
    const stand = createAFrameStand();
    root.add(stand);

    // Apoya la base del cuerpo en la cuna (y=0.105, z=0.125) y el dorso toca el respaldo (z=+0.037)
    guitar.position.set(0, 0.331, 0.074);
    guitar.rotation.set(-0.22, 0, -0.028);
    root.add(guitar);
  } else {
    root.add(guitar);
    if (withWallHanger || mount === 'wall') {
      const hanger = createWallHanger({ neckY: neckEndY + 0.006, neckZ: 0.012, wallZ: -0.072 });
      root.add(hanger);
    }
  }

  return root;
}

// ───────────────────────────────────────────────────────────────────────────────
// 2. GUITARRA ELECTRO-ACÚSTICA STAGG CUTAWAY ROJO CARMESÍ
//    Fiel a context/acustica.png:
//    - Laca rojo carmesí brillante transparente con veta fina vertical
//    - Doble binding crema 3D real (tapa delantera + fondo trasero)
//    - Módulo negro de Preamp/EQ activo en el costado superior izquierdo
//    - Boca con interior natural de abeto sombreado + roseta multi-anillo + golpeador lágrima negro
//    - Puente esculpido de palorrosa con 6 pines blancos
//    - Diapasón de palorrosa con binding crema a ambos lados + talón de caoba
//    - Clavijero asimétrico Stagg rojo brillante con 6 clavijas 3+3 CROMADAS y decal dorado
// ───────────────────────────────────────────────────────────────────────────────
export function buildRedAcousticGuitar({ withWallHanger = true, wallOffsetZ = -0.12 } = {}) {
  const root = new THREE.Group();
  const guitar = new THREE.Group();

  // Silueta Grand Auditorium con cutaway definido en el hombro derecho (fiel a acustica.png)
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(0.0, -0.252);
  // Lóbulo inferior derecho amplio y redondeado
  bodyShape.bezierCurveTo(0.148, -0.252, 0.198, -0.174, 0.194, -0.084);
  bodyShape.bezierCurveTo(0.19, -0.014, 0.124, 0.01, 0.124, 0.056);
  // Cutaway estilizado Stagg (hombro derecho marcado descendiendo con curva suave)
  bodyShape.bezierCurveTo(0.124, 0.094, 0.145, 0.132, 0.132, 0.16);
  bodyShape.bezierCurveTo(0.118, 0.178, 0.078, 0.148, 0.052, 0.188);
  bodyShape.bezierCurveTo(0.04, 0.208, 0.03, 0.23, 0.025, 0.244);
  bodyShape.lineTo(-0.025, 0.244);
  // Hombro superior izquierdo lleno
  bodyShape.bezierCurveTo(-0.118, 0.244, -0.162, 0.19, -0.156, 0.114);
  bodyShape.bezierCurveTo(-0.152, 0.066, -0.12, 0.04, -0.124, -0.008);
  bodyShape.bezierCurveTo(-0.13, -0.062, -0.198, -0.098, -0.194, -0.164);
  bodyShape.bezierCurveTo(-0.19, -0.226, -0.118, -0.252, 0.0, -0.252);

  const depth = 0.096;
  const bevel = 0.0045;
  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: 0.0042,
    bevelSegments: 4,
    curveSegments: 42,
  });

  bodyGeo.computeBoundingBox();
  const rawCenter = new THREE.Vector3();
  bodyGeo.boundingBox.getCenter(rawCenter);
  bodyGeo.translate(-rawCenter.x, -rawCenter.y, -rawCenter.z);
  normalizePlanarUVs(bodyGeo);

  const ox = -rawCenter.x;
  const oy = -rawCenter.y;
  const frontZ = depth / 2 + bevel;
  const backZ = -(depth / 2 + bevel);

  // Textura rojo carmesí vivo laqueado con veta fina vertical de abeto (como context/acustica.png)
  const redWoodTex = makeCanvasTex(512, 640, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.54, w * 0.06, w * 0.5, h * 0.5, w * 0.62);
    grad.addColorStop(0.0, '#d01216');
    grad.addColorStop(0.55, '#a80b10');
    grad.addColorStop(0.88, '#7e080c');
    grad.addColorStop(1.0, '#5a0508');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'multiply';
    for (let x = 0; x < w; x += 2) {
      ctx.strokeStyle = x % 4 === 0 ? 'rgba(65, 6, 8, 0.15)' : 'rgba(120, 14, 16, 0.07)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  });

  const redLacquerMat = new THREE.MeshPhysicalMaterial({
    map: redWoodTex,
    roughness: 0.13,
    metalness: 0.03,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  guitar.add(new THREE.Mesh(bodyGeo, redLacquerMat));

  // DOBLE BINDING CREMA 3D (tapa delantera Y fondo trasero — clave en la vista 3/4 de acustica.png)
  const frontBinding = createBindingRim(bodyShape, {
    offsetX: ox,
    offsetY: oy,
    z: frontZ - 0.001,
    width: 0.0048,
    depth: 0.0034,
    color: 0xf5eedb,
  });
  const backBinding = createBindingRim(bodyShape, {
    offsetX: ox,
    offsetY: oy,
    z: backZ + 0.001,
    width: 0.0048,
    depth: 0.0034,
    color: 0xf5eedb,
  });
  guitar.add(frontBinding, backBinding);

  // MÓDULO PREAMP / EQ ACTIVO NEGRO EN EL COSTADO SUPERIOR IZQUIERDO (característico de acustica.png)
  const preamp = new THREE.Group();
  const eqBody = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.076, 0.044), std(0x111216, 0.45, 0.2));
  preamp.add(eqBody);
  // 4 micro-controles / sliders de EQ + pequeño LED rojo
  for (let s = 0; s < 4; s++) {
    const slider = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.006, 0.016), std(0x2d303a, 0.4, 0.4));
    slider.position.set(-0.0055, -0.022 + s * 0.014, -0.003 + (s % 2) * 0.006);
    preamp.add(slider);
  }
  const eqLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.0024, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xff3b3b })
  );
  eqLed.position.set(-0.0065, 0.028, 0.012);
  preamp.add(eqLed);
  preamp.position.set(-0.153 + ox, 0.122 + oy, 0.0);
  preamp.rotation.z = -0.16;
  guitar.add(preamp);

  // Boca con interior cálido de madera natural de abeto + sombra profunda + etiqueta interior
  const holeY = 0.056 + oy;
  const soundholeTex = makeCanvasTex(256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    // Fondo interior de madera natural cálida
    ctx.fillStyle = '#c8a679';
    ctx.fillRect(0, 0, w, h);
    // Veta sutil interior + refuerzos (bracing)
    for (let x = 0; x < w; x += 4) {
      ctx.fillStyle = x % 8 === 0 ? 'rgba(90, 58, 28, 0.12)' : 'rgba(255, 238, 210, 0.08)';
      ctx.fillRect(x, 0, 2, h);
    }
    // Etiqueta interna de luthier
    ctx.fillStyle = 'rgba(242, 234, 214, 0.85)';
    ctx.fillRect(cx - 46, cy - 30, 92, 58);
    ctx.strokeStyle = 'rgba(130, 42, 34, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - 42, cy - 26, 84, 50);
    // Sombra profunda de la cavidad de la caja
    const sh = ctx.createRadialGradient(cx - 12, cy - 10, w * 0.06, cx, cy, w * 0.5);
    sh.addColorStop(0.0, 'rgba(20, 10, 5, 0.28)');
    sh.addColorStop(0.62, 'rgba(16, 7, 4, 0.62)');
    sh.addColorStop(1.0, 'rgba(8, 3, 2, 0.96)');
    ctx.fillStyle = sh;
    ctx.fillRect(0, 0, w, h);
  });

  const hole = new THREE.Mesh(
    new THREE.CircleGeometry(0.051, 40),
    new THREE.MeshBasicMaterial({ map: soundholeTex })
  );
  hole.position.set(ox, holeY, frontZ + 0.0012);

  // Roseta concéntrica múltiple blanco/negro (fiel a acustica.png)
  const rosetteRings = [
    [0.051, 0.054, 0x150e0c],
    [0.054, 0.0568, 0xf4eddc],
    [0.0568, 0.0598, 0x150e0c],
    [0.0598, 0.0628, 0xf4eddc],
    [0.0628, 0.0652, 0x150e0c],
    [0.0652, 0.0672, 0xf4eddc],
  ];
  rosetteRings.forEach(([rIn, rOut, col]) => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(rIn, rOut, 44), new THREE.MeshBasicMaterial({ color: col }));
    ring.position.set(ox, holeY, frontZ + 0.0015);
    guitar.add(ring);
  });
  guitar.add(hole);

  // Golpeador lágrima negro brillante junto a la boca
  const tear = new THREE.Shape();
  tear.moveTo(0.054, 0.038);
  tear.bezierCurveTo(0.078, 0.042, 0.118, -0.012, 0.128, -0.066);
  tear.bezierCurveTo(0.134, -0.11, 0.098, -0.13, 0.066, -0.11);
  tear.bezierCurveTo(0.046, -0.096, 0.056, -0.048, 0.049, -0.006);
  tear.bezierCurveTo(0.044, 0.016, 0.046, 0.032, 0.054, 0.038);
  const pickguard = new THREE.Mesh(
    new THREE.ShapeGeometry(tear, 24),
    new THREE.MeshPhysicalMaterial({ color: 0x09090c, roughness: 0.16, metalness: 0.06, clearcoat: 0.92 })
  );
  pickguard.position.set(ox, holeY - 0.016, frontZ + 0.0018);
  guitar.add(pickguard);

  // Puente esculpido tipo "belly bridge" de palorrosa oscuro + selleta inclinada + 6 pines blancos
  const rosewoodMat = std(0x2d1a14, 0.48, 0.05);
  const ivoryMat = std(0xf5eedb, 0.32, 0.04);
  const chromeMat = std(0xe5e9f2, 0.12, 0.96);
  const bridgeY = -0.112 + oy;

  const bridgeShape = new THREE.Shape();
  bridgeShape.moveTo(-0.076, 0.012);
  bridgeShape.lineTo(0.076, 0.012);
  bridgeShape.lineTo(0.072, -0.01);
  bridgeShape.bezierCurveTo(0.042, -0.012, 0.034, -0.022, 0.0, -0.022);
  bridgeShape.bezierCurveTo(-0.034, -0.022, -0.042, -0.012, -0.072, -0.01);
  bridgeShape.closePath();

  const bridgeGeo = new THREE.ExtrudeGeometry(bridgeShape, {
    depth: 0.0095,
    bevelEnabled: true,
    bevelThickness: 0.0015,
    bevelSize: 0.0012,
    bevelSegments: 2,
  });
  const bridgeMesh = new THREE.Mesh(bridgeGeo, rosewoodMat);
  bridgeMesh.position.set(ox, bridgeY, frontZ + 0.0005);

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.0036, 0.0075), ivoryMat);
  saddle.position.set(ox, bridgeY + 0.002, frontZ + 0.0115);
  saddle.rotation.z = -0.04;
  guitar.add(bridgeMesh, saddle);

  for (let i = 0; i < 6; i++) {
    const px = ox - 0.0275 + i * 0.011;
    const py = bridgeY - 0.0085 - Math.sin((i / 5) * Math.PI) * 0.0022;
    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.0034, 8, 8), ivoryMat);
    pin.position.set(px, py, frontZ + 0.0112);
    const pinDot = new THREE.Mesh(new THREE.CircleGeometry(0.0012, 8), new THREE.MeshBasicMaterial({ color: 0x1a120f }));
    pinDot.position.set(px, py, frontZ + 0.0147);
    guitar.add(pin, pinDot);
  }

  // --- MÁSTIL DE CAOBA + TALÓN + DIAPASÓN DE PALORROSA CON BINDING CREMA ---
  const neckStartY = 0.24 + oy;
  const neckLen = 0.39;
  const neckEndY = neckStartY + neckLen;
  const nutW = 0.044;
  const heelW = 0.057;

  const neckWoodMat = new THREE.MeshPhysicalMaterial({
    color: 0x6e0e12,
    roughness: 0.26,
    clearcoat: 0.72,
  });
  const neckBack = createTaperedBoard(neckLen, nutW, heelW, 0.02, neckWoodMat);
  neckBack.position.set(ox, neckStartY + neckLen / 2, frontZ - 0.016);
  guitar.add(neckBack);

  // Talón esculpido uniendo el mástil al cuerpo (visible en perspectiva 3/4)
  const heel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.072, 16), neckWoodMat);
  heel.rotation.x = Math.PI / 2;
  heel.scale.set(0.88, 1, 1.15);
  heel.position.set(ox, neckStartY - 0.006, frontZ - 0.048);
  guitar.add(heel);

  // Diapasón extendido sobre la tapa con binding crema lateral a ambos lados (fiel a acustica.png)
  const boardLen = neckLen + 0.125;
  const boardCenterY = neckEndY - boardLen / 2;
  const boardWBottom = heelW + 0.004;

  const bindingPlate = createTaperedBoard(boardLen + 0.003, nutW + 0.0038, boardWBottom + 0.0038, 0.0056, ivoryMat);
  bindingPlate.position.set(ox, boardCenterY, frontZ + 0.0014);
  guitar.add(bindingPlate);

  const fretboard = createTaperedBoard(boardLen, nutW - 0.0005, boardWBottom - 0.0005, 0.0062, rosewoodMat);
  fretboard.position.set(ox, boardCenterY, frontZ + 0.0022);
  guitar.add(fretboard);

  const nut = new THREE.Mesh(new THREE.BoxGeometry(nutW + 0.003, 0.005, 0.0072), ivoryMat);
  nut.position.set(ox, neckEndY, frontZ + 0.0064);
  guitar.add(nut);

  // 20 trastes metálicos + incrustaciones perladas blancas
  const scaleLen = 0.648;
  const fretPts = [];
  const dotGeo = new THREE.CircleGeometry(0.0032, 12);
  const dotMat = new THREE.MeshBasicMaterial({ color: 0xf4eee0 });
  for (let n = 1; n <= 20; n++) {
    const y = neckEndY - scaleLen * (1 - Math.pow(2, -n / 12));
    if (y < holeY + 0.056) break;
    const t = (neckEndY - y) / boardLen;
    const hw = (nutW + (boardWBottom - nutW) * t) * 0.49;
    fretPts.push(ox - hw, y, frontZ + 0.0059, ox + hw, y, frontZ + 0.0059);

    const prevY = neckEndY - scaleLen * (1 - Math.pow(2, -(n - 1) / 12));
    const midY = (y + prevY) / 2;
    if ([3, 5, 7, 9, 15, 17].includes(n)) {
      const dot = new THREE.Mesh(dotGeo, dotMat);
      dot.position.set(ox, midY, frontZ + 0.0061);
      guitar.add(dot);
    } else if (n === 12) {
      [-0.011, 0.011].forEach((dx) => {
        const dot = new THREE.Mesh(dotGeo, dotMat);
        dot.position.set(ox + dx, midY, frontZ + 0.0061);
        guitar.add(dot);
      });
    }
  }
  const fGeo = new THREE.BufferGeometry();
  fGeo.setAttribute('position', new THREE.Float32BufferAttribute(fretPts, 3));
  guitar.add(new THREE.LineSegments(fGeo, new THREE.LineBasicMaterial({ color: 0xd8dce4 })));

  // --- CLAVIJERO ASIMÉTRICO STAGG ROJO CARMESÍ (10° DE INCLINACIÓN) + 3+3 CROMADAS ---
  const headGroup = new THREE.Group();
  headGroup.position.set(ox, neckEndY, frontZ - 0.006);
  headGroup.rotation.x = -0.17; // Inclinación trasera real de guitarra acústica

  // Silueta asimétrica característica de Stagg (cumbre izquierda más alta, bajada suave a derecha)
  const hs = new THREE.Shape();
  hs.moveTo(-nutW / 2, 0);
  hs.lineTo(nutW / 2, 0);
  hs.bezierCurveTo(0.03, 0.025, 0.038, 0.052, 0.036, 0.088);
  hs.lineTo(0.031, 0.145);
  hs.bezierCurveTo(0.016, 0.148, 0.004, 0.16, -0.014, 0.165);
  hs.bezierCurveTo(-0.028, 0.168, -0.035, 0.158, -0.036, 0.14);
  hs.lineTo(-0.038, 0.072);
  hs.bezierCurveTo(-0.037, 0.044, -0.028, 0.02, -nutW / 2, 0);

  const hsMesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(hs, {
      depth: 0.015,
      bevelEnabled: true,
      bevelThickness: 0.002,
      bevelSize: 0.002,
      bevelSegments: 2,
    }),
    new THREE.MeshPhysicalMaterial({ color: 0x860b10, roughness: 0.18, clearcoat: 0.94, clearcoatRoughness: 0.08 })
  );
  hsMesh.position.z = -0.008;
  headGroup.add(hsMesh);

  // Decal vertical dorado "Stagg" en el centro de la pala (fiel a acustica.png)
  const staggTex = makeCanvasTex(192, 64, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#e5c17b';
    ctx.font = '700 40px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Stagg', w / 2, h / 2);
  });
  const staggLogo = new THREE.Mesh(
    new THREE.PlaneGeometry(0.062, 0.021),
    new THREE.MeshBasicMaterial({ map: staggTex, transparent: true })
  );
  staggLogo.position.set(0, 0.095, 0.0094);
  staggLogo.rotation.z = Math.PI / 2;
  headGroup.add(staggLogo);

  // 6 Clavijas 3+3 CROMADAS (arandelas, postes y paletas plateadas fieles a acustica.png)
  for (let i = 0; i < 6; i++) {
    const side = i < 3 ? -1 : 1;
    const row = i % 3;
    const py = 0.04 + row * 0.039;
    const px = side * (0.019 - row * 0.0012);
    const washer = new THREE.Mesh(new THREE.CylinderGeometry(0.0056, 0.0056, 0.003, 6), chromeMat);
    washer.rotation.x = Math.PI / 2;
    washer.position.set(px, py, 0.0092);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0036, 0.016, 10), chromeMat);
    post.rotation.x = Math.PI / 2;
    post.position.set(px, py, 0.014);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0024, 0.0024, 0.018, 8), chromeMat);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.set(side * 0.036, py, -0.001);
    const btn = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.013, 0.005), chromeMat);
    btn.position.set(side * 0.048, py, -0.001);
    headGroup.add(washer, post, shaft, btn);
  }
  guitar.add(headGroup);

  // 6 Cuerdas de bronce fosforado
  const strPts = [];
  for (let i = 0; i < 6; i++) {
    const xb = ox - 0.0275 + i * 0.011;
    const xn = ox - 0.018 + i * 0.0072;
    const side = i < 3 ? -1 : 1;
    const row = i < 3 ? i : 5 - i;
    const px = ox + side * (0.019 - row * 0.0012);
    const py = neckEndY + 0.04 + row * 0.039;
    strPts.push(
      xb, bridgeY + 0.002, frontZ + 0.0155,
      xn, neckEndY, frontZ + 0.0112,
      xn, neckEndY, frontZ + 0.0112,
      px, py, frontZ + 0.002
    );
  }
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.Float32BufferAttribute(strPts, 3));
  guitar.add(
    new THREE.LineSegments(sGeo, new THREE.LineBasicMaterial({ color: 0xe2c184, transparent: true, opacity: 0.9 }))
  );

  root.add(guitar);

  if (withWallHanger) {
    // Horquilla alineada exactamente al mástil (neckZ = frontZ - 0.008) y placa pegada a la pared (wallOffsetZ)
    const hanger = createWallHanger({
      neckY: neckEndY + 0.006,
      neckZ: frontZ - 0.008,
      wallZ: wallOffsetZ,
    });
    hanger.position.x = ox;
    root.add(hanger);
  }

  return root;
}
