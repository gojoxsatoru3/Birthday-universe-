/* =========================================================
   BIRTHDAY UNIVERSE — js/gojo.js   (REPLACES the old file)
   Your real model, Gojo.glb, presented properly.

   WHAT I FOUND INSIDE YOUR FILE (I read it, I did not guess):
   - 7 materials, ALL set to roughness 0 (mirror-like). That is why he
     looked like shiny plastic. They are corrected below.
   - Flat, hand-painted textures with no normal / roughness maps. That
     is the art style of the model, so it can be lit well but it can
     never look photoreal.
   - 33 bones: spine, head, two arms with fingers, two legs. There are NO
     hair or cloth bones, so hair and clothes cannot swing.
   - Eyes are painted into the textures and there are no face morph
     targets, so a real blink is NOT possible with this file.
   - 7 clips: Idle, WalK, FaST, ATTaCk, RT, red, Animation. None of them
     moves him through space. There is no wave, sit, jump or dance clip.

   WHAT THIS FILE DOES:
   - Loads Gojo.glb, fits it to the world and stands his feet on the ground.
   - Fixes the materials (roughness, no metal), adds soft reflections.
   - Lights him like a film character: a warm-neutral key light on his face,
     blue and red rim lights behind him for separation, soft shadows.
   - Chapter II "Gojo's Entrance": he walks out from behind the stone arch
     (the real WalK clip), stops (Idle), and waves. The wave is a
     procedural arm movement on his own bones, because the file has no
     wave clip. Then he becomes your floating guide, and flies ahead to
     the gift chamber for the finale ("red" clip).
   - A refined blue aura, small red and blue sparks, an occasional burst.

   Try a clip yourself: add  ?clip=WalK  to the website link.
   If he faces away from you, add  ?flip  to the link.
   ========================================================= */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { journeyAt } from './camera.js';
import { createEnergyPoints, createFresnelMaterial } from './effects.js';
import { applyEnv } from './materials.js';
import { clamp, lerp, smooth, TAU } from './geo.js';

const params = new URLSearchParams(window.location.search);

/* ---------- Settings you can change ---------- */
const CFG = {
  height: 5.4,                                   // how tall Gojo is in the world
  faceOffset: params.has('flip') ? Math.PI : 0,  // turn 180 degrees if he faces away
  urls: ['../Gojo.glb', '../assets/gojo/Gojo.glb', '../assets/gojo/untitled.glb', '../untitled.glb'],
  clips: { idle: 'Idle', walk: 'WalK', finale: 'red' },
  walkSpeed: 3.2,                                // world units per second while walking in
  waveSeconds: 4.2,
};

