/* =========================================================
   BIRTHDAY UNIVERSE — js/castle.js
   The big fantasy castle on the floating island.

   It is built from real architecture pieces: a curtain wall with battlements,
   a gatehouse, round towers with cone roofs, a great hall with a stained-glass
   rose window, a tall keep with turrets and a golden spire, barracks, a
   fountain and banners. Hundreds of pieces are glued into just a few meshes
   so tablets can draw it quickly.

   Local directions: +z = the front gate, +x = right, y = up. The castle's
   ground level is y = 0.
   ========================================================= */

import * as THREE from 'three';
import { TAU, rng, xf, box, cyl, cone, paint, merge, archGeometry, scaleUV } from './geo.js';

export function createCastle(o) {
  const rand = rng(o.seed || 7);
  const stone = [], roof = [], gold = [], glass = [], cloth = [];
  const halos = [];
  const C_STONE = new THREE.Color(0xd8d0c2);
  const C_DARK = new THREE.Color(0x8a8478);
  const C_BASE = new THREE.Color(0xa59e90);
  const WARM = new THREE.Color();
  const ROOFS = [0x3f6fa8, 0x9a2f45, 0x5b4aa0];
  const GOLD = 0xe6b85c;

  const S = (g, v = 0.18, c = C_STONE) => { stone.push(paint(g, c, v, rand)); };
  const G = (g, c = GOLD) => { gold.push(paint(g, c, 0.1, rand)); };
  const R = (g, i) => { roof.push(paint(g, ROOFS[i % 3], 0.2, rand)); };

  /* ---------- windows (glowing arches with a dark stone frame) ---------- */
  function win(x, y, z, ry, w = 1.1, h = 2.4, glow = 0.35) {
    const nx = Math.sin(ry), nz = Math.cos(ry);
    S(xf(archGeometry(w + 0.7, h + 0.5), { x: x + nx * 0.02, y: y - 0.2, z: z + nz * 0.02, ry }), 0.05, C_DARK);
    const b = 0.7 + rand() * 0.6;
    glass.push(paint(xf(archGeometry(w, h), { x: x + nx * 0.07, y, z: z + nz * 0.07, ry }), WARM.setRGB(1.0 * b, 0.68 * b, 0.32 * b), 0, rand));
    if (rand() < glow && halos.length < 150) {
      halos.push({ x: x + nx * 0.6, y: y + h * 0.5, z: z + nz * 0.6, size: 2.2 + rand() * 1.4, color: 0xffb25e });
    }
  }

  /* a grid of windows on a flat face. ry = direction the face looks toward */
  function facade(cx, cz, ry, ys, us, w, h) {
    const tx = Math.cos(ry), tz = -Math.sin(ry);
    for (const y of ys) for (const u of us) win(cx + tx * u, y, cz + tz * u, ry, w, h, 0.3);
  }

  /* ---------- battlements and walls ---------- */
  function merlons(x1, z1, x2, z2, y, t) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const n = Math.max(2, Math.floor(len / 3.2));
    const ry = -Math.atan2(z2 - z1, x2 - x1);
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n;
      S(xf(box(1.7, 1.5, t * 0.8, 4), { x: x1 + (x2 - x1) * f, y, z: z1 + (z2 - z1) * f, ry }), 0.2);
    }
  }

  function wall(x1, z1, x2, z2, h, t) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const ry = -Math.atan2(z2 - z1, x2 - x1);
    const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
    S(xf(box(len, h, t, 6), { x: mx, y: h / 2, z: mz, ry }), 0.2);
    S(xf(box(len, 1.0, t + 0.7, 6), { x: mx, y: h - 0.5, z: mz, ry }), 0.1, C_BASE);
    merlons(x1, z1, x2, z2, h + 0.75, t);
  }

  function gable(width, rise, length, x, y, z, ry, colorIndex) {
    const s = new THREE.Shape();
    const ov = 0.7;
    s.moveTo(-width / 2 - ov, 0); s.lineTo(width / 2 + ov, 0); s.lineTo(0, rise); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: length + ov * 2, bevelEnabled: false });
    scaleUV(g, 1 / 5, 1 / 5);
    xf(g, { z: -(length / 2 + ov) });
    xf(g, { x, y, z, ry });
    R(g, colorIndex);
  }

  /* ---------- round tower with cone roof ---------- */
  function tower(x, z, r, h, roofH, colorIndex, withWindows = true) {
    S(xf(cyl(r * 1.22, r * 1.3, 2.6, 16, 6), { x, y: 1.3, z }), 0.1, C_BASE);
    S(xf(cyl(r, r * 1.04, h, 16, 6), { x, y: h / 2, z }));
    S(xf(cyl(r * 1.07, r * 1.07, 0.5, 16, 6), { x, y: h * 0.33, z }), 0.1, C_BASE);
    S(xf(cyl(r * 1.07, r * 1.07, 0.5, 16, 6), { x, y: h * 0.66, z }), 0.1, C_BASE);
    S(xf(cyl(r * 1.3, r * 1.05, 1.8, 16, 6), { x, y: h + 0.1, z }), 0.12, C_BASE);
    S(xf(cyl(r * 1.3, r * 1.3, 0.6, 16, 6), { x, y: h + 1.2, z }), 0.1, C_BASE);
    R(xf(cone(r * 1.5, roofH, 16, 5), { x, y: h + 1.5 + roofH / 2, z }), colorIndex);
    G(xf(new THREE.SphereGeometry(0.5, 8, 6), { x, y: h + 1.5 + roofH + 0.2, z }));
    G(xf(cone(0.2, 2.6, 6, 2), { x, y: h + 1.5 + roofH + 1.6, z }));
    if (withWindows) {
      const rows = h > 30 ? [0.3, 0.5, 0.7, 0.88] : [0.35, 0.65, 0.86];
      rows.forEach((f, ri) => {
        const y = h * f;
        if (y > h - 3) return;
        const rr = r * (1.04 - 0.04 * (y / h)) + 0.05;
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * TAU + ri * 0.7 + x;
          win(x + Math.cos(a) * rr, y, z + Math.sin(a) * rr, Math.PI / 2 - a, 1.0, 2.2, 0.3);
        }
      });
    }
  }

  /* =====================  GROUND  ===================== */
  S(xf(box(70, 3.0, 62, 8), { y: -1.0, z: 4 }), 0.1, C_BASE);                // base terrace (sunk into the ground)
  S(xf(box(58, 0.5, 50, 8), { y: 0.5, z: 4 }), 0.12, C_BASE);                // courtyard floor
  S(xf(box(6.4, 0.3, 20, 6), { y: 0.45, z: 43 }), 0.1, C_BASE);              // road from the gate

  /* =====================  CURTAIN WALL  ===================== */
  const WX = 30, ZF = 30, ZB = -22, WH = 11, WT = 2.6;
  wall(-WX, ZB, WX, ZB, WH, WT);
  wall(-WX, ZB, -WX, ZF, WH, WT);
  wall(WX, ZB, WX, ZF, WH, WT);
  wall(-WX, ZF, -12.6, ZF, WH, WT);
  wall(12.6, ZF, WX, ZF, WH, WT);

  /* gatehouse: two towers, a block over the gate, a dark arched opening */
  tower(-8.2, ZF, 4.4, 23, 11, 1, false);
  tower(8.2, ZF, 4.4, 23, 11, 1, false);
  S(xf(box(7.8, 6, 5.4, 6), { y: 12, z: ZF }));
  merlons(-3.9, ZF + 2.4, 3.9, ZF + 2.4, 15.75, 2.4);
  S(xf(archGeometry(8.2, 9.4), { y: 0.4, z: ZF + 2.78 }), 0.05, C_BASE);
  glass.push(paint(xf(archGeometry(6.6, 8.6), { y: 0.45, z: ZF + 2.82 }), WARM.setRGB(0.03, 0.02, 0.02), 0, rand));
  glass.push(paint(xf(archGeometry(5.4, 7.0), { y: 0.5, z: ZF + 2.4 }), WARM.setRGB(0.75, 0.42, 0.18), 0, rand));
  for (const gx of [-5.6, 5.6]) {
    glass.push(paint(xf(box(0.55, 0.9, 0.55, 2), { x: gx, y: 6.6, z: ZF + 3.2 }), WARM.setRGB(1.6, 0.8, 0.3), 0, rand));
    halos.push({ x: gx, y: 6.8, z: ZF + 3.4, size: 5, color: 0xff8a3a });
  }
  facade(-8.2, ZF + 4.45, 0, [16.5], [0], 1.0, 2.4);
  facade(8.2, ZF + 4.45, 0, [16.5], [0], 1.0, 2.4);

  /* corner towers */
  tower(-WX, ZF, 5.5, 27, 12, 0);
  tower(WX, ZF, 5.5, 27, 12, 0);
  tower(-WX, ZB, 6.0, 35, 15, 1);
  tower(WX, ZB, 6.0, 33, 14, 2);

  /* =====================  GREAT HALL  ===================== */
  const HW = 11, HL = 22, HH = 15, HZ = -1;
  S(xf(box(HW * 2, HH, HL, 6), { y: HH / 2, z: HZ }));
  S(xf(box(HW * 2 + 1, 1.2, HL + 1, 6), { y: 1.2, z: HZ }), 0.1, C_BASE);
  gable(HW * 2, 9, HL, 0, HH, HZ, 0, 0);
  for (const zz of [-8, -2.5, 3, 8.5]) {
    S(xf(box(1.8, HH - 1.5, 2.2, 5), { x: -HW - 0.9, y: (HH - 1.5) / 2, z: zz }), 0.15);
    S(xf(box(1.8, HH - 1.5, 2.2, 5), { x: HW + 0.9, y: (HH - 1.5) / 2, z: zz }), 0.15);
  }
  for (const zz of [-5.2, 0.3, 5.8]) {
    win(HW + 0.02, 5.2, zz, Math.PI / 2, 1.8, 6.2, 0.6);
    win(-HW - 0.02, 5.2, zz, -Math.PI / 2, 1.8, 6.2, 0.6);
  }
  /* front of the hall: door, steps, rose window */
  const FZ = HZ + HL / 2;
  S(xf(archGeometry(5.6, 8.6), { y: 1.0, z: FZ + 0.03 }), 0.05, C_BASE);
  glass.push(paint(xf(archGeometry(4.4, 7.4), { y: 1.1, z: FZ + 0.08 }), WARM.setRGB(0.04, 0.025, 0.02), 0, rand));
  facade(0, FZ, 0, [5.8], [-8, 8], 1.4, 4.2);
  for (let i = 0; i < 5; i++) S(xf(box(9 - i * 0.9, 0.4, 1.3, 4), { y: 0.7 + i * 0.4, z: FZ + 2.2 + (4 - i) * 1.25 }), 0.1, C_BASE);
  S(xf(new THREE.TorusGeometry(3.6, 0.35, 8, 28), { y: HH + 3.7, z: FZ + 1.25 }), 0.1, C_BASE);

  /* =====================  KEEP  ===================== */
  const KZ = -16, KW = 16, KH = 42;
  S(xf(box(KW + 2.4, 3, KW + 2.4, 6), { y: 1.5, z: KZ }), 0.1, C_BASE);
  S(xf(box(KW, KH, KW, 6), { y: KH / 2, z: KZ }));
  for (const yy of [14, 28]) S(xf(box(KW + 0.9, 0.7, KW + 0.9, 6), { y: yy, z: KZ }), 0.1, C_BASE);
  S(xf(box(KW + 2.2, 1.4, KW + 2.2, 6), { y: KH + 0.2, z: KZ }), 0.1, C_BASE);
  const kh = KW / 2 + 1.1;
  merlons(-kh, KZ - kh, kh, KZ - kh, KH + 1.65, 2.2);
  merlons(-kh, KZ + kh, kh, KZ + kh, KH + 1.65, 2.2);
  merlons(-kh, KZ - kh, -kh, KZ + kh, KH + 1.65, 2.2);
  merlons(kh, KZ - kh, kh, KZ + kh, KH + 1.65, 2.2);
  for (const [fx, fz, ry] of [[0, KZ + KW / 2, 0], [0, KZ - KW / 2, Math.PI], [KW / 2, KZ, Math.PI / 2], [-KW / 2, KZ, -Math.PI / 2]]) {
    facade(fx, fz, ry, [8, 20, 34], [-4, 0, 4], 1.2, 3.0);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const tx = sx * (KW / 2 + 0.2), tz = KZ + sz * (KW / 2 + 0.2);
    S(xf(cyl(2.5, 2.7, 18, 12, 6), { x: tx, y: KH - 5 + 9, z: tz }));
    S(xf(cyl(3.2, 2.5, 1.6, 12, 6), { x: tx, y: KH + 4, z: tz }), 0.1, C_BASE);
    R(xf(cone(3.4, 9, 12, 5), { x: tx, y: KH + 4.8 + 4.5, z: tz }), sx > 0 ? 1 : 0);
    G(xf(cone(0.2, 2.4, 6, 2), { x: tx, y: KH + 14.8 + 1.2, z: tz }));
  }
  /* central golden spire */
  S(xf(cyl(5.6, 6.2, 14, 8, 6), { y: KH + 1 + 7, z: KZ }));
  for (let a = 0; a < 4; a++) {
    const ang = (a / 4) * TAU + Math.PI / 4;
    win(Math.cos(ang) * 6.0, KH + 8, KZ + Math.sin(ang) * 6.0, Math.PI / 2 - ang, 1.2, 3.2, 0.6);
  }
  G(xf(cyl(6.3, 6.3, 0.6, 8, 6), { y: KH + 8.2, z: KZ }));
  G(xf(cyl(6.3, 6.3, 0.6, 8, 6), { y: KH + 15, z: KZ }));
  R(xf(cone(7.2, 28, 8, 6), { y: KH + 15.3 + 14, z: KZ }), 0);
  G(xf(new THREE.SphereGeometry(0.9, 10, 8), { y: KH + 43.6, z: KZ }));
  G(xf(cyl(0.12, 0.16, 8, 6, 2), { y: KH + 48, z: KZ }));
  halos.push({ x: 0, y: KH + 43.6, z: KZ, size: 9, color: 0xffd98a });

  /* =====================  TOWER CLUSTER AROUND THE KEEP  ===================== */
  tower(-15, -6, 4.0, 36, 16, 0);
  tower(16, -4, 3.6, 32, 14, 1);
  tower(-21, -15, 3.3, 30, 13, 2);
  tower(21, -16, 3.5, 38, 16, 0);
  tower(-9, -28, 3.2, 26, 12, 1, false);
  tower(10, -27, 3.0, 24, 11, 0, false);

  /* =====================  COURTYARD BUILDINGS  ===================== */
  S(xf(box(7, 6.5, 26, 6), { x: -24, y: 3.25, z: 6 }));
  gable(7, 4, 26, -24, 6.5, 6, 0, 1);
  facade(-20.5, 6, Math.PI / 2, [3.6], [-9, -4.5, 0, 4.5, 9], 1.0, 2.0);
  S(xf(box(7, 5.5, 22, 6), { x: 24, y: 2.75, z: 8 }));
  gable(7, 3.6, 22, 24, 5.5, 8, 0, 2);
  facade(20.5, 8, -Math.PI / 2, [3.2], [-7, -2.5, 2.5, 7], 1.0, 2.0);
  /* fountain */
  S(xf(cyl(2.8, 3.0, 1.3, 20, 4), { y: 1.1, z: 18 }), 0.1, C_BASE);
  glass.push(paint(xf(new THREE.CircleGeometry(2.4, 20), { y: 1.78, z: 18, rx: -Math.PI / 2 }), WARM.setRGB(0.25, 0.75, 1.3), 0, rand));
  S(xf(cyl(0.45, 0.6, 3.6, 8, 4), { y: 2.8, z: 18 }), 0.1);
  halos.push({ x: 0, y: 2.6, z: 18, size: 5, color: 0x59c3ff });

  /* =====================  BANNERS  ===================== */
  function banner(x, y, z, ry, blue) {
    const g = new THREE.PlaneGeometry(2.4, 7, 1, 8);
    const pos = g.getAttribute('position');
    const col = new Float32Array(pos.count * 3);
    const base = new THREE.Color(blue ? 0x1f56c9 : 0xc9253f);
    const trim = new THREE.Color(GOLD);
    for (let i = 0; i < pos.count; i++) {
      const yy = pos.getY(i);
      pos.setZ(i, Math.sin(yy * 0.9) * 0.18);
      const c = Math.abs(yy) > 3.1 || Math.abs(pos.getX(i)) > 1.0 ? trim : base;
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    xf(g, { x, y, z, ry });
    cloth.push(g);
  }
  banner(-8.2, 13, ZF + 4.7, 0, true);
  banner(8.2, 13, ZF + 4.7, 0, false);
  banner(-6.5, 9.5, FZ + 1.4, 0, false);
  banner(6.5, 9.5, FZ + 1.4, 0, true);

  /* =====================  BUILD THE MESHES  ===================== */
  const group = new THREE.Group();
  const add = (list, mat) => {
    const geo = merge(list);
    if (geo) group.add(new THREE.Mesh(geo, mat));
  };
  add(stone, o.mats.stone);
  add(roof, o.mats.roof);
  add(gold, o.mats.gold);
  add(glass, o.mats.glass);
  add(cloth, o.mats.cloth);

  /* stained-glass rose window */
  const rose = new THREE.Mesh(
    new THREE.CircleGeometry(3.3, 40),
    new THREE.MeshBasicMaterial({ map: o.roseTexture, toneMapped: false })
  );
  rose.position.set(0, HH + 3.7, FZ + 1.3);
  group.add(rose);
  halos.push({ x: 0, y: HH + 3.7, z: FZ + 2.2, size: 8, color: 0x6aa8ff });

  /* flag on the golden spire (waves in the wind) */
  const flagGeo = new THREE.PlaneGeometry(4, 2.2, 8, 1);
  xf(flagGeo, { x: 2 });
  const flagBase = Float32Array.from(flagGeo.getAttribute('position').array);
  const flag = new THREE.Mesh(
    flagGeo,
    new THREE.MeshStandardMaterial({ color: 0xd8283f, side: THREE.DoubleSide, roughness: 0.7 })
  );
  flag.position.set(0, KH + 50.5, KZ);
  group.add(flag);

  const lights = [
    { pos: [0, 10, 12], color: 0xffb26b, intensity: 260, distance: 80 },
    { pos: [0, 12, 40], color: 0xffa050, intensity: 160, distance: 50 },
    { pos: [0, 40, -16], color: 0x7fb2ff, intensity: 220, distance: 70 },
  ];

  const update = (time) => {
    const p = flagGeo.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const x = flagBase[i * 3];
      p.setZ(i, Math.sin(x * 1.5 + time * 4) * 0.35 * (x / 4));
    }
    p.needsUpdate = true;
    flag.rotation.y = Math.sin(time * 0.6) * 0.25;
  };

  return { group, halos, lights, update };
}
