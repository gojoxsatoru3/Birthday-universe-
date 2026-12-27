/* =========================================================
   BIRTHDAY UNIVERSE — js/gojo.js   (REPLACES the v5 file, Phase 1)
   Gojo, using only what his file and skeleton can do well.

   FACTS FROM YOUR FILE (read, not guessed):
   - "Idle" is a completely still pose. Life is added here (breathing, head
     turns, a tiny arm lift) in poses.js, using only measured-safe rotations.
   - "WalK" is a real walk cycle. It is used when he walks out in chapter II.
   - "red" is a real one-arm technique pose. It is used for the finale.
   - There is no wave, sit, run, flight or dance clip, and the skeleton cannot
     be bent into those poses without tearing the mesh (measured). They were
     removed in Phase 1.

   WHAT HE DOES (by scroll position):
     II   walks out from behind the stone arch (real WalK clip), stops, lifts
          his right arm a little, and looks at you
     III  floats beside you as your guide, leaning gently forward when moving
     IV   stands on the road in front of the castle gate and greets you
     V    stands on the rock ledge beside the waterfall, facing the water
     VI   floats beside you again, then hovers near the castle's north side
     VIII floats ahead toward the portal
     IX   stands on the pedestal of the gift chamber (the "red" clip plays)

   He is placed using the real camera position, so he is always in front of you.
   Tap him and he lifts his arm and says hello.

   Switches (add to the end of the website link):
     ?fx=0 / ?fx=1   Gojo's red and blue particles off / on
                     (also in the Settings panel; the choice is remembered)
     ?pose=walk|stand|gesture|lean   show one movement in front of you
     ?clip=WalK      play one of his clips by name
     ?flip           turn him 180 degrees if he faces away from you
   ========================================================= */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { journeyAt } from './camera.js';
import { createEnergyPoints } from './effects.js';
import { applyEnv } from './materials.js';
import { createPoseRig } from './poses.js';
import { clamp, lerp, smooth, TAU } from './geo.js';

const params = new URLSearchParams(window.location.search);

const CFG = {
  height: 5.6,
  faceOffset: params.has('flip') ? Math.PI : 0,
  urls: ['../Gojo.glb', '../assets/gojo/Gojo.glb', '../assets/gojo/untitled.glb', '../untitled.glb'],
  clips: { idle: 'Idle', walk: 'WalK', finale: 'red' },
  walkSpeed: 3.2,
  maxLean: 0.22, // radians (about 12 degrees): a gentle forward lean of the whole body
};

const ROUGHNESS = {
  Material_6: 0.78, Material_4: 0.5, Material_3: 0.62, Material_5: 0.62,
  Material_2: 0.14, Material_1: 0.14, Material_0: 0.85,
};

/* [from p, to p, mode] */
const SEGMENTS = [
  [0.0, 0.085, 'hidden'],
  [0.085, 0.18, 'platform'],
  [0.18, 0.33, 'guide'],
  [0.33, 0.445, 'gate'],
  [0.445, 0.56, 'ledge'],
  [0.56, 0.74, 'guide'],
  [0.74, 0.82, 'hover'],
  [0.82, 0.915, 'guide'],
  [0.915, 1.01, 'finale'],
];
const modeAt = (p) => { for (const s of SEGMENTS) if (p >= s[0] && p < s[1]) return s[2]; return 'finale'; };

const easeOutBack = (x) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const angDiff = (a, b) => ((a - b + Math.PI) % TAU + TAU) % TAU - Math.PI;

/* the saved choice for the particles: ?fx=0|1 wins, then the saved setting, then "on" */
function readParticlePreference() {
  const q = params.get('fx');
  if (q === '0') return false;
  if (q === '1') return true;
  try { if (localStorage.getItem('bu_fx') === '0') return false; } catch (e) { /* storage may be blocked */ }
  return true;
}

/* o = { camera, quality, glowTexture, envMap, anchors, onStatus }
   anchors = { platform, gate, ledge:{pos, faceTo}, chamber }  (world positions) */
