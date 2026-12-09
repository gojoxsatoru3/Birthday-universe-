
import * as THREE from 'three';

export function createCameraRig(camera, quality = {}) {
  const lookTarget = new THREE.Vector3();
  const desiredPosition = new THREE.Vector3();
  const desiredTarget = new THREE.Vector3();

  // One continuous, curved flight path through the universe.
  const flightPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 3, 24),
    new THREE.Vector3(-7, 5, -55),
    new THREE.Vector3(-22, 12, -155),
    new THREE.Vector3(-19, 7, -220),
    new THREE.Vector3(-5, 1, -310),
    new THREE.Vector3(12, 13, -405),
    new THREE.Vector3(24, 16, -470),
    new THREE.Vector3(9, 7, -555),
    new THREE.Vector3(-10, 3, -635),
    new THREE.Vector3(-25, 9, -710),
    new THREE.Vector3(-9, 2, -785),
    new THREE.Vector3(15, 1, -835),
    new THREE.Vector3(28, 10, -920),
    new THREE.Vector3(8, 15, -1010),
    new THREE.Vector3(-16, 6, -1090),
    new THREE.Vector3(-29, 11, -1170),
    new THREE.Vector3(-12, 3, -1270),
    new THREE.Vector3(9, 8, -1370),
    new THREE.Vector3(0, 10, -1450),
    new THREE.Vector3(0, 7, -1530)
  ], false, 'centripetal', 0.5);

  // The camera looks toward a changing point ahead of the flight.
  const targetPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1, -30),
    new THREE.Vector3(-10, 2, -120),
    new THREE.Vector3(-15, 1, -245),
    new THREE.Vector3(0, 7, -360),
    new THREE.Vector3(17, 12, -440),
    new THREE.Vector3(0, 5, -550),
    new THREE.Vector3(-10, 4, -635),
    new THREE.Vector3(5, 1, -750),
    new THREE.Vector3(15, 4, -835),
    new THREE.Vector3(0, 9, -960),
    new THREE.Vector3(-16, 2, -1080),
    new THREE.Vector3(-5, 5, -1220),
    new THREE.Vector3(0, 5, -1450),
    new THREE.Vector3(0, 4, -1530)
  ], false, 'centripetal', 0.5);

  const smoothPosition = new THREE.Vector3();
  const smoothTarget = new THREE.Vector3();

  let currentProgress = 0;

  function smoothstep(a, b, value) {
    const t = THREE.MathUtils.clamp((value - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function update(progress, time, delta, pointer = { x: 0, y: 0 }) {
    const p = THREE.MathUtils.clamp(progress, 0, 1);

    // Smooth camera response while scrolling.
    const response = 1 - Math.exp(-Math.min(delta, 0.05) * 5);
    currentProgress = THREE.MathUtils.lerp(
      currentProgress,
      p,
      response
    );

    const t = currentProgress;

    // Curved position and look direction.
    flightPath.getPointAt(t, desiredPosition);
    targetPath.getPointAt(t, desiredTarget);

    // Subtle cinematic movement, not random shaking.
    const sweep = Math.sin(t * Math.PI * 8);
    const breathing = Math.sin(time * 0.22);

    desiredPosition.x += sweep * 0.9;
    desiredPosition.y += breathing * 0.35;

    // Gentle pointer influence.
    const px = pointer?.x || 0;
    const py = pointer?.y || 0;

    desiredPosition.x += px * (quality.isMobile ? 0.8 : 1.5);
    desiredPosition.y += py * (quality.isMobile ? 0.45 : 0.8);

    desiredTarget.x += px * 2.2;
    desiredTarget.y += py * 1.1;

    // Slow orbit-like sweeps near major landmarks.
    const kingdomReveal =
      smoothstep(0.12, 0.18, t) *
      (1 - smoothstep(0.2, 0.25, t));

    const portalReveal =
      smoothstep(0.39, 0.45, t) *
      (1 - smoothstep(0.49, 0.55, t));

    const finalReveal =
      smoothstep(0.86, 0.92, t);

    desiredPosition.x += kingdomReveal * 3.5;
    desiredPosition.x -= portalReveal * 2.5;
    desiredPosition.x += finalReveal * Math.sin(time * 0.18) * 1.5;

    // Smoothly follow the desired path.
    if (currentProgress === 0 && smoothPosition.lengthSq() === 0) {
      smoothPosition.copy(desiredPosition);
      smoothTarget.copy(desiredTarget);
    } else {
      const follow = 1 - Math.exp(-Math.min(delta, 0.05) * 3.5);
      smoothPosition.lerp(desiredPosition, follow);
      smoothTarget.lerp(desiredTarget, follow);
    }

    camera.position.copy(smoothPosition);
    lookTarget.copy(smoothTarget);
    camera.lookAt(lookTarget);

    // A gentle cinematic lens change at key reveals.
    const lens =
      56 +
      Math.sin(t * Math.PI * 6) * 1.1 +
      kingdomReveal * 1.5 +
      portalReveal * 2;

    camera.fov = THREE.MathUtils.lerp(
      camera.fov,
      lens,
      1 - Math.exp(-Math.min(delta, 0.05) * 2)
    );
    camera.updateProjectionMatrix();
  }

  return { update };
}