/* roughness by material name (read from the file) */
const ROUGHNESS = {
  Material_6: 0.78, // body: jacket, trousers, skin
  Material_4: 0.5,  // hair-like piece
  Material_3: 0.62, // face
  Material_5: 0.62, // head
  Material_2: 0.14, // eyes
  Material_1: 0.14, // eyes
  Material_0: 0.85, // plain grey piece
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
  let poseBones = null;
  const setStatus = (s) => { status = s; if (o.onStatus) o.onStatus(s); };
  const forced = params.get('clip');

  /* ---------- aura, sparks and lights (they follow Gojo) ---------- */
  const aura = new THREE.Mesh(
    new THREE.CapsuleGeometry(1.9, 2.6, 6, 20),
    createFresnelMaterial({ color: 0x4cc9ff, power: 2.6, intensity: 0.3, pulse: 0.15 })
  );
  aura.position.y = 2.8;
  root.add(aura);

  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: o.glowTexture, color: 0x3aa8ff, transparent: true, opacity: 0.16,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  glow.scale.set(12, 12, 1);
  glow.position.y = 2.9;
  root.add(glow);

  const sparks = createEnergyPoints({
    count: Math.floor(140 * density) + 24, radius: 2.3, height: 6, speed: 0.8, rise: 0.16,
    size: 0.8, red: 0.4, seed: 101, burstRadius: 1, alpha: 0.85,
  });
  const trails = createEnergyPoints({
    count: 5 * 9, lagSteps: 9, lagSpan: 0.4, radius: 2.8, height: 5.6, speed: 1.8, rise: 0.1,
    size: 1.0, red: 0.5, seed: 102, burstRadius: 1, alpha: 0.8,
  });
  const burst = createEnergyPoints({
    count: Math.floor(100 * density) + 24, radius: 0.001, height: 0.001, speed: 0.1, rise: 0.5,
    size: 1.3, red: 0.5, seed: 103, burstRadius: 7, alpha: 0,
  });
  burst.points.position.y = 2.9;
  root.add(sparks.points, trails.points, burst.points);

  /* film-style lighting: key on the face, coloured rims behind */
  const key = new THREE.SpotLight(0xfff1e0, 120, 30, 0.62, 0.9, 2);
  key.position.set(-3.4, 7.6, 7.2);
  const keyTarget = new THREE.Object3D();
  keyTarget.position.set(0, 4.5, 0);
  root.add(keyTarget);
  key.target = keyTarget;
  const rimBlue = new THREE.PointLight(0x4cc9ff, 60, 24, 2);
  rimBlue.position.set(-3.4, 4.6, -3.4);
  const rimRed = new THREE.PointLight(0xff2e4d, 48, 24, 2);
  rimRed.position.set(3.4, 4.0, -3.4);
  root.add(key, rimBlue, rimRed);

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
      if (!(m.isMesh || m.isSkinnedMesh)) return;
      m.frustumCulled = false; // skinned meshes can be culled wrongly
      m.castShadow = true;
      m.receiveShadow = true;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      mats.forEach((mat) => {
        if (!mat) return;
        if (mat.map) mat.map.anisotropy = quality.tier === 'high' ? 8 : 4;
        if ('roughness' in mat) {
          mat.roughness = ROUGHNESS[mat.name] !== undefined ? ROUGHNESS[mat.name] : 0.7;
          mat.metalness = 0;
          applyEnv(mat, o.envMap, mat.roughness < 0.3 ? 0.9 : 0.5);
          mat.needsUpdate = true;
        }
      });
    });
    holder.add(model);

    /* measure him at the start pose, then fit his size and stand his feet on y = 0 */
    root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.scale.set(1, 1, 1);
    holder.scale.set(1, 1, 1);
    model.updateMatrixWorld(true);
    const box = new THREE.Box3();
    try { box.setFromObject(model, true); } catch (e) { box.setFromObject(model); }
    let height = box.max.y - box.min.y;
    if (!isFinite(height) || height < 0.001) { box.setFromObject(model); height = box.max.y - box.min.y; }
    const scale = isFinite(height) && height > 0.001 ? CFG.height / height : 0.55;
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

    /* animations: only clips that really exist in the file */
    mixer = new THREE.AnimationMixer(model);
    gltf.animations.forEach((clip) => { actions[clip.name] = mixer.clipAction(clip); });
    clipNames = gltf.animations.map((c) => c.name);
    const first = forced && actions[forced] ? forced : actions[CFG.clips.idle] ? CFG.clips.idle : clipNames[0];
    if (first) play(first, 0);

    /* arm bones for the procedural wave. Verified against the file: the chest bone (3)
       carries both shoulders (4 and 7). If the rig is different, the wave is skipped. */
    model.traverse((m) => {
      if (poseBones || !m.isSkinnedMesh || !m.skeleton) return;
      const b = m.skeleton.bones;
      if (b.length === 33 && b[4].parent === b[3] && b[5].parent === b[4] && b[6].parent === b[5] && b[7].parent === b[3]) {
        poseBones = { upper: b[4], fore: b[5], hand: b[6] };
      }
    });

    loaded = true;
    setStatus('Gojo ready. Clips: ' + (clipNames.join(', ') || 'none') + '. Scale ' + scale.toFixed(3) + (poseBones ? '. Wave rig OK' : '. Wave rig not found'));
    return true;
  }

  function play(name, fade = 0.5) {
    const a = actions[name];
    if (!a || name === currentName) return;
    a.reset().setEffectiveWeight(1).fadeIn(fade).play();
    if (current) current.fadeOut(fade);
    current = a;
    currentName = name;
  }

  /* ---------- procedural wave: aim two arm bones at a target direction ---------- */
  const _p0 = new THREE.Vector3(), _p1 = new THREE.Vector3(), _cur = new THREE.Vector3(), _tgt = new THREE.Vector3();
  const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qm = new THREE.Quaternion(), _qd = new THREE.Quaternion();
  function aimBone(bone, child, dirInModel, weight) {
    bone.getWorldPosition(_p0);
    child.getWorldPosition(_p1);
    _cur.subVectors(_p1, _p0).normalize();
    model.getWorldQuaternion(_qm);
    _tgt.copy(dirInModel).applyQuaternion(_qm).normalize();
    _qd.setFromUnitVectors(_cur, _tgt);
    bone.getWorldQuaternion(_qa);
    _qa.premultiply(_qd);                       // new world rotation
    bone.parent.getWorldQuaternion(_qb);
    _qb.invert().multiply(_qa);                 // as a local rotation
    bone.quaternion.slerp(_qb, weight);
    bone.updateMatrixWorld(true);
  }
  const dirUpper = new THREE.Vector3(), dirFore = new THREE.Vector3();
  function applyWave(weight, t) {
    if (!poseBones || weight <= 0.001) return;
    model.updateMatrixWorld(true);
    dirUpper.set(-0.5, 0.78, 0.38).normalize();
    aimBone(poseBones.upper, poseBones.fore, dirUpper, weight);
    dirFore.set(-0.12 + 0.6 * Math.sin(t * 7.5), 1.0, 0.22).normalize();
    aimBone(poseBones.fore, poseBones.hand, dirFore, weight);
  }

  /* ---------- where he is, chapter by chapter ---------- */
  const platformSpot = o.platformPos.clone();
  const archSpot = o.platformPos.clone();
  {
    const camAtGojo = journeyAt(0.125).pos;
    const dx = camAtGojo.x - platformSpot.x, dz = camAtGojo.z - platformSpot.z;
    const l = Math.hypot(dx, dz) || 1;
    platformSpot.x += (dx / l) * 2.4;
    platformSpot.z += (dz / l) * 2.4;
    archSpot.x -= (dx / l) * 5.2;   // behind the stone arch, away from the camera
    archSpot.z -= (dz / l) * 5.2;
  }
  const chamberSpot = o.chamberPos.clone();
  const sample = { pos: new THREE.Vector3(), look: new THREE.Vector3(), side: 0, roll: 0 };
  const fwd = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), back = new THREE.Vector3();
  const target = new THREE.Vector3(), comp = new THREE.Vector3(), walkPos = new THREE.Vector3();

  /* entrance sequence: wait -> walk -> wave -> idle (driven by time, triggered by scrolling) */
  let phase = 'wait', phaseT = 0;

  const update = (time, dt, p) => {
    if (!loaded) return;
    mixer.update(dt);

    const vis = smooth(0.07, 0.115, p);
    root.visible = vis > 0.001;
    holder.scale.setScalar(Math.max(easeOutBack(vis), 0.0001));
    if (!root.visible) { placed = false; phase = 'wait'; phaseT = 0; return; }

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

    const wPlat = 1 - smooth(0.165, 0.205, p);
    const wFin = smooth(0.8, 0.9, p);

    /* entrance: walk out from behind the arch, stop, wave */
    phaseT += dt;
    if (phase === 'wait') { phase = 'walk'; phaseT = 0; walkPos.copy(archSpot); }
    let walking = false, waving = 0;
    if (phase === 'walk') {
      const total = archSpot.distanceTo(platformSpot);
      const dur = Math.max(total / CFG.walkSpeed, 0.1);
      const f = clamp(phaseT / dur, 0, 1);
      walkPos.copy(archSpot).lerp(platformSpot, f);
      walking = f < 1;
      if (f >= 1) { phase = 'wave'; phaseT = 0; }
    } else {
      walkPos.copy(platformSpot);
      if (phase === 'wave') {
        const t = phaseT / CFG.waveSeconds;
        waving = smooth(0, 0.12, t) * (1 - smooth(0.82, 1.0, t));
        if (t >= 1) { phase = 'idle'; phaseT = 0; }
      }
    }
    if (wPlat < 0.5 && (phase === 'walk' || phase === 'wave')) { phase = 'idle'; phaseT = 0; }

    target.copy(comp).multiplyScalar(1 - wFin).addScaledVector(chamberSpot, wFin);
    target.multiplyScalar(1 - wPlat).addScaledVector(walkPos, wPlat);

    const floatAmt = 1 - wPlat;
    target.y += Math.sin(time * 1.3) * 0.35 * floatAmt;

    if (!placed) { root.position.copy(target); placed = true; }
    const k = 1 - Math.exp(-dt * (wPlat > 0.5 ? 30 : wFin > 0.5 ? 5 : 7));
    root.position.lerp(target, k);

    /* turn to face the viewer (a little toward the scenery while travelling) */
    const faceCam = Math.atan2(camera.position.x - root.position.x, camera.position.z - root.position.z);
    const yaw = faceCam + CFG.faceOffset - sample.side * 0.4 * (1 - wPlat) * (1 - wFin) * wide;
    const d = ((yaw - root.rotation.y + Math.PI) % TAU + TAU) % TAU - Math.PI;
    root.rotation.y += d * (1 - Math.exp(-dt * 8));
    root.rotation.z = Math.sin(time * 0.9) * 0.035 * floatAmt;

    /* which clip plays (only clips that exist) */
    let want = CFG.clips.idle;
    if (forced && actions[forced]) want = forced;
    else if (walking && wPlat > 0.5 && actions[CFG.clips.walk]) want = CFG.clips.walk;
    else if (p > 0.955 && actions[CFG.clips.finale]) want = CFG.clips.finale;
    play(want, walking ? 0.25 : 0.5);

    /* the wave is applied after the clip, on his own arm bones */
    applyWave(waving, time);

    /* aura strengthens toward the finale, still subtle */
    const fin = smooth(0.9, 1.0, p);
    aura.material.uniforms.uIntensity.value = 0.3 + fin * 0.35;
    glow.material.opacity = 0.16 + fin * 0.2;

    /* a red-and-blue energy burst every 9 seconds */
    const cyc = time % 9;
    if (cyc < 1.6) { burst.uniforms.uBurst.value = cyc / 1.6; burst.uniforms.uAlpha.value = 1; }
    else { burst.uniforms.uAlpha.value = 0; }
  };

  return {
    root, update, load,
    get status() { return status + (currentName ? ' | playing: ' + currentName : '') + (phase ? ' | entrance: ' + phase : ''); },
    get clipNames() { return clipNames; },
  };
}
