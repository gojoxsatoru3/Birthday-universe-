/* =========================================================
   BIRTHDAY UNIVERSE — js/gojo.js
   Your real Gojo model (Gojo.glb) in the universe.

   What this file does, in plain words:
   - Loads YOUR model. It does not make or swap any character.
   - Measures him and sizes him to fit the world (his textures and
     materials are left exactly as they are in the file).
   - Plays his real animation clips with smooth blending.
   - Surrounds him with a soft blue aura, red and blue sparks, trails,
     and an occasional red-and-blue energy burst.
   - Moves him with the story: he waits on his platform in chapter II,
     then floats beside you as your guide, then flies ahead to the
     gift chamber for the finale.

   Clips found in your file: Idle, WalK, FaST, ATTaCk, RT, red, Animation.
   None of them moves him through space (I checked), and the file has no
   waving, sitting, jumping, dancing or flying clip. Because of that,
   he floats using code-driven movement while the "Idle" clip plays.

   To test any clip yourself, add  ?clip=WalK  (or any clip name) to the
   website link. Add  ?debug  too, to see the list of clips on screen.
   ========================================================= */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { journeyAt } from './camera.js';
import { createEnergyPoints, createFresnelMaterial } from './effects.js';
import { clamp, lerp, smooth, TAU } from './geo.js';

/* ---------- Settings you can change ---------- */
const CFG = {
  height: 4.8,          // how tall Gojo is in the world
  faceOffset: 0,        // set to 3.14159 if he faces away from you
  urls: ['../Gojo.glb', '../assets/gojo/Gojo.glb', '../assets/gojo/untitled.glb', '../untitled.glb'],
  clips: {
    idle: 'Idle',       // standing / floating
    finale: 'red',      // used at the grand finale (a guess from the clip's name)
  },
};

