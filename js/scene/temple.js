import * as THREE from 'three';
import { Batch, mat, UNIT_BOX } from './util.js';
import {
  pillarGeometry, shikharaGeometry, amalakaGeometry, kalashGeometry, domeGeometry, kutaGeometry,
} from './shapes.js';

// ── Layout (metres-ish). Temple faces +Z (east). ─────────────────────
export const LAYOUT = {
  plinthTop: 6,
  plinth: { x0: -23, x1: 23, z0: -48, z1: 25 },
  stairs: { z0: 25, z1: 37, width: 14, steps: 16 },
  porch: { cz: 21.3, w: 11, d: 5.4 },
  garbha: { cz: -37, size: 14, wallTop: 18 },
  shikhara: { base: 18, halfW: 6.4, height: 30 },
  mandaps: [
    { name: 'nritya', cx: 0, cz: 11.5, size: 13, domeH: 6.2 },
    { name: 'rang', cx: 0, cz: -3, size: 15, domeH: 7.2 },
    { name: 'gudh', cx: 0, cz: -21, size: 18, domeH: 8.6 },
    { name: 'kirtan', cx: 15.5, cz: -21, size: 11, domeH: 5.4 },
    { name: 'prarthana', cx: -15.5, cz: -21, size: 11, domeH: 5.4 },
  ],
};

const T1 = 6.6; // ground-floor pillar height
const T2 = 4.2; // upper-floor height

