// Catálogo central de figuras vectoriales para Anime.js (morphing SVG sin artefactos).
// Todas las siluetas son UNA sola polilínea continua (sin sub-trazados M intermedios) y
// arrancan en el vértice superior, de modo que svg.morphTo() las remuestrea por longitud
// de arco y la transición se ve limpia. Coordenadas unitarias (-1..1) escaladas por `polyPath`.

const TAU = Math.PI * 2;
const TOP = -Math.PI / 2;
const r2 = (n) => Math.round(n * 100) / 100;

/** Convierte puntos unitarios en un `d` de path ("M x y L x y ...") centrado y escalado. */
export function polyPath(points, { cx = 24, cy = 24, r = 1 } = {}) {
  return points.map(([x, y], i) => `${i ? 'L' : 'M'}${r2(cx + x * r)} ${r2(cy + y * r)}`).join(' ');
}

/** Varios sub-trazados independientes (solo para capas que NO se morfean, ej. retículas). */
export function multiPath(groups, opts) {
  return groups.map((g) => polyPath(g, opts)).join(' ');
}

const ring = (n, rad = 1, start = TOP) =>
  Array.from({ length: n }, (_, i) => {
    const a = start + (i / n) * TAU;
    return [Math.cos(a) * rad, Math.sin(a) * rad];
  });

const star = (n, outer, inner, start = TOP) =>
  Array.from({ length: n * 2 }, (_, i) => {
    const a = start + (i / (n * 2)) * TAU;
    const rad = i % 2 === 0 ? outer : inner;
    return [Math.cos(a) * rad, Math.sin(a) * rad];
  });

const loop = (pts) => [...pts, pts[0]];

/* ───────────────────────── 1. Emblema de la Topbar (7 pistas) ───────────────────────── */

const HEX = ring(6);

// Onda estacionaria cerrada (cuerda vibrando con 3 semi-ondas) + eje central
const standingWave = (() => {
  const steps = 42;
  const amp = 0.6;
  const up = Array.from({ length: steps + 1 }, (_, i) => {
    const u = i / steps;
    return [-1 + 2 * u, -amp * Math.sin(Math.PI * 3 * u)];
  });
  const down = Array.from({ length: steps }, (_, i) => {
    const u = 1 - (i + 1) / steps;
    return [-1 + 2 * u, amp * Math.sin(Math.PI * 3 * u)];
  });
  return [...up, ...down, [-1, 0], [1, 0]];
})();

const SQ = 0.82;

export const EMBLEM_SHAPES = [
  { id: 'cubo', label: 'cubo isométrico wireframe', pts: [...loop(HEX), HEX[5], [0, 0], HEX[1], [0, 0], HEX[3]] },
  { id: 'credencial', label: 'hexágono prismático', pts: [...loop(HEX), ...loop(ring(6, 0.5))] },
  {
    id: 'nodo',
    label: 'octógono modular',
    pts: [...loop(ring(8)), ...loop([[0, -0.45], [0.45, 0], [0, 0.45], [-0.45, 0]])],
  },
  { id: 'onda', label: 'onda armónica', pts: standingWave },
  {
    id: 'matriz',
    label: 'matriz 2x2',
    pts: [[0, -SQ], [SQ, -SQ], [SQ, SQ], [-SQ, SQ], [-SQ, -SQ], [0, -SQ], [0, SQ], [0, 0], [-SQ, 0], [SQ, 0]],
  },
  {
    id: 'brujula',
    label: 'brújula',
    pts: [...loop(ring(28)), [0, -0.72], [0.2, 0], [0, 0.72], [-0.2, 0], [0, -0.72]],
  },
  {
    id: 'radar',
    label: 'diamante radar',
    pts: [
      ...loop([[0, -1], [1, 0], [0, 1], [-1, 0]]),
      ...loop([[0, -0.62], [0.62, 0], [0, 0.62], [-0.62, 0]]),
      ...loop([[0, -0.26], [0.26, 0], [0, 0.26], [-0.26, 0]]),
    ],
  },
].map((s) => ({ ...s, d: polyPath(s.pts, { cx: 24, cy: 24, r: 10.5 }) }));

/* ───────────────────────── 2. Escultura cinética (4 modelos) ───────────────────────── */

