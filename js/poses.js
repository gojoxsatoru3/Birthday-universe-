/* =========================================================
   BIRTHDAY UNIVERSE — js/poses.js   (NEW FILE)
   Poses for Gojo that his file does not contain, made safely.

   What the file does contain (I checked): a real walk cycle ("WalK"), and a
   completely still "Idle". It has NO sitting, flying, waving or cheering clip.

   How a missing pose is made here, without bending him wrongly:
   - Only bones I verified are used (arms: bones 4-6 and 7-9, legs: 25-28 and
     29-32, spine 1-3, head 20-23). If the skeleton is not exactly that shape,
     every pose switches itself off and he simply keeps his normal animation.
   - Each pose says "make this bone point in this direction" (in his own body
     space, where +z is forward and +y is up). The code then works out the
     rotation for that bone, so the result does not depend on how the bones
     were originally rotated in the file.
   - Every pose has a weight from 0 to 1, so poses blend smoothly in and out.

   Bone map (verified from the GLB): 0 hips, 1-2-3 spine, 4-5-6 right arm,
   7-8-9 left arm (+ fingers), 20-21-22-23 neck and head, 25-26-27-28 right leg
   (28 = foot), 29-30-31-32 left leg (32 = foot).
   Every number below can be edited to tune a pose.
   ========================================================= */

import * as THREE from 'three';

const dir = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);

export const POSES = {
  sit: {
    thighA: dir(-0.12, -0.04, 0.99), midA: dir(-0.06, -0.62, 0.78), lowA: dir(-0.02, -1, 0.05),
    thighB: dir(0.12, -0.04, 0.99), midB: dir(0.06, -0.62, 0.78), lowB: dir(0.02, -1, 0.05),
    armUpA: dir(-0.18, -0.93, 0.1), armForeA: dir(-0.08, -0.55, 0.83),
    armUpB: dir(0.18, -0.93, 0.1), armForeB: dir(0.08, -0.55, 0.83),
    lean: 0.12,
  },
  fly: {
    armUpA: dir(-0.35, -0.35, -0.87), armForeA: dir(-0.3, -0.2, -0.93),
    armUpB: dir(0.35, -0.35, -0.87), armForeB: dir(0.3, -0.2, -0.93),
    thighA: dir(-0.12, -0.97, -0.15), thighB: dir(0.12, -0.97, -0.15),
    lowA: dir(-0.02, -1, -0.28), lowB: dir(0.02, -1, -0.28),
  },
  cheer: {
    armUpA: dir(-0.45, 0.88, 0.1), armForeA: dir(-0.2, 0.98, 0.05),
    armUpB: dir(0.45, 0.88, 0.1), armForeB: dir(0.2, 0.98, 0.05),
  },
  wave: { armUp: dir(-0.62, 0.42, 0.28) },
};

