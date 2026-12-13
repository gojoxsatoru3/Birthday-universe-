/* =========================================================
   BIRTHDAY UNIVERSE — js/camera.js
   The cinematic camera journey.

   Think of it as a roller-coaster track through ONE connected universe.
   As you scroll, the camera slides along a smooth curved track:
   it turns, climbs, dips and banks like a flying camera.

   This file also holds the LANDMARKS: the fixed places in the world
   (Gojo's platform, the floating island, the castle, the portal...).
   js/universe.js reads them, so the camera and the world always agree.

   World directions:  x = right/left,  y = up/down,  z = forward (more negative = further away)
   ========================================================= */

import * as THREE from 'three';

export const CHAPTER_COUNT = 9;

/* ---------------------------------------------------------
   LANDMARKS: where the big things are in the world
   --------------------------------------------------------- */
export const LANDMARKS = {
  start:      [0, 6, 60],
  nebula:     [-40, 35, -420],     // giant glowing cloud of colour, far ahead at the start
  gojo:       [46, -8, -172],      // centre of Gojo's cloud platform (top surface height)
  discovery:  [-5, 8, -310],       // the field of floating books, clocks and gifts
  island:     [-20, 0, -560],      // centre of the big floating island (top surface height)
  islandRadius: 62,
  castle:     [-24, 0, -568],      // base of the castle, standing on the island
  waterfall:  [30, -2, -592],      // where the main waterfall leaves the island rim
  playField:  [110, 12, -800],     // stars and crystals to find and collect
  portal:     [-150, 88, -700],    // the portal ring (its face looks toward +x)
  chamber:    [-262, 96, -700],    // the floating gift chamber, beyond the portal
};

/* ---------------------------------------------------------
   THE TRACK: one key every half chapter.
   p     = scroll progress (0 = top of page, 1 = bottom)
   stop  = true for chapter centres: the camera slows down there so you can read
   pos   = where the camera is
   look  = what the camera looks at
   side  = where the subject sits on a wide screen: +1 right, -1 left
           (opposite the text box, so words and scenery never fight)
   roll  = bank angle in degrees (positive = leaning into a right turn)
   --------------------------------------------------------- */
const KEYS = [
  // I   The Universe Awakens: drift forward through stars toward the nebula
  { p: 0.0000, stop: true,  pos: [0, 6, 60],       look: [-25, 20, -240],  side:  1, roll:  0 },
  { p: 0.0625,              pos: [-14, 11, -55],   look: [-30, 28, -330],  side:  0, roll: -3 },
  // II  Gojo's Entrance: a wide right-hand sweep, down into the clouds
  { p: 0.1250, stop: true,  pos: [33, -3, -157],   look: [46, -5, -172],   side: -1, roll:  4 },
  { p: 0.1875,              pos: [20, 6, -215],    look: [-5, 6, -300],    side:  0, roll: -5 },
  // III Floating Discoveries: weave left between floating objects
  { p: 0.2500, stop: true,  pos: [-12, 9, -295],   look: [-2, 6, -350],    side:  1, roll: -6 },
  { p: 0.3125,              pos: [4, 18, -385],    look: [-20, 38, -560],  side:  0, roll:  5 },
  // IV  Structures in the Sky: banking turn, then orbit the island and castle
  { p: 0.3750, stop: true,  pos: [92, 38, -498],   look: [-22, 40, -566],  side: -1, roll:  0 },
  { p: 0.4375,              pos: [118, 20, -595],  look: [24, -20, -575],  side:  0, roll: -6 },
  // V   Memories: dip down beside the waterfall
  { p: 0.5000, stop: true,  pos: [78, -46, -598],  look: [32, -50, -596],  side:  1, roll: -4 },
  { p: 0.5625,              pos: [88, -52, -668],  look: [110, -20, -760], side:  0, roll:  6 },
  // VI  Play: rise into open space of stars and crystals
  { p: 0.6250, stop: true,  pos: [104, 2, -756],   look: [124, 14, -835],  side: -1, roll:  3 },
  { p: 0.6875,              pos: [78, 44, -815],   look: [10, 60, -720],   side:  0, roll: -8 },
  // VII Wishes: climb past the castle's north side, looking up at the towers
  { p: 0.7500, stop: true,  pos: [-4, 26, -664],   look: [-24, 52, -574],  side:  1, roll: -4 },
  { p: 0.8125,              pos: [-62, 50, -668],  look: [-150, 88, -700], side:  0, roll:  5 },
  // VIII The Gift Chamber: fly straight through the portal ring
  { p: 0.8750, stop: true,  pos: [-118, 80, -692], look: [-150, 88, -702], side: -1, roll:  0 },
  { p: 0.9375,              pos: [-188, 90, -702], look: [-250, 96, -700], side:  0, roll:  0 },
  // IX  The Grand Finale: pull back and up from the energy burst
  { p: 1.0000, stop: true,  pos: [-214, 122, -664], look: [-262, 96, -700], side: 0, roll: -5 },
];