export function buildTemple(M) {
  const group = new THREE.Group();
  group.name = 'temple';

  const B = {
    stone: new Batch(),
    trim: new Batch(),
    carved: new Batch(),
    recess: new Batch(),
    gold: new Batch(),
    maroon: new Batch(),
  };
  const pillars = []; // matrices
  const anchors = {
    swags: [], // { a, b, sag }
    strands: [], // { top, length }
    diyas: [], // Vector3
    flagBase: null,
    flagTop: null,
    nameplate: null, // { position, width, height }
  };

  const goldGeo = kalashGeometry();
  const amalakaGeo = amalakaGeometry();
  const kutaGeo = kutaGeometry();

  const Y0 = LAYOUT.plinthTop;
  const P = LAYOUT.plinth;
  const pw = P.x1 - P.x0;
  const pd = P.z1 - P.z0;
  const pcx = (P.x0 + P.x1) / 2;
  const pcz = (P.z0 + P.z1) / 2;

  // ── Plinth (adhishthana) with moldings and relief panels ─────────
  B.trim.box(pcx, 0, pcz, pw + 1.8, 0.8, pd + 1.8);
  B.stone.box(pcx, 0.8, pcz, pw + 0.9, 0.6, pd + 0.9);
  B.stone.box(pcx, 1.4, pcz, pw, Y0 - 2.0, pd);
  B.trim.box(pcx, 3.1, pcz, pw + 0.5, 0.45, pd + 0.5);
  B.trim.box(pcx, Y0 - 0.6, pcz, pw + 1.1, 0.6, pd + 1.1);

  const reliefRow = (y0, h) => {
    const step = 1.9;
    for (let x = P.x0 + 1.2; x <= P.x1 - 1.2; x += step) {
      if (Math.abs(x) > LAYOUT.stairs.width / 2 + 1) B.carved.box(x, y0, P.z1 + 0.06, 1.1, h, 0.2);
      B.carved.box(x, y0, P.z0 - 0.06, 1.1, h, 0.2);
    }
    for (let z = P.z0 + 1.2; z <= P.z1 - 1.2; z += step) {
      B.carved.box(P.x1 + 0.06, y0, z, 0.2, h, 1.1);
      B.carved.box(P.x0 - 0.06, y0, z, 0.2, h, 1.1);
    }
  };
  reliefRow(1.6, 1.3);
  reliefRow(3.75, 1.4);

  // Parapet railing around the plinth top (gap at the stairs)
  const railH = 0.9;
  const sw = LAYOUT.stairs.width / 2 + 0.4;
  B.trim.box(P.x0 + 0.3, Y0, pcz, 0.5, railH, pd - 0.2);
  B.trim.box(P.x1 - 0.3, Y0, pcz, 0.5, railH, pd - 0.2);
  B.trim.box(pcx, Y0, P.z0 + 0.3, pw - 0.2, railH, 0.5);
  B.trim.box((P.x0 + -sw) / 2, Y0, P.z1 - 0.3, -sw - P.x0, railH, 0.5);
  B.trim.box((P.x1 + sw) / 2, Y0, P.z1 - 0.3, P.x1 - sw, railH, 0.5);
  // diyas along the parapet
  const dy = Y0 + railH;
  for (let x = P.x0 + 1; x <= P.x1 - 1; x += 2.3) {
    if (Math.abs(x) > sw + 0.5) anchors.diyas.push(new THREE.Vector3(x, dy, P.z1 - 0.3));
    anchors.diyas.push(new THREE.Vector3(x, dy, P.z0 + 0.3));
  }
  for (let z = P.z0 + 1.5; z <= P.z1 - 1.5; z += 2.3) {
    anchors.diyas.push(new THREE.Vector3(P.x0 + 0.3, dy, z));
    anchors.diyas.push(new THREE.Vector3(P.x1 - 0.3, dy, z));
  }

  // ── Grand stairway ───────────────────────────────────────────────
  {
    const S = LAYOUT.stairs;
    const run = (S.z1 - S.z0) / S.steps;
    const rise = Y0 / S.steps;
    for (let k = 0; k < S.steps; k++) {
      const zf = S.z1 - k * run;
      const top = (k + 1) * rise;
      B.stone.box(0, 0, (zf + S.z0) / 2, S.width, top, zf - S.z0);
      // stepped side walls (balustrade)
      for (const sx of [-1, 1]) {
        B.trim.box(sx * (S.width / 2 + 0.6), 0, zf - run / 2, 1.2, top + 1.0, run);
      }
      if (k % 3 === 1) {
        anchors.diyas.push(new THREE.Vector3(-(S.width / 2 + 0.6), top + 1.0, zf - run / 2));
        anchors.diyas.push(new THREE.Vector3(S.width / 2 + 0.6, top + 1.0, zf - run / 2));
      }
    }
    // pedestals with elephants at the foot of the stairs
    for (const sx of [-1, 1]) {
      B.trim.box(sx * 10.6, 0, S.z1 + 0.6, 4.2, 1.3, 7.2);
      B.stone.box(sx * 10.6, 1.3, S.z1 + 0.6, 3.8, 0.25, 6.8);
      addElephant(B, sx * 10.6, 1.55, S.z1 + 0.6, 0);
      anchors.diyas.push(new THREE.Vector3(sx * 8.9, 1.55, S.z1 + 3.9));
      anchors.diyas.push(new THREE.Vector3(sx * 12.3, 1.55, S.z1 + 3.9));
    }
  }

  // ── Mandapas ─────────────────────────────────────────────────────
  for (const md of LAYOUT.mandaps) {
    buildMandap(md, { B, pillars, anchors, goldGeo, amalakaGeo, kutaGeo, isFront: md.name === 'nritya' });
  }
  // connecting passages between halls
  const yf = Y0 + 0.35;
  const link = (cx, cz, w, d) => {
    B.stone.box(cx, yf, cz, w, T1 + 0.7, d);
    B.trim.box(cx, yf + T1 + 0.7, cz, w + 0.8, 0.25, d + 0.8);
  };
  link(0, 4.75, 7, 1.6); // nritya ↔ rang
  link(0, -11.25, 8, 2.2); // rang ↔ gudh
  link(9.5, -21, 1.6, 7); // gudh ↔ kirtan
  link(-9.5, -21, 1.6, 7); // gudh ↔ prarthana

  // ── Singh Dwar (entrance porch) ──────────────────────────────────
  {
    const { cz, w, d } = LAYOUT.porch;
    B.trim.box(0, Y0, cz, w + 0.6, 0.35, d + 0.6);
    const zf = cz + d / 2 - 0.6;
    const zb = cz - d / 2 + 0.6;
    const xs = [-w / 2 + 0.6, -2.5, 2.5, w / 2 - 0.6];
    for (const x of xs) {
      pillars.push(mat(x, yf, zf, 1.0, T1, 1.0));
      if (Math.abs(x) > 3) pillars.push(mat(x, yf, zb, 1.0, T1, 1.0));
    }
    const ys = yf + T1;
    B.stone.box(0, ys, cz, w + 0.2, 0.75, d + 0.2);
    B.trim.box(0, ys + 0.75, cz, w + 1.6, 0.25, d + 1.4);
    // stepped pyramidal roof (phamsana)
    let y = ys + 1.0;
    for (let i = 0; i < 4; i++) {
      const s = 1 - i * 0.2;
      B.stone.box(0, y, cz, (w - 0.4) * s, 0.8, (d - 0.2) * s);
      B.trim.box(0, y + 0.8, cz, (w + 0.2) * s, 0.18, (d + 0.4) * s);
      y += 0.98;
    }
    B.stone.add(domeGeometry(1.5, 2.2, { steps: 4, segments: 12 }), mat(0, y, cz));
    B.gold.add(goldGeo, mat(0, y + 2.1, cz, 0.7), false);
    // kutas at the porch corners
    for (const sx of [-1, 1]) {
      B.stone.add(kutaGeo, mat(sx * (w / 2 - 0.3), ys + 1.0, cz + d / 2 - 0.3, 0.8));
      B.gold.add(goldGeo, mat(sx * (w / 2 - 0.3), ys + 1.0 + 1.9, cz + d / 2 - 0.3, 0.32), false);
    }
    // garlands across the front + hanging strands
    const gy = ys - 0.1;
    for (let i = 0; i < xs.length - 1; i++) {
      anchors.swags.push({ a: new THREE.Vector3(xs[i], gy, zf + 0.55), b: new THREE.Vector3(xs[i + 1], gy, zf + 0.55), sag: i === 1 ? 1.3 : 0.8 });
    }
    for (const x of xs) anchors.strands.push({ top: new THREE.Vector3(x, gy, zf + 0.6), length: 2.6 });
    // name plate above the entrance
    anchors.nameplate = { position: new THREE.Vector3(0, ys + 2.1, cz + d / 2 + 0.25), width: 7.2, height: 1.9 };
  }

  // ── Garbhagriha + main shikhara ──────────────────────────────────
  {
    const G = LAYOUT.garbha;
    const S = LAYOUT.shikhara;
    const half = G.size / 2;
    B.trim.box(0, Y0, G.cz, G.size + 1.2, 0.8, G.size + 1.2);
    B.stone.box(0, Y0 + 0.8, G.cz, G.size, G.wallTop - Y0 - 0.8, G.size);
    // projections (bhadra) with niches, on each face
    for (let s = 0; s < 4; s++) {
      const a = (s * Math.PI) / 2;
      const nx = Math.sin(a);
      const nz = Math.cos(a);
      const px = nx * (half + 0.35);
      const pz = G.cz + nz * (half + 0.35);
      const w = 5.2;
      B.stone.box(px, Y0 + 0.8, pz, Math.abs(nz) * w + Math.abs(nx) * 0.7, G.wallTop - Y0 - 0.8, Math.abs(nx) * w + Math.abs(nz) * 0.7);
      // niche
      const nxp = nx * (half + 0.72);
      const nzp = G.cz + nz * (half + 0.72);
      B.recess.box(nxp, Y0 + 3.2, nzp, Math.abs(nz) * 1.9 + Math.abs(nx) * 0.1, 3.6, Math.abs(nx) * 1.9 + Math.abs(nz) * 0.1);
      B.trim.box(nxp + nx * 0.05, Y0 + 6.8, nzp + nz * 0.05, Math.abs(nz) * 2.6 + Math.abs(nx) * 0.3, 0.5, Math.abs(nx) * 2.6 + Math.abs(nz) * 0.3);
    }
    for (const y of [Y0 + 2.4, Y0 + 7.6]) B.trim.box(0, y, G.cz, G.size + 1.7, 0.45, G.size + 1.7);
    B.trim.box(0, G.wallTop - 0.7, G.cz, G.size + 2.0, 0.7, G.size + 2.0);

    // main tower
    const tower = shikharaGeometry(S.halfW, S.height, { bands: 12 });
    B.stone.add(tower, mat(0, S.base, G.cz));
    // urushringas (smaller towers clinging to the main one)
    const ur = shikharaGeometry(3.3, 16, { bands: 7 });
    for (let s = 0; s < 4; s++) {
      const a = (s * Math.PI) / 2;
      B.stone.add(ur, mat(Math.sin(a) * 6.1, S.base, G.cz + Math.cos(a) * 6.1));
      B.stone.add(amalakaGeo, mat(Math.sin(a) * 6.1, S.base + 16, G.cz + Math.cos(a) * 6.1, 1.45, 1.2, 1.45));
      B.gold.add(goldGeo, mat(Math.sin(a) * 6.1, S.base + 16.7, G.cz + Math.cos(a) * 6.1, 0.55), false);
    }
    const corner = shikharaGeometry(2.2, 9.5, { bands: 5 });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const x = sx * 6.4;
        const z = G.cz + sz * 6.4;
        B.stone.add(corner, mat(x, S.base, z));
        B.stone.add(amalakaGeo, mat(x, S.base + 9.5, z, 0.95, 0.8, 0.95));
        B.gold.add(goldGeo, mat(x, S.base + 9.95, z, 0.38), false);
      }
    }
    // crown: neck, amalaka, kalash, flag pole
    const topY = S.base + S.height;
    const rTop = S.halfW * 0.38;
    B.stone.add(new THREE.CylinderGeometry(rTop * 0.75, rTop * 0.9, 0.6, 12), mat(0, topY + 0.3, G.cz));
    B.stone.add(amalakaGeo, mat(0, topY + 0.6, G.cz, rTop * 1.25, rTop * 0.95, rTop * 1.25));
    const kY = topY + 0.6 + rTop * 0.95 * 0.62;
    B.trim.add(new THREE.CylinderGeometry(rTop * 0.55, rTop * 0.75, 0.35, 16), mat(0, kY + 0.17, G.cz));
    B.gold.add(goldGeo, mat(0, kY + 0.35, G.cz, 1.25), false);
    anchors.flagBase = new THREE.Vector3(0.9, kY + 0.3, G.cz);
    anchors.flagTop = new THREE.Vector3(0.9, kY + 8.5, G.cz);
  }

  // ── Assemble meshes ──────────────────────────────────────────────
  const meshes = [
    B.stone.mesh(M.stone),
    B.trim.mesh(M.trim),
    B.carved.mesh(M.carved),
    B.recess.mesh(M.recess, { cast: false }),
    B.gold.mesh(M.gold),
    B.maroon.mesh(M.maroon),
  ].filter(Boolean);
  meshes.forEach((m) => group.add(m));

  const pg = pillarGeometry();
  const inst = new THREE.InstancedMesh(pg, M.stone, pillars.length);
  pillars.forEach((m, i) => inst.setMatrixAt(i, m));
  inst.castShadow = true;
  inst.receiveShadow = true;
  inst.computeBoundingSphere();
  group.add(inst);

  return { group, anchors };
}