export function createPoseRig(model, bones) {
  const b = bones;
  const ok =
    b.length === 33 &&
    b[4].parent === b[3] && b[5].parent === b[4] && b[6].parent === b[5] &&
    b[7].parent === b[3] && b[8].parent === b[7] && b[9].parent === b[8] &&
    b[20].parent === b[3] && b[22].parent === b[21] &&
    b[25].parent === b[0] && b[26].parent === b[25] && b[27].parent === b[26] && b[28].parent === b[27] &&
    b[29].parent === b[0] && b[30].parent === b[29] && b[31].parent === b[30] && b[32].parent === b[31];
  if (!ok) return null;

  const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), cur = new THREE.Vector3(), tgt = new THREE.Vector3();
  const qm = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qd = new THREE.Quaternion();
  const axis = new THREE.Vector3(), tmp = new THREE.Vector3();

  /* point `bone` so that the line to `child` runs along dirModel (body space) */
  function aim(bone, child, dirModel, weight) {
    if (weight <= 0.001) return;
    bone.getWorldPosition(p0);
    child.getWorldPosition(p1);
    cur.subVectors(p1, p0);
    if (cur.lengthSq() < 1e-8) return;
    cur.normalize();
    model.getWorldQuaternion(qm);
    tgt.copy(dirModel).applyQuaternion(qm).normalize();
    qd.setFromUnitVectors(cur, tgt);
    bone.getWorldQuaternion(qa).premultiply(qd);
    bone.parent.getWorldQuaternion(qb).invert().multiply(qa);
    bone.quaternion.slerp(qb, Math.min(weight, 1));
    bone.updateMatrixWorld(true);
  }

  /* turn `bone` by `angle` around an axis given in body space (small additive moves) */
  function spin(bone, axisModel, angle) {
    if (Math.abs(angle) < 1e-5) return;
    model.getWorldQuaternion(qm);
    axis.copy(axisModel).applyQuaternion(qm);
    qd.setFromAxisAngle(axis, angle);
    bone.getWorldQuaternion(qa).premultiply(qd);
    bone.parent.getWorldQuaternion(qb).invert().multiply(qa);
    bone.quaternion.copy(qb);
    bone.updateMatrixWorld(true);
  }

  function legs(P, w) {
    aim(b[25], b[26], P.thighA, w); aim(b[26], b[27], P.midA || P.thighA, w); aim(b[27], b[28], P.lowA, w);
    aim(b[29], b[30], P.thighB, w); aim(b[30], b[31], P.midB || P.thighB, w); aim(b[31], b[32], P.lowB, w);
  }
  function arms(P, w) {
    aim(b[4], b[5], P.armUpA, w); aim(b[5], b[6], P.armForeA, w);
    aim(b[7], b[8], P.armUpB, w); aim(b[8], b[9], P.armForeB, w);
  }

  const wf = new THREE.Vector3();
  return {
    bones: b,
    /* call once per frame AFTER the animation mixer has run.
       s = { time, breath, sit, fly, cheer, wave, look:{target:Vector3, weight} } */
    apply(s) {
      model.updateMatrixWorld(true);
      const t = s.time || 0;
      const breath = s.breath === undefined ? 1 : s.breath;
      /* breathing, a slight sway, and a very small head drift: tiny, on purpose */
      spin(b[2], X, 0.016 * Math.sin(t * 1.7) * breath);
      spin(b[1], Z, 0.012 * Math.sin(t * 0.55) * breath);
      spin(b[22], Y, 0.05 * Math.sin(t * 0.6 + 1) * breath);

      if (s.sit > 0.001) {
        legs(POSES.sit, s.sit);
        arms(POSES.sit, s.sit);
        spin(b[2], X, POSES.sit.lean * s.sit);
      }
      if (s.fly > 0.001) {
        arms(POSES.fly, s.fly);
        legs(POSES.fly, s.fly * 0.8);
        spin(b[22], X, -0.5 * s.fly); // lift the head to look ahead while the body leans forward
      }
      if (s.cheer > 0.001) arms(POSES.cheer, s.cheer);
      if (s.wave > 0.001) {
        aim(b[4], b[5], POSES.wave.armUp, s.wave);
        wf.set(-0.12 + 0.6 * Math.sin(t * 7.5), 0.97, 0.2).normalize();
        aim(b[5], b[6], wf, s.wave);
      }
      if (s.look && s.look.weight > 0.001 && s.look.target) {
        b[22].getWorldPosition(p0);
        tmp.subVectors(s.look.target, p0);
        model.getWorldQuaternion(qm);
        tmp.applyQuaternion(qm.clone().invert());
        const yaw = Math.max(-0.85, Math.min(0.85, Math.atan2(tmp.x, tmp.z)));
        const pit = Math.max(-0.45, Math.min(0.45, Math.atan2(tmp.y, Math.hypot(tmp.x, tmp.z))));
        const w = s.look.weight;
        spin(b[20], Y, yaw * 0.35 * w);
        spin(b[22], Y, yaw * 0.55 * w);
        spin(b[22], X, -pit * 0.7 * w);
      }
    },
    /* world positions used to measure the seated height */
    measure() {
      model.updateMatrixWorld(true);
      const hips = b[0].getWorldPosition(new THREE.Vector3());
      const f1 = b[28].getWorldPosition(new THREE.Vector3());
      const f2 = b[32].getWorldPosition(new THREE.Vector3());
      return { hipsY: hips.y, footY: Math.min(f1.y, f2.y) };
    },
  };
}
