import * as THREE from 'three';

// Constructores 3D con proporciones reales de luthier (1 unidad ≈ 1 metro):
// 1. Guitarra Eléctrica Zaion Stratocaster 3-Tone Sunburst (colgada en soporte de pared)
// 2. Guitarra Acústica Cutaway Roja con binding crema, roseta y clavijero 3+3 (colgada en soporte)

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

// Aplica coordenadas UV planares normalizadas [0..1] desde la caja del Shape para texturas sunburst / veta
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

// Soporte de pared acolchado estilo estudio profesional (base de nogal + horquilla negra)
function createWallHanger(stemLength = 0.062) {
  const hanger = new THREE.Group();
  const wood = std(0x2e1f16, 0.55, 0.06);
  const rubber = std(0x14151a, 0.85, 0.15);
  const steel = std(0x3a3e4a, 0.35, 0.85);

  const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.115, 0.022), wood);
  plaque.position.set(0, 0, -stemLength);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, stemLength, 10), steel);
  stem.rotation.x = Math.PI / 2;
  stem.position.set(0, 0, -stemLength * 0.5);

  // Horquilla acolchada en U sosteniendo el clavijero
  const forkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.032, 0.012, 0.042),
    new THREE.Vector3(-0.029, 0.0, 0.008),
    new THREE.Vector3(0, -0.002, 0.002),
    new THREE.Vector3(0.029, 0.0, 0.008),
    new THREE.Vector3(0.032, 0.012, 0.042),
  ]);
  const yoke = new THREE.Mesh(new THREE.TubeGeometry(forkCurve, 24, 0.0075, 8, false), rubber);

  hanger.add(plaque, stem, yoke);
  return hanger;
}

// Mástil ahusado realista (se ensancha suavemente desde la cejuela al traste 22)
function createTaperedFretboard(length, nutW, heelW, thickness, material) {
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
    bevelThickness: 0.0015,
    bevelSize: 0.001,
    bevelSegments: 2,
  });
  geo.center();
  return new THREE.Mesh(geo, material);
}

