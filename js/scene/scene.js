import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { createMaterials } from './materials.js';
import { buildTemple } from './temple.js';
import { buildEnvironment } from './environment.js';
import { buildSky } from './sky.js';
import { buildDiyas, buildGarlands, buildFlag, buildNameplate, buildRangoli, buildPetals, buildLanterns } from './decor.js';
import { clamp, lerp, smooth } from './util.js';
import { STOPS } from '../stops.js';

// Time of day across the journey: golden hour → sunset at the muhurat → night.
// `az` is the sun's compass angle: it swings from front-right (warm light on
// the facade) to behind the shikhara for the sunset muhurat.
const TOD = [
  { t: 0.0, el: 16, az: 1.05, top: '#4f86d6', hor: '#ffd9a6', bot: '#c9a27c', sun: '#ffd6a0', sunI: 2.9, hs: '#ffe3c4', hg: '#b88262', hi: 0.95, fog: '#f0d2b0', flood: 0.0, night: 0.0, glow: 0.9, cloud: '#fff3e6', cloudAmt: 0.85 },
  { t: 0.5, el: 2.5, az: 3.72, top: '#35539a', hor: '#ff9a5c', bot: '#a8674a', sun: '#ff9548', sunI: 2.2, hs: '#b4aee0', hg: '#a86a4c', hi: 0.85, fog: '#e9a27a', flood: 0.35, night: 0.08, glow: 1.35, cloud: '#f0a0a0', cloudAmt: 0.95 },
  { t: 0.72, el: -4, az: 3.9, top: '#1e2960', hor: '#c45f7c', bot: '#4a2c3c', sun: '#ff6a4a', sunI: 0.35, hs: '#5462a8', hg: '#5e3a48', hi: 0.75, fog: '#6a4466', flood: 1.6, night: 0.55, glow: 0.9, cloud: '#7a4a78', cloudAmt: 0.7 },
  { t: 1.0, el: -16, az: 4.0, top: '#050920', hor: '#2a2150', bot: '#120d1e', sun: '#000000', sunI: 0.0, hs: '#2d3a80', hg: '#3a2228', hi: 0.6, fog: '#191638', flood: 2.4, night: 1.0, glow: 0.0, cloud: '#1c1c3a', cloudAmt: 0.45 },
];

export function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGL2RenderingContext && c.getContext('webgl2'));
  } catch (e) {
    return false;
  }
}

