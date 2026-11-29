import * as THREE from 'three';
import { rng } from './util.js';

export function buildSky() {
  const uniforms = {
    uTop: { value: new THREE.Color() },
    uHorizon: { value: new THREE.Color() },
    uBottom: { value: new THREE.Color() },
    uSunColor: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uGlow: { value: 1 },
    uCloud: { value: new THREE.Color() },
    uCloudAmt: { value: 1 },
    uTime: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop, uHorizon, uBottom, uSunColor, uSunDir, uCloud;
      uniform float uGlow, uCloudAmt, uTime;
      varying vec3 vDir;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0; float a = 0.5;
        for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; }
        return v;
      }
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = h > 0.0
          ? mix(uHorizon, uTop, pow(clamp(h * 1.15, 0.0, 1.0), 0.5))
          : mix(uHorizon, uBottom, pow(clamp(-h * 5.0, 0.0, 1.0), 0.7));
        float s = max(dot(d, uSunDir), 0.0);
        col += uSunColor * (pow(s, 5.0) * 0.28 + pow(s, 60.0) * 0.55) * uGlow;
        // soft cloud band, lit by the sun on the side facing it
        if (h > 0.0) {
          vec2 uv = d.xz / (h + 0.12) * 1.3 + vec2(uTime * 0.006, uTime * 0.002);
          float c = fbm(uv);
          c = smoothstep(0.52, 0.8, c) * smoothstep(0.0, 0.06, h) * (1.0 - smoothstep(0.3, 0.75, h));
          vec3 cc = uCloud + uSunColor * pow(s, 4.0) * 0.9 * uGlow;
          col = mix(col, cc, c * uCloudAmt);
        }
        col += uSunColor * smoothstep(0.99935, 0.9997, s) * 5.0 * uGlow;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 24), mat);
  dome.frustumCulled = false;
  dome.renderOrder = -10;

  // Stars
  const R = rng(5);
  const N = 1400;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const u = R() * 2 - 1;
    const a = R() * Math.PI * 2;
    const y = Math.abs(u) * 0.95 + 0.04;
    const r = Math.sqrt(1 - y * y);
    pos.set([Math.cos(a) * r * 900, y * 900, Math.sin(a) * r * 900], i * 3);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const starMat = new THREE.PointsMaterial({ color: '#fff6e0', size: 1.7, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false });
  const stars = new THREE.Points(sg, starMat);
  stars.frustumCulled = false;
  stars.renderOrder = -9;

  const group = new THREE.Group();
  group.add(dome, stars);

  return {
    group,
    uniforms,
    setStars(o) {
      starMat.opacity = o;
      stars.visible = o > 0.01;
    },
  };
}