const lissajous = (a, b, phase, n = 140) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = (i / n) * TAU;
    return [Math.sin(a * t + phase), Math.sin(b * t) * 0.82];
  });

const icoUpper = ring(5, 1);
const icoLower = ring(5, 0.88, TOP + TAU / 10);
const icoOutline = icoUpper.flatMap((p, i) => [p, icoLower[i]]);
const icoInner = ring(5, 0.42);

const geoStar = star(6, 1, 0.58);

const POLY_OPTS = { cx: 32, cy: 32, r: 23 };

export const POLY_MODELS = [
  {
    id: 'icosaedro',
    label: 'Icosaedro',
    outline: polyPath(loop(icoOutline), POLY_OPTS),
    lattice: multiPath(
      [
        loop(icoInner),
        ...icoInner.flatMap((q, k) => [
          [q, icoUpper[k]],
          [q, icoLower[k]],
          [q, icoLower[(k + 4) % 5]],
        ]),
      ],
      POLY_OPTS
    ),
  },
  {
    id: 'cubo',
    label: 'Cubo isométrico',
    outline: polyPath(loop(HEX), POLY_OPTS),
    lattice: multiPath(
      [[HEX[5], [0, 0], HEX[1]], [[0, 0], HEX[3]], loop(ring(6, 0.5, TOP + Math.PI / 6))],
      POLY_OPTS
    ),
  },
  {
    id: 'geodesica',
    label: 'Estrella geodésica',
    outline: polyPath(loop(geoStar), POLY_OPTS),
    lattice: multiPath(
      [loop(ring(6, 0.58)), ...ring(6, 1).map((p) => [[0, 0], p]), loop(ring(6, 0.3, TOP + Math.PI / 6))],
      POLY_OPTS
    ),
  },
  {
    id: 'lissajous',
    label: 'Lissajous vectorial',
    outline: polyPath(lissajous(3, 2, Math.PI / 2), POLY_OPTS),
    lattice: multiPath(
      [
        [[-1, 0], [1, 0]],
        [[0, -0.9], [0, 0.9]],
        loop([[-1, -0.82], [1, -0.82], [1, 0.82], [-1, 0.82]]),
      ],
      POLY_OPTS
    ),
  },
];

/* ───────────────────────── 3. Micro-esquemas técnicos de tarjetas ───────────────────────── */

// Árbol jerárquico (Proyectos → Épicas → Historias → Tareas) y árbol binario (AVL / Heap)
export const MICRO_SCHEMAS = {
  hierarchy: {
    w: 96,
    h: 44,
    nodes: [[8, 22], [38, 9], [38, 35], [70, 3], [70, 15], [70, 29], [70, 41], [90, 9]],
    edges: [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6], [3, 7]],
  },
  avl: {
    w: 96,
    h: 44,
    nodes: [[48, 5], [24, 19], [72, 19], [12, 34], [36, 34], [60, 34], [84, 34]],
    edges: [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]],
  },
};

export function schemaEdgePath(schema, [a, b]) {
  const [x1, y1] = schema.nodes[a];
  const [x2, y2] = schema.nodes[b];
  const mx = (x1 + x2) / 2;
  return `M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`;
}

/* ───────────────────────── 4. Constelación académica ───────────────────────── */

export function buildConstellation(count = 14, w = 360, h = 30) {
  const ys = [15, 7, 22, 11, 24, 8, 19, 13, 25, 9, 20, 6, 17, 12, 23, 10];
  const nodes = Array.from({ length: count }, (_, i) => [
    r2(10 + (i * (w - 20)) / (count - 1)),
    ys[i % ys.length] * (h / 30),
  ]);
  const edges = [];
  for (let i = 0; i < count - 1; i += 1) edges.push({ d: `M${nodes[i][0]} ${nodes[i][1]} L${nodes[i + 1][0]} ${nodes[i + 1][1]}`, from: i });
  for (let i = 0; i < count - 2; i += 3) {
    const [x1, y1] = nodes[i];
    const [x2, y2] = nodes[i + 2];
    edges.push({ d: `M${x1} ${y1} Q${(x1 + x2) / 2} ${Math.min(y1, y2) - 9} ${x2} ${y2}`, from: i, skip: true });
  }
  return { nodes, edges };
}
