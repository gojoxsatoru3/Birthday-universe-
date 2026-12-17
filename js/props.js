/* =========================================================
   BIRTHDAY UNIVERSE — js/props.js
   The magical objects that float through the universe:
   glowing crystals, open books, golden clocks, gifts, a giant armillary
   sphere (a spinning model of the heavens), drifting rocks and magic circles.
   ========================================================= */

import * as THREE from 'three';
import { TAU, rng, xf, box, cyl, cone, paint, merge } from './geo.js';

const dummy = new THREE.Object3D();
const _m = new THREE.Matrix4();
const _r = new THREE.Matrix4();

function instanced(geo, mat, n) {
  const m = new THREE.InstancedMesh(geo, mat, n);
  m.frustumCulled = false;
  return m;
}

/* =========================================================
   CRYSTALS
   clusters: [{x,y,z,scale,color:0|1|2,n,tilt}]   0 = blue, 1 = violet, 2 = red
   ========================================================= */
const CRYSTAL_STYLES = [
  { color: 0x2a9cff, emissive: 0x1a7dff, intensity: 0.85, halo: 0x4cc9ff },
  { color: 0x8a5cff, emissive: 0x6a3cff, intensity: 0.8, halo: 0xa58aff },
  { color: 0xff2e4d, emissive: 0xe0183a, intensity: 0.8, halo: 0xff5a78 },
];

export function createCrystals(clusters, o = {}) {
  const rand = rng(o.seed || 31);
  const r = rng(3);
  const geo = merge([
    paint(xf(cyl(0.38, 0.5, 2.6, 6, 4), { y: 1.3 }), 0xffffff, 0, r),
    paint(xf(cone(0.38, 1.1, 6, 4), { y: 3.15 }), 0xffffff, 0, r),
  ]);
  const counts = [0, 0, 0];
  clusters.forEach((c) => { counts[c.color] += c.n || 6; });
  const group = new THREE.Group();
  const meshes = [];
  const used = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    if (counts[k] === 0) { meshes.push(null); continue; }
    const st = CRYSTAL_STYLES[k];
    const mat = new THREE.MeshStandardMaterial({
      color: st.color, emissive: st.emissive, emissiveIntensity: st.intensity,
      roughness: 0.18, metalness: 0.25, flatShading: true,
    });
    if (o.envMap) { mat.envMap = o.envMap; mat.envMapIntensity = 1.4; }
    const mesh = instanced(geo, mat, counts[k]);
    meshes.push(mesh);
    group.add(mesh);
  }
  const halos = [];
  clusters.forEach((c) => {
    const mesh = meshes[c.color];
    const n = c.n || 6;
    for (let i = 0; i < n; i++) {
      const a = rand() * TAU, d = i === 0 ? 0 : (0.4 + rand() * 1.1) * c.scale;
      const tilt = i === 0 ? 0.08 : 0.25 + rand() * 0.45;
      const sc = c.scale * (i === 0 ? 1.4 : 0.45 + rand() * 0.8);
      dummy.position.set(c.x + Math.cos(a) * d, c.y, c.z + Math.sin(a) * d);
      dummy.rotation.set(Math.sin(a) * tilt + (c.down ? Math.PI : 0), rand() * TAU, -Math.cos(a) * tilt);
      dummy.scale.set(sc, sc * (0.9 + rand() * 0.5), sc);
      dummy.updateMatrix();
      mesh.setMatrixAt(used[c.color]++, dummy.matrix);
    }
    halos.push({ x: c.x, y: c.y + c.scale * 2.2, z: c.z, size: 4 + c.scale * 3, color: CRYSTAL_STYLES[c.color].halo });
  });
  meshes.forEach((m) => { if (m) m.instanceMatrix.needsUpdate = true; });
  return { group, halos };
}

/* =========================================================
   FLOATING OBJECTS: books, clocks, gifts
   items: [{type:'book'|'clock'|'gift', x,y,z, s, ry}]
   ========================================================= */
