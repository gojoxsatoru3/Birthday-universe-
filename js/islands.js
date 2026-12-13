/* =========================================================
   BIRTHDAY UNIVERSE — js/islands.js
   Floating islands: a grassy top, a rugged cliff, a hanging rock underside,
   pine forests, boulders, ancient ruins, and waterfalls.
   Every island has a different shape (the "seed" number decides it).
   ========================================================= */

import * as THREE from 'three';
import { TAU, smooth, rng, fbm2, fbm3, xf, box, cyl, cone, paint, merge } from './geo.js';

const GRASS_A = new THREE.Color(0x2c6b48);
const GRASS_B = new THREE.Color(0x73a65d);
const DIRT = new THREE.Color(0x6b5a43);
const SOIL = new THREE.Color(0x5d4a3a);
const ROCK_A = new THREE.Color(0xa09688);
const ROCK_B = new THREE.Color(0x5a5470);
const TIP = new THREE.Color(0x35305a);
const STONE_L = new THREE.Color(0xd2cabb);
const MOSS = new THREE.Color(0x8f9f82);
const dummy = new THREE.Object3D();

function instanced(geo, mat, n) {
  const m = new THREE.InstancedMesh(geo, mat, n);
  m.frustumCulled = false; // instances are spread out, so never cull the whole set
  return m;
}

function averageRow(attr, start, count) {
  let x = 0, y = 0, z = 0;
  for (let i = 0; i < count; i++) { x += attr.getX(start + i); y += attr.getY(start + i); z += attr.getZ(start + i); }
  const l = Math.hypot(x, y, z) || 1;
  for (let i = 0; i < count; i++) attr.setXYZ(start + i, x / l, y / l, z / l);
}

function fixSeams(geo, segs, rows, poleFirst, poleLast) {
  const n = geo.getAttribute('normal');
  for (let r = 0; r < rows; r++) {
    const a = r * (segs + 1), b = a + segs;
    let x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b);
    const l = Math.hypot(x, y, z) || 1;
    x /= l; y /= l; z /= l;
    n.setXYZ(a, x, y, z); n.setXYZ(b, x, y, z);
  }
  if (poleFirst) averageRow(n, 0, segs + 1);
  if (poleLast) averageRow(n, (rows - 1) * (segs + 1), segs + 1);
  n.needsUpdate = true;
}

function gridIndices(segs, rows) {
  const idx = [];
  for (let i = 0; i < rows - 1; i++) {
    for (let j = 0; j < segs; j++) {
      const a = i * (segs + 1) + j, b = a + 1, c = a + (segs + 1), d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  return idx;
}

/* ---------- Trees and rocks (shared shapes, drawn many times cheaply) ---------- */
let pineGeo = null;
function getPineGeometry() {
  if (pineGeo) return pineGeo;
  const r = rng(99);
  const p = [];
  p.push(paint(xf(cyl(0.3, 0.46, 1.8, 6, 4), { y: 0.9 }), 0x5a4030, 0.2, r));
  p.push(paint(xf(cone(2.5, 3.4, 7, 4), { y: 3.2 }), 0x1e4d3a, 0.2, r));
  p.push(paint(xf(cone(2.0, 3.0, 7, 4), { y: 4.9 }), 0x27604a, 0.2, r));
  p.push(paint(xf(cone(1.4, 2.6, 7, 4), { y: 6.5 }), 0x34745a, 0.2, r));
  pineGeo = merge(p);
  return pineGeo;
}

let rockGeo = null;
function getRockGeometry() {
  if (rockGeo) return rockGeo;
  const g = new THREE.IcosahedronGeometry(1, 1);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const n = fbm3(pos.getX(i) * 1.7 + 3, pos.getY(i) * 1.7, pos.getZ(i) * 1.7 + 5, 2, 4);
    const s = 0.78 + n * 0.5;
    pos.setXYZ(i, pos.getX(i) * s, pos.getY(i) * s * 0.65, pos.getZ(i) * s);
  }
  g.computeVertexNormals();
  rockGeo = merge([paint(g, 0x8d877f, 0.3, rng(5))]);
  return rockGeo;
}


function displaced(g, seed, amount) {
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const n = fbm3(pos.getX(i) * 1.3 + seed, pos.getY(i) * 1.3, pos.getZ(i) * 1.3 + seed * 2, 2, 5);
    const k = 1 + (n - 0.5) * amount;
    pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k, pos.getZ(i) * k);
  }
  return g;
}

