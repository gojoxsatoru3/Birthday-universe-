/* =========================================================
   BIRTHDAY UNIVERSE — js/cosmos.js
   Everything that is "space" and "sky":
   the nebula sky, twinkling stars, drifting nebula clouds, planets with
   atmospheres and rings, soft clouds, and floating dust.
   ========================================================= */

import * as THREE from 'three';
import { TAU, rng } from './geo.js';
import { createTwinkleField, createFresnelMaterial, shared } from './effects.js';
import { journeyAt } from './camera.js';

/* ---------- The camera track, as a list of points (so objects keep clear of it) ---------- */
export function buildPathSamples() {
  const pts = [];
  const s = { pos: new THREE.Vector3(), look: new THREE.Vector3(), side: 0, roll: 0 };
  for (let i = 0; i <= 240; i++) {
    journeyAt(i / 240, s);
    pts.push(s.pos.clone());
  }
  return pts;
}

export function pathDistance(samples, x, y, z) {
  let best = Infinity;
  for (let i = 0; i < samples.length; i++) {
    const p = samples[i];
    const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y) + (p.z - z) * (p.z - z);
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

const CENTER = new THREE.Vector3(-60, 40, -450);

/* ---------- Sky dome (follows the camera, so it is always "infinitely far") ---------- */
export function createSky(texture) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(1900, 48, 24),
    new THREE.MeshBasicMaterial({ map: texture, side: THREE.BackSide, fog: false, depthWrite: false })
  );
  mesh.renderOrder = -100;
  mesh.frustumCulled = false;
  return mesh;
}

/* ---------- Distant spiral galaxies (children of the sky, so they never move) ---------- */
export function addGalaxies(sky, textures) {
  const dirs = [[0.55, 0.45, -0.7], [-0.7, 0.3, -0.55], [0.15, 0.78, -0.6], [-0.35, -0.2, -0.9]];
  const sizes = [330, 260, 220, 300];
  textures.forEach((tex, i) => {
    const d = dirs[i % dirs.length];
    const l = Math.hypot(d[0], d[1], d[2]);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex, transparent: true, depthWrite: false, fog: false, opacity: 0.85,
      blending: THREE.AdditiveBlending, rotation: i * 0.9,
    }));
    sp.position.set((d[0] / l) * 1700, (d[1] / l) * 1700, (d[2] / l) * 1700);
    sp.scale.set(sizes[i % sizes.length], sizes[i % sizes.length], 1);
    sp.renderOrder = -90;
    sky.add(sp);
  });
}

/* ---------- Stars scattered around the whole journey ---------- */
export function createStars(density) {
  const rand = rng(1234);
  const make = (n, sizeMin, sizeMax) => {
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const u = rand() * 2 - 1, a = rand() * TAU, s = Math.sqrt(1 - u * u);
      const r = 700 + rand() * 900;
      pos[i * 3] = CENTER.x + Math.cos(a) * s * r;
      pos[i * 3 + 1] = CENTER.y + u * r;
      pos[i * 3 + 2] = CENTER.z + Math.sin(a) * s * r;
      const t = rand();
      c.set(t < 0.55 ? 0xffffff : t < 0.75 ? 0x9fc8ff : t < 0.88 ? 0xffb0b8 : 0xffe2a0);
      const k = sizeMin + rand() * (sizeMax - sizeMin);
      col[i * 3] = c.r * k; col[i * 3 + 1] = c.g * k; col[i * 3 + 2] = c.b * k;
    }
    return [pos, col];
  };
  const group = new THREE.Group();
  const [p1, c1] = make(Math.floor(3200 * density), 0.5, 1.0);
  group.add(createTwinkleField(p1, c1, { size: 1.8, seed: 1 }));
  const [p2, c2] = make(Math.floor(160 * density) + 40, 1.0, 1.4);
  group.add(createTwinkleField(p2, c2, { size: 4.2, seed: 2 }));
  return group;
}

/* ---------- Big soft nebula clouds far from the path ---------- */
export function createNebulaCards(texture, count, samples) {
  const rand = rng(555);
  const group = new THREE.Group();
  const tints = [0x3a7bff, 0x8a4cff, 0xff3a5a, 0x30d0ff, 0x6a5cff];
  let made = 0, tries = 0;
  while (made < count && tries < count * 40) {
    tries++;
    const u = rand() * 2 - 1, a = rand() * TAU, s = Math.sqrt(1 - u * u);
    const r = 380 + rand() * 520;
    const x = CENTER.x + Math.cos(a) * s * r, y = CENTER.y + u * r * 0.7, z = CENTER.z + Math.sin(a) * s * r;
    if (pathDistance(samples, x, y, z) < 260) continue;
    const size = 520 + rand() * 520;
    const mat = new THREE.MeshBasicMaterial({
      map: texture, color: tints[made % tints.length], transparent: true,
      opacity: 0.2 + rand() * 0.22, blending: THREE.AdditiveBlending,
      depthWrite: false, fog: false, side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size * 0.7), mat);
    m.position.set(x, y, z);
    m.lookAt(CENTER);
    m.rotateZ(rand() * TAU);
    m.frustumCulled = false;
    group.add(m);
    made++;
  }
  return group;
}