export function createFloatingObjects(items, o = {}) {
  const rand = rng(o.seed || 17);
  const r = rng(8);
  const group = new THREE.Group();

  /* open book: cover, two tilted page blocks, spine */
  const bookGeo = merge([
    paint(xf(box(1.9, 0.12, 2.4, 3), { y: 0 }), 0x1f3f66, 0.1, r),
    paint(xf(box(0.9, 0.18, 2.1, 3), { x: -0.46, y: 0.17, rz: 0.26 }), 0xf0e6cf, 0.1, r),
    paint(xf(box(0.9, 0.18, 2.1, 3), { x: 0.46, y: 0.17, rz: -0.26 }), 0xf3ead6, 0.1, r),
    paint(xf(box(0.16, 0.2, 2.4, 3), { y: 0.06 }), 0xc9a24a, 0.1, r),
    paint(xf(box(1.9, 0.04, 0.12, 3), { y: 0.08, z: 1.2 }), 0xc9a24a, 0.1, r),
    paint(xf(box(1.9, 0.04, 0.12, 3), { y: 0.08, z: -1.2 }), 0xc9a24a, 0.1, r),
  ]);
  /* gift: box + crossed ribbon + bow */
  const giftGeo = box(1.4, 1.4, 1.4, 3);
  const ribbonGeo = merge([
    paint(xf(box(1.47, 1.47, 0.24, 3)), 0xf0c15a, 0.1, r),
    paint(xf(box(0.24, 1.47, 1.47, 3)), 0xf0c15a, 0.1, r),
    paint(xf(new THREE.TorusGeometry(0.3, 0.08, 6, 12), { x: -0.3, y: 0.88, rz: 0.9, ry: 0.4 }), 0xf0c15a, 0.1, r),
    paint(xf(new THREE.TorusGeometry(0.3, 0.08, 6, 12), { x: 0.3, y: 0.88, rz: -0.9, ry: -0.4 }), 0xf0c15a, 0.1, r),
  ]);
  /* clock: gold ring + face + two hands */
  const ringGeo = new THREE.TorusGeometry(1.0, 0.14, 10, 30);
  const faceGeo = new THREE.CircleGeometry(0.92, 30);
  const hourGeo = xf(box(0.1, 0.56, 0.03, 1), { y: 0.28 });
  const minGeo = xf(box(0.06, 0.82, 0.03, 1), { y: 0.41 });

  const gold = new THREE.MeshStandardMaterial({ color: 0xd9b25f, roughness: 0.32, metalness: 0.45 });
  if (o.envMap) { gold.envMap = o.envMap; gold.envMapIntensity = 1.2; }
  const leather = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
  const giftMat = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.05 });
  const ribbonMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.35 });
  if (o.envMap) { ribbonMat.envMap = o.envMap; }
  const faceMat = new THREE.MeshBasicMaterial({ map: o.clockTexture || null, side: THREE.DoubleSide, color: 0xd8d8d8 });
  const handMat = new THREE.MeshBasicMaterial({ color: 0x2a2014, side: THREE.DoubleSide });

  const by = { book: [], clock: [], gift: [] };
  items.forEach((it) => {
    it.speed = 0.5 + rand() * 0.6;
    it.phase = rand() * TAU;
    it.amp = 0.5 + rand() * 0.8;
    it.spin = (rand() - 0.5) * 0.4;
    it.ry = it.ry === undefined ? rand() * TAU : it.ry;
    it.s = it.s || 1;
    by[it.type].push(it);
  });

  const books = by.book.length ? instanced(bookGeo, leather, by.book.length) : null;
  const gifts = by.gift.length ? instanced(giftGeo, giftMat, by.gift.length) : null;
  const ribbons = by.gift.length ? instanced(ribbonGeo, ribbonMat, by.gift.length) : null;
  const rings = by.clock.length ? instanced(ringGeo, gold, by.clock.length) : null;
  const faces = by.clock.length ? instanced(faceGeo, faceMat, by.clock.length) : null;
  const hours = by.clock.length ? instanced(hourGeo, handMat, by.clock.length) : null;
  const mins = by.clock.length ? instanced(minGeo, handMat, by.clock.length) : null;
  [books, gifts, ribbons, rings, faces, hours, mins].forEach((m) => m && group.add(m));

  const palette = [0x2a6cff, 0xe0294a, 0x8a5cff, 0xf0c15a, 0x2ec4b6, 0xffffff];
  const col = new THREE.Color();
  by.gift.forEach((it, i) => { gifts.setColorAt(i, col.setHex(palette[i % palette.length])); });
  if (gifts) gifts.instanceColor.needsUpdate = true;
  by.book.forEach((it, i) => { books.setColorAt(i, col.setRGB(0.8 + rand() * 0.5, 0.8 + rand() * 0.4, 0.8 + rand() * 0.6)); });
  if (books) books.instanceColor.needsUpdate = true;

  const place = (mesh, i, it, time, extraRotZ) => {
    const y = it.y + Math.sin(time * it.speed + it.phase) * it.amp;
    dummy.position.set(it.x, y, it.z);
    dummy.rotation.set(Math.sin(time * 0.3 + it.phase) * 0.08, it.ry + time * it.spin, Math.cos(time * 0.27 + it.phase) * 0.08);
    dummy.scale.setScalar(it.s);
    dummy.updateMatrix();
    if (extraRotZ === undefined) {
      mesh.setMatrixAt(i, dummy.matrix);
    } else {
      _r.makeRotationZ(extraRotZ);
      _m.copy(dummy.matrix).multiply(_r);
      mesh.setMatrixAt(i, _m);
    }
  };

  let active = true;
  const update = (time) => {
    if (!active) return;
    by.book.forEach((it, i) => place(books, i, it, time));
    by.gift.forEach((it, i) => { place(gifts, i, it, time); place(ribbons, i, it, time); });
    by.clock.forEach((it, i) => {
      place(rings, i, it, time);
      place(faces, i, it, time);
      place(hours, i, it, time, -(time * 0.03 + it.phase));
      place(mins, i, it, time, -(time * 0.4 + it.phase * 3));
    });
    [books, gifts, ribbons, rings, faces, hours, mins].forEach((m) => { if (m) m.instanceMatrix.needsUpdate = true; });
  };
  update(0);
  return { group, update, items, setActive: (v) => { active = v; } };
}

