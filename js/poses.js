
/* =========================================================
   BIRTHDAY UNIVERSE — js/poses.js
   Deadline-safe stability build.

   Individual skeletal posing remains disabled.
   Gojo's flying presentation is handled by the
   parent tilt group in gojo.js.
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
    apply() {
      // Intentionally disabled.
      // Never rotate Gojo's individual bones.
    },
  };
}