// ───────────────────────────────────────────────────────────────────────────────
// 1. GUITARRA ELÉCTRICA: ZAION STRATOCASTER 3-TONE SUNBURST
//    Origen local: y = 0 en la cintura/centro del cuerpo, largo total ~1.02 m
// ───────────────────────────────────────────────────────────────────────────────
export function buildElectricStratGuitar({ withWallHanger = true } = {}) {
  const root = new THREE.Group();
  const guitar = new THREE.Group();

  // Silueta clásica asimétrica Stratocaster (cuerno superior izquierdo más largo, cintura desplazada)
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(0.0, -0.225);
  bodyShape.bezierCurveTo(0.11, -0.225, 0.168, -0.175, 0.162, -0.095);
  bodyShape.bezierCurveTo(0.156, -0.035, 0.118, 0.012, 0.122, 0.068);
  // Cuerno inferior (agudos, lado derecho)
  bodyShape.bezierCurveTo(0.126, 0.115, 0.145, 0.148, 0.118, 0.168);
  bodyShape.bezierCurveTo(0.095, 0.184, 0.072, 0.155, 0.052, 0.128);
  bodyShape.bezierCurveTo(0.042, 0.115, 0.032, 0.118, 0.028, 0.132);
  // Bolsillo del mástil
  bodyShape.lineTo(-0.028, 0.132);
  // Cuerno superior (graves, lado izquierdo — más largo y estilizado)
  bodyShape.bezierCurveTo(-0.042, 0.132, -0.056, 0.188, -0.094, 0.222);
  bodyShape.bezierCurveTo(-0.128, 0.246, -0.156, 0.212, -0.142, 0.152);
  bodyShape.bezierCurveTo(-0.132, 0.105, -0.112, 0.068, -0.124, 0.018);
  bodyShape.bezierCurveTo(-0.138, -0.038, -0.172, -0.095, -0.162, -0.152);
  bodyShape.bezierCurveTo(-0.15, -0.205, -0.09, -0.225, 0.0, -0.225);

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 0.034,
    bevelEnabled: true,
    bevelThickness: 0.0085,
    bevelSize: 0.008,
    bevelSegments: 5,
    curveSegments: 32,
  });
  // Centramos solo en Z para preservar exactamente el eje X=0 y el bolsillo del mástil
  bodyGeo.translate(0, 0, -0.017);
  normalizePlanarUVs(bodyGeo);

  // Textura 3-Tone Sunburst con veta real de fresno/aliso
  const sunburstTex = makeCanvasTex(512, 640, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.54, w * 0.06, w * 0.5, h * 0.52, w * 0.56);
    grad.addColorStop(0.0, '#f0b84b');
    grad.addColorStop(0.36, '#d98a2b');
    grad.addColorStop(0.62, '#993414');
    grad.addColorStop(0.8, '#380f0d');
    grad.addColorStop(1.0, '#0f080a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Vetas orgánicas verticales de madera bajo el barniz
    ctx.globalCompositeOperation = 'multiply';
    for (let x = 0; x < w; x += 3) {
      const wave = Math.sin(x * 0.09) * 14 + Math.cos(x * 0.03) * 8;
      ctx.strokeStyle = x % 6 === 0 ? 'rgba(85, 42, 16, 0.22)' : 'rgba(130, 72, 28, 0.12)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + wave, h * 0.33, x - wave, h * 0.66, x + wave * 0.4, h);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  });

  const bodyMat = new THREE.MeshPhysicalMaterial({
    map: sunburstTex,
    roughness: 0.16,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.07,
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  guitar.add(bodyMesh);

  const frontZ = 0.0255;

  // Golpeador (Pickguard) Stratocaster crema 3 capas con tornillos
  const pgShape = new THREE.Shape();
  pgShape.moveTo(-0.028, 0.13);
  pgShape.lineTo(0.028, 0.13);
  pgShape.bezierCurveTo(0.048, 0.105, 0.072, 0.12, 0.092, 0.135);
  pgShape.bezierCurveTo(0.108, 0.115, 0.102, 0.068, 0.108, 0.015);
  pgShape.bezierCurveTo(0.118, -0.045, 0.135, -0.105, 0.105, -0.155);
  pgShape.bezierCurveTo(0.082, -0.182, 0.052, -0.165, 0.046, -0.132);
  pgShape.lineTo(0.044, -0.092);
  pgShape.lineTo(-0.052, -0.092);
  pgShape.bezierCurveTo(-0.065, -0.058, -0.092, -0.032, -0.105, 0.025);
  pgShape.bezierCurveTo(-0.115, 0.072, -0.095, 0.125, -0.065, 0.152);
  pgShape.bezierCurveTo(-0.048, 0.155, -0.038, 0.135, -0.028, 0.13);

  const creamMat = std(0xf2ede0, 0.34, 0.04);
  const chromeMat = std(0xe0e4ec, 0.14, 0.94);
  const blackMat = std(0x131418, 0.5, 0.2);

  const pgBlackLayer = new THREE.Mesh(
    new THREE.ExtrudeGeometry(pgShape, { depth: 0.0022, bevelEnabled: false }),
    blackMat
  );
  pgBlackLayer.position.set(0, 0, frontZ - 0.0005);

  const pgTop = new THREE.Mesh(
    new THREE.ExtrudeGeometry(pgShape, { depth: 0.0026, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelSegments: 2 }),
    creamMat
  );
  pgTop.position.set(0, 0, frontZ + 0.0008);
  guitar.add(pgBlackLayer, pgTop);

  // Tornillos cromados en el borde del golpeador
  const screwGeo = new THREE.CylinderGeometry(0.0022, 0.0022, 0.0016, 8);
  screwGeo.rotateX(Math.PI / 2);
  [
    [-0.085, 0.09], [-0.095, 0.02], [-0.055, -0.078], [0.045, -0.08],
    [0.098, -0.14], [0.106, -0.04], [0.094, 0.06], [0.075, 0.118],
  ].forEach(([sx, sy]) => {
    const sc = new THREE.Mesh(screwGeo, chromeMat);
    sc.position.set(sx, sy, frontZ + 0.0044);
    guitar.add(sc);
  });

  // 3 Micrófonos Single-Coil con 6 imanes polares cromados cada uno
  const poleGeo = new THREE.CylinderGeometry(0.0024, 0.0024, 0.004, 10);
  poleGeo.rotateX(Math.PI / 2);
  [
    { y: 0.062, rot: 0.0 },
    { y: 0.006, rot: 0.0 },
    { y: -0.052, rot: -0.14 }, // Pastilla del puente inclinada clásica Strat
  ].forEach((p) => {
    const pu = new THREE.Group();
    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.017, 0.012), creamMat);
    pu.add(cover);
    for (let i = 0; i < 6; i++) {
      const pole = new THREE.Mesh(poleGeo, chromeMat);
      pole.position.set(-0.025 + i * 0.01, 0, 0.0055);
      pu.add(pole);
    }
    pu.position.set(0, p.y, frontZ + 0.0075);
    pu.rotation.z = p.rot;
    guitar.add(pu);
  });

  // Selector de 5 posiciones + 3 perillas (Volumen, Tono 1, Tono 2)
  const swSlot = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.028, 0.002), blackMat);
  swSlot.position.set(0.074, -0.038, frontZ + 0.0045);
  swSlot.rotation.z = -0.22;
  const swTip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0045, 0.007, 4, 8), creamMat);
  swTip.position.set(0.075, -0.032, frontZ + 0.011);
  swTip.rotation.x = 0.2;
  guitar.add(swSlot, swTip);

  [
    [0.062, -0.076],
    [0.082, -0.112],
    [0.095, -0.148],
  ].forEach(([kx, ky]) => {
    const knobBase = new THREE.Mesh(new THREE.CylinderGeometry(0.0115, 0.013, 0.004, 18), creamMat);
    knobBase.rotation.x = Math.PI / 2;
    knobBase.position.set(kx, ky, frontZ + 0.006);
    const knobTop = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0105, 0.011, 18), creamMat);
    knobTop.rotation.x = Math.PI / 2;
    knobTop.position.set(kx, ky, frontZ + 0.011);
    guitar.add(knobBase, knobTop);
  });

  // Puente trémolo cromado con 6 selletas individuales + palanca de vibrato
  const bridgeGroup = new THREE.Group();
  const bridgePlate = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.044, 0.006), chromeMat);
  bridgeGroup.add(bridgePlate);
  for (let i = 0; i < 6; i++) {
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.0095, 0.018, 0.008), chromeMat);
    saddle.position.set(-0.0265 + i * 0.0106, -0.004 + (i % 2) * 0.002, 0.005);
    bridgeGroup.add(saddle);
  }
  // Palanca de trémolo
  const whammyCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.034, -0.014, 0.004),
    new THREE.Vector3(0.034, -0.014, 0.032),
    new THREE.Vector3(0.048, -0.065, 0.036),
    new THREE.Vector3(0.035, -0.115, 0.032),
  ]);
  const whammy = new THREE.Mesh(new THREE.TubeGeometry(whammyCurve, 16, 0.0022, 8, false), chromeMat);
  const whammyTip = new THREE.Mesh(new THREE.CapsuleGeometry(0.004, 0.014, 4, 8), creamMat);
  whammyTip.position.set(0.034, -0.122, 0.031);
  whammyTip.rotation.z = -0.25;
  bridgeGroup.add(whammy, whammyTip);
  bridgeGroup.position.set(0, -0.124, frontZ + 0.004);
  guitar.add(bridgeGroup);

  // Jack plate hundido característico de Stratocaster
  const jackPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.005, 18), chromeMat);
  jackPlate.rotation.x = Math.PI / 2;
  jackPlate.scale.set(0.75, 1.9, 1);
  jackPlate.position.set(0.024, -0.184, frontZ + 0.001);
  jackPlate.rotation.z = 0.55;
  guitar.add(jackPlate);

  // Botones de correa
  const strapBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.004, 0.01, 12), chromeMat);
  strapBtn.position.set(0, -0.232, 0);
  const strapTop = strapBtn.clone();
  strapTop.position.set(-0.115, 0.228, 0);
  strapTop.rotation.z = 0.55;
  guitar.add(strapBtn, strapTop);

  // --- MÁSTIL DE ARCE AHUSADO + DIAPASÓN DE PALORROSA (22 TRASTES) ---
  const neckLen = 0.475;
  const neckStartY = 0.122; // Entra levemente en el bolsillo del cuerpo
  const neckEndY = neckStartY + neckLen; // y = 0.597 (cejuela)
  const nutW = 0.043;
  const heelW = 0.056;

  const mapleMat = std(0xdba963, 0.36, 0.04);
  const rosewoodMat = std(0x3a1c14, 0.48, 0.04);

  const neckBack = createTaperedFretboard(neckLen, nutW, heelW, 0.018, mapleMat);
  neckBack.position.set(0, neckStartY + neckLen / 2, 0.008);
  guitar.add(neckBack);

  const fretboard = createTaperedFretboard(neckLen + 0.008, nutW, heelW, 0.006, rosewoodMat);
  fretboard.position.set(0, neckStartY + neckLen / 2, 0.0215);
  guitar.add(fretboard);

  // Cejuela de hueso marfil
  const nut = new THREE.Mesh(new THREE.BoxGeometry(nutW, 0.005, 0.007), creamMat);
  nut.position.set(0, neckEndY, 0.0255);
  guitar.add(nut);

  // 22 trastes logarítmicos reales + incrustaciones perladas
  const scaleLen = 0.648;
  const fretPts = [];
  const inlayGeo = new THREE.CircleGeometry(0.0034, 12);
  const inlayMat = new THREE.MeshBasicMaterial({ color: 0xf0ece0 });

  for (let n = 1; n <= 22; n++) {
    const y = neckEndY - scaleLen * (1 - Math.pow(2, -n / 12));
    if (y < neckStartY - 0.005) break;
    const t = (neckEndY - y) / neckLen;
    const hw = (nutW + (heelW - nutW) * t) * 0.49;
    fretPts.push(-hw, y, 0.0254, hw, y, 0.0254);

    const prevY = neckEndY - scaleLen * (1 - Math.pow(2, -(n - 1) / 12));
    const midY = (y + prevY) / 2;
    if ([3, 5, 7, 9, 15, 17, 19, 21].includes(n)) {
      const dot = new THREE.Mesh(inlayGeo, inlayMat);
      dot.position.set(0, midY, 0.0255);
      guitar.add(dot);
    } else if (n === 12) {
      [-0.011, 0.011].forEach((dx) => {
        const dot = new THREE.Mesh(inlayGeo, inlayMat);
        dot.position.set(dx, midY, 0.0255);
        guitar.add(dot);
      });
    }
  }
  const fretGeo = new THREE.BufferGeometry();
  fretGeo.setAttribute('position', new THREE.Float32BufferAttribute(fretPts, 3));
  guitar.add(new THREE.LineSegments(fretGeo, new THREE.LineBasicMaterial({ color: 0xd6dbe4 })));

  // --- CLAVIJERO STRATOCASTER / ZAION (6 CLAVIJAS EN LÍNEA) ---
  const hsShape = new THREE.Shape();
  hsShape.moveTo(-nutW / 2, 0);
  hsShape.lineTo(nutW / 2, 0);
  hsShape.bezierCurveTo(0.026, 0.032, 0.032, 0.052, 0.044, 0.072);
  hsShape.bezierCurveTo(0.054, 0.092, 0.042, 0.135, 0.026, 0.168);
  hsShape.bezierCurveTo(0.012, 0.194, -0.022, 0.192, -0.032, 0.165);
  hsShape.bezierCurveTo(-0.042, 0.135, -0.028, 0.068, -nutW / 2, 0);

  const hsGeo = new THREE.ExtrudeGeometry(hsShape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 2,
  });
  const hsMesh = new THREE.Mesh(
    hsGeo,
    new THREE.MeshPhysicalMaterial({ color: 0xdfae62, roughness: 0.28, clearcoat: 0.8 })
  );
  hsMesh.position.set(0, neckEndY - 0.003, 0.001);
  guitar.add(hsMesh);

  // Decal "zaion" fiel a la foto real
  const logoTex = makeCanvasTex(256, 96, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#1f1006';
    ctx.font = 'italic 700 56px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('zaion', w / 2, h / 2);
  });
  const logo = new THREE.Mesh(
    new THREE.PlaneGeometry(0.076, 0.028),
    new THREE.MeshBasicMaterial({ map: logoTex, transparent: true })
  );
  logo.position.set(0.008, neckEndY + 0.095, 0.0176);
  logo.rotation.z = Math.PI / 2 - 0.14;
  guitar.add(logo);

  // 6 clavijas en línea (postes frontales + botones cromados en el borde izquierdo)
  const strPts = [];
  for (let i = 0; i < 6; i++) {
    const py = neckEndY + 0.026 + i * 0.024;
    const px = -0.015 - i * 0.0012;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0038, 0.016, 10), chromeMat);
    post.rotation.x = Math.PI / 2;
    post.position.set(px, py, 0.02);
    const btn = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.011, 0.005), chromeMat);
    btn.position.set(px - 0.024, py, 0.008);
    guitar.add(post, btn);

    // Cuerda tensada desde la selleta del puente → cejuela → clavija
    const xb = -0.0265 + i * 0.0106;
    const xn = -0.0175 + i * 0.007;
    strPts.push(xb, -0.124, frontZ + 0.013, xn, neckEndY, 0.0295, xn, neckEndY, 0.0295, px, py, 0.025);
  }
  const strGeo = new THREE.BufferGeometry();
  strGeo.setAttribute('position', new THREE.Float32BufferAttribute(strPts, 3));
  guitar.add(new THREE.LineSegments(strGeo, new THREE.LineBasicMaterial({ color: 0xe6eaf2, transparent: true, opacity: 0.85 })));

  root.add(guitar);

  if (withWallHanger) {
    const hanger = createWallHanger(0.056);
    hanger.position.set(0, neckEndY + 0.008, -0.006);
    root.add(hanger);
  }

  return root;
}

