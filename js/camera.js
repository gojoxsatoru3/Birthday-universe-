/* =========================================================
   BIRTHDAY UNIVERSE — js/camera.js   (REPLACES the old file)
   The cinematic camera journey.

   WHY THIS WAS CHANGED: the old route stayed 100 to 130 units away from the
   castle. From that far away, a window is only 5 to 10 pixels wide, so all the
   extra architectural detail was invisible. The new route flies much closer
   to every landmark (about 45 to 80 units from the castle gate, 25 to 40 units
   from the waterfall and Gojo's seat), so the detail can actually be seen.

   The visitor can still steer: controls.js adds a limited offset on top of
   this route, and pushOutside() below keeps the camera out of the castle,
   islands and chamber.

   World directions: x = right/left, y = up/down, z = forward (more negative = further)
   ========================================================= */

import * as THREE from 'three';

export const CHAPTER_COUNT = 9;

/* ---------------------------------------------------------
   LANDMARKS: where the big things are in the world
   --------------------------------------------------------- */
export const LANDMARKS = {
  start:      [0, 6, 60],
  nebula:     [-40, 35, -420],
  gojo:       [46, -8, -172],      // Gojo's platform (top surface)
  discovery:  [-5, 8, -310],       // field of floating books, clocks and gifts
  island:     [-20, 0, -560],      // big island centre (top surface)
  islandRadius: 62,
  castle:     [-24, 0, -568],      // base of the castle
  castleYaw:  1.03,                // the gate faces this way (radians)
  waterfall:  [30, -2, -592],      // main waterfall leaves the island rim here
  ledge:      [44, -44, -588],     // small rock ledge beside the waterfall (Gojo sits here)
  playField:  [110, 12, -800],
  portal:     [-150, 88, -700],
  chamber:    [-262, 96, -700],
};

/* ---------------------------------------------------------
   THE TRACK: one key every half chapter.
   p     = scroll progress (0 = top of page, 1 = bottom)
   stop  = chapter centre: the camera slows down so you can read
   side  = where the subject sits on a wide screen (+1 right, -1 left)
   roll  = bank angle in degrees (positive = leaning into a right turn)
   free  = how much the visitor may steer here (1 = a lot, 0.5 = a little)
   --------------------------------------------------------- */
const KEYS = [
  // I   The Universe Awakens
  { p: 0.0000, stop: true,  pos: [0, 6, 60],        look: [-25, 20, -240],  side:  1, roll:  0, free: 1.0 },
  { p: 0.0625,              pos: [-14, 11, -55],    look: [-30, 28, -330],  side:  0, roll: -3, free: 1.0 },
  // II  Gojo's Entrance
  { p: 0.1250, stop: true,  pos: [33, -3, -157],    look: [46, -5, -172],   side: -1, roll:  4, free: 0.7 },
  { p: 0.1875,              pos: [20, 6, -215],     look: [-5, 6, -300],    side:  0, roll: -5, free: 1.0 },
  // III Floating Discoveries
  { p: 0.2500, stop: true,  pos: [-12, 9, -295],    look: [-2, 6, -350],    side:  1, roll: -6, free: 0.8 },
  { p: 0.3125,              pos: [6, 22, -395],     look: [-24, 35, -570],  side:  0, roll:  5, free: 1.0 },
  // IV  Structures in the Sky: up close in front of the gate, then around the castle
  { p: 0.3750, stop: true,  pos: [31, 17, -537],    look: [6, 14, -549],    side: -1, roll:  0, free: 0.5 },
  { p: 0.4375,              pos: [57, 28, -611],    look: [38, -20, -596],  side:  0, roll: -6, free: 0.6 },
  // V   Memories: beside the waterfall, facing Gojo's rock seat
  { p: 0.5000, stop: true,  pos: [55, -40, -603],   look: [40, -42, -590],  side:  1, roll: -4, free: 0.6 },
  { p: 0.5625,              pos: [90, -50, -668],   look: [110, -20, -760], side:  0, roll:  6, free: 1.0 },
  // VI  Play
  { p: 0.6250, stop: true,  pos: [104, 2, -756],    look: [124, 14, -835],  side: -1, roll:  3, free: 0.9 },
  { p: 0.6875,              pos: [78, 44, -815],    look: [10, 60, -720],   side:  0, roll: -8, free: 1.0 },
  // VII Wishes: past the castle's dark north side
  { p: 0.7500, stop: true,  pos: [-82, 32, -606],   look: [-24, 52, -585],  side:  1, roll: -4, free: 0.5 },
  { p: 0.8125,              pos: [-106, 54, -646],  look: [-150, 88, -700], side:  0, roll:  5, free: 0.8 },
  // VIII The Gift Chamber: through the portal ring
  { p: 0.8750, stop: true,  pos: [-118, 80, -692],  look: [-150, 88, -702], side: -1, roll:  0, free: 0.6 },
  { p: 0.9375,              pos: [-190, 90, -698],  look: [-250, 96, -700], side:  0, roll:  0, free: 0.7 },
  // IX  The Grand Finale
  { p: 1.0000, stop: true,  pos: [-250, 107, -690], look: [-262, 93, -700], side:  0, roll: -5, free: 0.7 },
];

