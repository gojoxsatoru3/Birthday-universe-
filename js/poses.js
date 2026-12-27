/* =========================================================
   BIRTHDAY UNIVERSE — js/poses.js
   Deadline-safe emergency build. Procedural skeletal posing is disabled.

   The original Gojo rig has limited deformation support. Earlier additive
   per-frame rotations could accumulate on top of the animation mixer and
   create unnatural arm/head positions. This module remains as a compatible
   no-op so other project files can still import createPoseRig if needed.

   Only animation clips embedded in Gojo.glb should move his skeleton.
   ========================================================= */

export const LIMITS = Object.freeze({
  headYaw: 0,
  headPitch: 0,
  gestureUpperOut: 0,
  gestureForeOut: 0,
  gestureForeFwd: 0,
});

export function createPoseRig(model, bones) {
  return {
    bones: Array.isArray(bones) ? bones : [],
    enabled: false,
    apply() { /* intentionally disabled: imported GLB clips only */ },
  };
}
