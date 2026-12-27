/* =========================================================
   BIRTHDAY UNIVERSE — js/poses.js   (REPLACES the v5 file, Phase 1)
   The small movements added on top of Gojo's real animation clips.

   WHY THIS FILE WAS CUT DOWN
   I measured how Gojo's skin reacts to bone rotations (real skin weights from
   his file, simulated before any code was written):
   - The neck looked broken because the old head turn rotated bone 20, the base
     of the neck. Bone 20 shares skin with the chest, so turning it tore the
     neck mesh (edges stretched up to 3x and squashed to 0.24x).
     The head is skinned to bone 23, and bone 22 has no skin of its own, so
     rotating bone 22 moves the whole head rigidly with no tearing
     (0 bad edges at 34 degrees of turn and 20 degrees of tilt).
   - Big arm and leg poses (sitting, flying, cheering, a full wave) tore the
     shoulders and hips. This skeleton has no collar, twist or pelvis bones to
     spread a big bend. They were removed.

   WHAT IS LEFT (all measured as safe):
   - breathing: a very small chest rise, a tiny sway and head drift
   - head turns and nods: bone 22 only, limited to +-34 degrees sideways and
     +-20 degrees up or down. Bones 20 and 21 are NEVER rotated.
   - one small arm gesture: the right arm lifts 18 degrees away from the body,
     the forearm 14 degrees out and 6 forward. It is subtle on purpose; it is a
     friendly lift of the arm, not a wave. A few armpit edges squash to about
     0.66x at most (4 of about 5,900 in that arm), so please check it by eye.

   Bone map (verified from the GLB): 0 hips, 1-2-3 spine, 4-5-6 right arm,
   7-8-9 left arm (+ fingers), 20-21 neck, 22 head base (no skin), 23 head,
   24 top of head, 25-28 right leg, 29-32 left leg.
   The limits below are named constants so they can be tuned.
   ========================================================= */

import * as THREE from 'three';

export const LIMITS = {
  headYaw: 0.6,        // radians, about 34 degrees each way
  headPitch: 0.35,     // radians, about 20 degrees up or down
  gestureUpperOut: 18, // degrees the right upper arm moves away from the body
  gestureForeOut: 14,  // degrees the right forearm moves outward
  gestureForeFwd: 6,   // degrees the right forearm moves forward
};

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const OUT = new THREE.Vector3(-1, 0, 0); // away from the body for the right arm (body space)
const FWD = new THREE.Vector3(0, 0, 1);

export function createPoseRig(model, bones) {
  const b = bones;
  const ok =
    b.length === 33 &&
    b[4].parent === b[3] && b[5].parent === b[4] && b[6].parent === b[5] &&
    b[20].parent === b[3] && b[21].parent === b[20] && b[22].parent === b[21] && b[23].parent === b[22] &&
    b[1].parent === b[0] && b[2].parent === b[1] && b[3].parent === b[2];
  if (!ok) return null;

  const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), cur = new THREE.Vector3(), tgt = new THREE.Vector3(), tmp = new THREE.Vector3();
  const qm = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qd = new THREE.Quaternion(), qi = new THREE.Quaternion();
  const axis = new THREE.Vector3();

  /* Safety rule: the neck-base bones are never rotated. */
  const forbidden = (bone) => bone === b[20] || bone === b[21];

  /* turn a bone about an axis given in body space (small additive moves) */
  function spin(bone, axisModel, angle) {
    if (forbidden(bone) || Math.abs(angle) < 1e-5) return;
    model.getWorldQuaternion(qm);
    axis.copy(axisModel).applyQuaternion(qm);
    qd.setFromAxisAngle(axis, angle);
    bone.getWorldQuaternion(qa).premultiply(qd);
    bone.parent.getWorldQuaternion(qb).invert().multiply(qa);
    bone.quaternion.copy(qb);
    bone.updateMatrixWorld(true);
  }

  /* bend the line bone -> child by `degrees` toward a body-space direction,
     starting from wherever the animation currently has it */
  function tilt(bone, child, towardModel, degrees) {
    if (forbidden(bone) || Math.abs(degrees) < 0.01) return;
    bone.getWorldPosition(p0);
    child.getWorldPosition(p1);
    cur.subVectors(p1, p0);
    if (cur.lengthSq() < 1e-8) return;
    cur.normalize();
    model.getWorldQuaternion(qm);
    tgt.copy(towardModel).applyQuaternion(qm).normalize();
    const r = (degrees * Math.PI) / 180;
    tmp.copy(cur).multiplyScalar(Math.cos(r)).addScaledVector(tgt, Math.sin(r)).normalize();
    qd.setFromUnitVectors(cur, tmp);
    bone.getWorldQuaternion(qa).premultiply(qd);
    bone.parent.getWorldQuaternion(qb).invert().multiply(qa);
    bone.quaternion.copy(qb);
    bone.updateMatrixWorld(true);
  }

  return {
    bones: b,
    /* call once per frame AFTER the animation mixer has run.
       s = { time, breath (0..1), gesture (0..1), look: { target: Vector3, weight } } */
    apply(s) {
      model.updateMatrixWorld(true);
      const t = s.time || 0;
      const breath = s.breath === undefined ? 1 : s.breath;

      /* breathing: tiny on purpose */
      spin(b[2], X, 0.016 * Math.sin(t * 1.7) * breath);
      spin(b[1], Z, 0.012 * Math.sin(t * 0.55) * breath);
      spin(b[22], Y, 0.05 * Math.sin(t * 0.6 + 1) * breath);

      /* small friendly arm lift (right arm only) */
      const g = Math.min(Math.max(s.gesture || 0, 0), 1);
      if (g > 0.001) {
        tilt(b[4], b[5], OUT, LIMITS.gestureUpperOut * g);
        tilt(b[5], b[6], OUT, LIMITS.gestureForeOut * g);
        tilt(b[5], b[6], FWD, LIMITS.gestureForeFwd * g);
      }

      /* head turn: bone 22 only, clamped */
      if (s.look && s.look.weight > 0.001 && s.look.target) {
        b[22].getWorldPosition(p0);
        tmp.subVectors(s.look.target, p0);
        model.getWorldQuaternion(qm);
        qi.copy(qm).invert();
        tmp.applyQuaternion(qi);
        const yaw = Math.max(-LIMITS.headYaw, Math.min(LIMITS.headYaw, Math.atan2(tmp.x, tmp.z)));
        const pit = Math.max(-LIMITS.headPitch, Math.min(LIMITS.headPitch, Math.atan2(tmp.y, Math.hypot(tmp.x, tmp.z))));
        const w = Math.min(s.look.weight, 1);
        spin(b[22], Y, yaw * w);
        spin(b[22], X, -pit * w);
      }
    },
  };
}
