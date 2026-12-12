/* =========================================================
   BIRTHDAY UNIVERSE — js/effects.js
   Magical particles and glows.
   All movement is calculated on the graphics chip (GPU), so thousands of
   sparks cost almost nothing on a tablet.
   Blue = electric blue, red = crimson, like Gojo's energy.
   ========================================================= */

import * as THREE from 'three';
import { rng } from './geo.js';

/* Values shared by every effect (updated once per frame) */
export const shared = {
  uTime: { value: 0 },
  uPixelRatio: { value: 1 },
};

const TAIL = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

/* ---------------------------------------------------------
   ENERGY PARTICLES: orbiting sparks, trails, and bursts
   --------------------------------------------------------- */
const ENERGY_VERT = `
uniform float uTime; uniform float uPixelRatio; uniform float uSize;
uniform float uRadius; uniform float uHeight; uniform float uSpeed; uniform float uRise;
uniform float uBurst; uniform float uBurstRadius; uniform float uAlpha;
attribute vec4 aSeed; attribute float aMix; attribute float aLag;
varying vec3 vColor; varying float vAlpha;
void main() {
  float t = uTime - aLag;
  float ang = aSeed.x * 6.2831853 + t * uSpeed * (0.4 + aSeed.y);
  float rad = uRadius * (0.35 + aSeed.z * 0.9) * (1.0 + 0.12 * sin(t * 1.3 + aSeed.w * 9.0));
  float life = fract(aSeed.y * 7.0 + aSeed.w + t * uRise * (0.5 + aSeed.z * 0.8));
  vec3 p = vec3(cos(ang) * rad, life * uHeight, sin(ang) * rad);
  p.x += sin(t * 2.1 + aSeed.w * 20.0) * 0.10 * uRadius;
  p.z += cos(t * 1.7 + aSeed.w * 17.0) * 0.10 * uRadius;
  vec3 dir = normalize(vec3(aSeed.x - 0.5, aSeed.y - 0.4, aSeed.z - 0.5) + vec3(0.0001));
  p += dir * (uBurst * uBurstRadius * (0.25 + 0.75 * aSeed.w));
  p.y -= uBurst * uBurst * uBurstRadius * 0.08 * aSeed.z;
  float fade = sin(3.14159265 * life);
  fade *= clamp(1.0 - aLag * 2.2, 0.0, 1.0);
  fade *= 1.0 - smoothstep(0.7, 1.0, uBurst);
  vAlpha = fade * uAlpha;
  vec3 blue = vec3(0.30, 0.80, 1.0);
  vec3 red = vec3(1.0, 0.18, 0.30);
  vColor = mix(blue, red, aMix) + vec3(0.5) * pow(fade, 8.0) * 0.6;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float sz = uSize * uPixelRatio * (0.5 + aSeed.w) * (1.0 + uBurst * 1.5);
  gl_PointSize = clamp(sz * (120.0 / max(-mv.z, 0.1)), 1.0, 64.0 * uPixelRatio);
}`;

const SOFT_FRAG = `
varying vec3 vColor; varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  a = a * a * (0.4 + 0.6 * smoothstep(0.25, 0.0, d));
  gl_FragColor = vec4(vColor, a * vAlpha);
  ${TAIL}
}`;

export function createEnergyPoints(o) {
  const count = o.count;
  const lagSteps = o.lagSteps || 1;
  const rand = rng(o.seed || 1);
  const seeds = new Float32Array(count * 4);
  const mixes = new Float32Array(count);
  const lags = new Float32Array(count);
  const redFraction = o.red === undefined ? 0.5 : o.red;
  const comets = Math.max(1, Math.floor(count / lagSteps));
  const cometSeeds = [];
  for (let c = 0; c < comets; c++) cometSeeds.push([rand(), rand(), rand(), rand(), rand() < redFraction ? 1 : 0]);
  for (let i = 0; i < count; i++) {
    const c = cometSeeds[i % comets];
    const k = Math.floor(i / comets);
    seeds[i * 4] = c[0]; seeds[i * 4 + 1] = c[1]; seeds[i * 4 + 2] = c[2]; seeds[i * 4 + 3] = c[3];
    mixes[i] = c[4];
    lags[i] = lagSteps > 1 ? (k / (lagSteps - 1)) * (o.lagSpan || 0.4) : 0;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
  geo.setAttribute('aMix', new THREE.BufferAttribute(mixes, 1));
  geo.setAttribute('aLag', new THREE.BufferAttribute(lags, 1));
  const uniforms = {
    uTime: shared.uTime,
    uPixelRatio: shared.uPixelRatio,
    uSize: { value: o.size || 1 },
    uRadius: { value: o.radius || 2 },
    uHeight: { value: o.height || 5 },
    uSpeed: { value: o.speed || 1 },
    uRise: { value: o.rise === undefined ? 0.2 : o.rise },
    uBurst: { value: 0 },
    uBurstRadius: { value: o.burstRadius || 10 },
    uAlpha: { value: o.alpha === undefined ? 1 : o.alpha },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: ENERGY_VERT,
    fragmentShader: SOFT_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, uniforms };
}

/* ---------------------------------------------------------
   TWINKLING POINTS: stars and floating dust
   --------------------------------------------------------- */
const TWINKLE_VERT = `
uniform float uTime; uniform float uPixelRatio; uniform float uSize; uniform float uAtt;
attribute vec4 aSeed; attribute vec3 aColor;
varying vec3 vColor; varying float vAlpha;
void main() {
  vColor = aColor;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float tw = 0.65 + 0.35 * sin(uTime * (0.8 + aSeed.y * 2.5) + aSeed.z * 60.0);
  float s = uSize * (0.5 + aSeed.x) * tw;
  if (uAtt > 0.5) { s *= 60.0 / max(-mv.z, 1.0); }
  gl_PointSize = clamp(s * uPixelRatio, 1.0, 24.0 * uPixelRatio);
  vAlpha = tw;
}`;

export function createTwinkleField(positions, colors, o = {}) {
  const count = positions.length / 3;
  const rand = rng(o.seed || 3);
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < seeds.length; i++) seeds[i] = rand();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uPixelRatio: shared.uPixelRatio,
      uSize: { value: o.size || 2 },
      uAtt: { value: o.attenuate ? 1 : 0 },
    },
    vertexShader: TWINKLE_VERT,
    fragmentShader: SOFT_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return points;
}