// ───────────────────────────────────────────────────────────────────────────────
// 2. GUITARRA ACÚSTICA CUTAWAY ROJA (fiel a la foto real)
//    Largo total ~1.03 m, caja profunda con binding crema, roseta y clavijero 3+3
// ───────────────────────────────────────────────────────────────────────────────
export function buildRedAcousticGuitar({ withWallHanger = true } = {}) {
  const root = new THREE.Group();
  const guitar = new THREE.Group();

  // Silueta clásica Auditorium / Dreadnought con cutaway veneciano en el lado derecho (agudos)
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(0.0, -0.25);
  bodyShape.bezierCurveTo(0.145, -0.25, 0.195, -0.175, 0.192, -0.088);
  bodyShape.bezierCurveTo(0.188, -0.018, 0.122, 0.005, 0.122, 0.055);
  // Cutaway veneciano suave
  bodyShape.bezierCurveTo(0.122, 0.095, 0.146, 0.132, 0.126, 0.155);
  bodyShape.bezierCurveTo(0.106, 0.172, 0.072, 0.145, 0.048, 0.185);
  bodyShape.bezierCurveTo(0.038, 0.205, 0.028, 0.228, 0.025, 0.242);
  bodyShape.lineTo(-0.025, 0.242);
  // Hombro superior izquierdo lleno
  bodyShape.bezierCurveTo(-0.115, 0.242, -0.158, 0.192, -0.152, 0.115);
  bodyShape.bezierCurveTo(-0.148, 0.068, -0.118, 0.042, -0.122, -0.005);
  bodyShape.bezierCurveTo(-0.128, -0.058, -0.195, -0.098, -0.192, -0.162);
  bodyShape.bezierCurveTo(-0.188, -0.224, -0.115, -0.25, 0.0, -0.25);

  const depth = 0.092;
  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 4,
    curveSegments: 36,
  });

  // Calculamos el desplazamiento exacto del centrado para alinear perfectamente el binding crema
  bodyGeo.computeBoundingBox();
  const rawCenter = new THREE.Vector3();
  bodyGeo.boundingBox.getCenter(rawCenter);
  bodyGeo.translate(-rawCenter.x, -rawCenter.y, -rawCenter.z);
  normalizePlanarUVs(bodyGeo);

  // Textura rojo carmesí laqueado con veta sutil de abeto/caoba
  const redWoodTex = makeCanvasTex(512, 640, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.08, w * 0.5, h * 0.5, w * 0.58);
    grad.addColorStop(0.0, '#b91d1d');
    grad.addColorStop(0.65, '#8c1215');
    grad.addColorStop(1.0, '#4a090d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'multiply';
    for (let x = 0; x < w; x += 2) {
      ctx.strokeStyle = x % 4 === 0 ? 'rgba(60, 8, 8, 0.16)' : 'rgba(120, 20, 18, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  });

  const bodyMat = new THREE.MeshPhysicalMaterial({
    map: redWoodTex,
    roughness: 0.18,
    metalness: 0.04,
    clearcoat: 0.96,
    clearcoatRoughness: 0.1,
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  guitar.add(bodyMesh);

  const frontZ = depth / 2 + 0.006;

  // Binding crema alineado con precisión exacta sobre la tapa y el fondo
  const bindPts = bodyShape.getPoints(72).map((p) => new THREE.Vector3(p.x - rawCenter.x, p.y - rawCenter.y, frontZ + 0.0008));
  bindPts.push(bindPts[0].clone());
  const bindMat = new THREE.LineBasicMaterial({ color: 0xf1e8d2 });
  guitar.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(bindPts), bindMat));

  const ox = -rawCenter.x;
  const oy = -rawCenter.y;

  // Boca (soundhole) + roseta concéntrica marfil/negro
  const holeY = 0.055 + oy;
  const hole = new THREE.Mesh(
    new THREE.CircleGeometry(0.052, 36),
    new THREE.MeshBasicMaterial({ color: 0x050304 })
  );
  hole.position.set(ox, holeY, frontZ + 0.0012);

  const ros1 = new THREE.Mesh(
    new THREE.RingGeometry(0.052, 0.058, 36),
    new THREE.MeshBasicMaterial({ color: 0x160f0d })
  );
  ros1.position.set(ox, holeY, frontZ + 0.0015);

  const ros2 = new THREE.Mesh(
    new THREE.RingGeometry(0.058, 0.0625, 36),
    new THREE.MeshBasicMaterial({ color: 0xefe5ce })
  );
  ros2.position.set(ox, holeY, frontZ + 0.0016);

  const ros3 = new THREE.Mesh(
    new THREE.RingGeometry(0.0625, 0.066, 36),
    new THREE.MeshBasicMaterial({ color: 0x160f0d })
  );
  ros3.position.set(ox, holeY, frontZ + 0.0015);
  guitar.add(hole, ros1, ros2, ros3);

  // Golpeador lágrima negro junto a la boca
  const tear = new THREE.Shape();
  tear.moveTo(0.052, 0.032);
  tear.bezierCurveTo(0.072, 0.035, 0.112, -0.015, 0.122, -0.065);
  tear.bezierCurveTo(0.128, -0.105, 0.095, -0.122, 0.068, -0.105);
  tear.bezierCurveTo(0.048, -0.092, 0.056, -0.048, 0.048, -0.008);
  tear.bezierCurveTo(0.042, 0.012, 0.045, 0.028, 0.052, 0.032);
  const pickguard = new THREE.Mesh(
    new THREE.ShapeGeometry(tear, 20),
    new THREE.MeshStandardMaterial({ color: 0x0a0a0d, roughness: 0.25, metalness: 0.08 })
  );
  pickguard.position.set(ox, holeY - 0.018, frontZ + 0.0018);
  guitar.add(pickguard);

  // Puente de palorrosa con alas, cejilla de hueso y 6 pines marfil
  const rosewoodMat = std(0x281510, 0.5, 0.05);
  const ivoryMat = std(0xf2ebd8, 0.35, 0.04);
  const goldMat = std(0xd8b255, 0.22, 0.9);
  const bridgeY = -0.115 + oy;

  const bridgeMain = new THREE.Mesh(new THREE.BoxGeometry(0.148, 0.032, 0.011), rosewoodMat);
  bridgeMain.position.set(ox, bridgeY, frontZ + 0.0055);
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.0038, 0.008), ivoryMat);
  saddle.position.set(ox, bridgeY + 0.005, frontZ + 0.011);
  saddle.rotation.z = -0.035;
  guitar.add(bridgeMain, saddle);

  for (let i = 0; i < 6; i++) {
    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.0032, 8, 8), ivoryMat);
    pin.position.set(ox - 0.0275 + i * 0.011, bridgeY - 0.006, frontZ + 0.0115);
    guitar.add(pin);
  }

  // --- MÁSTIL DE CAOBA + DIAPASÓN (20 TRASTES) ---
  const neckStartY = 0.238 + oy;
  const neckLen = 0.385;
  const neckEndY = neckStartY + neckLen;
  const nutW = 0.044;
  const heelW = 0.057;

  const mahoganyMat = std(0x5a2318, 0.42, 0.04);
  const neckBack = createTaperedFretboard(neckLen, nutW, heelW, 0.02, mahoganyMat);
  neckBack.position.set(ox, neckStartY + neckLen / 2, frontZ - 0.016);
  guitar.add(neckBack);

  // Diapasón extendido sobre la tapa hasta el borde de la boca
  const boardLen = neckLen + 0.125;
  const fretboard = createTaperedFretboard(boardLen, nutW, heelW + 0.004, 0.006, rosewoodMat);
  fretboard.position.set(ox, neckEndY - boardLen / 2, frontZ + 0.002);
  guitar.add(fretboard);

  const nut = new THREE.Mesh(new THREE.BoxGeometry(nutW, 0.005, 0.007), ivoryMat);
  nut.position.set(ox, neckEndY, frontZ + 0.006);
  guitar.add(nut);

  // 20 trastes + puntos perlados
  const scaleLen = 0.648;
  const fretPts = [];
  const dotGeo = new THREE.CircleGeometry(0.0032, 12);
  const dotMat = new THREE.MeshBasicMaterial({ color: 0xf0ead8 });
  for (let n = 1; n <= 20; n++) {
    const y = neckEndY - scaleLen * (1 - Math.pow(2, -n / 12));
    if (y < holeY + 0.056) break;
    const t = (neckEndY - y) / boardLen;
    const hw = (nutW + (heelW + 0.004 - nutW) * t) * 0.49;
    fretPts.push(ox - hw, y, frontZ + 0.0056, ox + hw, y, frontZ + 0.0056);

    const prevY = neckEndY - scaleLen * (1 - Math.pow(2, -(n - 1) / 12));
    const midY = (y + prevY) / 2;
    if ([3, 5, 7, 9, 15, 17].includes(n)) {
      const dot = new THREE.Mesh(dotGeo, dotMat);
      dot.position.set(ox, midY, frontZ + 0.0058);
      guitar.add(dot);
    } else if (n === 12) {
      [-0.011, 0.011].forEach((dx) => {
        const dot = new THREE.Mesh(dotGeo, dotMat);
        dot.position.set(ox + dx, midY, frontZ + 0.0058);
        guitar.add(dot);
      });
    }
  }
  const fGeo = new THREE.BufferGeometry();
  fGeo.setAttribute('position', new THREE.Float32BufferAttribute(fretPts, 3));
  guitar.add(new THREE.LineSegments(fGeo, new THREE.LineBasicMaterial({ color: 0xd8dce4 })));

  // --- CLAVIJERO ACÚSTICO ROJO CON INCLINACIÓN 10° Y CLAVIJAS 3+3 DORADAS ---
  const headGroup = new THREE.Group();
  headGroup.position.set(ox, neckEndY, frontZ - 0.008);
  headGroup.rotation.x = -0.17; // Inclinación trasera real de guitarra acústica

  const hs = new THREE.Shape();
  hs.moveTo(-nutW / 2, 0);
  hs.lineTo(nutW / 2, 0);
  hs.lineTo(0.036, 0.148);
  hs.quadraticCurveTo(0, 0.162, -0.036, 0.148);
  hs.closePath();

  const hsMesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(hs, { depth: 0.015, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2 }),
    new THREE.MeshPhysicalMaterial({ color: 0x7a1013, roughness: 0.25, clearcoat: 0.85 })
  );
  hsMesh.position.z = -0.008;
  headGroup.add(hsMesh);

  for (let i = 0; i < 6; i++) {
    const side = i < 3 ? -1 : 1;
    const row = i % 3;
    const py = 0.035 + row * 0.04;
    const px = side * (0.018 + row * 0.0025);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.0034, 0.0038, 0.018, 10), goldMat);
    post.rotation.x = Math.PI / 2;
    post.position.set(px, py, 0.01);
    const btn = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.012, 0.005), goldMat);
    btn.position.set(side * (0.039 + row * 0.003), py, 0.0);
    headGroup.add(post, btn);
  }
  guitar.add(headGroup);

  // 6 cuerdas de bronce fosforado
  const strPts = [];
  for (let i = 0; i < 6; i++) {
    const xb = ox - 0.0275 + i * 0.011;
    const xn = ox - 0.018 + i * 0.0072;
    const side = i < 3 ? -1 : 1;
    const row = i < 3 ? i : 5 - i;
    const px = ox + side * (0.018 + row * 0.0025);
    const py = neckEndY + 0.035 + row * 0.04;
    strPts.push(xb, bridgeY + 0.005, frontZ + 0.016, xn, neckEndY, frontZ + 0.011, xn, neckEndY, frontZ + 0.011, px, py, frontZ + 0.002);
  }
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.Float32BufferAttribute(strPts, 3));
  guitar.add(new THREE.LineSegments(sGeo, new THREE.LineBasicMaterial({ color: 0xd9b982, transparent: true, opacity: 0.88 })));

  root.add(guitar);

  if (withWallHanger) {
    const hanger = createWallHanger(0.1);
    hanger.position.set(ox, neckEndY + 0.008, 0.02);
    root.add(hanger);
  }

  return root;
}
