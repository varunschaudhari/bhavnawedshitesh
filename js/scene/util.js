import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

/** Build a transform matrix: position, scale, rotation (radians). */
export function mat(x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, ry = 0, rx = 0, rz = 0) {
  _e.set(rx, ry, rz);
  _q.setFromEuler(_e);
  _p.set(x, y, z);
  _s.set(sx, sy, sz);
  return new THREE.Matrix4().compose(_p, _q, _s);
}

/** Non-indexed, uv-less geometry so everything can be merged together. */
export function normalizeGeo(geo, flat = true) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  g.deleteAttribute('uv1');
  g.deleteAttribute('uv2');
  if (flat) g.computeVertexNormals();
  return g;
}

/** Collects many small geometries and merges them into a single mesh (one draw call). */
export class Batch {
  constructor() {
    this.list = [];
  }
  add(geo, matrix, flat = true) {
    const g = geo.clone();
    if (matrix) g.applyMatrix4(matrix);
    this.list.push(normalizeGeo(g, flat));
    return this;
  }
  /** Axis-aligned box with its bottom at y0. */
  box(cx, y0, cz, w, h, d, ry = 0) {
    return this.add(UNIT_BOX, mat(cx, y0 + h / 2, cz, w, h, d, ry));
  }
  mesh(material, { cast = true, receive = true } = {}) {
    if (!this.list.length) return null;
    const merged = mergeGeometries(this.list, false);
    merged.computeBoundingSphere();
    const m = new THREE.Mesh(merged, material);
    m.castShadow = cast;
    m.receiveShadow = receive;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    return m;
  }
}

export const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);

/** Seeded random so the scene looks the same on every visit. */
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (t) => t * t * (3 - 2 * t);