function buildMandap(md, { B, pillars, anchors, goldGeo, amalakaGeo, kutaGeo, isFront }) {
  const Y0 = LAYOUT.plinthTop;
  const { cx, cz, size, domeH } = md;
  const half = size / 2;
  const yf = Y0 + 0.35;
  B.trim.box(cx, Y0, cz, size + 0.6, 0.35, size + 0.6);

  // perimeter pillars
  const n = Math.max(3, Math.round(size / 2.6) + 1);
  const inset = 0.7;
  const ring = squareRing(half - inset, n);
  for (const [x, z] of ring) pillars.push(mat(cx + x, yf, cz + z, 0.95, T1, 0.95));
  // inner pillars for the bigger halls
  if (size >= 15) {
    const ring2 = squareRing(half - 3.4, Math.max(3, n - 2));
    for (const [x, z] of ring2) pillars.push(mat(cx + x, yf, cz + z, 0.9, T1, 0.9));
  }

  // seating parapet (kakshasana) between pillars, gaps on the axis
  const ph = 1.1;
  const gap = 2.6;
  const sideSegs = [
    [-half + inset, -gap],
    [gap, half - inset],
  ];
  for (const [a, b] of sideSegs) {
    const len = b - a;
    const mid = (a + b) / 2;
    B.trim.box(cx + mid, yf, cz + half - inset, len, ph, 0.45); // front
    B.trim.box(cx + mid, yf, cz - half + inset, len, ph, 0.45); // back
    B.trim.box(cx + half - inset, yf, cz + mid, 0.45, ph, len); // right
    B.trim.box(cx - half + inset, yf, cz + mid, 0.45, ph, len); // left
  }

  // floor 1 beam + eave (chhajja) + parapet
  const ys1 = yf + T1;
  B.stone.box(cx, ys1, cz, size + 0.2, 0.75, size + 0.2);
  B.trim.box(cx, ys1 + 0.75, cz, size + 1.7, 0.25, size + 1.7);
  B.carved.box(cx, ys1 + 1.0, cz, size + 0.5, 0.45, size + 0.5);

  // upper floor: recessed core wall + shorter pillars
  const y2 = ys1 + 1.45;
  const s2 = size - 2.4;
  B.recess.box(cx, y2, cz, s2 - 1.7, T2, s2 - 1.7);
  const n2 = Math.max(3, Math.round(s2 / 2.3) + 1);
  for (const [x, z] of squareRing(s2 / 2 - 0.4, n2)) pillars.push(mat(cx + x, y2, cz + z, 0.7, T2, 0.7));
  for (const [a, b] of [[-s2 / 2 + 0.4, s2 / 2 - 0.4]]) {
    const len = b - a;
    B.trim.box(cx, y2, cz + s2 / 2 - 0.4, len, 0.8, 0.35);
    B.trim.box(cx, y2, cz - s2 / 2 + 0.4, len, 0.8, 0.35);
    B.trim.box(cx + s2 / 2 - 0.4, y2, cz, 0.35, 0.8, len);
    B.trim.box(cx - s2 / 2 + 0.4, y2, cz, 0.35, 0.8, len);
  }

  // floor 2 slab + eave
  const ys2 = y2 + T2;
  B.stone.box(cx, ys2, cz, s2 + 0.4, 0.6, s2 + 0.4);
  B.trim.box(cx, ys2 + 0.6, cz, s2 + 1.5, 0.22, s2 + 1.5);

  // drum + dome + amalaka + kalash
  const R = s2 * 0.42;
  const yd = ys2 + 0.82;
  B.stone.add(new THREE.CylinderGeometry(R * 1.02, R * 1.08, 0.9, 16, 1, false, Math.PI / 16), mat(cx, yd + 0.45, cz));
  B.trim.add(new THREE.CylinderGeometry(R * 1.12, R * 1.12, 0.2, 16, 1, false, Math.PI / 16), mat(cx, yd + 0.95, cz));
  B.stone.add(domeGeometry(R, domeH), mat(cx, yd + 1.05, cz));
  const ra = R * 0.2;
  const ya = yd + 1.05 + domeH;
  B.stone.add(amalakaGeo, mat(cx, ya - 0.1, cz, ra * 1.6, ra * 1.2, ra * 1.6));
  B.gold.add(goldGeo, mat(cx, ya - 0.1 + ra * 1.2 * 0.62, cz, Math.max(0.45, R * 0.13)), false);

  // corner kutas on both roof levels
  for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    const k1 = half - 0.2;
    B.stone.add(kutaGeo, mat(cx + sx * k1, ys1 + 1.45, cz + sz * k1, 0.75));
    B.gold.add(goldGeo, mat(cx + sx * k1, ys1 + 1.45 + 1.78, cz + sz * k1, 0.3), false);
    const k2 = s2 / 2 - 0.1;
    B.stone.add(kutaGeo, mat(cx + sx * k2, ys2 + 0.82, cz + sz * k2, 0.65));
    B.gold.add(goldGeo, mat(cx + sx * k2, ys2 + 0.82 + 1.55, cz + sz * k2, 0.26), false);
  }

  // marigold torans between the outer pillars on all four sides
  const gy = ys1 - 0.15;
  const outer = half - inset;
  const step = (outer * 2) / (n - 1);
  for (let i = 0; i < n - 1; i++) {
    const a = -outer + i * step;
    const b = a + step;
    const sag = 0.55 + (isFront ? 0.2 : 0);
    const off = outer + 0.5;
    anchors.swags.push({ a: new THREE.Vector3(cx + a, gy, cz + off), b: new THREE.Vector3(cx + b, gy, cz + off), sag });
    anchors.swags.push({ a: new THREE.Vector3(cx + a, gy, cz - off), b: new THREE.Vector3(cx + b, gy, cz - off), sag });
    anchors.swags.push({ a: new THREE.Vector3(cx + off, gy, cz + a), b: new THREE.Vector3(cx + off, gy, cz + b), sag });
    anchors.swags.push({ a: new THREE.Vector3(cx - off, gy, cz + a), b: new THREE.Vector3(cx - off, gy, cz + b), sag });
  }
}

