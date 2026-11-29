import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { normalizeGeo, mat, UNIT_BOX } from './util.js';

const V2 = THREE.Vector2;

function lathe(points, segments, phase = 0) {
  return new THREE.LatheGeometry(points.map(([r, y]) => new V2(r, y)), segments, phase);
}

/**
 * Temple pillar of unit height and unit width (scale per instance).
 * Octagonal shaft with carved rings, square base and bracket capital.
 */
export function pillarGeometry() {
  const shaft = lathe(
    [
      [0.0, 0.1], [0.42, 0.1], [0.46, 0.13], [0.46, 0.17], [0.37, 0.2], [0.33, 0.23],
      [0.31, 0.23], [0.31, 0.37], [0.37, 0.385], [0.37, 0.425], [0.31, 0.44],
      [0.29, 0.44], [0.29, 0.57], [0.35, 0.585], [0.35, 0.625], [0.29, 0.64],
      [0.27, 0.64], [0.27, 0.79], [0.36, 0.815], [0.43, 0.85], [0.43, 0.885], [0.0, 0.885],
    ],
    8,
    Math.PI / 8
  );
  const parts = [
    normalizeGeo(shaft),
    normalizeGeo(UNIT_BOX.clone().applyMatrix4(mat(0, 0.05, 0, 1, 0.1, 1))),
    normalizeGeo(UNIT_BOX.clone().applyMatrix4(mat(0, 0.94, 0, 1.18, 0.11, 1.18))),
    // bracket arms (bharani)
    normalizeGeo(UNIT_BOX.clone().applyMatrix4(mat(0, 0.9, 0, 1.45, 0.05, 0.45))),
    normalizeGeo(UNIT_BOX.clone().applyMatrix4(mat(0, 0.9, 0, 0.45, 0.05, 1.45))),
  ];
  return mergeGeometries(parts, false);
}

/** Unit plan of a Nagara shikhara: square with stepped projections (rathas). */
function shikharaPlan() {
  const side = [
    [-1, 1], [-0.74, 1], [-0.74, 1.07], [-0.44, 1.07], [-0.44, 1.17],
    [0.44, 1.17], [0.44, 1.07], [0.74, 1.07], [0.74, 1],
  ];
  const pts = [];
  for (let s = 0; s < 4; s++) {
    const a = (s * Math.PI) / 2;
    const c = Math.cos(a);
    const sn = Math.sin(a);
    for (const [x, z] of side) pts.push([x * c + z * sn, -x * sn + z * c]);
  }
  return pts;
}

/**
 * Curvilinear Nagara tower. Base sits at y=0, total `height`.
 * Horizontal bhumi bands are modelled as small outward lips.
 */
export function shikharaGeometry(halfW, height, { bands = 11, top = 0.38, curve = 1.75 } = {}) {
  const plan = shikharaPlan();
  const rings = [];
  for (let b = 0; b < bands; b++) {
    const t0 = b / bands;
    const dt = 1 / bands;
    rings.push([t0, 1.0], [t0 + dt * 0.1, 1.0], [t0 + dt * 0.12, 1.07], [t0 + dt * 0.3, 1.07], [t0 + dt * 0.33, 1.0]);
  }
  rings.push([1, 1.0]);
  const prof = (t) => 1 - (1 - top) * Math.pow(t, curve);

  const ringPts = rings.map(([t, m]) => {
    const r = halfW * prof(t) * m;
    return plan.map(([x, z]) => new THREE.Vector3(x * r, t * height, z * r));
  });

  const pos = [];
  const push = (v) => pos.push(v.x, v.y, v.z);
  const P = plan.length;
  for (let j = 0; j < ringPts.length - 1; j++) {
    const A = ringPts[j];
    const B = ringPts[j + 1];
    for (let i = 0; i < P; i++) {
      const i2 = (i + 1) % P;
      push(A[i]); push(A[i2]); push(B[i2]);
      push(A[i]); push(B[i2]); push(B[i]);
    }
  }
  const topRing = ringPts[ringPts.length - 1];
  const c = new THREE.Vector3(0, height, 0);
  for (let i = 0; i < P; i++) {
    push(topRing[i]); push(topRing[(i + 1) % P]); push(c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Ribbed amalaka disc (crowning stone), radius 1, height ~0.62. */
export function amalakaGeometry(segments = 40) {
  const g = lathe(
    [[0, 0], [0.62, 0.0], [0.86, 0.08], [0.99, 0.2], [1.02, 0.31], [0.99, 0.42], [0.86, 0.54], [0.62, 0.62], [0, 0.62]],
    segments
  );
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 1e-4) continue;
    const a = Math.atan2(z, x);
    const k = 0.92 + 0.08 * Math.abs(Math.cos(a * (segments / 4)));
    p.setX(i, x * k);
    p.setZ(i, z * k);
  }
  return g;
}

/** Golden kalash (finial), height ~2.1 at scale 1. */
export function kalashGeometry() {
  return lathe(
    [
      [0, 0], [0.34, 0], [0.38, 0.08], [0.3, 0.16], [0.52, 0.42], [0.6, 0.62], [0.52, 0.84], [0.25, 1.0],
      [0.22, 1.08], [0.42, 1.14], [0.44, 1.2], [0.2, 1.26], [0.34, 1.45], [0.32, 1.6], [0.14, 1.74],
      [0.09, 1.95], [0.0, 2.12],
    ],
    18
  );
}

/** Stepped bell-shaped dome (samvarana) for mandap roofs. */
export function domeGeometry(R, H, { steps = 8, segments = 16 } = {}) {
  const pts = [[0, 0], [R * 1.04, 0], [R * 1.04, H * 0.04]];
  for (let i = 0; i < steps; i++) {
    const t0 = i / steps;
    const t1 = (i + 1) / steps;
    const r0 = R * Math.pow(Math.cos((t0 * Math.PI) / 2), 0.72);
    const r1 = Math.max(R * 0.14, R * Math.pow(Math.cos((t1 * Math.PI) / 2), 0.72));
    const y0 = H * (0.04 + t0 * 0.96);
    const y1 = H * (0.04 + t1 * 0.96);
    pts.push([r0, y0], [r0 * 0.96 + r1 * 0.04, y0 + (y1 - y0) * 0.72], [r1 * 1.06, y0 + (y1 - y0) * 0.76], [r1 * 1.06, y1]);
  }
  pts.push([0, H]);
  return lathe(pts, segments, Math.PI / segments);
}

/** Small corner pavilion (kuta): base + dome. Unit-ish size ~1.6 wide, ~2.3 tall (without kalash). */
export function kutaGeometry() {
  const parts = [
    normalizeGeo(UNIT_BOX.clone().applyMatrix4(mat(0, 0.3, 0, 1.6, 0.6, 1.6))),
    normalizeGeo(UNIT_BOX.clone().applyMatrix4(mat(0, 0.66, 0, 1.8, 0.12, 1.8))),
    normalizeGeo(domeGeometry(0.75, 1.5, { steps: 4, segments: 8 }).applyMatrix4(mat(0, 0.72, 0))),
  ];
  return mergeGeometries(parts, false);
}

/** Simple clay diya bowl, radius ~0.18. */
export function diyaGeometry() {
  return lathe([[0, 0], [0.12, 0], [0.19, 0.1], [0.14, 0.1], [0, 0.05]], 7);
}

/** Teardrop flame, ~0.28 tall, base at y=0. */
export function flameGeometry() {
  return lathe([[0, 0], [0.06, 0.05], [0.06, 0.13], [0.025, 0.23], [0, 0.3]], 6);
}