const D2R = Math.PI / 180;
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
const WORLD_UP = new THREE.Vector3(0, 1, 0);

const posCurve = new THREE.CatmullRomCurve3(KEYS.map((k) => new THREE.Vector3(k.pos[0], k.pos[1], k.pos[2])), false, 'centripetal');
const lookCurve = new THREE.CatmullRomCurve3(KEYS.map((k) => new THREE.Vector3(k.look[0], k.look[1], k.look[2])), false, 'centripetal');
const SIDE_VALUES = KEYS.map((k) => k.side);
const ROLL_VALUES = KEYS.map((k) => k.roll);
const FREE_VALUES = KEYS.map((k) => k.free);

function spline1D(values, u) {
  const n = values.length;
  const i = Math.min(Math.floor(u), n - 2);
  const t = u - i;
  const p0 = values[Math.max(i - 1, 0)], p1 = values[i], p2 = values[i + 1], p3 = values[Math.min(i + 2, n - 1)];
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
}

function keyU(progress) {
  const p = clamp(progress, 0, 1);
  let i = 0;
  while (i < KEYS.length - 2 && p > KEYS[i + 1].p) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const s = (p - a.p) / (b.p - a.p);
  const va = a.stop ? 0.3 : 1, vb = b.stop ? 0.3 : 1;
  const s2 = s * s, s3 = s2 * s;
  return i + (s3 - 2 * s2 + s) * va + (-2 * s3 + 3 * s2) + (s3 - s2) * vb;
}

/* where is the camera track at this scroll progress? */
export function journeyAt(progress, out) {
  const target = out || { pos: new THREE.Vector3(), look: new THREE.Vector3(), side: 0, roll: 0, free: 1 };
  const u = keyU(progress);
  const t = clamp(u / (KEYS.length - 1), 0, 1);
  posCurve.getPoint(t, target.pos);
  lookCurve.getPoint(t, target.look);
  target.side = spline1D(SIDE_VALUES, u);
  target.roll = spline1D(ROLL_VALUES, u);
  target.free = clamp(spline1D(FREE_VALUES, u), 0.3, 1);
  return target;
}

export function journeyLength() { return posCurve.getLength(); }

/* ---------------------------------------------------------
   Keep the camera out of solid things (castle, islands, chamber)
   --------------------------------------------------------- */
const L = LANDMARKS;
const VOLUMES = [
  { kind: 'cyl', x: L.castle[0], z: L.castle[2], r: 54, y0: 0, y1: 110 },                       // castle and towers
  { kind: 'cone', x: L.island[0], z: L.island[2], r: L.islandRadius * 1.16 + 8, top: 3, depth: 80 }, // big island body
  { kind: 'cone', x: L.gojo[0], z: L.gojo[2], r: 16 * 1.16 + 5, top: L.gojo[1] - 0.5, depth: 22 },    // Gojo's platform
  { kind: 'cyl', x: L.ledge[0], z: L.ledge[2], r: 11, y0: L.ledge[1] - 20, y1: L.ledge[1] + 1 },  // rock ledge
  { kind: 'cone', x: L.chamber[0], z: L.chamber[2], r: 38 * 1.16 + 6, top: 80, depth: 38 },       // chamber island body
];
/* the chamber temple: ten columns in a ring (radius 30). The camera may fly between them. */
for (let i = 0; i < 10; i++) {
  const a = (i / 10) * Math.PI * 2;
  VOLUMES.push({ kind: 'cyl', x: L.chamber[0] + Math.cos(a) * 30, z: L.chamber[2] + Math.sin(a) * 30, r: 3.2, y0: 79, y1: 104 });
}