/* =========================================================
   ARMILLARY SPHERE: three spinning golden rings round a glowing heart
   ========================================================= */
export function createArmillary(radius, envMap) {
  const group = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9b25f, roughness: 0.3, metalness: 0.5 });
  if (envMap) { gold.envMap = envMap; gold.envMapIntensity = 1.3; }
  const rings = [];
  [1.0, 0.82, 0.64].forEach((k, i) => {
    const holder = new THREE.Group();
    const parts = [new THREE.TorusGeometry(radius * k, radius * 0.035, 8, 56)];
    for (let t = 0; t < 12; t++) {
      const a = (t / 12) * TAU;
      parts.push(xf(new THREE.BoxGeometry(radius * 0.02, radius * 0.1, radius * 0.02), {
        x: Math.cos(a) * radius * k, y: Math.sin(a) * radius * k, rz: a,
      }));
    }
    holder.add(new THREE.Mesh(merge(parts), gold)); // the whole ring is ONE mesh
    holder.rotation.set(i * 1.05, i * 0.7, 0);
    rings.push(holder);
    group.add(holder);
  });
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 0.2, 20, 14),
    new THREE.MeshBasicMaterial({ color: 0x9fe0ff, toneMapped: false })
  );
  group.add(core);
  const update = (time) => {
    rings[0].rotation.y = time * 0.35;
    rings[1].rotation.x = 1.05 + time * 0.28;
    rings[2].rotation.z = time * 0.42;
    core.scale.setScalar(1 + Math.sin(time * 2) * 0.08);
  };
  return { group, update };
}

/* =========================================================
   DRIFTING ROCKS (static, scattered through the sky)
   ========================================================= */
