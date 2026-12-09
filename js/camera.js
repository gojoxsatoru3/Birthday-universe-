/* =========================================================
   BIRTHDAY UNIVERSE — js/camera.js
   Controls one continuous cinematic camera journey.
   ========================================================= */

import * as THREE from 'three';

export function createCameraRig(camera, quality) {
  const clamp = (v, min, max) => Math.min(Math.max(v, min), max);

  const smoothstep = (a, b, value) => {
    const t = clamp((value - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  // The camera travels through one connected environment.
  const start = new THREE.Vector3(0, 3, 24);
  const end = new THREE.Vector3(0, 5, -1550);

  const currentPosition = start.clone();
  const desiredPosition = start.clone();

  const lookTarget = new THREE.Vector3(0, 0, -20);
  const desiredLook = lookTarget.clone();

  const pointerStrength = quality.isMobile ? 1.0 : 2.0;
  const reducedMotion = quality.reduceMotion;

  let lastProgress = 0;

  function update(progress, time, delta, pointer = { x: 0, y: 0 }) {
    const p = clamp(progress, 0, 1);

    // Smooth movement through the full universe.
    const eased = p * p * (3 - 2 * p);

    desiredPosition.lerpVectors(start, end, eased);

    // Gentle cinematic path variations.
    const wave = reducedMotion ? 0 : Math.sin(p * Math.PI * 5);

    desiredPosition.x += wave * 3.2;
    desiredPosition.y += Math.sin(p * Math.PI * 3) * 2.0;

    // Camera movement based on finger or mouse position.
    if (!reducedMotion) {
      desiredPosition.x += pointer.x * pointerStrength;
      desiredPosition.y -= pointer.y * pointerStrength * 0.55;
    }

    // Look slightly ahead along the journey.
    desiredLook.set(
      Math.sin(p * Math.PI * 4) * 1.5,
      Math.sin(p * Math.PI * 2) * 1.2,
      desiredPosition.z - 30
    );

    // Smooth camera damping.
    const damping = 1 - Math.exp(-delta * 4.5);

    currentPosition.lerp(desiredPosition, damping);
    lookTarget.lerp(desiredLook, damping);

    camera.position.copy(currentPosition);
    camera.lookAt(lookTarget);

    // Slight cinematic field-of-view breathing.
    if (!reducedMotion) {
      camera.fov = 56 + Math.sin(time * 0.25) * 0.7;
      camera.updateProjectionMatrix();
    }

    lastProgress = p;
  }

  // Initialize the camera.
  camera.position.copy(start);
  camera.lookAt(lookTarget);

  return {
    update,
    get progress() {
      return lastProgress;
    },
  };
}
