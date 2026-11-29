import * as THREE from 'three';
import { diyaGeometry, flameGeometry } from './shapes.js';
import { rng } from './util.js';

// Same display face as the page headings (css --font-display); only weight 600 is loaded.
const displayFont = (px) => `600 ${px}px "Laila", "Tiro Devanagari Marathi", serif`;

/** Diyas: instanced clay bowls + flickering HDR flames (bloom makes them glow). */
export function buildDiyas(M, positions) {
  const group = new THREE.Group();
  const n = positions.length;
  const bowls = new THREE.InstancedMesh(diyaGeometry(), M.clay, n);
  const flameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.7, 0.55) });
  const uniforms = { uTime: { value: 0 } };
  flameMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float fid = float(gl_InstanceID);
        float fl = sin(uTime * 13.0 + fid * 1.91) * 0.5 + sin(uTime * 7.3 + fid * 0.73) * 0.5;
        transformed.y *= 1.0 + 0.25 * fl;
        transformed.xz *= 1.0 - 0.12 * fl;
        transformed.x += sin(uTime * 3.1 + fid) * 0.015 * position.y * 4.0;`
      );
  };
  const flames = new THREE.InstancedMesh(flameGeometry(), flameMat, n);
  const m = new THREE.Matrix4();
  positions.forEach((p, i) => {
    m.makeTranslation(p.x, p.y, p.z);
    bowls.setMatrixAt(i, m);
    m.makeTranslation(p.x, p.y + 0.05, p.z);
    flames.setMatrixAt(i, m);
  });
  bowls.receiveShadow = true;
  group.add(bowls, flames);

  const dayColor = new THREE.Color(1.6, 0.95, 0.35);
  const nightColor = new THREE.Color(5.5, 2.8, 0.8);
  return {
    group,
    update(time, night) {
      uniforms.uTime.value = time;
      flameMat.color.copy(dayColor).lerp(nightColor, night);
    },
  };
}

/** Marigold torans: swags (catenary-ish) + hanging strands. */
export function buildGarlands(swags, strands) {
  const pts = [];
  const cols = [];
  const ORANGE = new THREE.Color('#ff7a00');
  const YELLOW = new THREE.Color('#ffc21a');
  const ROSE = new THREE.Color('#c2185b');
  const WHITE = new THREE.Color('#fff4e0');
  const pick = (k) => (k % 13 === 6 ? ROSE : k % 9 === 4 ? WHITE : Math.floor(k / 4) % 2 ? YELLOW : ORANGE);
  const spacing = 0.26;
  for (const { a, b, sag } of swags) {
    const len = a.distanceTo(b);
    const N = Math.max(2, Math.ceil(len / spacing));
    for (let k = 0; k <= N; k++) {
      const t = k / N;
      const p = a.clone().lerp(b, t);
      p.y -= sag * 4 * t * (1 - t);
      pts.push(p);
      cols.push(pick(k));
    }
  }
  for (const { top, length } of strands) {
    const N = Math.ceil(length / spacing);
    for (let k = 0; k <= N; k++) {
      pts.push(new THREE.Vector3(top.x, top.y - k * spacing, top.z));
      cols.push(k === N ? ROSE : pick(k + 2));
    }
  }
  const geo = new THREE.DodecahedronGeometry(0.15, 0);
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.75, flatShading: true, emissive: '#3a1400', emissiveIntensity: 0.35 });
  const inst = new THREE.InstancedMesh(geo, mat, pts.length);
  const R = rng(11);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const s = new THREE.Vector3();
  pts.forEach((p, i) => {
    e.set(R() * 6, R() * 6, R() * 6);
    q.setFromEuler(e);
    const k = 0.85 + R() * 0.35;
    s.set(k, k, k);
    m.compose(p, q, s);
    inst.setMatrixAt(i, m);
    inst.setColorAt(i, cols[i]);
  });
  return inst;
}

/** Saffron dhwaja on the main shikhara, waving in the breeze. */
export function buildFlag(base, top) {
  const group = new THREE.Group();
  const poleLen = top.y - base.y;
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.1, poleLen, 8),
    new THREE.MeshStandardMaterial({ color: '#d9a441', metalness: 0.5, roughness: 0.35 })
  );
  pole.position.set(base.x, base.y + poleLen / 2, base.z);
  pole.castShadow = true;
  group.add(pole);

  const W = 5.6;
  const H = 3.0;
  const geo = new THREE.PlaneGeometry(W, H, 28, 8);
  geo.translate(W / 2, -H / 2, 0);
  const pos = geo.attributes.position;
  const rest = new Float32Array(pos.array.length);
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) / W;
    // taper toward the tip (pennant)
    const y = pos.getY(i);
    pos.setY(i, -H / 2 + (y + H / 2) * (1 - 0.72 * u) + (H * 0.36 * u));
  }
  rest.set(pos.array);

  const tex = new THREE.CanvasTexture(drawFlagCanvas());
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.8, emissive: '#ff6a00', emissiveIntensity: 0.12 });
  const flag = new THREE.Mesh(geo, mat);
  flag.position.set(top.x, top.y - 0.15, top.z);
  flag.rotation.y = -Math.PI / 2 + 0.35; // stream toward +x (south) and slightly back
  flag.castShadow = true;
  group.add(flag);

  return {
    group,
    update(time) {
      for (let i = 0; i < pos.count; i++) {
        const x = rest[i * 3];
        const u = x / W;
        const w = Math.sin(u * 5.5 - time * 4.2) * 0.42 * u + Math.sin(u * 11 - time * 7.1) * 0.12 * u;
        pos.setZ(i, w);
        pos.setY(i, rest[i * 3 + 1] - u * u * 0.25 + Math.sin(u * 4 - time * 3) * 0.08 * u);
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    },
  };
}

function drawFlagCanvas() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 512, 0);
  grd.addColorStop(0, '#ff8a1c');
  grd.addColorStop(1, '#ff6a00');
  g.fillStyle = grd;
  g.fillRect(0, 0, 512, 256);
  // sun emblem
  g.translate(150, 128);
  g.fillStyle = '#ffd27a';
  for (let i = 0; i < 16; i++) {
    g.rotate(Math.PI / 8);
    g.beginPath();
    g.moveTo(44, -6);
    g.lineTo(70, 0);
    g.lineTo(44, 6);
    g.fill();
  }
  g.beginPath();
  g.arc(0, 0, 42, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#e05300';
  g.font = displayFont(56);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('ॐ', 0, 4);
  return c;
}

/** Name plate above the Singh Dwar. Redrawn when the language changes. */
export function buildNameplate({ position, width, height }) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = Math.round((1024 * height) / width);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 0.3, roughness: 0.6 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  mesh.position.copy(position);

  const draw = (text) => {
    const g = c.getContext('2d');
    const W = c.width;
    const H = c.height;
    g.clearRect(0, 0, W, H);
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#7a1730');
    bg.addColorStop(1, '#4e0b1d');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = '#e9b44c';
    g.lineWidth = 10;
    g.strokeRect(14, 14, W - 28, H - 28);
    g.lineWidth = 3;
    g.strokeRect(30, 30, W - 60, H - 60);
    // corner rosettes
    g.fillStyle = '#e9b44c';
    for (const [x, y] of [[44, 44], [W - 44, 44], [44, H - 44], [W - 44, H - 44]]) {
      g.beginPath();
      g.arc(x, y, 9, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#ffd88a';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let size = Math.round(H * 0.5);
    g.font = displayFont(size);
    while (g.measureText(text).width > W * 0.84 && size > 20) {
      size -= 4;
      g.font = displayFont(size);
    }
    g.shadowColor = 'rgba(0,0,0,0.5)';
    g.shadowBlur = 8;
    g.fillText(text, W / 2, H / 2 + size * 0.06);
    g.shadowBlur = 0;
    tex.needsUpdate = true;
  };

  return {
    mesh,
    draw,
    update(night) {
      mat.emissiveIntensity = 0.25 + night * 0.9;
    },
  };
}

/** Rangoli on the courtyard in front of the stairs. */
export function buildRangoli({ center, radius, maxAnisotropy = 4 }) {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  const mat = new THREE.MeshStandardMaterial({
    map: tex, transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 64), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.copy(center);
  mesh.receiveShadow = true;

  const draw = (lines) => {
    const g = c.getContext('2d');
    g.clearRect(0, 0, 1024, 1024);
    g.save();
    g.translate(512, 512);
    const disc = (r, col) => {
      g.fillStyle = col;
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.fill();
    };
    const dots = (r, n, size, col) => {
      g.fillStyle = col;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        g.beginPath();
        g.arc(Math.cos(a) * r, Math.sin(a) * r, size, 0, Math.PI * 2);
        g.fill();
      }
    };
    const petals = (r0, r1, n, w, col, offset = 0, outline) => {
      for (let i = 0; i < n; i++) {
        const a = ((i + offset) / n) * Math.PI * 2;
        g.save();
        g.rotate(a);
        g.beginPath();
        const mid = (r0 + r1) / 2;
        g.moveTo(r0, 0);
        g.quadraticCurveTo(mid, -w, r1, 0);
        g.quadraticCurveTo(mid, w, r0, 0);
        g.fillStyle = col;
        g.fill();
        if (outline) {
          g.strokeStyle = outline;
          g.lineWidth = 4;
          g.stroke();
        }
        g.restore();
      }
    };
    dots(500, 90, 7, '#fff8ee');
    disc(486, '#b0124f');
    petals(330, 484, 28, 46, '#ff8f00', 0, '#fff3dc');
    petals(350, 470, 28, 22, '#ffd54f', 0);
    petals(330, 450, 28, 22, '#e91e63', 0.5);
    dots(320, 56, 6, '#ffffff');
    disc(310, '#173e8f');
    petals(180, 306, 16, 44, '#2e9a46', 0, '#ffffff');
    petals(200, 296, 16, 18, '#a5e36a', 0);
    petals(176, 300, 16, 26, '#ffeb3b', 0.5, '#ff6f00');
    dots(186, 40, 5, '#ffffff');
    disc(172, '#fff3dc');
    disc(162, '#7a1730');
    g.strokeStyle = '#ffd88a';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(0, 0, 148, 0, Math.PI * 2);
    g.stroke();
    // text — upright when viewed from the front (+Z)
    g.fillStyle = '#ffd88a';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const size = lines.length > 1 ? 62 : 70;
    g.font = displayFont(size);
    lines.forEach((ln, i) => g.fillText(ln, 0, (i - (lines.length - 1) / 2) * size * 1.05 + 6));
    g.restore();
    tex.needsUpdate = true;
  };

  return { mesh, draw };
}

/** Falling marigold & rose petals around the camera. */
export function buildPetals(count) {
  // small oval, slightly cupped petal
  const geo = new THREE.CircleGeometry(0.075, 10);
  geo.scale(1.5, 1, 1);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / 0.11;
    p.setZ(i, 0.03 * x * x);
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6, emissive: '#3a0a00', emissiveIntensity: 0.4 });
  const inst = new THREE.InstancedMesh(geo, mat, count);
  inst.frustumCulled = false;
  const palette = ['#ff7a00', '#ffb300', '#ffc21a', '#d81b60', '#ff5a1f', '#fff1d6'].map((c) => new THREE.Color(c));
  const R = rng(3);
  const S = [];
  for (let i = 0; i < count; i++) {
    S.push({
      p: new THREE.Vector3(),
      r: new THREE.Euler(R() * 6, R() * 6, R() * 6),
      spin: new THREE.Vector3((R() - 0.5) * 3, (R() - 0.5) * 3, (R() - 0.5) * 3),
      fall: 0.9 + R() * 1.1,
      phase: R() * 10,
      alive: false,
    });
    inst.setColorAt(i, palette[Math.floor(R() * palette.length)]);
  }
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const tmp = new THREE.Vector3();
  const fwd = new THREE.Vector3();

  const spawn = (s, cam, anywhere) => {
    cam.getWorldDirection(fwd);
    // spread petals in a volume in front of the camera (never right at the lens)
    const d = 7 + R() * 26;
    tmp.copy(cam.position).addScaledVector(fwd, d);
    s.p.set(tmp.x + (R() - 0.5) * d * 1.6, anywhere ? tmp.y + (R() - 0.5) * d : tmp.y + d * 0.5 + R() * 6, tmp.z + (R() - 0.5) * d * 1.6);
    s.alive = true;
  };

  return {
    mesh: inst,
    update(dt, time, cam, density = 1) {
      const active = Math.floor(count * density);
      inst.count = active;
      for (let i = 0; i < active; i++) {
        const s = S[i];
        if (!s.alive) spawn(s, cam, true);
        s.p.y -= s.fall * dt;
        s.p.x += (Math.sin(time * 0.8 + s.phase) * 0.6 + 0.35) * dt;
        s.p.z += Math.cos(time * 0.6 + s.phase) * 0.4 * dt;
        s.r.x += s.spin.x * dt;
        s.r.y += s.spin.y * dt;
        s.r.z += s.spin.z * dt;
        const d2 = s.p.distanceToSquared(cam.position);
        if (s.p.y < cam.position.y - 25 || d2 > 2500 || d2 < 9) spawn(s, cam, false);
        q.setFromEuler(s.r);
        m.compose(s.p, q, one);
        inst.setMatrixAt(i, m);
      }
      inst.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Sky lanterns (akash kandil) drifting upward after dusk. */
export function buildLanterns(count) {
  const geo = new THREE.CylinderGeometry(0.55, 0.38, 1.15, 8);
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.0, 0.32) });
  const inst = new THREE.InstancedMesh(geo, mat, count);
  inst.frustumCulled = false;
  const R = rng(21);
  const L = [];
  for (let i = 0; i < count; i++) {
    const a = R() * Math.PI * 2;
    const d = 20 + R() * 110;
    L.push({ x: Math.cos(a) * d, z: Math.sin(a) * d * 1.1 + 10, y: R() * 150, v: 1.2 + R() * 1.8, ph: R() * 10 });
  }
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  return {
    mesh: inst,
    update(dt, time, night) {
      const vis = Math.max(0, (night - 0.3) / 0.7);
      inst.visible = vis > 0.01;
      if (!inst.visible) return;
      for (let i = 0; i < count; i++) {
        const l = L[i];
        l.y += l.v * dt;
        if (l.y > 170) l.y = 2;
        p.set(l.x + Math.sin(time * 0.3 + l.ph) * 3, l.y, l.z + Math.cos(time * 0.25 + l.ph) * 3);
        const k = vis * Math.min(1, l.y / 8);
        s.set(k, k, k);
        m.compose(p, q, s);
        inst.setMatrixAt(i, m);
      }
      inst.instanceMatrix.needsUpdate = true;
      mat.color.setRGB(2.4 * (0.8 + 0.2 * Math.sin(time * 3)), 1.0, 0.32);
    },
  };
}
