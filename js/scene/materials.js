import * as THREE from 'three';

// Shared GLSL: cheap 3D value noise in world space, so every piece of the
// temple gets consistent sandstone grain without needing texture files.
const NOISE_GLSL = /* glsl */ `
  varying vec3 vWPos;
  float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float n3(vec3 x){
    vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float joint(float v, float w){
    float g = fract(v);
    float aa = w * 1.5 + 0.015;
    return smoothstep(0.0, aa, g) * smoothstep(0.0, aa, 1.0 - g);
  }
`;

const PATTERNS = {
  // Sandstone blocks: horizontal courses + staggered vertical joints.
  stone: /* glsl */ `
    float cy = vWPos.y * COURSE;
    float wy = fwidth(cy);
    float row = floor(cy);
    float cx = (vWPos.x + vWPos.z) * COURSE * 0.55 + row * 0.5;
    float wx = fwidth(cx);
    float lines = joint(cy, wy) * mix(1.0, joint(cx, wx), 0.7);
    float fade = 1.0 - smoothstep(0.08, 0.45, max(wy, wx));
    float grain = n3(vWPos * 1.9) * 0.5 + n3(vWPos * 6.1) * 0.25 + n3(vWPos * 0.31) * 0.6;
    float tone = mix(0.86, 1.1, grain / 1.35);
    diffuseColor.rgb *= tone * mix(1.0, mix(0.72, 1.0, lines), fade * CONTRAST);
  `,
  // Marble floor tiles on the ground plane.
  tile: /* glsl */ `
    vec2 tp = vWPos.xz * COURSE;
    float wt = fwidth(tp.x) + fwidth(tp.y);
    float lines = joint(tp.x, wt) * joint(tp.y, wt);
    float fade = 1.0 - smoothstep(0.1, 0.6, wt);
    float vein = n3(vec3(vWPos.xz * 0.7, 0.0)) * 0.6 + n3(vec3(vWPos.xz * 3.1, 2.0)) * 0.4;
    float checker = mod(floor(tp.x) + floor(tp.y), 2.0);
    diffuseColor.rgb *= mix(0.92, 1.04, vein) * mix(1.0, 0.95, checker * 0.6) * mix(1.0, mix(0.8, 1.0, lines), fade * CONTRAST);
  `,
  // Grass / earth: just soft large-scale variation.
  ground: /* glsl */ `
    float g = n3(vec3(vWPos.xz * 0.05, 1.0)) * 0.6 + n3(vec3(vWPos.xz * 0.4, 3.0)) * 0.4;
    diffuseColor.rgb *= mix(0.78, 1.12, g);
  `,
};

function procedural({ color, roughness = 0.85, metalness = 0, pattern = 'stone', course = 1.2, contrast = 1, emissive, emissiveIntensity, flatShading = false }) {
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, flatShading });
  if (emissive) {
    m.emissive = new THREE.Color(emissive);
    m.emissiveIntensity = emissiveIntensity ?? 1;
  }
  const body = PATTERNS[pattern]
    .replace(/COURSE/g, course.toFixed(3))
    .replace(/CONTRAST/g, contrast.toFixed(3));

  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 wp4 = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp4 = instanceMatrix * wp4;
        #endif
        vWPos = (modelMatrix * wp4).xyz;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${body}`);
  };
  m.customProgramCacheKey = () => `proc-${pattern}-${course}-${contrast}`;
  return m;
}

export function createMaterials() {
  const M = {
    // Pink Bansi-Paharpur style sandstone
    stone: procedural({ color: '#e7b29a', roughness: 0.86, course: 1.25 }),
    trim: procedural({ color: '#cf9580', roughness: 0.9, course: 2.2, contrast: 0.6 }),
    carved: procedural({ color: '#d29a83', roughness: 0.95, course: 3.0, contrast: 0.5 }),
    recess: procedural({ color: '#6e3f37', roughness: 1, course: 2, contrast: 0.3 }),
    marble: procedural({ color: '#efe5d8', roughness: 0.55, pattern: 'tile', course: 0.5 }),
    path: procedural({ color: '#e9cdb8', roughness: 0.7, pattern: 'tile', course: 0.42 }),
    ground: procedural({ color: '#6f7d43', roughness: 1, pattern: 'ground' }),
    gold: new THREE.MeshStandardMaterial({ color: '#f0b23a', metalness: 0.55, roughness: 0.32, emissive: new THREE.Color('#8a5200'), emissiveIntensity: 0.35 }),
    maroon: new THREE.MeshStandardMaterial({ color: '#7d1530', roughness: 0.75 }),
    clay: new THREE.MeshStandardMaterial({ color: '#9a4a24', roughness: 0.9 }),
    foliage: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, flatShading: true }),
    trunk: new THREE.MeshStandardMaterial({ color: '#5a3f2b', roughness: 1 }),
    // Lanterns / lamps: unlit, pushed above 1.0 so bloom picks them up at night.
    glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.0, 0.45) }),
  };
  return M;
}
