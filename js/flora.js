/* =========================================================
   BIRTHDAY UNIVERSE — js/flora.js   (NEW FILE)
   Real trees instead of stacked cones.

   Each tree is GROWN by code: a trunk that curves and tapers, branches that
   split into smaller branches, and leaf cards (small textured planes with
   cut-out leaf shapes) clustered around the branch tips. Six different
   species make the forest varied:

     oak (two shapes)  broad, spreading crown
     pine              straight trunk, layered drooping boughs
     gnarled           twisted old tree with sparse dark leaves
     birch             slender white trunk, light leaves
     spirit            oak-shaped with cool blue-violet leaves (near the magic)
   plus bushes and grass tufts.

   All trees of one kind, on ALL islands, are drawn in one batch, so the whole
   world's vegetation costs about 14 draw calls.
   ========================================================= */

import * as THREE from 'three';
import { TAU, rng, fbm2, scaleUV, paint, merge, xf } from './geo.js';
import { patchWorldMaterial } from './materials.js';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function tex(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/* ---------- textures drawn by code ---------- */
function barkTexture(light) {
  const W = 128, H = 256, c = canvas(W, H), x = c.getContext('2d');
  const im = x.createImageData(W, H), d = im.data;
  for (let y = 0; y < H; y++) for (let px = 0; px < W; px++) {
    const n = fbm2((px / W) * 9, (y / H) * 3, 4, 5, 9, 3);
    const crack = fbm2((px / W) * 5 + 3, (y / H) * 14, 3, 9, 5, 14);
    let l = 0.45 + 0.55 * n;
    if (crack < 0.34) l *= 0.5;
    const i = (y * W + px) * 4;
    if (light) { // birch: pale with dark marks
      const mark = fbm2((px / W) * 4, (y / H) * 24, 2, 21, 4, 24) > 0.64 ? 0.18 : 1;
      d[i] = 235 * mark * (0.8 + 0.2 * n); d[i + 1] = 230 * mark * (0.8 + 0.2 * n); d[i + 2] = 215 * mark * (0.8 + 0.2 * n);
    } else {
      d[i] = 120 * l + 22; d[i + 1] = 88 * l + 16; d[i + 2] = 62 * l + 10;
    }
    d[i + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  return tex(c);
}

function leafTexture(kind) {
  const S = 128, c = canvas(S, S), x = c.getContext('2d');
  const rand = rng(kind === 'needle' ? 5 : kind === 'small' ? 9 : 3);
  x.clearRect(0, 0, S, S);
  if (kind === 'needle') {
    for (let i = 0; i < 70; i++) {
      const a = -Math.PI / 2 + (rand() - 0.5) * 2.2;
      const l = 30 + rand() * 40;
      const sx = S / 2 + (rand() - 0.5) * 8, sy = S - 8;
      x.strokeStyle = `rgba(${30 + rand() * 40 | 0},${80 + rand() * 60 | 0},${50 + rand() * 30 | 0},1)`;
      x.lineWidth = 1.6;
      x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + Math.cos(a) * l, sy + Math.sin(a) * l); x.stroke();
    }
    x.strokeStyle = 'rgb(70,50,36)'; x.lineWidth = 3;
    x.beginPath(); x.moveTo(S / 2, S); x.lineTo(S / 2, S * 0.35); x.stroke();
  } else {
    const n = kind === 'small' ? 26 : 15, size = kind === 'small' ? 15 : 26;
    for (let i = 0; i < n; i++) {
      const px = 14 + rand() * (S - 28), py = 14 + rand() * (S - 28), a = rand() * TAU, r = size * (0.7 + rand() * 0.5);
      x.save(); x.translate(px, py); x.rotate(a);
      const g = x.createLinearGradient(0, -r, 0, r);
      g.addColorStop(0, `rgb(${110 + rand() * 40 | 0},${170 + rand() * 40 | 0},${80 + rand() * 30 | 0})`);
      g.addColorStop(1, `rgb(${40 + rand() * 30 | 0},${100 + rand() * 40 | 0},${50 + rand() * 20 | 0})`);
      x.fillStyle = g;
      x.beginPath(); x.moveTo(0, -r); x.quadraticCurveTo(r * 0.8, 0, 0, r); x.quadraticCurveTo(-r * 0.8, 0, 0, -r); x.fill();
      x.strokeStyle = 'rgba(20,60,30,0.55)'; x.lineWidth = 1;
      x.beginPath(); x.moveTo(0, -r); x.lineTo(0, r); x.stroke();
      x.restore();
    }
  }
  return tex(c);
}

function grassTexture() {
  const W = 64, H = 128, c = canvas(W, H), x = c.getContext('2d');
  const rand = rng(14);
  x.clearRect(0, 0, W, H);
  for (let i = 0; i < 16; i++) {
    const bx = 6 + rand() * (W - 12), h = 50 + rand() * 70, bend = (rand() - 0.5) * 26;
    x.strokeStyle = `rgb(${50 + rand() * 50 | 0},${110 + rand() * 70 | 0},${50 + rand() * 30 | 0})`;
    x.lineWidth = 2.2;
    x.beginPath(); x.moveTo(bx, H); x.quadraticCurveTo(bx + bend * 0.3, H - h * 0.6, bx + bend, H - h); x.stroke();
  }
  return tex(c);
}

/* ---------- growing one tree ---------- */
const _up = new THREE.Vector3(0, 1, 0);
const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const _one = new THREE.Vector3(1, 1, 1);
const _mid = new THREE.Vector3();
const _d = new THREE.Vector3();

function segment(ctx, p0, p1, r0, r1) {
  _d.subVectors(p1, p0);
  const len = _d.length();
  if (len < 1e-4) return;
  const g = new THREE.CylinderGeometry(r1, r0, len, 6, 1, true);
  scaleUV(g, 1.4, len / 2.4);
  _q.setFromUnitVectors(_up, _d.normalize());
  _mid.addVectors(p0, p1).multiplyScalar(0.5);
  _m.compose(_mid, _q, _one);
  g.applyMatrix4(_m);
  ctx.bark.push(paint(g, ctx.barkColor, 0.18, ctx.rand));
}

function branchDir(dir, ang, az) {
  const a = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const u = new THREE.Vector3().crossVectors(dir, a).normalize();
  const v = new THREE.Vector3().crossVectors(dir, u);
  return dir.clone().multiplyScalar(Math.cos(ang)).addScaledVector(u, Math.sin(ang) * Math.cos(az)).addScaledVector(v, Math.sin(ang) * Math.sin(az)).normalize();
}

function leafCluster(ctx, c, radius, count, size) {
  for (let i = 0; i < count; i++) {
    const u = ctx.rand() * 2 - 1, a = ctx.rand() * TAU, s = Math.sqrt(1 - u * u), rr = radius * Math.cbrt(ctx.rand());
    const g = new THREE.PlaneGeometry(size, size);
    const col = ctx.leafColors[Math.floor(ctx.rand() * ctx.leafColors.length)];
    xf(g, { rx: ctx.rand() * 3, ry: ctx.rand() * 3, rz: ctx.rand() * 3 });
    xf(g, { x: c.x + Math.cos(a) * s * rr, y: c.y + u * rr * 0.8, z: c.z + Math.sin(a) * s * rr });
    ctx.leaves.push(paint(g, col, 0.25, ctx.rand));
  }
}

function grow(ctx, p, d, len, r, depth) {
  const o = ctx.o;
  const segs = depth === 0 ? o.trunkSegs : 3;
  let cur = p.clone();
  const dir = d.clone();
  const pts = [cur.clone()];
  for (let s = 0; s < segs; s++) {
    const l = len / segs;
    const flare = depth === 0 && s === 0 ? 1.45 : 1;
    const rs = r * (1 - 0.62 * (s / segs)) * flare;
    const re = r * (1 - 0.62 * ((s + 1) / segs));
    dir.x += (ctx.rand() - 0.5) * o.curl;
    dir.z += (ctx.rand() - 0.5) * o.curl;
    dir.y += o.lean;
    dir.normalize();
    const next = cur.clone().addScaledVector(dir, l);
    segment(ctx, cur, next, rs, re);
    cur = next;
    pts.push(cur.clone());
  }
  if (depth < o.maxDepth) {
    const n = o.branchN[depth];
    for (let i = 0; i < n; i++) {
      const from = pts[1 + Math.floor(ctx.rand() * (pts.length - 1))];
      const nd = branchDir(dir, o.spread * (0.75 + ctx.rand() * 0.5), ctx.rand() * TAU);
      nd.y += o.lift;
      nd.normalize();
      grow(ctx, from, nd, len * o.shrink * (0.8 + ctx.rand() * 0.4), r * 0.52, depth + 1);
    }
  }
  if (depth >= o.leafDepth) leafCluster(ctx, cur, o.leafR * (1 - 0.12 * (depth - o.leafDepth)), o.leafN, o.leafSize);
}

function buildPine(ctx) {
  const rand = ctx.rand;
  const trunk = new THREE.Vector3(0, 0, 0);
  const H = 9.5;
  let cur = trunk.clone();
  const dir = new THREE.Vector3(0, 1, 0);
  const pts = [];
  for (let s = 0; s < 7; s++) {
    dir.x += (rand() - 0.5) * 0.06; dir.z += (rand() - 0.5) * 0.06; dir.normalize();
    const next = cur.clone().addScaledVector(dir, H / 7);
    segment(ctx, cur, next, 0.42 * (1 - s / 8) + (s === 0 ? 0.15 : 0), 0.42 * (1 - (s + 1) / 8));
    cur = next; pts.push(cur.clone());
  }
  for (let lvl = 0; lvl < 9; lvl++) {
    const y = 1.6 + lvl * 0.95;
    const t = y / H;
    const n = 5;
    for (let i = 0; i < n; i++) {
      const az = (i / n) * TAU + lvl * 0.7 + rand() * 0.4;
      const len = 2.8 * (1 - t) + 0.7;
      const start = new THREE.Vector3(0, y, 0);
      const d = new THREE.Vector3(Math.cos(az), -0.32, Math.sin(az)).normalize();
      const end = start.clone().addScaledVector(d, len);
      segment(ctx, start, end, 0.09, 0.04);
      for (const f of [0.55, 1.0]) {
        const c = start.clone().lerp(end, f);
        c.y -= 0.18;
        leafCluster(ctx, c, 0.45 * (1 - t * 0.5), 4, 1.25 * (1 - t * 0.35));
      }
    }
  }
  leafCluster(ctx, new THREE.Vector3(0, H + 0.2, 0), 0.35, 4, 1.0);
}

const SPECIES = {
  oak1:   { kind: 'tree', seed: 11, bark: 0x6b4b34, leaf: 'broad', leafColors: [0x4f8f4a, 0x3f7a42, 0x62a050, 0x35703c], trunkSegs: 5, len: 4.4, r: 0.52, maxDepth: 3, branchN: [4, 3, 2], spread: 0.95, lift: 0.3, shrink: 0.64, curl: 0.22, lean: 0, leafDepth: 2, leafR: 1.55, leafN: 8, leafSize: 1.6 },
  oak2:   { kind: 'tree', seed: 23, bark: 0x5e4330, leaf: 'broad', leafColors: [0x5a9a4c, 0x477f40, 0x6faa55], trunkSegs: 4, len: 3.6, r: 0.62, maxDepth: 3, branchN: [5, 3, 2], spread: 1.1, lift: 0.2, shrink: 0.7, curl: 0.3, lean: 0, leafDepth: 2, leafR: 1.9, leafN: 9, leafSize: 1.8 },
  pine:   { kind: 'pine', seed: 31, bark: 0x4a3626, leaf: 'needle', leafColors: [0x2a5a3c, 0x23513a, 0x336848] },
  gnarl:  { kind: 'tree', seed: 41, bark: 0x3b3430, leaf: 'small', leafColors: [0x3a6a58, 0x2f5a52, 0x44786a], trunkSegs: 6, len: 4.8, r: 0.72, maxDepth: 3, branchN: [3, 3, 2], spread: 1.25, lift: 0.08, shrink: 0.7, curl: 0.85, lean: 0.01, leafDepth: 3, leafR: 1.0, leafN: 5, leafSize: 1.2 },
  birch:  { kind: 'tree', seed: 51, bark: 0xffffff, light: true, leaf: 'small', leafColors: [0x9ac86a, 0x86b85e, 0xb2d27a], trunkSegs: 5, len: 5.6, r: 0.24, maxDepth: 3, branchN: [4, 3, 2], spread: 0.6, lift: 0.4, shrink: 0.62, curl: 0.14, lean: 0, leafDepth: 2, leafR: 1.2, leafN: 7, leafSize: 1.3 },
  spirit: { kind: 'tree', seed: 61, bark: 0x4a4258, leaf: 'broad', leafColors: [new THREE.Color(0.5, 0.8, 1.5), new THREE.Color(0.7, 0.62, 1.5), new THREE.Color(0.42, 0.72, 1.35)], trunkSegs: 5, len: 4.2, r: 0.5, maxDepth: 3, branchN: [4, 3, 2], spread: 1.0, lift: 0.32, shrink: 0.64, curl: 0.25, lean: 0, leafDepth: 2, leafR: 1.6, leafN: 8, leafSize: 1.6 },
};

function buildSpecies(name) {
  const o = SPECIES[name];
  const ctx = { o, rand: rng(o.seed), bark: [], leaves: [], barkColor: new THREE.Color(o.bark), leafColors: o.leafColors.map((c) => (c.isColor ? c : new THREE.Color(c))) };
  if (o.kind === 'pine') buildPine(ctx);
  else grow(ctx, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0), o.len, o.r, 0);
  return { bark: merge(ctx.bark), leaves: merge(ctx.leaves) };
}

function buildBush() {
  const ctx = { rand: rng(77), leaves: [], leafColors: [new THREE.Color(0x3f7a45), new THREE.Color(0x4f8f4a), new THREE.Color(0x35703c), new THREE.Color(0x6aa458)] };
  leafCluster(ctx, new THREE.Vector3(0, 0.7, 0), 0.9, 22, 1.1);
  leafCluster(ctx, new THREE.Vector3(0.7, 0.5, 0.3), 0.6, 10, 0.9);
  const flower = new THREE.Color(0.9, 0.95, 1.2);
  for (let i = 0; i < 5; i++) {
    const g = new THREE.PlaneGeometry(0.22, 0.22);
    xf(g, { rx: ctx.rand() * 3, ry: ctx.rand() * 3, x: (ctx.rand() - 0.5) * 1.4, y: 0.9 + ctx.rand() * 0.5, z: (ctx.rand() - 0.5) * 1.4 });
    ctx.leaves.push(paint(g, flower, 0.1, ctx.rand));
  }
  return merge(ctx.leaves);
}

function buildGrassTuft() {
  const p = [];
  const col = new THREE.Color(1, 1, 1);
  for (let k = 0; k < 2; k++) {
    const g = new THREE.PlaneGeometry(1.1, 1.1);
    xf(g, { y: 0.55, ry: (k * Math.PI) / 2 });
    p.push(paint(g, col, 0, Math.random));
  }
  return merge(p);
}

/* =========================================================
   The shared forest. Islands call place(); build() makes the batches.
   ========================================================= */
export function createFlora(quality, envMap) {
  const names = Object.keys(SPECIES);
  const geos = {};
  names.forEach((n) => { geos[n] = buildSpecies(n); });
  geos.bush = buildBush();
  geos.grass = buildGrassTuft();

  const lists = {};
  [...names, 'bush', 'grass'].forEach((n) => { lists[n] = []; });

  const barkMat = new THREE.MeshStandardMaterial({ map: barkTexture(false), vertexColors: true, roughness: 0.95 });
  const birchMat = new THREE.MeshStandardMaterial({ map: barkTexture(true), vertexColors: true, roughness: 0.85 });
  const broadMat = new THREE.MeshStandardMaterial({ map: leafTexture('broad'), vertexColors: true, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85 });
  const smallMat = new THREE.MeshStandardMaterial({ map: leafTexture('small'), vertexColors: true, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85 });
  const needleMat = new THREE.MeshStandardMaterial({ map: leafTexture('needle'), vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 });
  const grassMat = new THREE.MeshStandardMaterial({ map: grassTexture(), vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 1 });
  [barkMat, birchMat, broadMat, smallMat, needleMat, grassMat].forEach((m) => patchWorldMaterial(m, { macro: false }));

  const leafMatFor = { oak1: broadMat, oak2: broadMat, spirit: broadMat, pine: needleMat, gnarl: smallMat, birch: smallMat, bush: broadMat, grass: grassMat };
  const barkMatFor = { birch: birchMat };

  return {
    /* pick a species for a theme: weights like { oak: 3, pine: 2 } */
    speciesFor(rand, weights) {
      const keys = Object.keys(weights);
      let total = 0; keys.forEach((k) => { total += weights[k]; });
      let r = rand() * total;
      for (const k of keys) { r -= weights[k]; if (r <= 0) return k === 'oak' ? (rand() < 0.5 ? 'oak1' : 'oak2') : k; }
      return 'oak1';
    },
    place(species, x, y, z, scale, rotY) {
      if (lists[species]) lists[species].push([x, y, z, scale, rotY]);
    },
    count(species) { return lists[species] ? lists[species].length : 0; },
    build(opts = {}) {
      const group = new THREE.Group();
      const dummy = new THREE.Object3D();
      const c = new THREE.Color();
      const rand = rng(5150);
      const make = (geo, mat, list, castShadow) => {
        if (!geo || !list.length) return;
        const mesh = new THREE.InstancedMesh(geo, mat, list.length);
        mesh.frustumCulled = false;
        mesh.castShadow = castShadow;
        mesh.receiveShadow = !!opts.receiveShadow;
        list.forEach((it, i) => {
          dummy.position.set(it[0], it[1], it[2]);
          dummy.rotation.set((rand() - 0.5) * 0.07, it[4], (rand() - 0.5) * 0.07);
          dummy.scale.setScalar(it[3]);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
          const g = 0.82 + rand() * 0.3;
          mesh.setColorAt(i, c.setRGB(g, g * (0.96 + rand() * 0.08), g));
        });
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        group.add(mesh);
      };
      names.forEach((n) => {
        make(geos[n].bark, barkMatFor[n] || barkMat, lists[n], !!opts.treeShadows);
        make(geos[n].leaves, leafMatFor[n], lists[n], !!opts.treeShadows);
      });
      make(geos.bush, broadMat, lists.bush, false);
      make(geos.grass, grassMat, lists.grass, false);
      return group;
    },
  };
}