function pushOutside(p) {
  for (const v of VOLUMES) {
    let r, inY;
    if (v.kind === 'cyl') { r = v.r; inY = p.y >= v.y0 && p.y <= v.y1; }
    else {
      const t = (v.top - p.y) / v.depth;
      inY = t >= 0 && t <= 1;
      r = inY ? v.r * Math.pow(1 - t, 0.55) : 0;
    }
    if (!inY) continue;
    const dx = p.x - v.x, dz = p.z - v.z;
    const d = Math.hypot(dx, dz);
    if (d < r) {
      const k = d < 0.001 ? 0 : r / d;
      if (k === 0) { p.x = v.x + r; } else { p.x = v.x + dx * k; p.z = v.z + dz * k; }
    }
  }
  return p;
}

/* ---------------------------------------------------------
   THE CAMERA RIG: moves the real camera each frame
   controls = optional visitor controls (see controls.js)
   --------------------------------------------------------- */
export function createCameraRig(camera, quality, controls) {
  const q = quality || {};
  const motion = q.reduceMotion ? 0 : 1;
  const bankScale = q.reduceMotion ? 0.3 : 1;

  const sample = { pos: new THREE.Vector3(), look: new THREE.Vector3(), side: 0, roll: 0, free: 1 };
  const fwd = new THREE.Vector3(), right = new THREE.Vector3(), up2 = new THREE.Vector3();
  const lookAtPoint = new THREE.Vector3();
  const offset = new THREE.Vector3(), axis = new THREE.Vector3(), focusPos = new THREE.Vector3();

  return {
    sample,
    update(progress, time, delta, pointer) {
      journeyAt(progress, sample);

      fwd.subVectors(sample.look, sample.pos);
      const dist = fwd.length() || 1;
      fwd.divideScalar(dist);
      right.crossVectors(fwd, WORLD_UP).normalize();
      up2.crossVectors(right, fwd);

      /* framing: scenery opposite the text on wide screens, higher on tall phones */
      const wide = clamp((camera.aspect - 0.9) / 0.5, 0, 1);
      lookAtPoint.copy(sample.look);
      lookAtPoint.addScaledVector(right, -sample.side * 0.17 * dist * wide);
      lookAtPoint.addScaledVector(up2, -0.15 * dist * (1 - wide));

      /* gentle living movement */
      const px = pointer ? pointer.x : 0;
      const py = pointer ? pointer.y : 0;
      const swayX = Math.sin(time * 0.35) * 0.35 + px * 1.4;
      const swayY = Math.sin(time * 0.5 + 1.3) * 0.25 - py * 0.9;
      camera.position.copy(sample.pos);
      camera.position.addScaledVector(right, swayX * motion);
      camera.position.addScaledVector(up2, swayY * motion);

      /* visitor steering: orbit a little around what the camera looks at */
      if (controls) {
        controls.update(delta, !!q.reduceMotion);
        if (controls.focusValue > 0.002 && controls.focusSource) {
          controls.focusSource(focusPos);
          lookAtPoint.lerp(focusPos, controls.focusValue * 0.9);
        }
        const c = controls.value;
        const free = sample.free;
        if (Math.abs(c.yaw) + Math.abs(c.pitch) + Math.abs(c.zoom) > 0.0005) {
          offset.subVectors(camera.position, lookAtPoint);
          const len = offset.length() || 1;
          offset.applyAxisAngle(WORLD_UP, c.yaw * 0.95 * free);
          axis.crossVectors(WORLD_UP, offset).normalize();
          offset.applyAxisAngle(axis, c.pitch * 0.45 * free);
          offset.setLength(len * (1 + c.zoom * 0.38 * Math.max(free, 0.6)));
          camera.position.copy(lookAtPoint).add(offset);
        }
      }
      pushOutside(camera.position);

      camera.lookAt(lookAtPoint);
      camera.rotateZ(-sample.roll * D2R * bankScale);
    },
  };
}
