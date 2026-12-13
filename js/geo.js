/* =========================================================
   BIRTHDAY UNIVERSE — js/geo.js
   Small helper tools used by every other file:
   random numbers, smooth noise, and shape-building helpers.
   ========================================================= */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/* Repeatable random numbers: the same seed always gives the same world */
export function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- Smooth value noise ---------- */
function h3(ix, iy, iz, seed) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(iz, 1274126177) ^ Math.imul(seed | 0, 1103515245);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const mix = (a, b, t) => a + (b - a) * t;

export function noise3(x, y, z, seed = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const u = fade(x - ix), v = fade(y - iy), w = fade(z - iz);
  const a = mix(mix(h3(ix, iy, iz, seed), h3(ix + 1, iy, iz, seed), u), mix(h3(ix, iy + 1, iz, seed), h3(ix + 1, iy + 1, iz, seed), u), v);
  const b = mix(mix(h3(ix, iy, iz + 1, seed), h3(ix + 1, iy, iz + 1, seed), u), mix(h3(ix, iy + 1, iz + 1, seed), h3(ix + 1, iy + 1, iz + 1, seed), u), v);
  return mix(a, b, w);
}

/* 2D noise. If px / py are given the pattern repeats exactly (for tiling textures). */
export function noise2(x, y, seed = 0, px = 0, py = 0) {
  let ix = Math.floor(x), iy = Math.floor(y);
  const u = fade(x - ix), v = fade(y - iy);
  let ix1 = ix + 1, iy1 = iy + 1;
  if (px > 0) { ix = ((ix % px) + px) % px; ix1 = ((ix1 % px) + px) % px; }
  if (py > 0) { iy = ((iy % py) + py) % py; iy1 = ((iy1 % py) + py) % py; }
  return mix(mix(h3(ix, iy, 0, seed), h3(ix1, iy, 0, seed), u), mix(h3(ix, iy1, 0, seed), h3(ix1, iy1, 0, seed), u), v);
}

export function fbm2(x, y, oct = 4, seed = 0, px = 0, py = 0) {
  let sum = 0, amp = 0.5, f = 1, norm = 0;
  for (let i = 0; i < oct; i++) {
    sum += amp * noise2(x * f, y * f, seed + i * 17, px * f, py * f);
    norm += amp; amp *= 0.5; f *= 2;
  }
  return sum / norm;
}

export function fbm3(x, y, z, oct = 4, seed = 0) {
  let sum = 0, amp = 0.5, f = 1, norm = 0;
  for (let i = 0; i < oct; i++) {
    sum += amp * noise3(x * f, y * f, z * f, seed + i * 17);
    norm += amp; amp *= 0.5; f *= 2;
  }
  return sum / norm;
}

/* ---------- Shape-building helpers ---------- */
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

/* Move / rotate / scale a geometry in place */
export function xf(geo, t = {}) {
  _e.set(t.rx || 0, t.ry || 0, t.rz || 0);
  _q.setFromEuler(_e);
  _p.set(t.x || 0, t.y || 0, t.z || 0);
  _s.set(t.sx === undefined ? 1 : t.sx, t.sy === undefined ? 1 : t.sy, t.sz === undefined ? 1 : t.sz);
  _m.compose(_p, _q, _s);
  geo.applyMatrix4(_m);
  return geo;
}

export function scaleUV(geo, su, sv) {
  const uv = geo.getAttribute('uv');
  if (!uv) return geo;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  uv.needsUpdate = true;
  return geo;
}

/* A box whose texture is not stretched (one texture tile = `tile` world units) */
export function box(w, h, d, tile = 6) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.getAttribute('uv');
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, (uv.getX(i) * dims[f][0]) / tile, (uv.getY(i) * dims[f][1]) / tile);
    }
  }
  uv.needsUpdate = true;
  return g;
}

export function cyl(rt, rb, h, seg = 12, tile = 6, open = false) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
  return scaleUV(g, (TAU * Math.max(rt, rb)) / tile, h / tile);
}

export function cone(r, h, seg = 12, tile = 5) {
  const g = new THREE.ConeGeometry(r, h, seg, 1, false);
  return scaleUV(g, (TAU * r) / tile, Math.hypot(h, r) / tile);
}

/* Give every corner of a shape a colour (multiplied with the texture) */
export function paint(geo, color, vary = 0, rand = Math.random) {
  const c = color && color.isColor ? color : new THREE.Color(color);
  const f = 1 + (rand() - 0.5) * vary;
  const n = geo.getAttribute('position').count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    a[i * 3] = c.r * f;
    a[i * 3 + 1] = c.g * f;
    a[i * 3 + 2] = c.b * f;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}

/* Glue many shapes into ONE (one draw call = fast on tablets) */
export function merge(list) {
  const parts = list.filter(Boolean);
  if (!parts.length) return null;
  const flat = parts.map((g) => {
    const x = g.index ? g.toNonIndexed() : g;
    for (const name of Object.keys(x.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv' && name !== 'color') x.deleteAttribute(name);
    }
    const n = x.getAttribute('position').count;
    if (!x.getAttribute('uv')) x.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    if (!x.getAttribute('color')) {
      x.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    }
    return x;
  });
  const out = mergeGeometries(flat, false);
  parts.forEach((g) => g.dispose());
  flat.forEach((g) => g.dispose());
  return out;
}

/* Arch-topped shape used for windows and doors (faces +z) */
export function archGeometry(w, h, tile = 6) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(w / 2, h);
  s.absarc(0, h, w / 2, 0, Math.PI, false);
  s.lineTo(-w / 2, 0);
  const g = new THREE.ShapeGeometry(s, 6);
  return scaleUV(g, 1 / tile, 1 / tile);
}