/* ---------- Distant stars (glowing suns) and the planets ---------- */
export const SUN_POSITION = new THREE.Vector3(180, 260, -650);

export function createSuns(glowTexture) {
  const group = new THREE.Group();
  const make = (pos, color, size) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    }));
    s.position.copy(pos);
    s.scale.set(size, size, 1);
    group.add(s);
  };
  make(SUN_POSITION, 0xcfe0ff, 340);
  make(SUN_POSITION, 0xffffff, 110);
  make(new THREE.Vector3(-300, 200, -1150), 0x6aa8ff, 420);
  make(new THREE.Vector3(420, -60, -300), 0xff6a7a, 220);
  return group;
}

export function createPlanets(textures, quality) {
  const group = new THREE.Group();
  const seg = quality.tier === 'low' ? 32 : 56;
  const specs = [
    { kind: 'gas', pos: [260, 120, -1100], r: 150, ring: true, atmo: 0xffd9a0, tilt: 0.45 },
    { kind: 'moon', pos: [-190, 80, -300], r: 38, atmo: 0xaab8ff, tilt: 0.1, bump: 2.0 },
    { kind: 'ember', pos: [-420, 60, -820], r: 90, atmo: 0xff6a3a, tilt: 0.2, bump: 1.5 },
    { kind: 'ice', pos: [-60, 230, -980], r: 52, atmo: 0x8fd0ff, tilt: 0.3 },
  ];
  const spinners = [];
  const bodies = [];
  specs.forEach((s) => {
    const holder = new THREE.Group();
    holder.position.set(s.pos[0], s.pos[1], s.pos[2]);
    holder.rotation.z = s.tilt;
    bodies.push({ name: s.kind, pos: new THREE.Vector3(s.pos[0], s.pos[1], s.pos[2]), r: s.r });
    const tex = textures[s.kind];
    const planet = new THREE.Mesh(
      new THREE.SphereGeometry(s.r, seg, seg / 2),
      new THREE.MeshStandardMaterial({
        map: tex, roughness: 0.95, metalness: 0, fog: false,
        bumpMap: s.bump ? tex : null, bumpScale: s.bump || 0,
        emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.1,
      })
    );
    holder.add(planet);
    spinners.push(planet);
    holder.add(new THREE.Mesh(
      new THREE.SphereGeometry(s.r * 1.07, 40, 20),
      createFresnelMaterial({ color: s.atmo, power: 3.2, intensity: 1.3 })
    ));
    if (s.ring) {
      const inner = s.r * 1.35, outer = s.r * 2.3;
      const rg = new THREE.RingGeometry(inner, outer, 96, 1);
      const p = rg.getAttribute('position'), uv = rg.getAttribute('uv');
      for (let i = 0; i < p.count; i++) {
        const rr = Math.hypot(p.getX(i), p.getY(i));
        uv.setXY(i, (rr - inner) / (outer - inner), 0.5);
      }
      const ring = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({
        map: textures.ring, transparent: true, side: THREE.DoubleSide, depthWrite: false,
        roughness: 1, fog: false, emissive: 0xffffff, emissiveMap: textures.ring, emissiveIntensity: 0.2,
      }));
      ring.rotation.x = -Math.PI / 2 + 0.2;
      holder.add(ring);
    }
    group.add(holder);
  });
  return { group, bodies, update: (dt) => spinners.forEach((m, i) => { m.rotation.y += dt * (0.004 + i * 0.002); }) };
}

/* =========================================================
   CLOUDS: soft billboards drawn in one batch
   spec = {x,y,z,w,h,color,a}
   ========================================================= */