export function createExperience(canvas, { lowPower = false, reducedMotion = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  let pixelRatio = Math.min(window.devicePixelRatio || 1, lowPower ? 1.5 : 2);
  renderer.setPixelRatio(pixelRatio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // The scene is static apart from the sun, so shadows are only re-rendered
  // when the sun has moved (see frame()).
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#f2d0ac', 120, 620);

  const camera = new THREE.PerspectiveCamera(42, 1, 1, 3000);

  // ── World ────────────────────────────────────────────────────────
  const M = createMaterials();
  M.path.polygonOffset = true;
  M.path.polygonOffsetFactor = -1;
  M.path.polygonOffsetUnits = -1;

  const sky = buildSky();
  scene.add(sky.group);

  const temple = buildTemple(M);
  scene.add(temple.group);

  const env = buildEnvironment(M, { lowPower, avoid: STOPS.map((s) => new THREE.Vector3(...s.pos)) });
  scene.add(env.group);

  const diyas = buildDiyas(M, [...temple.anchors.diyas, ...env.anchors.diyas, ...rangoliDiyas()]);
  scene.add(diyas.group);

  scene.add(
    buildGarlands(
      [...temple.anchors.swags, ...env.anchors.swags],
      [...temple.anchors.strands, ...env.anchors.strands]
    )
  );

  const flag = buildFlag(temple.anchors.flagBase, temple.anchors.flagTop);
  scene.add(flag.group);

  const plate = buildNameplate(temple.anchors.nameplate);
  scene.add(plate.mesh);

  const rangoli = buildRangoli({
    center: new THREE.Vector3(0, 0.06, 49),
    radius: 6.4,
    maxAnisotropy: renderer.capabilities.getMaxAnisotropy(),
  });
  scene.add(rangoli.mesh);

  const petals = buildPetals(reducedMotion ? 60 : lowPower ? 180 : 360);
  scene.add(petals.mesh);

  const lanterns = buildLanterns(lowPower ? 28 : 48);
  scene.add(lanterns.mesh);

  // ── Lights ───────────────────────────────────────────────────────
  const hemi = new THREE.HemisphereLight('#c4d6ff', '#c29070', 1.0);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight('#ffd9a8', 2.7);
  sun.castShadow = true;
  const sm = lowPower ? 1024 : 2048;
  sun.shadow.mapSize.set(sm, sm);
  const sc = sun.shadow.camera;
  sc.left = -85;
  sc.right = 85;
  sc.top = 85;
  sc.bottom = -85;
  sc.near = 10;
  sc.far = 400;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.04;
  sun.target.position.set(0, 8, -12);
  scene.add(sun, sun.target);

  // Warm "festival floodlights" that take over after sunset.
  const floodFront = new THREE.DirectionalLight('#ffb35c', 0);
  floodFront.position.set(10, 6, 120);
  floodFront.target.position.set(0, 22, -20);
  const floodBack = new THREE.DirectionalLight('#ffa24a', 0);
  floodBack.position.set(-40, 8, -140);
  floodBack.target.position.set(0, 22, -20);
  scene.add(floodFront, floodFront.target, floodBack, floodBack.target);

  // ── Post-processing ──────────────────────────────────────────────
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: lowPower ? 2 : 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.4, 0.55, 1.0);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ── Camera path ──────────────────────────────────────────────────
  const N = STOPS.length;
  const posPts = [];
  const tgtPts = [];
  const stopPoint = []; // index of each stop within the curve's point list
  for (const s of STOPS) {
    for (const w of s.approach || []) {
      posPts.push(new THREE.Vector3(...w.pos));
      tgtPts.push(new THREE.Vector3(...w.target));
    }
    stopPoint.push(posPts.length);
    posPts.push(new THREE.Vector3(...s.pos));
    tgtPts.push(new THREE.Vector3(...s.target));
  }
  const posCurve = new THREE.CatmullRomCurve3(posPts, false, 'centripetal');
  const tgtCurve = new THREE.CatmullRomCurve3(tgtPts, false, 'centripetal');
  const curveT = (f) => {
    const i = Math.min(N - 2, Math.floor(f));
    const k = clamp(f - i);
    return (stopPoint[i] + k * (stopPoint[i + 1] - stopPoint[i])) / (posPts.length - 1);
  };
  const shiftOf = (s) => (s.panel === 'left' ? 1 : s.panel === 'right' ? -1 : 0);

  const state = {
    fTarget: 0,
    f: 0,
    pointer: new THREE.Vector2(),
    pointerSmooth: new THREE.Vector2(),
    width: 1,
    height: 1,
    portrait: false,
    time: 0,
    running: false,
    frames: 0,
    slowFrames: 0,
    degraded: 0,
  };

  const tmpTarget = new THREE.Vector3();
  const tmpRight = new THREE.Vector3();
  const tmpUp = new THREE.Vector3();
  const ca = new THREE.Color();
  const cb = new THREE.Color();
  const sunDir = new THREE.Vector3();
  const lastShadowDir = new THREE.Vector3();

  function placeCamera(f, time) {
    const t = curveT(clamp(f, 0, N - 1));
    posCurve.getPoint(t, camera.position);
    tgtCurve.getPoint(t, tmpTarget);
    // gentle idle sway + pointer parallax
    camera.lookAt(tmpTarget);
    tmpRight.setFromMatrixColumn(camera.matrix, 0);
    tmpUp.setFromMatrixColumn(camera.matrix, 1);
    const sway = reducedMotion ? 0 : 1;
    camera.position
      .addScaledVector(tmpRight, (Math.sin(time * 0.21) * 0.5 + state.pointerSmooth.x * 1.6) * sway)
      .addScaledVector(tmpUp, (Math.sin(time * 0.17) * 0.3 + state.pointerSmooth.y * 0.8) * sway);
    camera.lookAt(tmpTarget);

    // nudge the subject away from the text panel
    const i = Math.min(N - 2, Math.floor(f));
    const k = smooth(clamp(f - i));
    const shift = lerp(shiftOf(STOPS[i]), shiftOf(STOPS[i + 1]), k);
    const W = state.width;
    const H = state.height;
    if (state.portrait) camera.setViewOffset(W, H, 0, H * 0.16, W, H);
    else camera.setViewOffset(W, H, -shift * W * 0.17, 0, W, H);
  }

  function applyTimeOfDay(f) {
    const t = clamp(f / (N - 1));
    let a = TOD[0];
    let b = TOD[TOD.length - 1];
    for (let i = 0; i < TOD.length - 1; i++) {
      if (t >= TOD[i].t && t <= TOD[i + 1].t) {
        a = TOD[i];
        b = TOD[i + 1];
        break;
      }
    }
    const k = smooth(clamp((t - a.t) / (b.t - a.t || 1)));
    const mix = (key, target) => target.copy(ca.set(a[key])).lerp(cb.set(b[key]), k);
    const num = (key) => lerp(a[key], b[key], k);

    const el = THREE.MathUtils.degToRad(num('el'));
    const az = num('az');
    sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));

    mix('top', sky.uniforms.uTop.value);
    mix('hor', sky.uniforms.uHorizon.value);
    mix('bot', sky.uniforms.uBottom.value);
    mix('sun', sky.uniforms.uSunColor.value);
    sky.uniforms.uSunDir.value.copy(sunDir);
    sky.uniforms.uGlow.value = num('glow');
    mix('cloud', sky.uniforms.uCloud.value);
    sky.uniforms.uCloudAmt.value = num('cloudAmt');

    const night = num('night');
    sky.setStars(clamp((night - 0.35) / 0.65));
    mix('fog', scene.fog.color);
    mix('hs', hemi.color);
    mix('hg', hemi.groundColor);
    hemi.intensity = num('hi');

    mix('sun', sun.color);
    sun.intensity = num('sunI');
    sun.position.copy(sun.target.position).addScaledVector(sunDir, 220);
    sun.visible = sun.intensity > 0.02;

    const flood = num('flood');
    floodFront.intensity = flood;
    floodBack.intensity = flood * 0.6;

    bloom.strength = lerp(0.28, 1.05, night);
    bloom.threshold = lerp(1.05, 0.62, night);
    bloom.radius = lerp(0.45, 0.7, night);
    renderer.toneMappingExposure = lerp(1.0, 1.12, night);

    M.glow.color.setRGB(lerp(1.4, 4.2, night), lerp(0.95, 2.0, night), lerp(0.5, 0.55, night));
    M.gold.emissiveIntensity = lerp(0.3, 0.9, night);
    return night;
  }

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    state.width = w;
    state.height = h;
    state.portrait = w / h < 0.85;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    const bloomScale = state.degraded ? 0.35 : 0.5;
    bloom.setSize(Math.round(w * pixelRatio * bloomScale), Math.round(h * pixelRatio * bloomScale));
    camera.aspect = w / h;
    camera.fov = state.portrait ? 58 : w / h > 1.9 ? 36 : 42;
    camera.updateProjectionMatrix();
  }

  function degrade() {
    state.degraded++;
    if (state.degraded === 1) {
      pixelRatio = Math.min(pixelRatio, 1.25);
      renderer.setPixelRatio(pixelRatio);
      resize();
    } else if (state.degraded === 2) {
      sun.castShadow = false;
      bloom.enabled = false;
    } else if (state.degraded === 3) {
      pixelRatio = 1;
      renderer.setPixelRatio(1);
      resize();
    }
  }

  const clock = new THREE.Clock();
  let rafId = 0;

  function frame() {
    rafId = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.1);
    state.time += dt;
    const time = state.time;

    state.f += (state.fTarget - state.f) * (1 - Math.exp(-dt * 3.0));
    state.pointerSmooth.lerp(state.pointer, 1 - Math.exp(-dt * 2.5));

    placeCamera(state.f, time);
    const night = applyTimeOfDay(state.f);
    sky.group.position.copy(camera.position);
    sky.uniforms.uTime.value = time;
    if (sun.castShadow && sun.visible && (lastShadowDir.angleTo(sunDir) > 0.003 || state.frames % 45 === 0)) {
      renderer.shadowMap.needsUpdate = true;
      lastShadowDir.copy(sunDir);
    }

    diyas.update(time, night);
    flag.update(time);
    plate.update(night);
    petals.update(dt, time, camera, lerp(1, 0.45, night));
    lanterns.update(dt, time, night);

    composer.render(dt);

    // adaptive quality: if the device struggles, step down gracefully
    state.frames++;
    if (state.frames > 30 && state.degraded < 3) {
      if (dt > 1 / 32) state.slowFrames++;
      if (state.frames % 120 === 0) {
        if (state.slowFrames > 70) degrade();
        state.slowFrames = 0;
      }
    }
  }

  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    state.pointer.set((e.clientX / window.innerWidth) * 2 - 1, -((e.clientY / window.innerHeight) * 2 - 1));
  });
  resize();
  if (lowPower) degrade();

  return {
    renderer,
    /** Fractional stop index (0 … STOPS.length-1). */
    setProgress(f) {
      state.fTarget = clamp(f, 0, N - 1);
    },
    jumpTo(f) {
      state.fTarget = state.f = clamp(f, 0, N - 1);
    },
    setLanguage(lang) {
      plate.draw(lang === 'en' ? 'Bhavana ♥ Hitesh' : 'भावना ♥ हितेश');
      rangoli.draw(lang === 'en' ? ['Shubh', 'Vivah'] : ['शुभ', 'विवाह']);
    },
    /** Compile shaders and draw one frame so the first reveal is smooth. */
    warmup() {
      placeCamera(state.f, 0);
      applyTimeOfDay(state.f);
      sky.group.position.copy(camera.position);
      renderer.compile(scene, camera);
      renderer.shadowMap.needsUpdate = true;
      composer.render(0);
    },
    start() {
      if (state.running) return;
      state.running = true;
      clock.getDelta();
      frame();
    },
    stop() {
      state.running = false;
      cancelAnimationFrame(rafId);
    },
  };
}

/** Ring of diyas around the rangoli. */
function rangoliDiyas() {
  const out = [];
  const n = 28;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    out.push(new THREE.Vector3(Math.cos(a) * 6.9, 0.05, 49 + Math.sin(a) * 6.9));
  }
  return out;
}