let broadGeo = null;
function getBroadleafGeometry() {
  if (broadGeo) return broadGeo;
  const r = rng(77);
  const p = [paint(xf(cyl(0.35, 0.62, 3.4, 6, 4), { y: 1.7 }), 0x4a3a2c, 0.25, r)];
  const blobs = [[0, 4.8, 0, 2.5], [1.6, 4.1, 0.6, 1.9], [-1.5, 4.3, -0.5, 2.0], [0.4, 6.1, 0.4, 1.8], [-0.6, 3.7, 1.6, 1.7], [1.0, 3.8, -1.5, 1.6]];
  const cols = [0x2f6a43, 0x3b7d4a, 0x27593e, 0x44864f];
  blobs.forEach(([x, y, z, sz], i) => {
    const g = displaced(new THREE.IcosahedronGeometry(sz, 1), i * 3.1, 0.7);
    p.push(xf(paint(g, cols[i % cols.length], 0.25, r), { x, y, z, sy: 0.85 }));
  });
  broadGeo = merge(p);
  return broadGeo;
}

let cypressGeo = null;
function getCypressGeometry() {
  if (cypressGeo) return cypressGeo;
  const r = rng(78);
  const p = [paint(xf(cyl(0.25, 0.4, 1.4, 6, 4), { y: 0.7 }), 0x4a3a2c, 0.2, r)];
  [[1.5, 3.6, 2.2], [1.25, 3.4, 4.6], [1.0, 3.0, 6.8], [0.7, 2.6, 8.8]].forEach(([rad, h, y], i) => {
    p.push(xf(paint(cone(rad, h, 7, 3), i % 2 ? 0x1f4a3a : 0x1a3f33, 0.25, r), { y }));
  });
  cypressGeo = merge(p);
  return cypressGeo;
}

let bushGeo = null;
function getBushGeometry() {
  if (bushGeo) return bushGeo;
  const r = rng(79);
  const p = [];
  [[0, 0.7, 0, 1.1], [0.9, 0.5, 0.4, 0.8], [-0.8, 0.55, -0.3, 0.85]].forEach(([x, y, z, sz], i) => {
    p.push(xf(paint(displaced(new THREE.IcosahedronGeometry(sz, 1), i + 9, 0.6), i % 2 ? 0x2c6a45 : 0x3c7a50, 0.25, r), { x, y, z, sy: 0.8 }));
  });
  for (let i = 0; i < 5; i++) {
    const a = r() * TAU;
    p.push(xf(paint(new THREE.IcosahedronGeometry(0.11, 0), r() < 0.5 ? 0xc9dcff : 0xffd9e0, 0.1, r), { x: Math.cos(a) * 0.9, y: 0.9 + r() * 0.5, z: Math.sin(a) * 0.9 }));
  }
  bushGeo = merge(p);
  return bushGeo;
}

/* =========================================================
   THE ISLAND
   o = { radius, depth, seed, amp, flatR, segs, mats:{grass,rock,tree},
         trees, rocks, stalactites, exclude:[{x,z,r}], treeScale }
   ========================================================= */