export function createDebris(positions, mat, seed = 41) {
  const rand = rng(seed);
  const g = new THREE.IcosahedronGeometry(1, 0);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i += 3) {
    const s = 0.75 + rand() * 0.5;
    for (let k = 0; k < 3; k++) pos.setXYZ(i + k, pos.getX(i + k) * s, pos.getY(i + k) * s, pos.getZ(i + k) * s);
  }
  g.computeVertexNormals();
  const mesh = instanced(g, mat, positions.length);
  positions.forEach((p, i) => {
    const s = p.s || 1 + rand() * 2.5;
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    dummy.scale.set(s, s * (0.6 + rand() * 0.5), s * (0.8 + rand() * 0.4));
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

/* =========================================================
   MAGIC CIRCLE glowing on the ground
   ========================================================= */
export function createMagicCircle(radius, texture, color = 0xffffff) {
  const mat = new THREE.MeshBasicMaterial({
    map: texture, color, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, side: THREE.DoubleSide, fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), mat);
  mesh.rotation.x = -Math.PI / 2;
  const update = (time) => {
    mesh.rotation.z = time * 0.12;
    mat.opacity = 0.7 + Math.sin(time * 1.6) * 0.2;
  };
  return { mesh, update };
}

/* =========================================================
   TREASURE CHEST: wood body, iron bands, gold lock, a lid that really opens
   ========================================================= */
export function createChest(envMap) {
  const group = new THREE.Group();
  const r = rng(12);
  const wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.7 });
  if (envMap) { metal.envMap = envMap; metal.envMapIntensity = 1.4; }
  const body = merge([
    paint(xf(box(2.8, 1.3, 1.8, 2), { y: 0.65 }), 0x5b3b25, 0.2, r),
    paint(xf(box(2.9, 0.18, 1.9, 2), { y: 0.09 }), 0x2f2b30, 0.1, r),
    paint(xf(box(0.22, 1.34, 1.92, 2), { x: -1.05, y: 0.67 }), 0x34333b, 0.1, r),
    paint(xf(box(0.22, 1.34, 1.92, 2), { x: 1.05, y: 0.67 }), 0x34333b, 0.1, r),
  ]);
  group.add(new THREE.Mesh(body, wood));
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 1.3, -0.9);
  const lidGeo = new THREE.CylinderGeometry(0.92, 0.92, 2.8, 16, 1, false, 0, Math.PI);
  xf(lidGeo, { rz: Math.PI / 2 });
  const lid = new THREE.Mesh(paint(lidGeo, 0x5b3b25, 0.15, r), wood);
  lid.position.z = 0.9;
  lidPivot.add(lid);
  [-1.05, 1.05].forEach((x) => {
    const band = new THREE.CylinderGeometry(0.95, 0.95, 0.22, 16, 1, false, 0, Math.PI);
    xf(band, { rz: Math.PI / 2 });
    const bm = new THREE.Mesh(paint(band, 0x34333b, 0.1, r), metal);
    bm.position.set(x, 0, 0.9);
    lidPivot.add(bm);
  });
  const lock = new THREE.Mesh(merge([paint(xf(box(0.34, 0.42, 0.14, 1), { y: -0.05, z: 1.8 }), 0xe0b85c, 0.1, r)]), metal);
  lidPivot.add(lock);
  group.add(lidPivot);
  const glow = new THREE.Mesh(
    new THREE.ConeGeometry(1.0, 7, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })
  );
  glow.position.y = 4.8;
  group.add(glow);
  let openF = 0;
  return {
    group,
    get openAmount() { return openF; },
    open(f) {
      openF = f;
      lidPivot.rotation.x = -f * 1.95;
      glow.material.opacity = Math.max(0, f - 0.25) * 0.22;
    },
  };
}

/* =========================================================
   HERO BOOK: a big open book whose pages can turn
   ========================================================= */
export function createHeroBook() {
  const group = new THREE.Group();
  const r = rng(19);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
  const base = merge([
    paint(xf(box(1.9, 0.12, 2.4, 3)), 0x1f3f66, 0.1, r),
    paint(xf(box(0.9, 0.2, 2.1, 3), { x: -0.46, y: 0.17, rz: 0.26 }), 0xf0e6cf, 0.1, r),
    paint(xf(box(0.9, 0.2, 2.1, 3), { x: 0.46, y: 0.17, rz: -0.26 }), 0xf3ead6, 0.1, r),
    paint(xf(box(0.16, 0.22, 2.4, 3), { y: 0.06 }), 0xc9a24a, 0.1, r),
  ]);
  group.add(new THREE.Mesh(base, mat));
  const pivot = new THREE.Group();
  pivot.position.set(0, 0.24, 0);
  const page = new THREE.Mesh(merge([paint(xf(box(0.9, 0.025, 2.05, 2), { x: 0.45 }), 0xf6eed9, 0.05, r)]), mat);
  pivot.add(page);
  group.add(pivot);
  group.scale.setScalar(3.4);
  return {
    group,
    flip(f) { pivot.rotation.z = -0.26 + f * (Math.PI + 0.52); },
  };
}
