import * as THREE from 'three';

// Modelo 3D anatómico de Chimuelo (atigrado gris-marrón con pechera, hocico en V y patitas blancas)
// Diseñado sin geometrías toscas ni easter egg: silueta orgánica sentada, ojos almendrados verde-oliva,
// textura de pelaje integrada y cola tubular continua con punta negra.

function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeCanvasTex(w, h, draw, isColor = true) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Re-proyecta UVs cilíndricas centradas en +Z (u = 0.5 es el frente exacto, u = 0/1 es la espalda)
function applyFrontCenteredCylindricalUV(geo, minY, maxY) {
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  const spanY = maxY - minY || 1;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(x, z); // 0 en +Z, +/-PI en -Z
    uv[i * 2] = 0.5 + ang / (Math.PI * 2);
    uv[i * 2 + 1] = THREE.MathUtils.clamp((y - minY) / spanY, 0, 1);
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// Curva continua de cola atigrada (tubo ahusado en base a una spline animable)
function updateTailGeometry(geo, points, baseR = 0.036, tipR = 0.017) {
  const segs = points.length - 1;
  const radSegs = 10;
  const pos = geo.attributes.position;
  const tmpUp = new THREE.Vector3(0, 1, 0);
  const tan = new THREE.Vector3();
  const nrm = new THREE.Vector3();
  const bin = new THREE.Vector3();

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const p = points[i];
    if (i === 0) tan.subVectors(points[1], points[0]).normalize();
    else if (i === segs) tan.subVectors(points[segs], points[segs - 1]).normalize();
    else tan.subVectors(points[i + 1], points[i - 1]).normalize();

    nrm.crossVectors(tmpUp, tan);
    if (nrm.lengthSq() < 1e-4) nrm.set(1, 0, 0);
    nrm.normalize();
    bin.crossVectors(tan, nrm).normalize();

    // Redondeamos suavemente la punta final
    const tipTaper = u > 0.9 ? Math.cos(((u - 0.9) / 0.1) * (Math.PI * 0.42)) : 1;
    const r = THREE.MathUtils.lerp(baseR, tipR, Math.pow(u, 0.7)) * tipTaper;

    for (let j = 0; j <= radSegs; j++) {
      const a = (j / radSegs) * Math.PI * 2;
      const ca = Math.cos(a) * r;
      const sa = Math.sin(a) * r;
      const idx = i * (radSegs + 1) + j;
      pos.setXYZ(
        idx,
        p.x + nrm.x * ca + bin.x * sa,
        p.y + nrm.y * ca + bin.y * sa,
        p.z + nrm.z * ca + bin.z * sa
      );
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
}

function createTailTubeGeometry(rings = 20, radSegs = 10) {
  const geo = new THREE.BufferGeometry();
  const vertCount = (rings + 1) * (radSegs + 1);
  const pos = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices = [];

  for (let i = 0; i <= rings; i++) {
    const u = i / rings;
    for (let j = 0; j <= radSegs; j++) {
      const v = j / radSegs;
      const idx = i * (radSegs + 1) + j;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * (radSegs + 1) + j;
      const b = (i + 1) * (radSegs + 1) + j;
      const c = (i + 1) * (radSegs + 1) + j + 1;
      const d = i * (radSegs + 1) + j + 1;
      indices.push(a, b, d, b, c, d);
    }
  }

  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export function createChimueloCat({ shadows = true } = {}) {
  const group = new THREE.Group();

  // Textura micro-bump de pelaje suave (compartida)
  const furBump = makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      const rnd = seeded(17);
      for (let i = 0; i < 2400; i++) {
        const v = Math.floor(105 + rnd() * 60);
        ctx.strokeStyle = `rgb(${v},${v},${v})`;
        ctx.lineWidth = 1;
        const x = rnd() * w;
        const y = rnd() * h;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rnd() - 0.5) * 3, y - 5 - rnd() * 5);
        ctx.stroke();
      }
    },
    false
  );

  // ── 1. TEXTURA DE TORSO (Atigrado mackerel gris-marrón + pechera blanca difuminada en +Z) ──
  const torsoTex = makeCanvasTex(512, 512, (ctx, w, h) => {
    const rnd = seeded(42);
    // Base gris-marrón atigrada
    ctx.fillStyle = '#756d63';
    ctx.fillRect(0, 0, w, h);

    // Rayas atigradas horizontales/curvas en lomo y costados
    for (let y = 18; y < h - 10; y += 22) {
      ctx.strokeStyle = (y / 22) % 2 === 0 ? 'rgba(34, 29, 25, 0.82)' : 'rgba(54, 46, 39, 0.56)';
      ctx.lineWidth = 8 + rnd() * 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(w * 0.25, y + 18, w * 0.75, y - 16, w, y + 4);
      ctx.stroke();
    }

    // Franja dorsal oscura en los bordes u=0 y u=1 (-Z)
    const dorsalGradL = ctx.createLinearGradient(0, 0, w * 0.14, 0);
    dorsalGradL.addColorStop(0, 'rgba(26, 22, 19, 0.78)');
    dorsalGradL.addColorStop(1, 'rgba(26, 22, 19, 0)');
    ctx.fillStyle = dorsalGradL;
    ctx.fillRect(0, 0, w * 0.15, h);

    const dorsalGradR = ctx.createLinearGradient(w, 0, w * 0.86, 0);
    dorsalGradR.addColorStop(0, 'rgba(26, 22, 19, 0.78)');
    dorsalGradR.addColorStop(1, 'rgba(26, 22, 19, 0)');
    ctx.fillStyle = dorsalGradR;
    ctx.fillRect(w * 0.85, 0, w * 0.15, h);

    // Pechera y panza blanca centradas en u = 0.5 (+Z), más ancha en el pecho (y medio-alto)
    ctx.save();
    ctx.shadowColor = '#f4f1ea';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#f4f1ea';
    ctx.beginPath();
    ctx.moveTo(w * 0.34, 0);
    ctx.bezierCurveTo(w * 0.31, h * 0.32, w * 0.27, h * 0.68, w * 0.35, h * 0.94);
    ctx.quadraticCurveTo(w * 0.5, h * 1.0, w * 0.65, h * 0.94);
    ctx.bezierCurveTo(w * 0.73, h * 0.68, w * 0.69, h * 0.32, w * 0.66, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Pinceladas finas de pelaje
    for (let i = 0; i < 1800; i++) {
      const px = rnd() * w;
      const py = rnd() * h;
      const inWhite = px > w * 0.35 && px < w * 0.65;
      ctx.fillStyle = inWhite ? 'rgba(232, 226, 214, 0.25)' : rnd() > 0.5 ? 'rgba(205, 195, 178, 0.14)' : 'rgba(22, 18, 15, 0.18)';
      ctx.fillRect(px, py, 1.5, 5 + rnd() * 5);
    }
  });

  // ── 2. TEXTURA FACIAL DE CHIMUELO (Frente con 'M', V invertida blanca en hocico) ──
  const headTex = makeCanvasTex(512, 512, (ctx, w, h) => {
    const rnd = seeded(91);
    ctx.fillStyle = '#746c62';
    ctx.fillRect(0, 0, w, h);

    // Rayas atigradas en nuca y mejillas
    for (let i = 0; i < 20; i++) {
      const bx = (i / 20) * w;
      ctx.strokeStyle = 'rgba(34, 29, 24, 0.62)';
      ctx.lineWidth = 5 + rnd() * 5;
      ctx.beginPath();
      ctx.moveTo(bx, 0);
      ctx.bezierCurveTo(bx + (rnd() - 0.5) * 18, h * 0.4, bx + (rnd() - 0.5) * 18, h * 0.7, bx, h);
      ctx.stroke();
    }

    // Clásica "M" atigrada sobre la frente (u ~ 0.5, v invertido en canvas => y ~ 0.26..0.38)
    const cx = w * 0.5;
    ctx.strokeStyle = '#221d19';
    ctx.lineWidth = 7.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 38, h * 0.34);
    ctx.lineTo(cx - 22, h * 0.23);
    ctx.lineTo(cx, h * 0.32);
    ctx.lineTo(cx + 22, h * 0.23);
    ctx.lineTo(cx + 38, h * 0.34);
    ctx.stroke();

    // Delineado suave desde comisuras de ojos hacia mejillas
    [-1, 1].forEach((s) => {
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx + s * 46, h * 0.47);
      ctx.quadraticCurveTo(cx + s * 78, h * 0.51, cx + s * 98, h * 0.58);
      ctx.stroke();
    });

    // Cuello/garganta blanca inferior + V invertida subiendo por el puente nasal entre los ojos
    ctx.save();
    ctx.shadowColor = '#f4f1ea';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#f4f1ea';
    ctx.beginPath();
    ctx.moveTo(cx, h * 0.41); // punta de la V blanca entre ojos
    ctx.lineTo(cx + 42, h * 0.58);
    ctx.quadraticCurveTo(cx + 84, h * 0.68, cx + 92, h * 1.0);
    ctx.lineTo(cx - 92, h * 1.0);
    ctx.quadraticCurveTo(cx - 84, h * 0.68, cx - 42, h * 0.58);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Pequeña boquita felina en 'w' sutil debajo de la nariz (y ~ 0.69)
    ctx.strokeStyle = '#4e3e3d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, h * 0.64);
    ctx.lineTo(cx, h * 0.68);
    ctx.moveTo(cx - 14, h * 0.705);
    ctx.quadraticCurveTo(cx - 7, h * 0.72, cx, h * 0.68);
    ctx.quadraticCurveTo(cx + 7, h * 0.72, cx + 14, h * 0.705);
    ctx.stroke();

    // Textura fina de pelo
    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(220,212,198,0.12)' : 'rgba(28,23,19,0.15)';
      ctx.fillRect(rnd() * w, rnd() * h, 1.4, 4 + rnd() * 4);
    }
  });

  // ── 3. TEXTURA DE PATAS Y MUSLOS ──
  const tabbyOnlyTex = makeCanvasTex(256, 256, (ctx, w, h) => {
    const rnd = seeded(77);
    ctx.fillStyle = '#756d63';
    ctx.fillRect(0, 0, w, h);
    for (let y = 12; y < h; y += 20) {
      ctx.strokeStyle = 'rgba(34, 29, 24, 0.78)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.quadraticCurveTo(w * 0.5, y + (rnd() - 0.5) * 14, w, y);
      ctx.stroke();
    }
  });

  const legTex = makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#746c62';
    ctx.fillRect(0, 0, w, h);
    for (let y = 12; y < h * 0.52; y += 22) {
      ctx.strokeStyle = 'rgba(34, 29, 24, 0.76)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y + 6);
      ctx.stroke();
    }
    // Transición difuminada a media blanca en la mitad inferior de la pata
    const grad = ctx.createLinearGradient(0, h * 0.36, 0, h * 0.54);
    grad.addColorStop(0, 'rgba(244, 241, 234, 0)');
    grad.addColorStop(1, '#f4f1ea');
    ctx.fillStyle = grad;
    ctx.fillRect(0, h * 0.35, w, h * 0.2);
    ctx.fillStyle = '#f4f1ea';
    ctx.fillRect(0, h * 0.53, w, h * 0.47);
  });

  // ── 4. TEXTURA DE COLA ANILLADA CON PUNTA NEGRA ──
  const tailTex = makeCanvasTex(256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#786f64';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) {
      const x = (i / 9.2) * w;
      ctx.fillStyle = 'rgba(28, 24, 21, 0.85)';
      ctx.fillRect(x, 0, 12, h);
    }
    const tipGrad = ctx.createLinearGradient(w * 0.74, 0, w * 0.9, 0);
    tipGrad.addColorStop(0, 'rgba(20, 18, 17, 0)');
    tipGrad.addColorStop(1, '#161413');
    ctx.fillStyle = tipGrad;
    ctx.fillRect(w * 0.74, 0, w * 0.26, h);
    ctx.fillStyle = '#161413';
    ctx.fillRect(w * 0.88, 0, w * 0.12, h);
  });

  const bodyMat = new THREE.MeshStandardMaterial({
    map: torsoTex,
    bumpMap: furBump,
    bumpScale: 0.003,
    roughness: 0.88,
    metalness: 0.02,
  });
  const headMat = new THREE.MeshStandardMaterial({
    map: headTex,
    bumpMap: furBump,
    bumpScale: 0.0025,
    roughness: 0.88,
    metalness: 0.02,
  });
  const tabbyMat = new THREE.MeshStandardMaterial({
    map: tabbyOnlyTex,
    bumpMap: furBump,
    bumpScale: 0.003,
    roughness: 0.88,
  });
  const legMat = new THREE.MeshStandardMaterial({
    map: legTex,
    bumpMap: furBump,
    bumpScale: 0.002,
    roughness: 0.9,
  });
  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xf4f1ea,
    bumpMap: furBump,
    bumpScale: 0.002,
    roughness: 0.9,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    map: tailTex,
    bumpMap: furBump,
    bumpScale: 0.0025,
    roughness: 0.9,
  });

  // ── 5. TORSO ORGÁNICO SENTADO (LatheGeometry anatómica con curvatura de espalda) ──
  const torsoProfile = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.145, 0.02),
    new THREE.Vector2(0.175, 0.085),
    new THREE.Vector2(0.172, 0.175),
    new THREE.Vector2(0.15, 0.265),
    new THREE.Vector2(0.125, 0.345),
    new THREE.Vector2(0.105, 0.405),
    new THREE.Vector2(0.072, 0.455),
    new THREE.Vector2(0.001, 0.465),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 28);
  const tPos = torsoGeo.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const y = tPos.getY(i);
    const z = tPos.getZ(i);
    const hNorm = THREE.MathUtils.clamp(y / 0.465, 0, 1);
    // Curvatura natural de la columna felina sentada: cadera atrás, pecho adelante
    const zCurve = Math.sin(hNorm * Math.PI) * -0.028 + hNorm * 0.042;
    const zBackRound = z < 0 ? z * 1.18 : z * 0.94;
    tPos.setXYZ(i, x * 0.92, y, zBackRound + zCurve);
  }
  torsoGeo.computeVertexNormals();
  applyFrontCenteredCylindricalUV(torsoGeo, 0, 0.465);

  const body = new THREE.Mesh(torsoGeo, bodyMat);
  body.position.set(0, 0.085, -0.01);
  group.add(body);

  // ── 6. MUSLOS TRASEROS PLEGADOS Y PATITAS TRASERAS BLANCAS ──
  [-1, 1].forEach((s) => {
    const haunchGeo = new THREE.SphereGeometry(1, 18, 14);
    haunchGeo.scale(0.088, 0.118, 0.145);
    const haunch = new THREE.Mesh(haunchGeo, tabbyMat);
    haunch.position.set(s * 0.118, 0.185, -0.02);
    haunch.rotation.set(0.15, s * 0.18, s * -0.1);
    group.add(haunch);

    const bPawGeo = new THREE.CapsuleGeometry(0.026, 0.055, 6, 10);
    bPawGeo.rotateX(Math.PI / 2);
    const backPaw = new THREE.Mesh(bPawGeo, whiteMat);
    backPaw.scale.set(1.1, 0.65, 1.0);
    backPaw.position.set(s * 0.115, 0.105, 0.095);
    backPaw.rotation.y = s * 0.15;
    group.add(backPaw);
  });

  // ── 7. PATAS DELANTERAS AHUSADAS CON MEDIAS BLANCAS Y DEDITOS ──
  const legGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.001, 0.0),
      new THREE.Vector2(0.026, 0.01),
      new THREE.Vector2(0.024, 0.1),
      new THREE.Vector2(0.028, 0.2),
      new THREE.Vector2(0.036, 0.265),
      new THREE.Vector2(0.001, 0.275),
    ],
    14
  );
  [-1, 1].forEach((s) => {
    const leg = new THREE.Mesh(legGeo, legMat);
    leg.position.set(s * 0.062, 0.1, 0.125);
    leg.rotation.x = -0.14;
    leg.rotation.z = s * 0.04;
    group.add(leg);

    const fPaw = new THREE.Mesh(new THREE.SphereGeometry(0.032, 14, 10), whiteMat);
    fPaw.scale.set(1.0, 0.58, 1.25);
    fPaw.position.set(s * 0.062, 0.104, 0.155);
    group.add(fPaw);

    // 3 deditos suaves por patita
    [-0.013, 0, 0.013].forEach((dx) => {
      const toe = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), whiteMat);
      toe.scale.set(0.85, 0.72, 1.25);
      toe.position.set(s * 0.062 + dx, 0.099, 0.184);
      group.add(toe);
    });
  });

  // ── 8. CABEZA FELINA ESCULPIDA (Frente, pómulos, hocico proyectado) ──
  const head = new THREE.Group();
  head.position.set(0, 0.56, 0.06);

  const skullGeo = new THREE.SphereGeometry(0.132, 32, 24);
  const sPos = skullGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    let x = sPos.getX(i);
    let y = sPos.getY(i);
    let z = sPos.getZ(i);

    // Leve anchura en pómulos y achatamiento suave arriba
    x *= 1.07 - (y > 0 ? y * 0.55 : 0);
    y *= 0.94;
    z *= 0.96;

    // Proyección suave del hocico hacia +Z en la mitad inferior frontal
    if (z > 0.02 && y < 0.025) {
      const snoutAmt = Math.max(0, 1 - Math.abs(x) / 0.09) * Math.max(0, (0.025 - y) / 0.14);
      z += snoutAmt * 0.044;
    }
    // Leve estrechamiento en mandíbula inferior
    if (y < -0.05) {
      x *= 0.88;
    }
    sPos.setXYZ(i, x, y, z);
  }
  skullGeo.computeVertexNormals();
  applyFrontCenteredCylindricalUV(skullGeo, -0.125, 0.125);
  const skull = new THREE.Mesh(skullGeo, headMat);
  head.add(skull);

  // Orejas felinas redondeadas con concavidad rosada
  const earShape = new THREE.Shape();
  earShape.moveTo(-0.042, 0);
  earShape.quadraticCurveTo(-0.044, 0.068, -0.008, 0.108);
  earShape.quadraticCurveTo(0.0, 0.118, 0.008, 0.108);
  earShape.quadraticCurveTo(0.044, 0.068, 0.042, 0);
  earShape.closePath();

  const earGeo = new THREE.ExtrudeGeometry(earShape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.004,
    bevelSegments: 3,
  });
  earGeo.translate(0, 0, -0.008);

  const earInnerShape = new THREE.Shape();
  earInnerShape.moveTo(-0.024, 0.01);
  earInnerShape.quadraticCurveTo(-0.024, 0.056, 0, 0.084);
  earInnerShape.quadraticCurveTo(0.024, 0.056, 0.024, 0.01);
  earInnerShape.closePath();

  const earInnerMat = new THREE.MeshStandardMaterial({ color: 0xd99ca5, roughness: 0.78 });
  let earL = null;
  let earR = null;
  [-1, 1].forEach((s) => {
    const ear = new THREE.Group();
    const outer = new THREE.Mesh(earGeo, tabbyMat);
    const inner = new THREE.Mesh(new THREE.ShapeGeometry(earInnerShape, 12), earInnerMat);
    inner.position.z = 0.0145;
    ear.add(outer, inner);
    ear.position.set(s * 0.088, 0.095, -0.008);
    ear.rotation.set(0.14, s * 0.24, -s * 0.34);
    head.add(ear);
    if (s === -1) earL = ear;
    else earR = ear;
  });

  // Ojos almendrados verde-oliva con brillo real (clearcoat + pupila vertical + catchlight)
  const irisTex = makeCanvasTex(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.48);
    g.addColorStop(0.0, '#c8cf72');
    g.addColorStop(0.55, '#a8b155');
    g.addColorStop(0.88, '#6f7836');
    g.addColorStop(1.0, '#22201b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  const eyeMat = new THREE.MeshPhysicalMaterial({
    map: irisTex,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x050605 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const eyes = [];

  [-1, 1].forEach((s) => {
    const eyeG = new THREE.Group();
    eyeG.position.set(s * 0.054, 0.014, 0.114);
    eyeG.rotation.y = s * 0.22;

    const eyeball = new THREE.Mesh(new THREE.SphereGeometry(0.025, 18, 14), eyeMat);
    eyeball.scale.set(1.08, 0.92, 0.56);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), pupilMat);
    pupil.scale.set(0.28, 0.78, 0.45);
    pupil.position.z = 0.008;

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 8, 6), glintMat);
    glint.position.set(-0.006, 0.007, 0.0155);

    eyeG.add(eyeball, pupil, glint);
    head.add(eyeG);
    eyes.push(eyeG);
  });

  // Nariz triangular rosada suave
  const noseGeo = new THREE.ConeGeometry(0.013, 0.016, 3);
  noseGeo.rotateX(Math.PI * 0.5);
  noseGeo.rotateZ(Math.PI);
  const nose = new THREE.Mesh(
    noseGeo,
    new THREE.MeshStandardMaterial({ color: 0xe89ca6, roughness: 0.48 })
  );
  nose.scale.set(1.15, 0.85, 0.7);
  nose.position.set(0, -0.026, 0.152);
  head.add(nose);

  // Bigotes blancos curvados orgánicamente
  const whiskMat = new THREE.LineBasicMaterial({ color: 0xf4f1ea, transparent: true, opacity: 0.74 });
  [-1, 1].forEach((s) => {
    [-1, 0, 1].forEach((row) => {
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(s * 0.028, -0.036 + row * 0.007, 0.142),
        new THREE.Vector3(s * 0.095, -0.035 + row * 0.014, 0.148),
        new THREE.Vector3(s * 0.162, -0.056 + row * 0.024, 0.112)
      );
      head.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(8)), whiskMat));
    });
  });

  group.add(head);

  // ── 9. COLA CONTINUA ATIGRADA CON PUNTA NEGRA ──
  const tailRings = 20;
  const tailGeo = createTailTubeGeometry(tailRings, 10);
  const tailMesh = new THREE.Mesh(tailGeo, tailMat);
  group.add(tailMesh);

  const tailPts = Array.from({ length: tailRings + 1 }, () => new THREE.Vector3());
  const updateTail = (t = 0, petPulse = 0) => {
    const sway = Math.sin(t * 1.45) * (0.045 + petPulse * 0.08);
    for (let i = 0; i <= tailRings; i++) {
      const u = i / tailRings;
      // Sale de la base trasera (-Z) y se enrosca con elegancia hacia un lado sobre el almohadón
      const ang = -Math.PI * 0.92 + u * Math.PI * 0.96 + sway * u * 1.4;
      const rad = 0.13 + Math.sin(u * Math.PI * 0.85) * 0.14;
      const y = 0.115 + Math.sin(u * Math.PI) * 0.022 + Math.sin(t * 2.1 + u * 3.5) * 0.008 * u;
      tailPts[i].set(Math.sin(ang) * rad, y, Math.cos(ang) * rad - 0.04);
    }
    updateTailGeometry(tailGeo, tailPts, 0.036, 0.018);
  };
  updateTail(0, 0);

  group.traverse((o) => {
    if (o.isMesh) o.castShadow = shadows;
  });

  return { group, body, head, earL, earR, eyes, updateTail };
}