/* ---------------------------------------------------------
   HALOS: soft glows around windows, crystals, lamps
   --------------------------------------------------------- */
const HALO_VERT = `
uniform float uPixelRatio; uniform float uScale; uniform float uTime;
attribute float aSize; attribute vec3 aColor; attribute float aPhase;
varying vec3 vColor; varying float vAlpha;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float pulse = 0.85 + 0.15 * sin(uTime * 1.3 + aPhase * 6.2831);
  gl_PointSize = clamp(aSize * uScale * uPixelRatio * pulse * (300.0 / max(-mv.z, 1.0)), 0.0, 140.0 * uPixelRatio);
  vColor = aColor;
  vAlpha = pulse;
}`;

const HALO_FRAG = `
varying vec3 vColor; varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = pow(clamp(1.0 - d, 0.0, 1.0), 2.2);
  gl_FragColor = vec4(vColor, a * 0.75 * vAlpha);
  ${TAIL}
}`;

/* list = [{x,y,z,size,color}] */
export function createHalos(list, o = {}) {
  const n = list.length;
  const pos = new Float32Array(n * 3), size = new Float32Array(n), col = new Float32Array(n * 3), ph = new Float32Array(n);
  const c = new THREE.Color();
  const rand = rng(o.seed || 9);
  list.forEach((h, i) => {
    pos[i * 3] = h.x; pos[i * 3 + 1] = h.y; pos[i * 3 + 2] = h.z;
    size[i] = h.size;
    c.set(h.color === undefined ? 0xffc477 : h.color);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    ph[i] = rand();
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: shared.uTime, uPixelRatio: shared.uPixelRatio, uScale: { value: o.scale || 1 } },
    vertexShader: HALO_VERT,
    fragmentShader: HALO_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return points;
}

/* ---------------------------------------------------------
   FALLING SPRAY: droplets for waterfalls
   --------------------------------------------------------- */
const SPRAY_VERT = `
uniform float uTime; uniform float uPixelRatio; uniform float uHeight; uniform float uRadius; uniform float uSpeed; uniform vec3 uOut;
attribute vec4 aSeed;
varying float vAlpha;
void main() {
  float life = fract(aSeed.x + uTime * uSpeed * (0.6 + aSeed.y * 0.8));
  float ang = aSeed.z * 6.2831853;
  vec3 p = vec3(cos(ang), 0.0, sin(ang)) * uRadius * aSeed.w * (0.4 + life);
  p += uOut * (life * 3.0 + aSeed.y * 2.0);
  p.y = -life * uHeight;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  vAlpha = sin(3.14159265 * life) * 0.8;
  gl_PointSize = clamp((1.2 + aSeed.y * 2.2) * uPixelRatio * (140.0 / max(-mv.z, 1.0)), 1.0, 20.0 * uPixelRatio);
}`;
const SPRAY_FRAG = `
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.05, d);
  gl_FragColor = vec4(0.75, 0.9, 1.0, a * vAlpha);
  ${TAIL}
}`;

export function createFallingSpray(o) {
  const count = o.count || 120;
  const rand = rng(o.seed || 5);
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < seeds.length; i++) seeds[i] = rand();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
  const out = o.out || new THREE.Vector3(1, 0, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uPixelRatio: shared.uPixelRatio,
      uHeight: { value: o.height || 60 },
      uRadius: { value: o.radius || 3 },
      uSpeed: { value: o.speed || 0.35 },
      uOut: { value: out.clone() },
    },
    vertexShader: SPRAY_VERT,
    fragmentShader: SPRAY_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return points;
}

/* ---------------------------------------------------------
   FRESNEL GLOW: a soft shell that glows at the edges (auras, atmospheres)
   --------------------------------------------------------- */
export function createFresnelMaterial(o = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(o.color === undefined ? 0x4cc9ff : o.color) },
      uPower: { value: o.power || 2.5 },
      uIntensity: { value: o.intensity === undefined ? 1 : o.intensity },
      uTime: shared.uTime,
      uPulse: { value: o.pulse || 0 },
    },
    vertexShader: `
      varying vec3 vN; varying vec3 vV;
      void main() {
        vN = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vV = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uPower; uniform float uIntensity; uniform float uTime; uniform float uPulse;
      varying vec3 vN; varying vec3 vV;
      void main() {
        float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), uPower);
        float p = 1.0 + uPulse * sin(uTime * 2.0);
        gl_FragColor = vec4(uColor, f * uIntensity * p);
        ${TAIL}
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: o.side === undefined ? THREE.FrontSide : o.side,
  });
}

/* ---------------------------------------------------------
   GROWING RING: a shockwave for the finale
   --------------------------------------------------------- */
export function createShockwave() {
  const mat = new THREE.MeshBasicMaterial({
    color: 0xcfe8ff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 96), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}
