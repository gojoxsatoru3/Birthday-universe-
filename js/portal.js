/* =========================================================
   BIRTHDAY UNIVERSE — js/portal.js
   Three big set pieces near the end of the journey:
   1. THE PORTAL: a carved stone ring with glowing runes and a swirling
      blue-and-red energy surface. The camera flies straight through it.
   2. THE CHAMBER TEMPLE: a ring of columns and arches around a pedestal.
   3. THE FINALE: a blue orb and a red orb spiral together and burst.
   ========================================================= */

import * as THREE from 'three';
import { TAU, smooth, lerp, rng, xf, box, cyl, cone, paint, merge } from './geo.js';
import { shared, createEnergyPoints, createShockwave } from './effects.js';

/* ---------------------------------------------------------
   1. THE PORTAL (faces +x in the world)
   --------------------------------------------------------- */
const SWIRL_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const SWIRL_FRAG = `
uniform float uTime; varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float a = atan(p.y, p.x);
  float swirl = a + r * 5.0 - uTime * 0.8;
  float n = noise(vec2(swirl * 1.6, r * 4.0 - uTime * 0.5));
  n = 0.6 * n + 0.4 * noise(vec2(swirl * 3.2 + 5.0, r * 8.0 - uTime * 0.9));
  float rim = smoothstep(1.0, 0.82, r);
  float core = smoothstep(0.55, 0.0, r);
  vec3 blue = vec3(0.15, 0.55, 1.0);
  vec3 red = vec3(1.0, 0.12, 0.25);
  vec3 col = mix(blue, red, smoothstep(0.2, 0.9, n + (1.0 - r) * 0.3));
  col = mix(col, vec3(1.0), core * 0.6 + pow(n, 6.0) * 0.4);
  float alpha = rim * (0.35 + 0.65 * n) * 0.9 + core * 0.3;
  gl_FragColor = vec4(col * (0.9 + 0.6 * n), alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createPortal(o) {
  const group = new THREE.Group();
  const rand = rng(61);
  const RR = 24;

  /* carved rune ring */
  const ringMat = new THREE.MeshStandardMaterial({
    map: o.rune.map, emissiveMap: o.rune.emissive, emissive: 0xffffff, emissiveIntensity: 1.3,
    roughness: 0.85, metalness: 0.05,
  });
  group.add(new THREE.Mesh(new THREE.TorusGeometry(RR, 2.6, 12, 72), ringMat));

  /* heavy stone blocks around the ring */
  const blocks = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    blocks.push(paint(xf(box(5.6, 6.6, 5.2, 5), { x: Math.cos(a) * RR, y: Math.sin(a) * RR, rz: a + Math.PI / 2 }), 0xcfc8ba, 0.25, rand));
  }
  group.add(new THREE.Mesh(merge(blocks), o.mats.stone));

  /* gold outer ring with spikes */
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9b25f, roughness: 0.3, metalness: 0.5 });
  if (o.envMap) { gold.envMap = o.envMap; gold.envMapIntensity = 1.3; }
  group.add(new THREE.Mesh(new THREE.TorusGeometry(RR + 4.6, 0.3, 8, 96), gold));
  const spikes = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + 0.1;
    spikes.push(paint(xf(cone(0.9, 5.5, 6, 3), { x: Math.cos(a) * (RR + 7), y: Math.sin(a) * (RR + 7), rz: a - Math.PI / 2 }), 0xe6b85c, 0.1, rand));
  }
  group.add(new THREE.Mesh(merge(spikes), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.4, envMap: o.envMap || null })));

  /* the swirling energy surface */
  const swirl = new THREE.Mesh(
    new THREE.CircleGeometry(RR - 1.6, 64),
    new THREE.ShaderMaterial({
      uniforms: { uTime: shared.uTime },
      vertexShader: SWIRL_VERT, fragmentShader: SWIRL_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    })
  );
  group.add(swirl);

  /* floating stone fragments that slowly circle the portal */
  const frag = [];
  for (let i = 0; i < 12; i++) {
    const a = rand() * TAU, d = RR + 9 + rand() * 7;
    const s = 0.8 + rand() * 1.8;
    frag.push(paint(xf(box(s * 1.6, s, s * 1.2, 4), { x: Math.cos(a) * d, y: Math.sin(a) * d, z: (rand() - 0.5) * 6, rx: rand() * 3, ry: rand() * 3, rz: rand() * 3 }), 0xbdb6a8, 0.3, rand));
  }
  const fragMesh = new THREE.Mesh(merge(frag), o.mats.stone);
  group.add(fragMesh);

  /* sparks circling the ring */
  const sparks = createEnergyPoints({
    count: Math.floor(260 * o.density) + 40, radius: RR - 1, height: 5, speed: 0.7, rise: 0.12,
    size: 1.6, red: 0.45, seed: 17, burstRadius: 1,
  });
  sparks.points.rotation.x = Math.PI / 2;
  sparks.points.position.z = -2.5;
  group.add(sparks.points);

  group.rotation.y = Math.PI / 2;
  const update = (time) => {
    fragMesh.rotation.z = time * 0.05;
  };
  return { group, update };
}

/* ---------------------------------------------------------
   2. THE CHAMBER TEMPLE: columns, arches, pedestal
   --------------------------------------------------------- */
export function createChamberTemple(o) {
  const rand = rng(88);
  const P = [];
  const st = (g, v = 0.25) => P.push(paint(g, 0xd5cdbd, v, rand));
  const rr = 30, n = 10, h = 17;
  st(xf(cyl(33, 34, 1.2, 48, 6), { y: 0.6 }), 0.1);                  // floor
  st(xf(cyl(22, 22.5, 1.5, 40, 6), { y: 1.0 }), 0.15);               // inner floor
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    st(xf(box(4.2, 1.6, 4.2, 4), { x, y: 1.8, z, ry: -a }));
    st(xf(cyl(1.4, 1.7, h, 12, 4), { x, y: 2.6 + h / 2, z }));
    st(xf(box(4.4, 1.2, 4.4, 4), { x, y: 2.6 + h + 0.6, z, ry: -a }));
    const am = ((i + 0.5) / n) * TAU;
    const chord = 2 * rr * Math.sin(Math.PI / n);
    const mx = Math.cos(am) * rr * Math.cos(Math.PI / n), mz = Math.sin(am) * rr * Math.cos(Math.PI / n);
    st(xf(new THREE.TorusGeometry(chord / 2 - 1.2, 0.9, 8, 16, Math.PI), { x: mx, y: 2.6 + h + 1.2, z: mz, ry: -am - Math.PI / 2 }));
    st(xf(box(chord, 1.2, 2.0, 4), { x: mx, y: 2.6 + h + 1.2 + chord / 2 - 0.6 + 0.6, z: mz, ry: -am - Math.PI / 2 }), 0.2);
  }
  /* pedestal with steps */
  st(xf(cyl(8.4, 9, 1.0, 28, 4), { y: 2.2 }), 0.1);
  st(xf(cyl(6.6, 7.2, 1.0, 28, 4), { y: 3.2 }), 0.1);
  st(xf(cyl(4.6, 5.2, 1.4, 28, 4), { y: 4.4 }), 0.1);
  const group = new THREE.Group();
  group.add(new THREE.Mesh(merge(P), o.mats.stone));
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9b25f, roughness: 0.3, metalness: 0.5 });
  if (o.envMap) { gold.envMap = o.envMap; gold.envMapIntensity = 1.3; }
  const halo = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.55, 8, 80), gold);
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 2.6 + h + 1.2 + 10;
  group.add(halo);
  return { group, pedestalTop: 5.1, update: (time) => { halo.rotation.z = time * 0.08; } };
}

/* ---------------------------------------------------------
   3. THE FINALE: blue and red energy spiral together and burst
   --------------------------------------------------------- */
export function createFinale(o) {
  const group = new THREE.Group();
  const glowSprite = (color, size) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: o.glowTexture, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    }));
    s.scale.set(size, size, 1);
    return s;
  };
  const orb = (color, glow) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1.3, 20, 14), new THREE.MeshBasicMaterial({ color, toneMapped: false }));
    m.add(glowSprite(glow, 12));
    return m;
  };
  const blue = orb(0x7ad8ff, 0x3aa8ff), red = orb(0xff5a6e, 0xff2040);
  const core = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: 0xf1e8ff, toneMapped: false }));
  const coreGlow = glowSprite(0xc8a8ff, 40);
  core.add(coreGlow);
  group.add(blue, red, core);

  const shock = createShockwave();
  group.add(shock);

  const trailsBlue = createEnergyPoints({
    count: 8 * 14, lagSteps: 14, lagSpan: 0.5, radius: 10, height: 0.01, speed: 2.4, rise: 0.02,
    size: 1.6, red: 0, seed: 71, burstRadius: 1,
  });
  trailsBlue.points.rotation.x = 0.5;
  const trailsRed = createEnergyPoints({
    count: 8 * 14, lagSteps: 14, lagSpan: 0.5, radius: 10, height: 0.01, speed: -2.4, rise: 0.02,
    size: 1.6, red: 1, seed: 72, burstRadius: 1,
  });
  trailsRed.points.rotation.z = 0.6;
  const burst = createEnergyPoints({
    count: Math.floor(500 * o.density) + 80, radius: 0.001, height: 0.001, speed: 0.1, rise: 0.5,
    size: 2.4, red: 0.5, seed: 73, burstRadius: 70, alpha: 0,
  });
  group.add(trailsBlue.points, trailsRed.points, burst.points);

  const update = (time, p) => {
    const f = smooth(0.9, 1.0, p);
    group.visible = p > 0.86;
    const ang = time * (1.2 + f * 5);
    const rad = lerp(11, 1.2, Math.pow(f, 1.5));
    blue.position.set(Math.cos(ang) * rad, Math.sin(ang * 0.7) * rad * 0.35, Math.sin(ang) * rad);
    red.position.set(-Math.cos(ang) * rad, -Math.sin(ang * 0.7) * rad * 0.35, -Math.sin(ang) * rad);
    const merged = smooth(0.96, 1.0, p);
    const orbScale = (0.4 + f * 0.6) * (1 - merged);
    blue.scale.setScalar(Math.max(orbScale, 0.001));
    red.scale.setScalar(Math.max(orbScale, 0.001));
    const pulse = 1 + Math.sin(time * 6) * 0.08;
    core.scale.setScalar(Math.max(merged * 3.2 * pulse, 0.001));
    coreGlow.material.opacity = merged;
    let b = smooth(0.965, 1.0, p);
    if (p > 0.995) b = (time * 0.22) % 1;
    burst.uniforms.uBurst.value = b;
    burst.uniforms.uAlpha.value = b > 0.001 ? 1 : 0;
    shock.visible = b > 0.002;
    shock.scale.setScalar(1 + b * 80);
    shock.material.opacity = (1 - b) * 0.8;
    const trailR = lerp(12, 2.5, f);
    trailsBlue.uniforms.uRadius.value = trailR;
    trailsRed.uniforms.uRadius.value = trailR;
    const trailA = 0.25 + f * 0.75;
    trailsBlue.uniforms.uAlpha.value = trailA;
    trailsRed.uniforms.uAlpha.value = trailA;
  };
  return { group, update };
}