const easeOutBack = (x) => {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

export function createGojo(o) {
  const { camera, quality } = o;
  const density = quality.density;
  const root = new THREE.Group();
  root.visible = false;
  const holder = new THREE.Group();
  root.add(holder);

  let model = null, mixer = null, loaded = false, placed = false;
  const actions = {};
  let clipNames = [];
  let currentName = '';
  let current = null;
  let status = 'Gojo: not loaded yet';
  const setStatus = (s) => { status = s; if (o.onStatus) o.onStatus(s); };
  const forced = new URLSearchParams(window.location.search).get('clip');

  /* ---------- glow, aura and particles (they follow Gojo) ---------- */
  const aura = new THREE.Mesh(
    new THREE.CapsuleGeometry(1.7, 2.2, 6, 20),
    createFresnelMaterial({ color: 0x4cc9ff, power: 2.2, intensity: 0.5, pulse: 0.2 })
  );
  aura.position.y = 2.5;
  root.add(aura);

  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: o.glowTexture, color: 0x3aa8ff, transparent: true, opacity: 0.32,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  glow.scale.set(11, 11, 1);
  glow.position.y = 2.6;
  root.add(glow);

  const sparks = createEnergyPoints({
    count: Math.floor(200 * density) + 30, radius: 2.1, height: 5.5, speed: 0.9, rise: 0.18,
    size: 1.0, red: 0.4, seed: 101, burstRadius: 1,
  });
  const trails = createEnergyPoints({
    count: 6 * 10, lagSteps: 10, lagSpan: 0.4, radius: 2.6, height: 5, speed: 2.0, rise: 0.12,
    size: 1.3, red: 0.5, seed: 102, burstRadius: 1,
  });
  const burst = createEnergyPoints({
    count: Math.floor(120 * density) + 30, radius: 0.001, height: 0.001, speed: 0.1, rise: 0.5,
    size: 1.6, red: 0.5, seed: 103, burstRadius: 7, alpha: 0,
  });
  burst.points.position.y = 2.6;
  root.add(sparks.points, trails.points, burst.points);

  const blueLight = new THREE.PointLight(0x4cc9ff, 30, 24, 2);
  blueLight.position.set(-2.6, 3.2, 1.8);
  const redLight = new THREE.PointLight(0xff2e4d, 24, 24, 2);
  redLight.position.set(2.6, 2.4, 1.8);
  root.add(blueLight, redLight);

  /* ---------- load the real model ---------- */
  async function load() {
    const loader = new GLTFLoader();
    let gltf = null;
    for (const rel of CFG.urls) {
      const url = new URL(rel, import.meta.url).href;
      try {
        gltf = await new Promise((resolve, reject) => {
          loader.load(
            url, resolve,
            (e) => { if (e.lengthComputable) setStatus('Gojo: loading ' + Math.round((e.loaded / e.total) * 100) + '%'); },
            reject
          );
        });
        setStatus('Gojo: loaded from ' + rel.replace('../', ''));
        break;
      } catch (err) { /* try the next possible location */ }
    }
    if (!gltf) {
      setStatus('Gojo: model file NOT FOUND (expected Gojo.glb in the main folder)');
      return false;
    }

    model = gltf.scene;
    model.traverse((m) => {
      if (m.isMesh || m.isSkinnedMesh) {
        m.frustumCulled = false; // skinned meshes can be culled wrongly
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mat) => { if (mat && mat.map) mat.map.anisotropy = 4; });
      }
    });
    holder.add(model);

    /* measure him with everything at its start pose, then fit */
    root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.scale.set(1, 1, 1);
    holder.scale.set(1, 1, 1);
    model.updateMatrixWorld(true);
    let box = new THREE.Box3();
    try { box.setFromObject(model, true); } catch (e) { box.setFromObject(model); }
    let height = box.max.y - box.min.y;
    if (!isFinite(height) || height < 0.001) { box.setFromObject(model); height = box.max.y - box.min.y; }
    const scale = isFinite(height) && height > 0.001 ? CFG.height / height : 0.5;
    model.scale.setScalar(scale);
    model.updateMatrixWorld(true);
    try { box.setFromObject(model, true); } catch (e) { box.setFromObject(model); }
    model.position.y -= box.min.y;
    let hips = null;
    model.traverse((m) => { if (!hips && m.isSkinnedMesh && m.skeleton && m.skeleton.bones.length) hips = m.skeleton.bones[0]; });
    model.updateMatrixWorld(true);
    if (hips) {
      const wp = hips.getWorldPosition(new THREE.Vector3());
      model.position.x -= wp.x;
      model.position.z -= wp.z;
    }

    /* animations: only the ones that really exist in the file */
    mixer = new THREE.AnimationMixer(model);
    gltf.animations.forEach((clip) => { actions[clip.name] = mixer.clipAction(clip); });
    clipNames = gltf.animations.map((c) => c.name);
    const first = forced && actions[forced] ? forced : actions[CFG.clips.idle] ? CFG.clips.idle : clipNames[0];
    if (first) play(first, 0);
    loaded = true;
    setStatus('Gojo ready. Clips: ' + (clipNames.join(', ') || 'none') + '. Height scale ' + scale.toFixed(3));
    return true;
  }

  function play(name, fade = 0.6) {
    const a = actions[name];
    if (!a || name === currentName) return;
    a.reset().setEffectiveWeight(1).fadeIn(fade).play();
    if (current) current.fadeOut(fade);
    current = a;
    currentName = name;
  }

  /* ---------- where he is, chapter by chapter ---------- */
  const platformSpot = o.platformPos.clone();
  {
    const camAtGojo = journeyAt(0.125).pos;
    const dx = camAtGojo.x - platformSpot.x, dz = camAtGojo.z - platformSpot.z;
    const l = Math.hypot(dx, dz) || 1;
    platformSpot.x += (dx / l) * 2.2;
    platformSpot.z += (dz / l) * 2.2;
  }
  const chamberSpot = o.chamberPos.clone();
  const sample = { pos: new THREE.Vector3(), look: new THREE.Vector3(), side: 0, roll: 0 };
  const fwd = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), back = new THREE.Vector3();
  const target = new THREE.Vector3(), comp = new THREE.Vector3();

  const update = (time, dt, p) => {
    if (!loaded) return;
    mixer.update(dt);

    const vis = smooth(0.07, 0.115, p);
    root.visible = vis > 0.001;
    holder.scale.setScalar(Math.max(easeOutBack(vis), 0.0001));
    if (!root.visible) { placed = false; return; }

    /* camera directions */
    camera.updateMatrixWorld();
    camera.matrixWorld.extractBasis(right, up, back);
    fwd.copy(back).multiplyScalar(-1);
    journeyAt(p, sample);
    const wide = clamp((camera.aspect - 0.9) / 0.5, 0, 1);
    const dist = lerp(18, 14.5, wide);
    comp.copy(camera.position)
      .addScaledVector(fwd, dist)
      .addScaledVector(right, sample.side * 3.8 * wide)
      .addScaledVector(up, lerp(-1.4, -3.0, wide));

    const wPlat = 1 - smooth(0.165, 0.205, p);
    const wFin = smooth(0.8, 0.9, p);
    target.copy(comp).multiplyScalar(1 - wFin).addScaledVector(chamberSpot, wFin);
    target.multiplyScalar(1 - wPlat).addScaledVector(platformSpot, wPlat);

    const floatAmt = 1 - wPlat;
    target.y += Math.sin(time * 1.3) * 0.35 * floatAmt;

    if (!placed) { root.position.copy(target); placed = true; }
    const k = 1 - Math.exp(-dt * (wPlat > 0.5 ? 14 : wFin > 0.5 ? 5 : 7));
    root.position.lerp(target, k);

    /* turn to face the viewer (slightly toward the scenery while travelling) */
    const faceCam = Math.atan2(camera.position.x - root.position.x, camera.position.z - root.position.z);
    const yaw = faceCam + CFG.faceOffset - sample.side * 0.45 * (1 - wPlat) * (1 - wFin) * wide;
    let d = ((yaw - root.rotation.y + Math.PI) % TAU + TAU) % TAU - Math.PI;
    root.rotation.y += d * k;
    root.rotation.z = Math.sin(time * 0.9) * 0.04 * floatAmt;

    /* animation choice (only clips that really exist) */
    let want = CFG.clips.idle;
    if (forced && actions[forced]) want = forced;
    else if (p > 0.955 && actions[CFG.clips.finale]) want = CFG.clips.finale;
    play(want);

    /* aura gets stronger toward the finale */
    const fin = smooth(0.9, 1.0, p);
    aura.material.uniforms.uIntensity.value = 0.5 + fin * 0.6;
    glow.material.opacity = 0.32 + fin * 0.3;

    /* a red-and-blue energy burst every 8 seconds */
    const cyc = time % 8;
    if (cyc < 1.6) { burst.uniforms.uBurst.value = cyc / 1.6; burst.uniforms.uAlpha.value = 1; }
    else { burst.uniforms.uAlpha.value = 0; }
  };

  return {
    root, update, load,
    get status() { return status + (currentName ? ' | playing: ' + currentName : ''); },
    get clipNames() { return clipNames; },
  };
}