export function createIsland(o) {
  const R = o.radius, D = o.depth, seed = o.seed || 1;
  const amp = o.amp === undefined ? R * 0.05 : o.amp;
  const flatR = o.flatR || 0;
  const segs = o.segs || 64, ringsTop = o.ringsTop || 14, ringsBody = o.ringsBody || 16;
  const rand = rng(seed * 101 + 7);

  const rimR = (th) => R * (1 + 0.28 * (fbm2(Math.cos(th) * 1.7 + 9, Math.sin(th) * 1.7 + 4, 3, seed) - 0.5));
  const topH = (x, z, rr, rim) => {
    const k = rr / rim;
    let h = (fbm2(x * 0.035 + seed * 3.1, z * 0.035 + seed, 4, seed) - 0.5) * 2 * amp;
    h *= smooth(flatR, flatR + R * 0.35, rr);
    h += (1 - k * k) * amp * 0.5;
    h -= smooth(0.9, 1.0, k) * amp * 0.5;
    return h;
  };

  const group = new THREE.Group();
  const c = new THREE.Color();

  /* --- grassy top --- */
  const rowsT = ringsTop + 1, nT = rowsT * (segs + 1);
  const tp = new Float32Array(nT * 3), tc = new Float32Array(nT * 3), tu = new Float32Array(nT * 2);
  let k = 0;
  for (let i = 0; i <= ringsTop; i++) {
    const t = Math.pow(i / ringsTop, 0.85);
    for (let j = 0; j <= segs; j++) {
      const th = (j / segs) * TAU;
      const rim = rimR(th), rr = rim * t;
      const x = Math.cos(th) * rr, z = Math.sin(th) * rr;
      const y = topH(x, z, rr, rim);
      tp[k * 3] = x; tp[k * 3 + 1] = y; tp[k * 3 + 2] = z;
      const gn = fbm2(x * 0.08 + 5, z * 0.08 + 9, 3, seed + 4);
      c.copy(GRASS_A).lerp(GRASS_B, gn).lerp(DIRT, smooth(0.86, 1.0, t));
      tc[k * 3] = c.r; tc[k * 3 + 1] = c.g; tc[k * 3 + 2] = c.b;
      tu[k * 2] = x * 0.06; tu[k * 2 + 1] = z * 0.06;
      k++;
    }
  }
  const topGeo = new THREE.BufferGeometry();
  topGeo.setAttribute('position', new THREE.BufferAttribute(tp, 3));
  topGeo.setAttribute('color', new THREE.BufferAttribute(tc, 3));
  topGeo.setAttribute('uv', new THREE.BufferAttribute(tu, 2));
  topGeo.setIndex(gridIndices(segs, rowsT));
  topGeo.computeVertexNormals();
  fixSeams(topGeo, segs, rowsT, true, false);

  /* --- rocky cliff and underside --- */
  const rowsB = ringsBody + 1, nB = rowsB * (segs + 1);
  const bp = new Float32Array(nB * 3), bc = new Float32Array(nB * 3), bu = new Float32Array(nB * 2);
  k = 0;
  for (let i = 0; i <= ringsBody; i++) {
    const s = i / ringsBody;
    for (let j = 0; j <= segs; j++) {
      const th = (j / segs) * TAU;
      const rim = rimR(th);
      const rimY = topH(Math.cos(th) * rim, Math.sin(th) * rim, rim, rim);
      let rad = rim * Math.pow(1 - s, 0.55);
      const n = fbm3(Math.cos(th) * 1.6 + 3, s * 3.0, Math.sin(th) * 1.6 + 7, 3, seed + 2);
      rad += (n - 0.5) * R * 0.45 * smooth(0, 0.22, s) * (1 - s * 0.6);
      rad = Math.max(rad, 0);
      const y = rimY * (1 - s) - D * Math.pow(s, 0.9) + (n - 0.5) * D * 0.08 * smooth(0, 0.2, s);
      /* layered rock: each layer juts out a little, then tapers back in */
      const q = -y / (D / (o.bands || 7)) + n * 1.4;
      const fq = q - Math.floor(q);
      rad *= 1 + 0.075 * (1 - fq) * smooth(0, 0.12, s) * (1 - 0.6 * s);
      bp[k * 3] = Math.cos(th) * rad; bp[k * 3 + 1] = y; bp[k * 3 + 2] = Math.sin(th) * rad;
      const strata = 0.5 + 0.5 * Math.sin(y * 0.9 + n * 6.0);
      c.copy(SOIL).lerp(ROCK_A, smooth(0.02, 0.12, s)).lerp(ROCK_B, smooth(0.25, 0.8, s)).lerp(TIP, smooth(0.7, 1.0, s));
      c.multiplyScalar((0.72 + 0.34 * strata) * (0.82 + 0.28 * (1 - fq)));
      bc[k * 3] = c.r; bc[k * 3 + 1] = c.g; bc[k * 3 + 2] = c.b;
      bu[k * 2] = (j / segs) * ((rim * TAU) / 9); bu[k * 2 + 1] = -y / 9;
      k++;
    }
  }
  const bodyGeo = new THREE.BufferGeometry();
  bodyGeo.setAttribute('position', new THREE.BufferAttribute(bp, 3));
  bodyGeo.setAttribute('color', new THREE.BufferAttribute(bc, 3));
  bodyGeo.setAttribute('uv', new THREE.BufferAttribute(bu, 2));
  bodyGeo.setIndex(gridIndices(segs, rowsB));
  bodyGeo.computeVertexNormals();
  fixSeams(bodyGeo, segs, rowsB, false, true);

  if (o.merged) {
    /* small islands: one single mesh (fewer draw calls) */
    const mm = new THREE.Mesh(merge([topGeo, bodyGeo]), o.mats.rock);
    mm.castShadow = !!o.castShadow; mm.receiveShadow = !!o.receiveShadow;
    group.add(mm);
  } else {
    const tm = new THREE.Mesh(topGeo, o.mats.grass);
    const bm = new THREE.Mesh(bodyGeo, o.mats.rock);
    tm.receiveShadow = !!o.receiveShadow;
    bm.castShadow = !!o.castShadow; bm.receiveShadow = !!o.receiveShadow;
    group.add(tm, bm);
  }

  const heightAt = (x, z) => {
    const rr = Math.hypot(x, z);
    const rim = rimR(Math.atan2(z, x));
    if (rr > rim * 0.97) return null;
    return topH(x, z, rr, rim);
  };
  const topY = topH(0, 0, 0, rimR(0));

  /* --- forest: pines, broadleaf trees, cypresses and flowering bushes --- */
  const treeN = Math.floor(o.trees || 0);
  const scatter = (geo, mat, n, lo, hi, scaleFn, tintFn) => {
    if (n < 1) return;
    const mesh = instanced(geo, mat, n);
    mesh.castShadow = !!o.castShadow;
    const ex = o.exclude || [];
    let placed = 0, tries = 0;
    while (placed < n && tries < n * 30) {
      tries++;
      const th = rand() * TAU, rim = rimR(th);
      const rr = rim * (lo + (hi - lo) * Math.sqrt(rand()));
      const x = Math.cos(th) * rr, z = Math.sin(th) * rr;
      if (ex.some((e) => Math.hypot(x - e.x, z - e.z) < e.r)) continue;
      const y = heightAt(x, z);
      if (y === null) continue;
      const sc = scaleFn() * (o.treeScale || 1);
      dummy.position.set(x, y - 0.1, z);
      dummy.rotation.set((rand() - 0.5) * 0.08, rand() * TAU, (rand() - 0.5) * 0.08);
      dummy.scale.set(sc, sc * (0.9 + rand() * 0.4), sc);
      dummy.updateMatrix();
      mesh.setMatrixAt(placed, dummy.matrix);
      tintFn(placed, mesh);
      placed++;
    }
    mesh.count = placed;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    group.add(mesh);
  };
  if (treeN > 0) {
    const tint = (i, mesh) => { const g = 0.78 + rand() * 0.4; mesh.setColorAt(i, c.setRGB(g * (rand() < 0.12 ? 0.6 : 1), g, g * (rand() < 0.12 ? 1.4 : 1))); };
    if (o.merged) {
      /* small islands: just two kinds of tree, to keep the number of draw calls low */
      scatter(getPineGeometry(), o.mats.tree, Math.ceil(treeN * 0.6), 0.22, 0.92, () => 0.75 + rand() * 0.9, tint);
      scatter(getBroadleafGeometry(), o.mats.tree, Math.floor(treeN * 0.4), 0.2, 0.9, () => 0.8 + rand() * 0.8, tint);
    } else {
      scatter(getPineGeometry(), o.mats.tree, Math.ceil(treeN * 0.5), 0.22, 0.92, () => 0.75 + rand() * 0.9, tint);
      scatter(getBroadleafGeometry(), o.mats.tree, Math.floor(treeN * 0.25), 0.2, 0.9, () => 0.8 + rand() * 0.8, tint);
      scatter(getCypressGeometry(), o.mats.tree, Math.floor(treeN * 0.15), 0.25, 0.9, () => 0.8 + rand() * 0.7, tint);
      if (treeN >= 8) scatter(getBushGeometry(), o.mats.tree, Math.floor(treeN * 0.6), 0.2, 0.95, () => 0.7 + rand() * 0.8, tint);
    }
  }

  /* --- boulders --- */
  const rockN = Math.floor(o.rocks || 0);
  if (rockN > 0) {
    const mesh = instanced(getRockGeometry(), o.mats.stone, rockN);
    mesh.castShadow = !!o.castShadow; mesh.receiveShadow = !!o.receiveShadow;
    let placed = 0, tries = 0;
    while (placed < rockN && tries < rockN * 20) {
      tries++;
      const th = rand() * TAU, rim = rimR(th);
      const rr = rim * (0.3 + 0.68 * Math.sqrt(rand()));
      const x = Math.cos(th) * rr, z = Math.sin(th) * rr;
      if ((o.exclude || []).some((e) => Math.hypot(x - e.x, z - e.z) < e.r)) continue;
      const y = heightAt(x, z);
      if (y === null) continue;
      const sc = (0.5 + rand() * rand() * 2.8) * (R / 40 + 0.4);
      dummy.position.set(x, y + sc * 0.1, z);
      dummy.rotation.set(rand() * 0.5, rand() * TAU, rand() * 0.5);
      dummy.scale.set(sc * (0.8 + rand() * 0.6), sc, sc * (0.8 + rand() * 0.6));
      dummy.updateMatrix();
      mesh.setMatrixAt(placed, dummy.matrix);
      placed++;
    }
    mesh.count = placed;
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
  }

  /* --- hanging rock spikes on the underside --- */
  const stalN = Math.floor(o.stalactites || 0);
  if (stalN > 0) {
    const g = cone(1, 1, 6, 4);
    xf(g, { rx: Math.PI });
    paint(g, 0x6c6478, 0.3, rand);
    const mesh = instanced(g, o.mats.rock2 || o.mats.rock, stalN);
    for (let i = 0; i < stalN; i++) {
      const row = 3 + Math.floor(rand() * (ringsBody - 6));
      const seg = Math.floor(rand() * segs);
      const idx = row * (segs + 1) + seg;
      const sc = (0.8 + rand() * 1.6) * (R / 30 + 0.5);
      dummy.position.set(bp[idx * 3], bp[idx * 3 + 1], bp[idx * 3 + 2]);
      dummy.rotation.set((rand() - 0.5) * 0.4, rand() * TAU, (rand() - 0.5) * 0.4);
      dummy.scale.set(sc * 0.9, sc * (3 + rand() * 3), sc * 0.9);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
  }

  /* --- big boulder chunks stuck into the cliff face (breaks up the smooth cone) --- */
  const chunkN = Math.floor(o.chunks || 0);
  if (chunkN > 0) {
    const mesh = instanced(getRockGeometry(), o.mats.rock, chunkN);
    mesh.castShadow = !!o.castShadow;
    for (let i = 0; i < chunkN; i++) {
      const row = 2 + Math.floor(rand() * Math.max(1, ringsBody * 0.55));
      const seg = Math.floor(rand() * segs);
      const idx = row * (segs + 1) + seg;
      const sc = (R / 11) * (0.6 + rand() * 1.1);
      const ox = bp[idx * 3], oz = bp[idx * 3 + 2];
      const l = Math.hypot(ox, oz) || 1;
      dummy.position.set(bp[idx * 3] + (ox / l) * sc * 0.25, bp[idx * 3 + 1], bp[idx * 3 + 2] + (oz / l) * sc * 0.25);
      dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
      dummy.scale.set(sc * (1 + rand() * 0.5), sc * (0.7 + rand() * 0.4), sc * (1 + rand() * 0.5));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
  }

  /* a point on the underside, used to hang crystals */
  const bodyPoint = (th, s) => {
    const row = Math.min(ringsBody, Math.max(0, Math.round(s * ringsBody)));
    const seg = Math.round(((th / TAU) % 1 + 1) % 1 * segs);
    const idx = row * (segs + 1) + seg;
    return new THREE.Vector3(bp[idx * 3], bp[idx * 3 + 1], bp[idx * 3 + 2]);
  };

  return { group, heightAt, rimR, topY, radius: R, depth: D, bodyPoint };
}

/* =========================================================
   ANCIENT RUINS (one merged mesh per ruin)
   kind: 'colonnade' | 'arch' | 'obelisk' | 'shrine' | 'tower'
   ========================================================= */
export function createRuin(kind, scale, seed, mat) {
  const rand = rng(seed * 13 + 1);
  const P = [];
  const stone = (g, vary = 0.3, moss = false) => P.push(paint(g, moss ? MOSS : STONE_L, vary, rand));

  const column = (x, y, z, h, r, broken) => {
    const hh = broken ? h * (0.3 + rand() * 0.5) : h;
    stone(xf(box(r * 2.7, 0.9, r * 2.7, 4), { x, y: y + 0.45, z }));
    stone(xf(cyl(r * 0.86, r, hh, 10, 4), { x, y: y + 0.9 + hh / 2, z }), 0.3, rand() < 0.3);
    if (!broken) stone(xf(box(r * 2.9, 0.8, r * 2.9, 4), { x, y: y + 0.9 + hh + 0.4, z }));
    return !broken;
  };

  if (kind === 'colonnade') {
    const n = 8, rr = 11, h = 9;
    stone(xf(cyl(rr + 3.2, rr + 3.8, 1.2, 28, 5), { y: 0.6 }));
    const ok = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      ok.push(column(Math.cos(a) * rr, 1.2, Math.sin(a) * rr, h, 1.0, rand() < 0.3));
    }
    for (let i = 0; i < n; i++) {
      if (!ok[i] || !ok[(i + 1) % n]) continue;
      const a = ((i + 0.5) / n) * TAU;
      const len = 2 * rr * Math.sin(Math.PI / n);
      stone(xf(box(len, 1.1, 1.9, 4), { x: Math.cos(a) * rr * Math.cos(Math.PI / n), y: 1.2 + 0.9 + h + 1.4, z: Math.sin(a) * rr * Math.cos(Math.PI / n), ry: -a - Math.PI / 2 }));
    }
  } else if (kind === 'arch') {
    stone(xf(box(16, 1.2, 8, 5), { y: 0.6 }));
    stone(xf(box(2.3, 9.5, 2.3, 4), { x: -4.2, y: 1.2 + 4.75 }));
    stone(xf(box(2.3, 9.5, 2.3, 4), { x: 4.2, y: 1.2 + 4.75 }));
    stone(xf(new THREE.TorusGeometry(4.2, 1.15, 8, 16, Math.PI), { y: 1.2 + 9.5 }));
    stone(xf(box(1.9, 2.0, 2.6, 4), { y: 1.2 + 9.5 + 4.2 }));
    for (let i = 0; i < 5; i++) stone(xf(box(0.8 + rand(), 0.7, 0.8 + rand(), 3), { x: (rand() - 0.5) * 12, y: 1.5, z: (rand() - 0.5) * 6, ry: rand() * 3 }), 0.4, true);
  } else if (kind === 'obelisk') {
    stone(xf(box(8, 0.8, 8, 5), { y: 0.4 }));
    stone(xf(box(6, 0.8, 6, 5), { y: 1.2 }));
    stone(xf(cyl(0.9, 1.6, 14, 4, 5), { y: 1.6 + 7, ry: Math.PI / 4 }));
    stone(xf(cone(1.15, 2.4, 4, 5), { y: 1.6 + 14 + 1.2, ry: Math.PI / 4 }));
  } else if (kind === 'shrine') {
    stone(xf(box(15, 0.9, 12, 5), { y: 0.45 }));
    stone(xf(box(13, 0.9, 10, 5), { y: 1.35 }));
    const xs = [-5, 0, 5];
    for (const x of xs) for (const z of [-3.6, 3.6]) column(x, 1.8, z, 7, 0.8, rand() < 0.15);
    const shape = new THREE.Shape();
    shape.moveTo(-7.6, 0); shape.lineTo(7.6, 0); shape.lineTo(0, 4.2); shape.closePath();
    const roof = new THREE.ExtrudeGeometry(shape, { depth: 10.6, bevelEnabled: false });
    xf(roof, { y: 1.8 + 0.9 + 7 + 1.1, z: -5.3 });
    stone(roof, 0.2);
    stone(xf(box(13.6, 0.9, 10.6, 5), { y: 1.8 + 0.9 + 7 + 0.55 }));
  } else {
    stone(xf(cyl(3.9, 4.6, 3, 12, 5), { y: 1.5 }));
    stone(xf(cyl(3.5, 3.9, 11, 12, 5), { y: 3 + 5.5 }));
    stone(xf(cyl(3.2, 3.5, 4.5, 12, 5), { x: 0.4, y: 14 + 2.2, rz: 0.06 }), 0.3, true);
    for (let a = 0; a < 3; a++) {
      const ang = a * 2.1 + 0.4;
      const dark = paint(xf(archGeo(1.3, 3), { x: Math.cos(ang) * 3.55, y: 5 + a * 2.5, z: Math.sin(ang) * 3.55, ry: Math.PI / 2 - ang }), 0x1a1a24, 0, rand);
      P.push(dark);
    }
    for (let i = 0; i < 6; i++) stone(xf(box(1 + rand() * 1.6, 0.8, 1 + rand() * 1.6, 3), { x: (rand() - 0.5) * 12, y: 0.8, z: (rand() - 0.5) * 12, ry: rand() * 3 }), 0.4, true);
  }

  const geo = merge(P);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.setScalar(scale);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function archGeo(w, h) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h);
  s.absarc(0, h, w / 2, 0, Math.PI, false); s.lineTo(-w / 2, 0);
  return new THREE.ShapeGeometry(s, 6);
}

/* =========================================================
   WATERFALL: a curved sheet of water falling from the island rim
   ========================================================= */
export function createWaterfall(o) {
  const segX = 6, segY = 24;
  const out = o.out; // THREE.Vector3 pointing away from the island (horizontal)
  const lat = new THREE.Vector3(-out.z, 0, out.x);
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= segY; i++) {
    const t = i / segY;
    const w = o.width * (1 + 0.55 * t);
    const off = 3.2 * (1 - Math.pow(1 - Math.min(t * 5, 1), 2));
    for (let j = 0; j <= segX; j++) {
      const s = j / segX - 0.5;
      const wob = Math.sin(t * 9 + j) * 0.12 * t;
      pos.push(
        o.origin.x + out.x * (off + wob) + lat.x * s * w,
        o.origin.y - o.height * t,
        o.origin.z + out.z * (off + wob) + lat.z * s * w
      );
      uv.push(j / segX, 1 - t);
    }
  }
  for (let i = 0; i < segY; i++) {
    for (let j = 0; j < segX; j++) {
      const a = i * (segX + 1) + j, b = a + 1, c = a + segX + 1, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const mesh = new THREE.Mesh(g, o.material);
  mesh.frustumCulled = false;
  return mesh;
}
