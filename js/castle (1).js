/* =========================================================
   BIRTHDAY UNIVERSE — js/castle.js   (REPLACES the old file)
   THE ETERNAL SKY CITADEL — a dark Gothic fortress.

   What is in it:
   - a curtain wall with corbelled battlements and buttress towers
   - a gatehouse with a pointed arch and iron portcullis
   - a great hall like a cathedral: steep roof, rose window, a pointed
     door, and four pairs of flying buttresses topped with pinnacles
   - a massive keep with corner turrets and a tall crown spire
   - east and west wings with dormers and chimneys
   - six towers of different kinds (round, eight-sided, square, needle)
   - arched skybridges, a terrace with a balustrade, a grand staircase,
     a fountain, braziers, banners
   - pointed Gothic windows with sills and tracery. Most are dark glass;
     only a few are lit (cool blue, a few warm).

   Hundreds of pieces are merged into a few meshes so tablets draw it
   quickly. Local directions: +z = front gate, y = up, ground at y = 0.
   ========================================================= */

import * as THREE from 'three';
import { TAU, rng, xf, box, cyl, cone, paint, merge, scaleUV } from './geo.js';
import { bakeShade } from './materials.js';

export function createCastle(o) {
  const rand = rng(o.seed || 7);
  const stone = [], roof = [], gold = [], glassLit = [], glassDark = [], cloth = [];
  const halos = [];

  const C = {
    wall: new THREE.Color(0x6f7587), wall2: new THREE.Color(0x5f6577), trim: new THREE.Color(0x9ba0b0),
    base: new THREE.Color(0x4d5265), dark: new THREE.Color(0x2c303d),
    iron: new THREE.Color(0x23262f), gold: new THREE.Color(0xd9b25f),
  };
  const ROOF = [0x2b3650, 0x34425f, 0x24334a, 0x2f5f63, 0x5c1c2a];
  const T = new THREE.Color();

  const S = (g, c = C.wall, v = 0.2) => { stone.push(paint(g, c, v, rand)); };
  const TR = (g, v = 0.15) => { stone.push(paint(g, C.trim, v, rand)); };
  const R = (g, i) => { roof.push(paint(g, ROOF[i % ROOF.length], 0.22, rand)); };
  const G = (g, c = C.gold) => { gold.push(paint(g, c, 0.08, rand)); };

  /* place a shape given in a local frame (lx right, lz outward) around an anchor */
  const L = (geo, ox, oz, ry, lx, ly, lz, extra = {}) => {
    const s = Math.sin(ry), c = Math.cos(ry);
    return xf(geo, { x: ox + lx * c + lz * s, y: ly, z: oz - lx * s + lz * c, ry: ry + (extra.ry || 0), rx: extra.rx, rz: extra.rz, sx: extra.sx, sy: extra.sy, sz: extra.sz });
  };

  /* ---------- pointed (ogive) arch outline ---------- */
  function ogive(w, h) {
    const s = new THREE.Shape();
    const sp = h * 0.62;
    s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, sp);
    s.quadraticCurveTo(w / 2, sp + (h - sp) * 0.75, 0, h);
    s.quadraticCurveTo(-w / 2, sp + (h - sp) * 0.75, -w / 2, sp);
    s.lineTo(-w / 2, 0);
    return scaleUV(new THREE.ShapeGeometry(s, 8), 1 / 6, 1 / 6);
  }

  /* ---------- a Gothic window: surround, pane, mullion, transom, tracery, sill ----------
     (x,y,z) = bottom centre on the wall surface; ry = direction the wall faces */
  let windowCount = 0;
  function win(x, y, z, ry, w = 1.2, h = 3.0, forceState) {
    const nx = Math.sin(ry), nz = Math.cos(ry);
    const tx = Math.cos(ry), tz = -Math.sin(ry);
    const at = (d, lx = 0, ly = 0) => ({ x: x + nx * d + tx * lx, y: y + ly, z: z + nz * d + tz * lx });
    let p = at(0.02);
    TR(xf(ogive(w + 0.9, h + 0.55), { x: p.x, y: p.y - 0.12, z: p.z, ry }), 0.12);
    const r = forceState === undefined ? rand() : forceState;
    const state = r < 0.2 ? 1 : r < 0.26 ? 2 : 0;
    p = at(0.07);
    if (state === 0) {
      glassDark.push(paint(xf(ogive(w, h), { x: p.x, y: p.y, z: p.z, ry }), T.setRGB(0.025, 0.035, 0.07), 0, rand));
    } else {
      const b = 0.8 + rand() * 0.5;
      const col = state === 1 ? T.setRGB(0.25 * b, 0.62 * b, 1.25 * b) : T.setRGB(1.1 * b, 0.62 * b, 0.28 * b);
      glassLit.push(paint(xf(ogive(w, h), { x: p.x, y: p.y, z: p.z, ry }), col, 0, rand));
      if (rand() < 0.55 && halos.length < 90) {
        const hp = at(0.7, 0, h * 0.5);
        halos.push({ x: hp.x, y: hp.y, z: hp.z, size: 2.0 + rand() * 1.2, color: state === 1 ? 0x5aa8ff : 0xffa860 });
      }
    }
    p = at(0.1, 0, h * 0.4);
    stone.push(paint(xf(new THREE.BoxGeometry(0.09, h * 0.8, 0.06), { x: p.x, y: p.y, z: p.z, ry }), C.dark, 0, rand));
    p = at(0.1, 0, h * 0.42);
    stone.push(paint(xf(new THREE.BoxGeometry(w, 0.08, 0.06), { x: p.x, y: p.y, z: p.z, ry }), C.dark, 0, rand));
    p = at(0.1, 0, h * 0.8);
    stone.push(paint(xf(new THREE.CircleGeometry(w * 0.16, 8), { x: p.x, y: p.y, z: p.z, ry }), C.dark, 0, rand));
    p = at(0.2, 0, -0.1);
    TR(xf(box(w + 1.2, 0.22, 0.55, 3), { x: p.x, y: p.y, z: p.z, ry }), 0.1);
    windowCount++;
  }

  /* windows in a grid on a flat face: centre (cx,cz) facing ry */
  function facade(cx, cz, ry, ys, us, w, h) {
    const tx = Math.cos(ry), tz = -Math.sin(ry);
    for (const y of ys) for (const u of us) win(cx + tx * u, y, cz + tz * u, ry, w, h);
  }

  /* ---------- small building pieces ---------- */
  function pinnacle(x, y, z, s = 1) {
    TR(xf(box(0.9 * s, 1.5 * s, 0.9 * s, 3), { x, y: y + 0.75 * s, z }));
    TR(xf(cone(0.78 * s, 2.6 * s, 4, 3), { x, y: y + 1.5 * s + 1.3 * s, z, ry: Math.PI / 4 }));
  }

  function merlons(x1, z1, x2, z2, y, t, step = 3.2) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const n = Math.max(2, Math.floor(len / step));
    const ry = -Math.atan2(z2 - z1, x2 - x1);
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n;
      S(xf(box(1.7, 1.5, t * 0.78, 4), { x: x1 + (x2 - x1) * f, y, z: z1 + (z2 - z1) * f, ry }), C.wall, 0.2);
    }
  }

  /* a wall with a corbel table under the battlements; outward = +z of its local frame */
  function wall(x1, z1, x2, z2, h, t, withCorbels = true) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const ry = -Math.atan2(z2 - z1, x2 - x1);
    const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
    S(xf(box(len, h, t, 6), { x: mx, y: h / 2, z: mz, ry }), C.wall, 0.22);
    S(xf(box(len, 1.8, t + 0.9, 6), { x: mx, y: 0.9, z: mz, ry }), C.base, 0.15);          // sloped-looking plinth
    TR(xf(box(len, 0.8, t + 0.7, 6), { x: mx, y: h - 0.4, z: mz, ry }), 0.12);
    merlons(x1, z1, x2, z2, h + 0.75, t);
    if (withCorbels) {
      const n = Math.floor(len / 1.9);
      for (let i = 0; i < n; i++) {
        const f = (i + 0.5) / n;
        for (const side of [-1, 1]) {
          const nz = side * (t / 2 + 0.25);
          const px = x1 + (x2 - x1) * f + Math.sin(-ry) * 0 + (-Math.sin(ry) * nz) * -1;
          const pz = z1 + (z2 - z1) * f + Math.cos(ry) * nz;
          TR(xf(box(0.7, 0.8, 0.8, 2), { x: px, y: h - 1.3, z: pz, ry }), 0.1);
        }
      }
    }
  }

  function gable(width, rise, length, x, y, z, ry, colorIndex) {
    const s = new THREE.Shape();
    const ov = 0.8;
    s.moveTo(-width / 2 - ov, 0); s.lineTo(width / 2 + ov, 0); s.lineTo(0, rise); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: length + ov * 2, bevelEnabled: false });
    scaleUV(g, 1 / 5, 1 / 5);
    xf(g, { z: -(length / 2 + ov) });
    xf(g, { x, y, z, ry });
    R(g, colorIndex);
    /* iron ridge crest */
    for (let i = 0; i < Math.floor(length / 2.4); i++) {
      const lz = -length / 2 + 1.2 + i * 2.4;
      const sn = Math.sin(ry), cs = Math.cos(ry);
      G(xf(cone(0.28, 0.9, 4, 2), { x: x + lz * sn, y: y + rise + 0.4, z: z + lz * cs, ry: Math.PI / 4 }), C.iron);
    }
  }

  /* ---------- towers ---------- */
  function ring(x, y, z, r, h, seg, c = C.trim) {
    stone.push(paint(xf(cyl(r, r, h, seg, 6), { x, y, z }), c, 0.12, rand));
  }

  function machicolations(x, z, r, y, seg) {
    const n = seg;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      TR(xf(box(0.85, 0.9, 0.9, 2), { x: x + Math.sin(a) * (r * 1.12), y, z: z + Math.cos(a) * (r * 1.12), ry: a }), 0.1);
    }
  }

  function windowsAround(x, z, r, seg, ys, perRow, w, h, h0 = 0.0) {
    ys.forEach((yy, ri) => {
      for (let k = 0; k < perRow; k++) {
        const a = ((k + (ri % 2) * 0.5) / perRow) * TAU + h0;
        const rr = r * Math.cos(Math.PI / seg) + 0.04;
        win(x + Math.sin(a) * rr, yy, z + Math.cos(a) * rr, a, w, h);
      }
    });
  }

  /* round tower with machicolations and a cone roof */
  function roundTower(x, z, r, h, roofH, ci, opt = {}) {
    S(xf(cyl(r * 1.25, r * 1.34, 3, 18, 6), { x, y: 1.5, z }), C.base, 0.12);
    S(xf(cyl(r, r * 1.05, h, 18, 6), { x, y: h / 2, z }), C.wall, 0.2);
    ring(x, h * 0.34, z, r * 1.06, 0.5, 18);
    ring(x, h * 0.67, z, r * 1.06, 0.5, 18);
    S(xf(cyl(r * 1.32, r * 1.04, 1.8, 18, 6), { x, y: h + 0.1, z }), C.wall2, 0.12);
    machicolations(x, z, r * 1.08, h + 0.2, 18);
    S(xf(cyl(r * 1.3, r * 1.3, 0.7, 18, 6), { x, y: h + 1.25, z }), C.wall2, 0.1);
    if (roofH > 0) {
      R(xf(cone(r * 1.5, roofH, 18, 5), { x, y: h + 1.6 + roofH / 2, z }), ci);
      G(xf(new THREE.SphereGeometry(0.5, 8, 6), { x, y: h + 1.6 + roofH + 0.1, z }));
      G(xf(cone(0.18, 2.8, 6, 2), { x, y: h + 1.6 + roofH + 1.5, z }));
    } else {
      const n = Math.floor((TAU * r * 1.1) / 3);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        S(xf(box(1.5, 1.5, 1.1, 3), { x: x + Math.sin(a) * r * 1.2, y: h + 2.0, z: z + Math.cos(a) * r * 1.2, ry: a }), C.wall, 0.2);
      }
    }
    if (opt.windows !== false) {
      const rows = h > 32 ? [0.26, 0.45, 0.64, 0.82] : [0.3, 0.55, 0.8];
      windowsAround(x, z, r, 18, rows.map((f) => h * f).filter((yy) => yy < h - 4), 3, 1.0, 2.6, x * 0.3);
    }
  }

  /* eight-sided tower with a tall spire */
  function octTower(x, z, r, h, roofH, ci) {
    S(xf(cyl(r * 1.2, r * 1.3, 3, 8, 6), { x, y: 1.5, z }), C.base, 0.12);
    S(xf(cyl(r, r * 1.04, h, 8, 6), { x, y: h / 2, z }), C.wall, 0.2);
    ring(x, h * 0.5, z, r * 1.07, 0.55, 8);
    S(xf(cyl(r * 1.25, r * 1.05, 1.6, 8, 6), { x, y: h + 0.1, z }), C.wall2, 0.12);
    R(xf(cone(r * 1.35, roofH, 8, 5), { x, y: h + 0.9 + roofH / 2, z }), ci);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      pinnacle(x + Math.sin(a) * r * 1.0, h + 0.8, z + Math.cos(a) * r * 1.0, 0.55);
    }
    G(xf(cone(0.16, 3.2, 6, 2), { x, y: h + 0.9 + roofH + 1.6, z }));
    windowsAround(x, z, r, 8, [h * 0.3, h * 0.55, h * 0.78].filter((yy) => yy < h - 3), 4, 0.95, 2.4, Math.PI / 8);
  }

  /* square tower with a pyramid roof and corner pinnacles */
  function squareTower(x, z, w, h, roofH, ci) {
    S(xf(box(w + 1.6, 3, w + 1.6, 6), { x, y: 1.5, z }), C.base, 0.12);
    S(xf(box(w, h, w, 6), { x, y: h / 2, z }), C.wall, 0.2);
    TR(xf(box(w + 0.8, 0.6, w + 0.8, 6), { x, y: h * 0.45, z }));
    TR(xf(box(w + 1.6, 1.1, w + 1.6, 6), { x, y: h + 0.1, z }));
    R(xf(cone(w * 0.82, roofH, 4, 5), { x, y: h + 0.7 + roofH / 2, z, ry: Math.PI / 4 }), ci);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) pinnacle(x + sx * (w / 2 + 0.3), h + 0.5, z + sz * (w / 2 + 0.3), 0.7);
    G(xf(cone(0.16, 3.2, 6, 2), { x, y: h + 0.7 + roofH + 1.6, z }));
    for (const [ry, fx, fz] of [[0, 0, w / 2], [Math.PI, 0, -w / 2], [Math.PI / 2, w / 2, 0], [-Math.PI / 2, -w / 2, 0]]) {
      facade(x + fx, z + fz, ry, [h * 0.3, h * 0.6].filter((yy) => yy < h - 3), [-w * 0.22, w * 0.22], 0.95, 2.4);
    }
  }

  /* arched stone skybridge between two points */
  function bridge(x1, z1, x2, z2, y, width = 2.6) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const ry = -Math.atan2(z2 - z1, x2 - x1);
    const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
    S(xf(box(len, 1.2, width, 5), { x: mx, y, z: mz, ry }), C.wall, 0.15);
    TR(xf(box(len, 0.4, width + 0.5, 5), { x: mx, y: y + 0.8, z: mz, ry }));
    for (const sd of [-1, 1]) {
      const sn = Math.sin(ry), cs = Math.cos(ry);
      S(xf(box(len, 1.1, 0.5, 5), { x: mx + (sd * (width / 2 - 0.25)) * sn, y: y + 1.5, z: mz + (sd * (width / 2 - 0.25)) * cs, ry }), C.wall2, 0.15);
    }
    const arch = new THREE.TorusGeometry(len / 2 - 0.2, 0.7, 6, 14, Math.PI);
    xf(arch, { sy: 0.4 });
    S(xf(arch, { x: mx, y: y - 0.6 - 0.4 * (len / 2 - 0.2) + 0.2, z: mz, ry }), C.wall2, 0.15);
    const lamp = { x: mx, y: y + 2.4, z: mz };
    glassLit.push(paint(xf(new THREE.SphereGeometry(0.28, 8, 6), lamp), T.setRGB(0.4, 0.8, 1.6), 0, rand));
    halos.push({ x: lamp.x, y: lamp.y, z: lamp.z, size: 2.4, color: 0x5aa8ff });
  }

  /* =====================  GROUND AND TERRACES  ===================== */
  S(xf(box(80, 4, 72, 8), { y: -1.5, z: 4 }), C.base, 0.1);                       // sunk base slab
  S(xf(box(66, 0.6, 58, 8), { y: 0.5, z: 4 }), C.wall2, 0.12);                    // courtyard floor
  S(xf(box(7, 0.35, 24, 6), { y: 0.45, z: 46 }), C.wall2, 0.12);                  // road from the gate
  /* terrace in front of the hall with a balustrade and a grand stair */
  S(xf(box(34, 2.6, 9, 6), { y: 1.8, z: 17.5 }), C.wall, 0.15);
  TR(xf(box(35, 0.5, 10, 6), { y: 3.35, z: 17.5 }));
  for (let i = 0; i < 6; i++) S(xf(box(11 - i * 0.2, 0.55, 1.5, 4), { y: 0.8 + i * 0.5, z: 23.2 + (5 - i) * 1.4 }), C.wall2, 0.1);
  for (let i = 0; i < 24; i++) {
    const px = -16 + i * (32 / 23);
    if (Math.abs(px) < 6.2) continue;
    TR(xf(new THREE.CylinderGeometry(0.28, 0.34, 1.5, 8), { x: px, y: 4.4, z: 21.7 }), 0.1);
  }
  TR(xf(box(10.2, 0.4, 0.7, 4), { x: -11.1, y: 5.3, z: 21.7 }));
  TR(xf(box(10.2, 0.4, 0.7, 4), { x: 11.1, y: 5.3, z: 21.7 }));

  /* =====================  CURTAIN WALL  ===================== */
  const WX = 32, ZF = 32, ZB = -24, WH = 12, WT = 3.2;
  wall(-WX, ZB, WX, ZB, WH, WT);
  wall(-WX, ZB, -WX, ZF, WH, WT);
  wall(WX, ZB, WX, ZF, WH, WT);
  wall(-WX, ZF, -13, ZF, WH, WT);
  wall(13, ZF, WX, ZF, WH, WT);
  /* small buttress towers along the walls */
  for (const zz of [-12, 4, 20]) { roundTower(-WX, zz, 2.6, WH + 6, 6, 0, { windows: false }); roundTower(WX, zz, 2.6, WH + 6, 6, 2, { windows: false }); }
  for (const xx of [-16, 0, 16]) roundTower(xx, ZB, 2.6, WH + 7, 7, 1, { windows: false });
  roundTower(-WX, ZF, 6, 28, 14, 0);
  roundTower(WX, ZF, 6, 28, 14, 0);
  roundTower(-WX, ZB, 6.6, 36, 17, 4);
  roundTower(WX, ZB, 6.6, 34, 16, 1);

  /* =====================  GATEHOUSE  ===================== */
  octTower(-9, ZF, 5.2, 27, 14, 0);
  octTower(9, ZF, 5.2, 27, 14, 0);
  S(xf(box(13, 8, 6.4, 6), { y: 14, z: ZF }), C.wall, 0.18);
  merlons(-6.5, ZF + 2.7, 6.5, ZF + 2.7, 18.75, 2.6);
  TR(xf(box(14, 0.9, 7.2, 6), { y: 18.2, z: ZF }));
  TR(xf(ogive(9.4, 11.4), { y: 0.45, z: ZF + 3.22 }), 0.1);
  TR(xf(ogive(8.4, 10.6), { y: 0.5, z: ZF + 3.26 }), 0.1);
  glassDark.push(paint(xf(ogive(7.2, 9.6), { y: 0.55, z: ZF + 3.3 }), T.setRGB(0.01, 0.012, 0.02), 0, rand));
  for (let i = 0; i < 12; i++) G(xf(box(0.18, 8.4, 0.18, 1), { x: -3.3 + i * 0.6, y: 5.4, z: ZF + 3.0 }), C.iron);
  for (const yy of [2.2, 5.4, 8.0]) G(xf(box(7.2, 0.2, 0.2, 1), { y: yy, z: ZF + 3.0 }), C.iron);
  win(-4.5, 14.5, ZF + 3.26, 0, 1.2, 3.2, 0.9);
  win(4.5, 14.5, ZF + 3.26, 0, 1.2, 3.2, 0.9);

  /* =====================  GREAT HALL (cathedral)  ===================== */
  const HW = 12, HL = 26, HH = 17, HZ = -2, RISE = 11;
  const FZ = HZ + HL / 2;
  S(xf(box(HW * 2, HH, HL, 6), { y: HH / 2, z: HZ }), C.wall, 0.2);
  S(xf(box(HW * 2 + 1.8, 2.2, HL + 1.8, 6), { y: 1.1, z: HZ }), C.base, 0.12);
  TR(xf(box(HW * 2 + 0.8, 0.7, HL + 0.8, 6), { y: HH - 0.35, z: HZ }));
  TR(xf(box(HW * 2 + 0.7, 0.5, HL + 0.7, 6), { y: 8.5, z: HZ }));
  gable(HW * 2, RISE, HL, 0, HH, HZ, 0, 0);
  /* flèche (little spire) on the roof ridge */
  S(xf(cyl(1.0, 1.4, 4, 8, 4), { y: HH + RISE + 1.2, z: HZ }), C.wall2);
  R(xf(cone(1.5, 11, 8, 4), { y: HH + RISE + 3.2 + 5.5, z: HZ }), 3);
  G(xf(cone(0.14, 2.8, 6, 2), { y: HH + RISE + 14.4 + 1.4, z: HZ }));
  /* flying buttresses */
  const wy = HH - 1.5, BR = 4.6;
  for (const zz of [-12, -5.5, 1, 7.5]) {
    for (const side of [-1, 1]) {
      const px = side * (HW + BR);
      S(xf(box(2.2, wy - BR + 1.2, 2.8, 4), { x: px, y: (wy - BR + 1.2) / 2, z: zz }), C.wall, 0.2);
      S(xf(box(1.8, 1.2, 2.4, 4), { x: side * (HW + 1.1), y: wy - 3.2, z: zz }), C.wall, 0.2);
      pinnacle(px, wy - BR + 1.2, zz, 1.1);
      const arch = new THREE.TorusGeometry(BR, 0.55, 6, 12, Math.PI / 2);
      xf(arch, { rz: side > 0 ? Math.PI : -Math.PI / 2 });
      S(xf(arch, { x: px, y: wy, z: zz }), C.wall2, 0.15);
    }
  }
  /* tall windows along the hall and its front */
  for (const zz of [-8.2, -2.2, 3.8, 9.5]) {
    win(HW + 0.02, 5.5, zz, Math.PI / 2, 1.7, 7.6);
    win(-HW - 0.02, 5.5, zz, -Math.PI / 2, 1.7, 7.6);
  }
  /* front: pointed door, rose window with tracery, side windows */
  TR(xf(ogive(7.0, 10.6), { y: 3.35, z: FZ + 0.04 }), 0.1);
  TR(xf(ogive(6.0, 9.8), { y: 3.4, z: FZ + 0.08 }), 0.1);
  glassDark.push(paint(xf(ogive(5.0, 8.8), { y: 3.45, z: FZ + 0.12 }), T.setRGB(0.02, 0.015, 0.012), 0, rand));
  for (let i = 0; i < 5; i++) G(xf(box(0.5, 8.0, 0.14, 1), { x: -1.6 + i * 0.8, y: 8.0, z: FZ + 0.16 }), C.iron);
  facade(0, FZ, 0, [8.2], [-8.4, 8.4], 1.5, 5.4);
  S(xf(new THREE.TorusGeometry(3.7, 0.38, 8, 30), { y: HH + 4.0, z: FZ + 0.9 }), C.trim);
  /* keep wall bays between flying buttress piers */

  /* =====================  THE KEEP  ===================== */
  const KZ = -17, KW = 20, KH = 56;
  S(xf(box(KW + 3, 3.4, KW + 3, 6), { y: 1.7, z: KZ }), C.base, 0.12);
  S(xf(box(KW, KH, KW, 6), { y: KH / 2, z: KZ }), C.wall, 0.22);
  for (const yy of [14, 28, 42]) TR(xf(box(KW + 1.0, 0.8, KW + 1.0, 6), { y: yy, z: KZ }));
  TR(xf(box(KW + 3.4, 1.8, KW + 3.4, 6), { y: KH + 0.4, z: KZ }));
  const kh = KW / 2 + 1.7;
  for (const [x1, z1, x2, z2] of [[-kh, KZ - kh, kh, KZ - kh], [-kh, KZ + kh, kh, KZ + kh], [-kh, KZ - kh, -kh, KZ + kh], [kh, KZ - kh, kh, KZ + kh]]) merlons(x1, z1, x2, z2, KH + 2.15, 2.4);
  for (const [ry, fx, fz] of [[0, 0, KW / 2], [Math.PI, 0, -KW / 2], [Math.PI / 2, KW / 2, 0], [-Math.PI / 2, -KW / 2, 0]]) {
    facade(fx, KZ + fz, ry, [7, 18, 32, 46].map((v, i) => v + (i === 1 ? 1 : 0)), [-5.5, 0, 5.5], 1.3, 3.8);
  }
  /* corner turrets rising above the keep */
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const tx = sx * (KW / 2 + 0.2), tz = KZ + sz * (KW / 2 + 0.2);
    S(xf(cyl(3.0, 3.3, 24, 10, 6), { x: tx, y: KH - 8 + 12, z: tz }), C.wall, 0.2);
    ring(tx, KH + 2, tz, 3.4, 0.7, 10);
    R(xf(cone(4.0, 13, 10, 5), { x: tx, y: KH + 4 + 6.5 + 1.5, z: tz }), sx > 0 ? 4 : 0);
    G(xf(cone(0.2, 3.2, 6, 2), { x: tx, y: KH + 4 + 13 + 2.2, z: tz }));
    windowsAround(tx, tz, 3.0, 10, [KH + 5.5], 2, 0.9, 2.4, sx * 0.8);
  }
  /* crown: octagonal drum + tall spire + blue crystal */
  S(xf(cyl(6.2, 7.0, 16, 8, 6), { y: KH + 1.8 + 8, z: KZ }), C.wall, 0.2);
  TR(xf(cyl(7.4, 7.4, 0.9, 8, 6), { y: KH + 10, z: KZ }));
  TR(xf(cyl(7.4, 7.4, 0.9, 8, 6), { y: KH + 18, z: KZ }));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 8;
    const rr = 6.5 * Math.cos(Math.PI / 8) + 0.04;
    win(Math.sin(a) * rr, KH + 12.5, KZ + Math.cos(a) * rr, a, 1.3, 3.6, 0.1);
  }
  R(xf(cone(8.0, 34, 8, 6), { y: KH + 19 + 17, z: KZ }), 0);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    pinnacle(Math.sin(a) * 7.4, KH + 17.9, KZ + Math.cos(a) * 7.4, 0.8);
  }
  G(xf(cyl(0.12, 0.2, 9, 6, 2), { y: KH + 53 + 4.5, z: KZ }));
  const crystal = new THREE.OctahedronGeometry(1.5, 0);
  xf(crystal, { y: KH + 53 + 8.2, z: KZ, sy: 1.8 });
  glassLit.push(paint(crystal, T.setRGB(0.4, 0.85, 1.7), 0, rand));
  halos.push({ x: 0, y: KH + 61.2, z: KZ, size: 12, color: 0x5aa8ff });

  /* =====================  WINGS, DORMERS, CHIMNEYS  ===================== */
  function wing(side) {
    const wx = side * 20.5;
    S(xf(box(10, 13, 28, 6), { x: wx, y: 6.5, z: 8 }), C.wall, 0.2);
    TR(xf(box(10.8, 0.6, 28.8, 6), { x: wx, y: 12.7, z: 8 }));
    gable(10, 6.5, 28, wx, 13, 8, 0, side > 0 ? 2 : 1);
    const inner = side * (wx / Math.abs(wx)) > 0 ? 1 : 1;
    facade(wx + side * 5, 8, side * Math.PI / 2, [4.5, 9], [-10, -5, 0, 5, 10], 1.1, 3.0);
    facade(wx - side * 5, 8, -side * Math.PI / 2, [4.5, 9], [-8, -2.5, 3, 8.5], 1.1, 3.0);
    for (const zz of [-3, 3.5, 10, 16.5]) {
      const dx = wx + side * 2.4;
      S(xf(box(2.6, 3.2, 2.6, 3), { x: dx, y: 14.8, z: zz }), C.wall2, 0.15);
      R(xf(cone(2.2, 2.4, 4, 3), { x: dx, y: 18.0, z: zz, ry: Math.PI / 4 }), 3);
      win(dx + side * 1.32, 13.6, zz, side * Math.PI / 2, 0.9, 2.1);
    }
    for (const zz of [-1, 13]) S(xf(box(1.4, 4, 1.4, 3), { x: wx - side * 1.5, y: 19.2, z: zz }), C.wall2, 0.2);
  }
  wing(-1);
  wing(1);
  /* covered passages joining the wings to the hall */
  S(xf(box(4, 6.5, 8, 6), { x: -15, y: 5, z: -9 }), C.wall, 0.2);
  S(xf(box(4, 6.5, 8, 6), { x: 15, y: 5, z: -9 }), C.wall, 0.2);

  /* =====================  TOWER CLUSTER AND SKYBRIDGES  ===================== */
  roundTower(-21, -13, 4.4, 46, 19, 0);
  roundTower(21, -13, 4.4, 42, 18, 4);
  octTower(-26, 7, 3.8, 36, 18, 3);
  octTower(26, 7, 3.8, 38, 20, 0);
  squareTower(-10, -27, 6.4, 38, 14, 1);
  squareTower(11, -27, 6.4, 34, 13, 2);
  roundTower(-27, -20, 3.2, 31, 14, 2);
  roundTower(27, -20, 3.2, 29, 13, 1);
  bridge(-16.6, -13, -10.2, -13, 30);
  bridge(16.6, -13, 10.2, -13, 28);
  bridge(-24.5, 1.6, -22, -9.2, 24, 2.2);
  bridge(24.5, 1.6, 22, -9.2, 26, 2.2);

  /* =====================  COURTYARD DETAILS  ===================== */
  S(xf(cyl(3.0, 3.2, 1.4, 20, 4), { y: 1.2, z: 8 }), C.wall2, 0.1);
  glassLit.push(paint(xf(new THREE.CircleGeometry(2.5, 20), { y: 1.9, z: 8, rx: -Math.PI / 2 }), T.setRGB(0.18, 0.5, 1.0), 0, rand));
  S(xf(cyl(0.5, 0.7, 3.8, 8, 4), { y: 2.9, z: 8 }), C.wall2, 0.1);
  halos.push({ x: 0, y: 2.8, z: 8, size: 4.5, color: 0x59a8ff });
  for (const bx of [-12, 12]) {
    G(xf(cyl(0.7, 0.35, 1.6, 8, 2), { x: bx, y: 1.6, z: 27 }), C.iron);
    glassLit.push(paint(xf(new THREE.SphereGeometry(0.55, 8, 6), { x: bx, y: 2.8, z: 27 }), T.setRGB(0.35, 0.75, 1.6), 0, rand));
    halos.push({ x: bx, y: 2.9, z: 27, size: 3.2, color: 0x5aa8ff });
  }
  for (const gx of [-5.4, 5.4]) {
    glassLit.push(paint(xf(new THREE.SphereGeometry(0.42, 8, 6), { x: gx, y: 8.2, z: ZF + 3.5 }), T.setRGB(1.5, 0.75, 0.3), 0, rand));
    halos.push({ x: gx, y: 8.4, z: ZF + 3.7, size: 3.4, color: 0xff9a48 });
  }

  /* =====================  BANNERS  ===================== */
  function banner(x, y, z, ry, blue, len = 8) {
    const g = new THREE.PlaneGeometry(2.4, len, 1, 10);
    const pos = g.getAttribute('position');
    const col = new Float32Array(pos.count * 3);
    const base = new THREE.Color(blue ? 0x1a3f8f : 0x7a1b2c);
    const trim = new THREE.Color(0xc9a24a);
    for (let i = 0; i < pos.count; i++) {
      const yy = pos.getY(i);
      pos.setZ(i, Math.sin(yy * 0.8) * 0.2);
      const c = Math.abs(yy) > len / 2 - 0.5 || Math.abs(pos.getX(i)) > 1.0 ? trim : base;
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    xf(g, { x, y, z, ry });
    cloth.push(g);
  }
  banner(-9, 16, ZF + 5.9, 0, false);
  banner(9, 16, ZF + 5.9, 0, false);
  banner(-7.5, 12, FZ + 1.1, 0, true, 9);
  banner(7.5, 12, FZ + 1.1, 0, true, 9);
  banner(0, 40, KZ + KW / 2 + 0.2, 0, true, 14);

  /* =====================  BUILD THE MESHES  ===================== */
  const group = new THREE.Group();
  const add = (list, mat, shade, cast = true) => {
    const geo = merge(list);
    if (!geo) return null;
    if (shade) bakeShade(geo, shade);
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };
  add(stone, o.mats.stone, { base: 0, height: 16, lowDark: 0.55, grime: 0.3 });
  add(roof, o.mats.roof, { base: 8, height: 30, lowDark: 0.7, grime: 0.18 });
  add(gold, o.mats.gold, null);
  add(glassDark, o.mats.glassDark, null, false);
  add(glassLit, o.mats.glass, null, false);
  add(cloth, o.mats.cloth, null, false);

  /* stained-glass rose window above the great door */
  const rose = new THREE.Mesh(
    new THREE.CircleGeometry(3.3, 40),
    new THREE.MeshBasicMaterial({ map: o.roseTexture, toneMapped: false, color: 0xb0b0b0 })
  );
  rose.position.set(0, HH + 4.0, FZ + 1.0);
  group.add(rose);
  halos.push({ x: 0, y: HH + 4.0, z: FZ + 2.0, size: 6, color: 0x6aa8ff });

  /* flag on the keep spire */
  const flagGeo = new THREE.PlaneGeometry(4.4, 2.4, 8, 1);
  xf(flagGeo, { x: 2.2 });
  const flagBase = Float32Array.from(flagGeo.getAttribute('position').array);
  const flag = new THREE.Mesh(flagGeo, new THREE.MeshStandardMaterial({ color: 0x8c1d30, side: THREE.DoubleSide, roughness: 0.75 }));
  flag.position.set(0, KH + 53 + 6.5, KZ);
  group.add(flag);

  const update = (time) => {
    const p = flagGeo.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const x = flagBase[i * 3];
      p.setZ(i, Math.sin(x * 1.4 + time * 4) * 0.4 * (x / 4.4));
    }
    p.needsUpdate = true;
    flag.rotation.y = Math.sin(time * 0.6) * 0.25;
  };

  return { group, halos, update, windowCount, lights: [] };
}