export function createGojo(o) {
  const { camera, quality } = o;
  const A = o.anchors;
  const density = quality.density;
  const lab = params.get('pose');
  const forced = params.get('clip');

  const root = new THREE.Group();   // always visible, so the scene's LIGHT COUNT never changes
  const tilt = new THREE.Group();   // leans the whole body (rigid, no mesh stretching) around the hips
  const holder = new THREE.Group();
  holder.visible = false;
  root.add(tilt);
  tilt.add(holder);

  let model = null, mixer = null, rig = null, loaded = false;
  const actions = {};
  let clipNames = [], currentName = '', current = null;
  let status = 'Gojo: not loaded yet';
  const setStatus = (s) => { status = s; if (o.onStatus) o.onStatus(s); };

  /* ---------- subtle energy: sparks, trails and an occasional burst ---------- */
  let fxOn = readParticlePreference();
  const sparks = createEnergyPoints({
    count: Math.floor(120 * density) + 20, radius: 2.4, height: 6.2, speed: 0.8, rise: 0.15,
    size: 0.75, red: 0.4, seed: 101, burstRadius: 1, alpha: 0.8,
  });
  const trails = createEnergyPoints({
    count: 5 * 9, lagSteps: 9, lagSpan: 0.4, radius: 2.9, height: 5.8, speed: 1.8, rise: 0.1,
    size: 0.95, red: 0.5, seed: 102, burstRadius: 1, alpha: 0.7,
  });
  const burst = createEnergyPoints({
    count: Math.floor(90 * density) + 20, radius: 0.001, height: 0.001, speed: 0.1, rise: 0.5,
    size: 1.2, red: 0.5, seed: 103, burstRadius: 7, alpha: 0,
  });
  burst.points.position.y = 3;
  root.add(sparks.points, trails.points, burst.points);
  const fxObjects = [sparks.points, trails.points, burst.points];
  const showFx = (v) => fxObjects.forEach((f) => { f.visible = v; });
  showFx(false);

  /* film-style light: key on the face, blue and red rims behind him.
     These three lights are ALWAYS in the scene; only their strength changes,
     because adding or removing a light makes the browser recompile every shader. */
  const KEY_I = 120, BLUE_I = 55, RED_I = 44;
  const key = new THREE.SpotLight(0xfff1e0, 0, 30, 0.62, 0.9, 2);
  key.position.set(-3.4, 7.8, 7.4);
  const keyTarget = new THREE.Object3D();
  keyTarget.position.set(0, 4.6, 0);
  root.add(keyTarget);
  key.target = keyTarget;
  const rimBlue = new THREE.PointLight(0x4cc9ff, 0, 24, 2);
  rimBlue.position.set(-3.4, 4.8, -3.4);
  const rimRed = new THREE.PointLight(0xff2e4d, 0, 24, 2);
  rimRed.position.set(3.4, 4.2, -3.4);
  root.add(key, rimBlue, rimRed);

  /* ---------- load the real model ---------- */
  async function load() {
    const loader = new GLTFLoader();
    let gltf = null;
    for (const rel of CFG.urls) {
      const url = new URL(rel, import.meta.url).href;
      try {
        gltf = await new Promise((resolve, reject) => {
          loader.load(url, resolve, (e) => { if (e.lengthComputable) setStatus('Gojo: loading ' + Math.round((e.loaded / e.total) * 100) + '%'); }, reject);
        });
        setStatus('Gojo: loaded from ' + rel.replace('../', ''));
        break;
      } catch (err) { /* try the next possible location */ }
    }
    if (!gltf) { setStatus('Gojo: model file NOT FOUND (expected Gojo.glb in the main folder)'); return false; }

    model = gltf.scene;
    model.traverse((m) => {
      if (!(m.isMesh || m.isSkinnedMesh)) return;
      m.frustumCulled = false;
      m.castShadow = true;
      m.receiveShadow = true;
      (Array.isArray(m.material) ? m.material : [m.material]).forEach((mat) => {
        if (!mat) return;
        if (mat.map) mat.map.anisotropy = quality.tier === 'high' ? 8 : 4;
        if ('roughness' in mat) {
          mat.roughness = ROUGHNESS[mat.name] !== undefined ? ROUGHNESS[mat.name] : 0.7;
          mat.metalness = 0;
          applyEnv(mat, o.envMap, mat.roughness < 0.3 ? 0.9 : 0.5);
        }
      });
    });
    holder.add(model);

    /* measure at the start pose, fit the size, stand the feet on y = 0, centre on the hips */
    root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.scale.set(1, 1, 1);
    tilt.position.set(0, 0, 0); holder.position.set(0, 0, 0);
    model.updateMatrixWorld(true);
    const box = new THREE.Box3();
    try { box.setFromObject(model, true); } catch (e) { box.setFromObject(model); }
    let height = box.max.y - box.min.y;
    if (!isFinite(height) || height < 0.001) { box.setFromObject(model); height = box.max.y - box.min.y; }
    const scale = isFinite(height) && height > 0.001 ? CFG.height / height : 0.6;
    model.scale.setScalar(scale);
    model.updateMatrixWorld(true);
    try { box.setFromObject(model, true); } catch (e) { box.setFromObject(model); }
    model.position.y -= box.min.y;
    let skel = null;
    model.traverse((m) => { if (!skel && m.isSkinnedMesh && m.skeleton) skel = m.skeleton; });
    model.updateMatrixWorld(true);
    let hipH = 0;
    if (skel && skel.bones.length) {
      const wp = skel.bones[0].getWorldPosition(new THREE.Vector3());
      model.position.x -= wp.x;
      model.position.z -= wp.z;
      hipH = wp.y;
      model.updateMatrixWorld(true);
    }
    tilt.position.y = hipH;
    holder.position.y = -hipH;

    mixer = new THREE.AnimationMixer(model);
    gltf.animations.forEach((clip) => { actions[clip.name] = mixer.clipAction(clip); });
    clipNames = gltf.animations.map((c) => c.name);
    const first = forced && actions[forced] ? forced : actions[CFG.clips.idle] ? CFG.clips.idle : clipNames[0];
    if (first) play(first, 0);

    if (skel) rig = createPoseRig(model, skel.bones);
    loaded = true;
    setStatus('Gojo ready. Clips: ' + (clipNames.join(', ') || 'none') + '. Scale ' + scale.toFixed(3) + (rig ? '. Pose rig OK' : '. Pose rig NOT available (skeleton differs)'));
    return true;
  }

  function play(name, fade = 0.4) {
    const a = actions[name];
    if (!a || name === currentName) return;
    a.reset().setEffectiveWeight(1).fadeIn(fade).play();
    if (current) current.fadeOut(fade);
    current = a;
    currentName = name;
  }

  /* ---------- state ---------- */
  const platformSpot = A.platform.clone();
  const archSpot = A.platform.clone();
  {
    const cam = journeyAt(0.125).pos;
    const dx = cam.x - platformSpot.x, dz = cam.z - platformSpot.z;
    const l = Math.hypot(dx, dz) || 1;
    platformSpot.x += (dx / l) * 2.4; platformSpot.z += (dz / l) * 2.4;
    archSpot.x -= (dx / l) * 5.2; archSpot.z -= (dz / l) * 5.2;
  }
  const sample = { pos: new THREE.Vector3(), look: new THREE.Vector3(), side: 0, roll: 0, free: 1 };
  const fwd = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), back = new THREE.Vector3();
  const comp = new THREE.Vector3(), target = new THREE.Vector3(), walkPos = new THREE.Vector3(), prevPos = new THREE.Vector3();
  const lookTarget = new THREE.Vector3(), attendPoint = new THREE.Vector3();
  let attending = 0, speed = 0, placed = false;
  let phase = 'wait', phaseT = 0;
  let gestureTimer = 0, lastMode = 'hidden', curMode = 'hidden';
  const w = { gesture: 0, look: 0.7, lean: 0 };

  const greet = () => { if (gestureTimer <= 0) gestureTimer = 3.2; };

  const update = (time, dt, p) => {
    if (!loaded) return;
    const mode = lab ? 'lab' : modeAt(p);
    curMode = mode;
    const vis = lab ? 1 : smooth(0.07, 0.115, p);
    const shown = vis > 0.001;
    holder.visible = shown;
    showFx(shown && fxOn);
    key.intensity = KEY_I * vis;
    rimBlue.intensity = BLUE_I * vis;
    rimRed.intensity = RED_I * vis;
    root.scale.setScalar(Math.max(easeOutBack(vis), 0.0001));
    if (!shown) { placed = false; phase = 'wait'; phaseT = 0; lastMode = 'hidden'; return; }
    mixer.update(dt);

    /* camera directions: he is placed relative to the REAL camera, so he is always in front of it */
    camera.updateMatrixWorld();
    camera.matrixWorld.extractBasis(right, up, back);
    fwd.copy(back).multiplyScalar(-1);
    journeyAt(p, sample);
    const wide = clamp((camera.aspect - 0.9) / 0.5, 0, 1);
    const dist = lerp(17, 13.5, wide);
    comp.copy(camera.position)
      .addScaledVector(fwd, dist)
      .addScaledVector(right, sample.side * 3.6 * wide)
      .addScaledVector(up, lerp(-1.6, -3.4, wide));

    if (mode !== lastMode) {
      if (mode === 'gate' && lastMode !== 'gate') greet();
      lastMode = mode;
    }

    /* where he wants to be */
    let rate = 7;
    if (mode === 'platform') {
      phaseT += dt;
      if (phase === 'wait') { phase = 'walk'; phaseT = 0; }
      if (phase === 'walk') {
        const total = archSpot.distanceTo(platformSpot);
        const f = clamp(phaseT / Math.max(total / CFG.walkSpeed, 0.1), 0, 1);
        walkPos.copy(archSpot).lerp(platformSpot, f);
        if (f >= 1) { phase = 'stand'; phaseT = 0; greet(); }
      } else walkPos.copy(platformSpot);
      target.copy(walkPos);
      rate = 30;
    } else if (mode === 'gate') {
      target.copy(A.gate); rate = 3.2;
    } else if (mode === 'ledge') {
      target.copy(A.ledge.pos); rate = 3.2;
    } else if (mode === 'finale') {
      target.copy(A.chamber); rate = 3.2;
    } else { // guide, hover, lab
      const portal = lab ? 0 : smooth(0.82, 0.915, p);
      target.copy(comp).multiplyScalar(1 - portal).addScaledVector(A.chamber, portal);
      target.y += Math.sin(time * 1.3) * 0.35;
      rate = mode === 'hover' ? 6 : 7;
    }

    if (!placed) { root.position.copy(target); prevPos.copy(target); placed = true; }
    const k = 1 - Math.exp(-dt * rate);
    root.position.lerp(target, k);
    const inst = prevPos.distanceTo(root.position) / Math.max(dt, 1e-3);
    speed += (inst - speed) * (1 - Math.exp(-dt * 6));
    prevPos.copy(root.position);

    /* movement weights */
    const floating = mode === 'guide' || mode === 'hover' || lab === 'lean';
    const leanTarget = floating ? smooth(1.5, 9, speed) * CFG.maxLean : 0;
    if (lab === 'gesture') gestureTimer = Math.max(gestureTimer, 1);
    if (gestureTimer > 0) gestureTimer -= dt;
    const t = 3.2 - gestureTimer;
    const gestureTarget = lab === 'gesture' ? 1 : gestureTimer > 0 ? smooth(0, 0.5, t) * (1 - smooth(2.4, 3.2, t)) : 0;
    const blend = (cur, tg, r) => cur + (tg - cur) * (1 - Math.exp(-dt * r));
    w.gesture = blend(w.gesture, gestureTarget, 6);
    w.look = blend(w.look, speed > 4 ? 0.6 : 0.9, 3);
    w.lean = blend(w.lean, leanTarget, 4);
    tilt.rotation.x = w.lean;

    /* which way he faces: toward you; at the ledge, partly toward the waterfall */
    const faceCam = Math.atan2(camera.position.x - root.position.x, camera.position.z - root.position.z);
    let yaw = faceCam;
    if (mode === 'ledge' && A.ledge.faceTo) {
      const yawFalls = Math.atan2(A.ledge.faceTo.x - root.position.x, A.ledge.faceTo.z - root.position.z);
      yaw = faceCam + angDiff(yawFalls, faceCam) * 0.65;
    } else if (floating) {
      yaw = faceCam - sample.side * 0.4 * wide;
    }
    yaw += CFG.faceOffset;
    root.rotation.y += angDiff(yaw, root.rotation.y) * (1 - Math.exp(-dt * 6));
    root.rotation.z = 0;

    /* clips (only ones that exist) */
    let want = CFG.clips.idle;
    if (((mode === 'platform' && phase === 'walk') || lab === 'walk') && actions[CFG.clips.walk]) want = CFG.clips.walk;
    else if (mode === 'finale' && p > 0.93 && actions[CFG.clips.finale]) want = CFG.clips.finale;
    if (forced && actions[forced]) want = forced;
    play(want, 0.35);

    /* procedural layer, after the clip: breathing, head turn, small arm lift */
    if (rig) {
      attending = Math.max(0, attending - dt);
      lookTarget.copy(attending > 0 ? attendPoint : camera.position);
      rig.apply({
        time, breath: currentName === CFG.clips.walk ? 0.4 : 1, gesture: currentName === CFG.clips.walk ? 0 : w.gesture,
        look: { target: lookTarget, weight: w.look },
      });
    }

    const burstCycle = time % 9;
    if (fxOn && burstCycle < 1.6) { burst.uniforms.uBurst.value = burstCycle / 1.6; burst.uniforms.uAlpha.value = 1; }
    else burst.uniforms.uAlpha.value = 0;
  };

  return {
    root, update, load, greet,
    attend(point, seconds = 3) { attendPoint.copy(point); attending = seconds; },
    focusPoint(out) { return out.copy(root.position).add(new THREE.Vector3(0, CFG.height * 0.5, 0)); },
    setParticles(on) {
      fxOn = !!on;
      try { localStorage.setItem('bu_fx', fxOn ? '1' : '0'); } catch (e) { /* storage may be blocked */ }
    },
    get particlesOn() { return fxOn; },
    get status() {
      return status + (currentName ? ' | clip: ' + currentName : '') + ' | mode: ' + (lab ? 'lab:' + lab : curMode) +
        ' | particles ' + (fxOn ? 'on' : 'off');
    },
    get clipNames() { return clipNames; },
    get proxyRadius() { return CFG.height * 0.45; },
  };
}