const D2R = Math.PI / 180;
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
const WORLD_UP = new THREE.Vector3(0, 1, 0);

/* Smooth curves through all the keys */
const posCurve = new THREE.CatmullRomCurve3(
  KEYS.map((k) => new THREE.Vector3(k.pos[0], k.pos[1], k.pos[2])),
  false,
  'centripetal'
);
const lookCurve = new THREE.CatmullRomCurve3(
  KEYS.map((k) => new THREE.Vector3(k.look[0], k.look[1], k.look[2])),
  false,
  'centripetal'
);
const SIDE_VALUES = KEYS.map((k) => k.side);
const ROLL_VALUES = KEYS.map((k) => k.roll);

/* Smooth curve for single numbers (side and roll) */
function spline1D(values, u) {
  const n = values.length;
  const i = Math.min(Math.floor(u), n - 2);
  const t = u - i;
  const p0 = values[Math.max(i - 1, 0)];
  const p1 = values[i];
  const p2 = values[i + 1];
  const p3 = values[Math.min(i + 2, n - 1)];
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t)
  );
}

/* Turns scroll progress into a place along the track.
   The camera slows down gently when it arrives at a chapter centre. */
function keyU(progress) {
  const p = clamp(progress, 0, 1);
  let i = 0;
  while (i < KEYS.length - 2 && p > KEYS[i + 1].p) i++;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const s = (p - a.p) / (b.p - a.p);
  const va = a.stop ? 0.3 : 1; // speed when leaving this key
  const vb = b.stop ? 0.3 : 1; // speed when arriving at the next key
  const s2 = s * s;
  const s3 = s2 * s;
  const f = (s3 - 2 * s2 + s) * va + (-2 * s3 + 3 * s2) + (s3 - s2) * vb;
  return i + f;
}

/* Public helper: where is the camera track at this progress?
   (Gojo, particles and other files can use this to follow the journey.) */
export function journeyAt(progress, out) {
  const target = out || { pos: new THREE.Vector3(), look: new THREE.Vector3(), side: 0, roll: 0 };
  const u = keyU(progress);
  const t = clamp(u / (KEYS.length - 1), 0, 1);
  posCurve.getPoint(t, target.pos);
  lookCurve.getPoint(t, target.look);
  target.side = spline1D(SIDE_VALUES, u);
  target.roll = spline1D(ROLL_VALUES, u);
  return target;
}

export function journeyLength() {
  return posCurve.getLength();
}

/* ---------------------------------------------------------
   THE CAMERA RIG: moves the real camera each frame
   --------------------------------------------------------- */
export function createCameraRig(camera, quality) {
  const q = quality || {};
  const motion = q.reduceMotion ? 0 : 1;
  const bankScale = q.reduceMotion ? 0.3 : 1;

  const sample = { pos: new THREE.Vector3(), look: new THREE.Vector3(), side: 0, roll: 0 };
  const fwd = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up2 = new THREE.Vector3();
  const lookAtPoint = new THREE.Vector3();

  return {
    update(progress, time, delta, pointer) {
      journeyAt(progress, sample);

      fwd.subVectors(sample.look, sample.pos);
      const dist = fwd.length() || 1;
      fwd.divideScalar(dist);
      right.crossVectors(fwd, WORLD_UP).normalize();
      up2.crossVectors(right, fwd);

      /* Framing: on wide screens, push the scenery to the side opposite the text.
         On tall phone screens, push it up, because the text sits at the bottom. */
      const wide = clamp((camera.aspect - 0.9) / 0.5, 0, 1);
      lookAtPoint.copy(sample.look);
      lookAtPoint.addScaledVector(right, -sample.side * 0.17 * dist * wide);
      lookAtPoint.addScaledVector(up2, -0.15 * dist * (1 - wide));

      /* Small living movement: slow sway plus a little follow-your-finger parallax */
      const px = pointer ? pointer.x : 0;
      const py = pointer ? pointer.y : 0;
      const swayX = Math.sin(time * 0.35) * 0.35 + px * 1.4;
      const swayY = Math.sin(time * 0.5 + 1.3) * 0.25 - py * 0.9;

      camera.position.copy(sample.pos);
      camera.position.addScaledVector(right, swayX * motion);
      camera.position.addScaledVector(up2, swayY * motion);

      camera.lookAt(lookAtPoint);
      camera.rotateZ(-sample.roll * D2R * bankScale);
    },
  };
}
