import * as THREE from 'three';
import { Batch, mat, rng } from './util.js';
import { shikharaGeometry, amalakaGeometry, kalashGeometry, domeGeometry, pillarGeometry } from './shapes.js';

export const COMPOUND = { x0: -62, x1: 62, z0: -82, z1: 86, gateHalf: 7 };

export function buildEnvironment(M, { avoid = [], lowPower = false } = {}) {
  const group = new THREE.Group();
  group.name = 'environment';
  const anchors = { swags: [], strands: [], diyas: [], lamps: [] };
  const R = rng(7);

  // Ground (grass) + courtyard (marble) + processional path
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), M.ground);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.25;
  ground.receiveShadow = true;
  group.add(ground);

  const C = COMPOUND;
  const court = new THREE.Mesh(new THREE.PlaneGeometry(C.x1 - C.x0, C.z1 - C.z0), M.marble);
  court.rotation.x = -Math.PI / 2;
  court.position.set((C.x0 + C.x1) / 2, 0.0, (C.z0 + C.z1) / 2);
  court.receiveShadow = true;
  group.add(court);

  const path = new THREE.Mesh(new THREE.PlaneGeometry(10, C.z1 - 37 + 30), M.path);
  path.rotation.x = -Math.PI / 2;
  path.position.set(0, 0.02, (C.z1 + 30 + 37) / 2);
  path.receiveShadow = true;
  group.add(path);

  const stone = new Batch();
  const trim = new Batch();
  const gold = new Batch();
  const glow = new Batch();
  const kalash = kalashGeometry();
  const amalaka = amalakaGeometry();

  // Compound wall (parkota) with a gap for the gate
  const wh = 3.4;
  const wt = 1.2;
  const wallSeg = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    stone.box(cx, 0, cz, alongX ? len : wt, wh, alongX ? wt : len);
    trim.box(cx, wh, cz, alongX ? len + 0.4 : wt + 0.5, 0.35, alongX ? wt + 0.5 : len + 0.4);
    trim.box(cx, 0, cz, alongX ? len : wt + 0.5, 0.6, alongX ? wt + 0.5 : len);
    // little merlons + diyas along the top
    const n = Math.floor(len / 4);
    for (let i = 0; i <= n; i++) {
      const t = n ? i / n : 0.5;
      const x = x0 + (x1 - x0) * t;
      const z = z0 + (z1 - z0) * t;
      trim.box(x, wh + 0.35, z, 0.9, 0.55, 0.9);
      if (i % 2 === 0) anchors.diyas.push(new THREE.Vector3(x, wh + 0.9, z));
    }
  };
  wallSeg(C.x0, C.z0, C.x1, C.z0);
  wallSeg(C.x0, C.z0, C.x0, C.z1);
  wallSeg(C.x1, C.z0, C.x1, C.z1);
  wallSeg(C.x0, C.z1, -C.gateHalf - 1.5, C.z1);
  wallSeg(C.gateHalf + 1.5, C.z1, C.x1, C.z1);

  // Gate towers with small domes
  for (const sx of [-1, 1]) {
    const x = sx * (C.gateHalf + 1.2);
    trim.box(x, 0, C.z1, 3.2, 0.8, 3.2);
    stone.box(x, 0.8, C.z1, 2.6, 7.4, 2.6);
    trim.box(x, 4.2, C.z1, 3.0, 0.35, 3.0);
    trim.box(x, 8.2, C.z1, 3.3, 0.45, 3.3);
    stone.add(domeGeometry(1.3, 2.0, { steps: 4, segments: 12 }), mat(x, 8.65, C.z1));
    gold.add(kalash, mat(x, 10.6, C.z1, 0.55), false);
    anchors.diyas.push(new THREE.Vector3(x - 1.2, 8.65, C.z1 + 1.2), new THREE.Vector3(x + 1.2, 8.65, C.z1 + 1.2));
  }
  anchors.swags.push({ a: new THREE.Vector3(-C.gateHalf, 7.6, C.z1 + 1.4), b: new THREE.Vector3(C.gateHalf, 7.6, C.z1 + 1.4), sag: 1.6 });
  anchors.swags.push({ a: new THREE.Vector3(-C.gateHalf, 7.6, C.z1 - 1.4), b: new THREE.Vector3(C.gateHalf, 7.6, C.z1 - 1.4), sag: 1.6 });
  for (const sx of [-1, 1]) anchors.strands.push({ top: new THREE.Vector3(sx * C.gateHalf, 7.6, C.z1 + 1.4), length: 3.2 });

  // Lamp posts along the path
  const pg = pillarGeometry();
  const lampMatrices = [];
  for (let z = 65.5; z <= 82; z += 7.3) {
    for (const sx of [-1, 1]) {
      const x = sx * 8.2;
      lampMatrices.push(mat(x, 0, z, 0.42, 3.6, 0.42));
      glow.box(x, 3.7, z, 0.5, 0.65, 0.5);
      trim.box(x, 4.35, z, 0.75, 0.15, 0.75);
      gold.add(kalash, mat(x, 4.5, z, 0.16), false);
      anchors.lamps.push(new THREE.Vector3(x, 4.0, z));
    }
  }
  const lampInst = new THREE.InstancedMesh(pg, M.trim, lampMatrices.length);
  lampMatrices.forEach((m, i) => lampInst.setMatrixAt(i, m));
  lampInst.castShadow = true;
  group.add(lampInst);

  // Panchayatan corner shrines
  const towerGeo = shikharaGeometry(2.6, 9, { bands: 6 });
  for (const [x, z] of [[-46, -64], [46, -64], [-48, 44], [48, 44]]) {
    trim.box(x, 0, z, 10, 1.4, 10);
    stone.box(x, 1.4, z, 8.6, 0.3, 8.6);
    stone.box(x, 1.7, z, 6.2, 5.2, 6.2);
    trim.box(x, 3.6, z, 6.8, 0.35, 6.8);
    trim.box(x, 6.6, z, 7.0, 0.45, 7.0);
    stone.add(towerGeo, mat(x, 7.05, z));
    stone.add(amalaka, mat(x, 16.0, z, 1.25, 1.0, 1.25));
    gold.add(kalash, mat(x, 16.6, z, 0.5), false);
    // small porch facing the main temple
    const dir = Math.sign(-z);
    stone.box(x, 1.7, z + dir * 3.9, 3.4, 3.6, 1.8);
    stone.add(domeGeometry(1.4, 1.8, { steps: 3, segments: 8 }), mat(x, 5.3, z + dir * 3.9));
    anchors.diyas.push(new THREE.Vector3(x - 2.5, 1.7, z + dir * 4.6), new THREE.Vector3(x + 2.5, 1.7, z + dir * 4.6));
  }

  [stone.mesh(M.stone), trim.mesh(M.trim), gold.mesh(M.gold), glow.mesh(M.glow, { cast: false, receive: false })]
    .filter(Boolean)
    .forEach((m) => group.add(m));

  // Trees outside the compound (kept clear of camera viewpoints)
  const treeCount = lowPower ? 90 : 170;
  const canopy = new THREE.IcosahedronGeometry(1, 1);
  const trunk = new THREE.CylinderGeometry(0.25, 0.35, 1, 6);
  trunk.translate(0, 0.5, 0);
  const canopyInst = new THREE.InstancedMesh(canopy, M.foliage, treeCount);
  const trunkInst = new THREE.InstancedMesh(trunk, M.trunk, treeCount);
  const color = new THREE.Color();
  let placed = 0;
  let guard = 0;
  while (placed < treeCount && guard++ < 5000) {
    const a = R() * Math.PI * 2;
    const d = 80 + R() * 170;
    const x = Math.cos(a) * d * 1.05;
    const z = Math.sin(a) * d + 4;
    if (x > C.x0 - 6 && x < C.x1 + 6 && z > C.z0 - 6 && z < C.z1 + 6) continue;
    if (Math.abs(x) < 22 && z > C.z1) continue; // keep the approach open
    if (avoid.some((p) => Math.hypot(p.x - x, p.z - z) < 30 && p.y < 60)) continue;
    const h = 4 + R() * 6;
    const s = 2.6 + R() * 2.8;
    trunkInst.setMatrixAt(placed, mat(x, 0, z, 1 + s * 0.1, h, 1 + s * 0.1));
    canopyInst.setMatrixAt(placed, mat(x, h + s * 0.6, z, s, s * (1.0 + R() * 0.5), s, R() * 6));
    color.setHSL(0.24 + R() * 0.08, 0.35 + R() * 0.2, 0.22 + R() * 0.12);
    canopyInst.setColorAt(placed, color);
    placed++;
  }
  canopyInst.count = placed;
  trunkInst.count = placed;
  canopyInst.castShadow = true;
  canopyInst.receiveShadow = true;
  group.add(canopyInst, trunkInst);

  return { group, anchors };
}