const CLOUD_VERT = `
attribute vec3 aOffset; attribute vec2 aSize; attribute vec4 aTint; attribute float aRot; attribute float aSeed;
uniform float uTime;
varying vec2 vUv; varying vec4 vTint; varying float vDepth;
void main() {
  vUv = uv; vTint = aTint;
  vec3 c = aOffset;
  c.x += sin(uTime * 0.05 + aSeed * 6.2831) * aSize.x * 0.05;
  c.y += sin(uTime * 0.07 + aSeed * 9.0) * aSize.y * 0.04;
  vec4 mv = modelViewMatrix * vec4(c, 1.0);
  float ang = aRot + uTime * 0.01 * (aSeed - 0.5);
  float cs = cos(ang); float sn = sin(ang);
  vec2 q = position.xy;
  vec2 r = vec2(q.x * cs - q.y * sn, q.x * sn + q.y * cs);
  mv.xy += r * aSize;
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const CLOUD_FRAG = `
uniform sampler2D uMap; uniform vec3 uFogColor; uniform float uFogDensity;
varying vec2 vUv; varying vec4 vTint; varying float vDepth;
void main() {
  vec4 t = texture2D(uMap, vUv);
  float a = t.a * vTint.a;
  a *= smoothstep(10.0, 40.0, vDepth) * (1.0 - smoothstep(700.0, 1200.0, vDepth));
  vec3 col = t.rgb * vTint.rgb;
  float f = 1.0 - exp(-uFogDensity * uFogDensity * vDepth * vDepth);
  col = mix(col, uFogColor, f * 0.5);
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createClouds(specs, texture, fog) {
  const n = specs.length;
  const plane = new THREE.PlaneGeometry(1, 1);
  const g = new THREE.InstancedBufferGeometry();
  g.setIndex(plane.index);
  g.setAttribute('position', plane.getAttribute('position'));
  g.setAttribute('uv', plane.getAttribute('uv'));
  const off = new Float32Array(n * 3), size = new Float32Array(n * 2), tint = new Float32Array(n * 4);
  const rot = new Float32Array(n), seed = new Float32Array(n);
  const rand = rng(999);
  const c = new THREE.Color();
  specs.forEach((s, i) => {
    off[i * 3] = s.x; off[i * 3 + 1] = s.y; off[i * 3 + 2] = s.z;
    size[i * 2] = s.w; size[i * 2 + 1] = s.h;
    c.set(s.color);
    tint[i * 4] = c.r; tint[i * 4 + 1] = c.g; tint[i * 4 + 2] = c.b; tint[i * 4 + 3] = s.a;
    rot[i] = (rand() - 0.5) * 0.4;
    seed[i] = rand();
  });
  g.setAttribute('aOffset', new THREE.InstancedBufferAttribute(off, 3));
  g.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 2));
  g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 4));
  g.setAttribute('aRot', new THREE.InstancedBufferAttribute(rot, 1));
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 1));
  g.instanceCount = n;
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: texture },
      uTime: shared.uTime,
      uFogColor: { value: fog.color },
      uFogDensity: { value: fog.density },
    },
    vertexShader: CLOUD_VERT,
    fragmentShader: CLOUD_FRAG,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return mesh;
}

/* A ring of clouds under and around an island */
export function islandCloudSpecs(rand, cx, cy, cz, radius, count) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const a = rand() * TAU, d = radius * (0.6 + rand() * 1.1);
    const w = radius * (1.6 + rand() * 1.6);
    out.push({
      x: cx + Math.cos(a) * d, y: cy + (rand() - 0.5) * radius * 0.4, z: cz + Math.sin(a) * d,
      w, h: w * 0.42, color: rand() < 0.5 ? 0x8d9bff : 0x6b5fc0, a: 0.34 + rand() * 0.25,
    });
  }
  return out;
}

/* The big sea of clouds below the journey and soft wisps along the way */
export function worldCloudSpecs(rand, density, samples) {
  const out = [];
  const sea = Math.floor(150 * density);
  for (let i = 0; i < sea; i++) {
    const x = -380 + rand() * 700, z = -1050 + rand() * 1170, y = -88 + rand() * 32;
    if (pathDistance(samples, x, y, z) < 24) continue;
    const w = 90 + rand() * 100;
    out.push({ x, y, z, w, h: w * 0.42, color: rand() < 0.6 ? 0x7d8cff : 0x4a4290, a: 0.42 + rand() * 0.25 });
  }
  const wisps = Math.floor(110 * density);
  for (let i = 0; i < wisps; i++) {
    const p = journeyAtPoint(rand());
    const a = rand() * TAU, d = 30 + rand() * 70;
    const x = p.x + Math.cos(a) * d, y = p.y + (rand() - 0.5) * 50, z = p.z + Math.sin(a) * d;
    if (pathDistance(samples, x, y, z) < 22) continue;
    const w = 28 + rand() * 45;
    out.push({ x, y, z, w, h: w * 0.5, color: rand() < 0.7 ? 0xc3cdff : 0xe0c2ff, a: 0.22 + rand() * 0.2 });
  }
  return out;
}

function journeyAtPoint(p) {
  return journeyAt(p).pos;
}

/* ---------- Floating dust and tiny sparks along the whole route ---------- */
export function createDust(density) {
  const rand = rng(4242);
  const n = Math.floor(900 * density);
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const p = journeyAt(rand()).pos;
    const a = rand() * TAU, u = rand() * 2 - 1, s = Math.sqrt(1 - u * u), d = 6 + rand() * 60;
    pos[i * 3] = p.x + Math.cos(a) * s * d;
    pos[i * 3 + 1] = p.y + u * d * 0.7;
    pos[i * 3 + 2] = p.z + Math.sin(a) * s * d;
    const t = rand();
    c.set(t < 0.72 ? 0x9fd8ff : t < 0.88 ? 0xff6a85 : 0xffe3a8);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  return createTwinkleField(pos, col, { size: 1.5, attenuate: true, seed: 6 });
}