/** Evenly spaced points on the perimeter of a square (n per side, corners shared). */
function squareRing(h, n) {
  const pts = [];
  const step = (2 * h) / (n - 1);
  for (let i = 0; i < n - 1; i++) {
    const t = -h + i * step;
    pts.push([t, h], [h, -t], [-t, -h], [-h, t]);
  }
  return pts;
}

/** Stylised stone elephant built from primitives, facing +Z. */
function addElephant(B, x, y, z, ry) {
  const add = (batch, geo, m) => batch.add(geo, new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationY(ry)).multiply(m));
  const sphere = new THREE.IcosahedronGeometry(1, 2);
  const cyl = new THREE.CylinderGeometry(0.5, 0.56, 1, 10);
  // legs
  for (const [lx, lz] of [[-0.85, 1.2], [0.85, 1.2], [-0.85, -1.3], [0.85, -1.3]]) add(B.stone, cyl, mat(lx, 1.0, lz, 1, 2.0, 1));
  add(B.stone, sphere, mat(0, 2.75, 0, 1.55, 1.35, 2.35)); // body
  add(B.stone, sphere, mat(0, 3.45, 2.3, 1.05, 1.1, 1.0)); // head
  add(B.stone, sphere, mat(-1.05, 3.55, 1.95, 0.18, 0.95, 0.8)); // ears
  add(B.stone, sphere, mat(1.05, 3.55, 1.95, 0.18, 0.95, 0.8));
  // trunk
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 3.1, 3.05), new THREE.Vector3(0, 2.3, 3.55), new THREE.Vector3(0, 1.3, 3.6), new THREE.Vector3(0, 0.7, 3.95),
  ]);
  add(B.stone, new THREE.TubeGeometry(curve, 10, 0.3, 8), new THREE.Matrix4());
  // tusks
  const tusk = new THREE.ConeGeometry(0.12, 1.1, 6);
  add(B.gold, tusk, mat(-0.4, 2.55, 3.15, 1, 1, 1, 0, -1.2));
  add(B.gold, tusk, mat(0.4, 2.55, 3.15, 1, 1, 1, 0, -1.2));
  // caparison (jhool) + headpiece
  add(B.maroon, UNIT_BOX, mat(0, 3.85, -0.1, 3.25, 0.22, 2.6));
  add(B.maroon, UNIT_BOX, mat(-1.55, 3.0, -0.1, 0.16, 1.7, 2.5));
  add(B.maroon, UNIT_BOX, mat(1.55, 3.0, -0.1, 0.16, 1.7, 2.5));
  add(B.gold, UNIT_BOX, mat(-1.6, 2.2, -0.1, 0.12, 0.18, 2.55));
  add(B.gold, UNIT_BOX, mat(1.6, 2.2, -0.1, 0.12, 0.18, 2.55));
  add(B.gold, sphere, mat(0, 4.3, 2.25, 0.35, 0.22, 0.35));
}
