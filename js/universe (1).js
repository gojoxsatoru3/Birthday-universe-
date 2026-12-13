/* =========================================================
   BIRTHDAY UNIVERSE — js/universe.js   (REPLACES the old file)
   The conductor of the 3D world. It builds ONE connected universe:
   deep space with warped nebulae and distant galaxies, planets, a sea of
   clouds and mist, floating islands with ancient ruins, the big island with
   the Eternal Sky Citadel and its waterfalls, floating books / clocks /
   gifts / crystals, the portal, the gift chamber, Gojo, and the red-and-blue
   magic.

   New in this version:
   - a lighting studio (reflection map) for believable materials
   - one soft shadow-casting sun that follows the story (medium/high tiers)
   - atmospheric height fog and anti-tiling on stone, rock and grass
   - dark-glass windows, layered cliffs, varied forests

   If one part fails to build, the rest of the world still appears
   (add  ?debug  to the link to see which part failed).
   ========================================================= */

import * as THREE from 'three';
import { LANDMARKS, journeyAt } from './camera.js';
import { rng, TAU, xf, box, paint, merge } from './geo.js';
import * as TX from './textures.js';
import { shared, createHalos, createFallingSpray } from './effects.js';
import { createIsland, createRuin, createWaterfall } from './islands.js';
import { createCastle } from './castle.js';
import { createCrystals, createFloatingObjects, createArmillary, createDebris, createMagicCircle } from './props.js';
import { createPortal, createChamberTemple, createFinale } from './portal.js';
import {
  buildPathSamples, pathDistance, createSky, addGalaxies, createStars, createNebulaCards, createSuns, createPlanets,
  createClouds, islandCloudSpecs, worldCloudSpecs, createDust, SUN_POSITION,
} from './cosmos.js';
import { patchWorldMaterial, createEnvironment, applyEnv, FLAGS } from './materials.js';
import { createGojo } from './gojo.js';

const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);

/* Small islands with ancient ruins: x, y(top), z, radius, kind */
const ISLETS = [
  [-58, -4, -262, 13, 'colonnade'],
  [40, 16, -338, 11, 'arch'],
  [-42, 26, -372, 9, 'obelisk'],
  [36, -20, -250, 8, 'shrine'],
  [100, 60, -430, 15, 'tower'],
  [-86, 34, -470, 17, 'colonnade'],
  [-120, 22, -560, 12, 'shrine'],
  [82, -14, -540, 10, 'obelisk'],
  [128, -2, -700, 12, 'colonnade'],
  [150, 36, -820, 14, 'arch'],
  [70, 6, -880, 9, 'obelisk'],
  [-92, 66, -640, 10, 'shrine'],
  [-30, 70, -730, 13, 'tower'],
  [-190, 58, -620, 9, 'colonnade'],
  [-215, 64, -770, 8, 'arch'],
];

function shadowFlags(obj, cast, receive) {
  obj.traverse((m) => {
    if (m.isMesh) { m.castShadow = cast; m.receiveShadow = receive; }
  });
}

export async function createUniverse({ scene, camera, renderer, quality, onStep }) {
  const d = quality.density;
  const low = quality.tier === 'low';
  const params = new URLSearchParams(window.location.search);
  const lightBoost = parseFloat(params.get('light')) || 1;
  const failed = [];
  const updaters = [];
  const state = { status: '' };
  const wait = () => new Promise((r) => setTimeout(r, 0));
  const step = async (pct, msg) => { onStep(pct, msg); await wait(); };
  const safe = async (name, fn) => {
    try { return await fn(); } catch (e) { console.error('[universe] ' + name + ' failed:', e); failed.push(name); return null; }
  };
  const addUpdater = (name, fn) => updaters.push({ name, fn, errors: 0 });
  shared.uPixelRatio.value = renderer.getPixelRatio();

  /* ---------- fog and lights ---------- */
  const fog = new THREE.FogExp2(0x0b1236, 0.0013);
  scene.fog = fog;
  scene.add(new THREE.HemisphereLight(0x5a6cd0, 0x2a1838, 0.7 * lightBoost));
  const key = new THREE.DirectionalLight(0xcfe0ff, 2.6 * lightBoost);
  key.position.copy(SUN_POSITION);
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight(0xff5a78, 0.4 * lightBoost);
  fill.position.set(-200, -60, 200);
  scene.add(fill);
  if (quality.shadows) {
    key.castShadow = true;
    key.shadow.mapSize.set(quality.shadowMap, quality.shadowMap);
    key.shadow.camera.near = 20;
    key.shadow.camera.far = 760;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.35;
  }

  /* ---------- textures (all drawn by code) ---------- */
  await step(2, 'Painting the nebula sky…');
  const skySize = quality.tier === 'high' ? [1024, 512] : quality.tier === 'medium' ? [768, 384] : [512, 256];
  const skyTex = await TX.makeSkyTexture(skySize[0], skySize[1]);
  await step(14, 'Carving stone and roof tiles…');
  const S = low ? 256 : 512;
  const stoneTex = TX.makeStoneTextures(S);
  await TX.tick();
  const roofTex = TX.makeRoofTexture(256);
  const rockTex = TX.makeRockTexture(256);
  const grassTex = TX.makeGrassTexture(256);
  await TX.tick();
  await step(24, 'Growing grass and drawing runes…');
  const runeTex = TX.makeRuneTextures();
  const circleTex = TX.makeMagicCircleTexture(512);
  const roseTex = TX.makeRoseWindowTexture(512);
  const clockTex = TX.makeClockTexture(256);
  const waterTex = TX.makeWaterTexture();
  const glowTex = TX.makeGlowTexture(64);
  const smokeTex = TX.makeSmokeTexture(256);
  const cloudTex = TX.makeCloudTexture(256);
  await TX.tick();
  await step(32, 'Shaping planets and galaxies…');
  const planetTex = {
    gas: TX.makePlanetTexture('gas'), moon: TX.makePlanetTexture('moon'),
    ember: TX.makePlanetTexture('ember'), ice: TX.makePlanetTexture('ice'), ring: TX.makeRingTexture(),
  };
  const galaxyTex = [TX.makeGalaxyTexture(1, 0.6, 0.42, 0), TX.makeGalaxyTexture(2, -0.4, 0.55, 40), TX.makeGalaxyTexture(3, 1.1, 0.35, -20)];
  await TX.tick();

  /* reflections: a small lighting studio, rendered once */
  let envMap = null;
  await safe('environment', async () => { envMap = createEnvironment(renderer); });

  /* ---------- shared materials ---------- */
  const mats = {
    grass: new THREE.MeshStandardMaterial({ map: grassTex, vertexColors: true, roughness: 0.95 }),
    rock: new THREE.MeshStandardMaterial({ map: rockTex, vertexColors: true, roughness: 0.96 }),
    tree: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
    stone: new THREE.MeshStandardMaterial({ map: stoneTex.map, bumpMap: stoneTex.bump, bumpScale: 1.5, vertexColors: true, roughness: 0.88 }),
    roof: new THREE.MeshStandardMaterial({ map: roofTex, vertexColors: true, roughness: 0.5, metalness: 0.15 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.32, metalness: 0.55 }),
    glass: new THREE.MeshBasicMaterial({ vertexColors: true }),
    glassDark: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.75 }),
    cloth: new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }),
  };
  if (envMap) {
    applyEnv(mats.grass, envMap, 0.3);
    applyEnv(mats.rock, envMap, 0.4);
    applyEnv(mats.tree, envMap, 0.3);
    applyEnv(mats.stone, envMap, 0.55);
    applyEnv(mats.roof, envMap, 0.85);
    applyEnv(mats.gold, envMap, 1.3);
    applyEnv(mats.glassDark, envMap, 1.6);
    applyEnv(mats.cloth, envMap, 0.3);
  }
  /* atmospheric height fog on everything lit; anti-tiling on textured surfaces */
  ['grass', 'rock', 'tree', 'stone', 'roof', 'gold', 'glassDark', 'cloth'].forEach((k) => patchWorldMaterial(mats[k]));
  const waterMat = new THREE.ShaderMaterial({
    uniforms: { uTime: shared.uTime, uMap: { value: waterTex } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uTime; uniform sampler2D uMap; varying vec2 vUv;
      void main() {
        float s1 = texture2D(uMap, vec2(vUv.x * 2.0, vUv.y * 3.0 + uTime * 0.9)).r;
        float s2 = texture2D(uMap, vec2(vUv.x * 5.0 + 0.3, vUv.y * 1.5 + uTime * 1.4)).r;
        float edge = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
        float bottom = smoothstep(0.0, 0.3, vUv.y);
        float a = (0.3 + 0.7 * s1) * (0.5 + 0.5 * s2) * edge * bottom * (0.45 + 0.55 * smoothstep(0.0, 0.9, vUv.y)) * 0.85;
        vec3 col = mix(vec3(0.5, 0.78, 1.0), vec3(1.0), s1 * 0.7);
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });

  /* ---------- space: sky, galaxies, stars, nebulae, suns, planets ---------- */
  await step(44, 'Lighting stars and planets…');
  const samples = buildPathSamples();
  const sky = createSky(skyTex);
  addGalaxies(sky, galaxyTex);
  scene.add(sky);
  scene.add(createStars(d));
  scene.add(createSuns(glowTex));
  let nebula = null, dust = null;
  await safe('nebula', async () => { nebula = createNebulaCards(smokeTex, Math.max(3, Math.round(8 * d)), samples); scene.add(nebula); });
  await safe('planets', async () => {
    const planets = createPlanets(planetTex, quality);
    scene.add(planets.group);
    addUpdater('planets', (t, dt) => planets.update(dt));
  });
  await safe('dust', async () => { dust = createDust(d); scene.add(dust); });

  const rand = rng(2024);
  const cloudSpecs = worldCloudSpecs(rand, d, samples);
  const halos = [];
  const crystalClusters = [];
  const sprays = [];
  const interactables = { crystals: [], objects: null };
  const cloudsAround = (x, y, z, r, n) => cloudSpecs.push(...islandCloudSpecs(rand, x, y, z, r, Math.max(2, Math.round(n * d))));

  /* ---------- the big island with the citadel ---------- */
  await step(56, 'Raising the floating island and citadel…');
  const isl = V(LANDMARKS.island);
  const castlePos = V(LANDMARKS.castle);
  const castleRel = castlePos.clone().sub(isl);
  const CASTLE_YAW = 1.03;
  let mainIsland = null;
  await safe('main island', async () => {
    const roadX = (z) => castleRel.x + z * Math.sin(CASTLE_YAW);
    const roadZ = (z) => castleRel.z + z * Math.cos(CASTLE_YAW);
    mainIsland = createIsland({
      radius: LANDMARKS.islandRadius, depth: 78, seed: 3, amp: 3.2, flatR: 34,
      segs: low ? 72 : 112, ringsTop: 20, ringsBody: low ? 30 : 44, bands: 8, mats,
      trees: 120 * d, rocks: 34 * d, chunks: Math.round(18 * d), stalactites: 26 * d, treeScale: 1.2,
      castShadow: quality.shadows, receiveShadow: quality.shadows,
      exclude: [
        { x: castleRel.x, z: castleRel.z, r: 48 },
        { x: roadX(40), z: roadZ(40), r: 9 },
        { x: roadX(50), z: roadZ(50), r: 9 },
      ],
    });
    mainIsland.group.position.copy(isl);
    scene.add(mainIsland.group);

    /* waterfalls pour off the rim into the cloud sea */
    const baseTh = Math.atan2(LANDMARKS.waterfall[2] - isl.z, LANDMARKS.waterfall[0] - isl.x);
    const falls = [[baseTh, 9, 74], [baseTh + 2.3, 6, 70], [baseTh - 2.2, 5, 66]];
    falls.slice(0, low ? 2 : 3).forEach(([th, width, height], i) => {
      const rim = mainIsland.rimR(th);
      const hy = mainIsland.heightAt(Math.cos(th) * rim * 0.93, Math.sin(th) * rim * 0.93);
      const origin = new THREE.Vector3(isl.x + Math.cos(th) * rim * 0.99, isl.y + (hy === null ? 0 : hy) - 0.8, isl.z + Math.sin(th) * rim * 0.99);
      const out = new THREE.Vector3(Math.cos(th), 0, Math.sin(th));
      scene.add(createWaterfall({ origin, out, width, height, material: waterMat }));
      const foot = origin.clone().add(out.clone().multiplyScalar(3.2));
      const top = createFallingSpray({ count: Math.floor(70 * d) + 20, height: 8, radius: width * 0.4, speed: 0.5, out: out.clone().multiplyScalar(0.8), seed: 7 + i });
      top.position.copy(origin);
      const bottom = createFallingSpray({ count: Math.floor(90 * d) + 20, height: 14, radius: width * 0.7, speed: 0.35, out: out.clone().multiplyScalar(0.4), seed: 17 + i });
      bottom.position.set(foot.x, origin.y - height + 12, foot.z);
      scene.add(top, bottom);
      sprays.push(top, bottom);
      cloudSpecs.push({ x: foot.x, y: origin.y - height + 2, z: foot.z, w: 46, h: 30, color: 0xc9dcff, a: 0.5 });
      cloudSpecs.push({ x: foot.x + out.x * 8, y: origin.y - height + 6, z: foot.z + out.z * 8, w: 36, h: 26, color: 0xb6c8ff, a: 0.42 });
      /* mist where the water leaves the rim */
      cloudSpecs.push({ x: origin.x + out.x * 5, y: origin.y - 4, z: origin.z + out.z * 5, w: 26, h: 16, color: 0xd5e4ff, a: 0.3 });
    });

    /* low mist hugging the rim and the road to the gate */
    const mr = rng(321);
    for (let i = 0; i < Math.round(16 * d) + 4; i++) {
      const th = mr() * TAU, rim = mainIsland.rimR(th);
      cloudSpecs.push({
        x: isl.x + Math.cos(th) * rim * (0.9 + mr() * 0.25), y: isl.y - 2 + mr() * 9, z: isl.z + Math.sin(th) * rim * (0.9 + mr() * 0.25),
        w: 50 + mr() * 50, h: 14 + mr() * 8, color: 0x9fb4ff, a: 0.14 + mr() * 0.1,
      });
    }

    /* crystals around the rim, and hanging under the island */
    const rr = rng(5);
    for (let i = 0; i < 9; i++) {
      const th = (i / 9) * TAU + rr() * 0.5;
      const rim = mainIsland.rimR(th);
      const x = Math.cos(th) * rim * 0.84, z = Math.sin(th) * rim * 0.84;
      const y = mainIsland.heightAt(x, z);
      if (y === null) continue;
      crystalClusters.push({ x: isl.x + x, y: isl.y + y, z: isl.z + z, scale: 1.1 + rr() * 1.2, color: i % 3, n: 6 });
    }
    for (let i = 0; i < 6; i++) {
      const p = mainIsland.bodyPoint(rr() * TAU, 0.3 + rr() * 0.35);
      crystalClusters.push({ x: isl.x + p.x, y: isl.y + p.y, z: isl.z + p.z, scale: 1.2 + rr() * 0.8, color: i % 2 ? 0 : 1, n: 5, down: true });
    }
    cloudsAround(isl.x, isl.y - 50, isl.z, 62, 9);
  });

  await safe('castle', async () => {
    const castle = createCastle({ mats, roseTexture: roseTex, seed: 7 });
    castle.group.position.set(castlePos.x, castlePos.y + 1.0, castlePos.z);
    castle.group.rotation.y = CASTLE_YAW;
    castle.group.add(createHalos(castle.halos, { scale: low ? 0.7 : 0.85 }));
    scene.add(castle.group);
    addUpdater('castle', (t) => castle.update(t));
  });

  /* ---------- Gojo's platform ---------- */
  await step(68, 'Building Gojo\'s platform…');
  const gojoPos = V(LANDMARKS.gojo);
  let platformPos = gojoPos.clone();
  await safe('gojo platform', async () => {
    const pl = createIsland({
      radius: 14, depth: 20, seed: 11, amp: 0.9, flatR: 9, segs: 48, ringsTop: 10, ringsBody: 16, bands: 4,
      mats, trees: 0, rocks: 3, chunks: 0, stalactites: 0, merged: true,
      castShadow: false, receiveShadow: quality.shadows,
    });
    pl.group.position.set(gojoPos.x, gojoPos.y - pl.topY, gojoPos.z);
    scene.add(pl.group);
    const dais = new THREE.Mesh(
      merge([paint(xf(new THREE.CylinderGeometry(7, 7.6, 0.8, 36), { y: 0.4 }), 0xb8bdc9, 0.1, rng(1))]),
      mats.stone
    );
    dais.position.set(gojoPos.x, gojoPos.y, gojoPos.z);
    dais.castShadow = true; dais.receiveShadow = true;
    scene.add(dais);
    platformPos = new THREE.Vector3(gojoPos.x, gojoPos.y + 0.8, gojoPos.z);
    const camAt = new THREE.Vector3(33, -3, -157);
    const toCam = Math.atan2(camAt.x - gojoPos.x, camAt.z - gojoPos.z);
    const arch = createRuin('arch', 0.95, 4, mats.stone);
    arch.position.set(gojoPos.x - Math.sin(toCam) * 6.5, gojoPos.y + 0.6, gojoPos.z - Math.cos(toCam) * 6.5);
    arch.rotation.y = toCam;
    scene.add(arch);
    const circle = createMagicCircle(6.2, circleTex, 0xbfd8ff);
    circle.mesh.position.set(gojoPos.x, gojoPos.y + 0.95, gojoPos.z);
    scene.add(circle.mesh);
    addUpdater('platform circle', (t) => circle.update(t));
    crystalClusters.push({ x: gojoPos.x + 9, y: gojoPos.y + 0.2, z: gojoPos.z + 2, scale: 1.0, color: 0, n: 6 });
    crystalClusters.push({ x: gojoPos.x - 8, y: gojoPos.y + 0.2, z: gojoPos.z - 6, scale: 0.9, color: 2, n: 5 });
    cloudsAround(gojoPos.x, gojoPos.y - 12, gojoPos.z, 14, 10);
  });

  /* ---------- floating islets with ancient ruins ---------- */
  await step(76, 'Placing ancient ruins in the sky…');
  await safe('islets', async () => {
    const keep = Math.max(6, Math.round(ISLETS.length * (0.5 + 0.5 * d)));
    let made = 0;
    for (let i = 0; i < ISLETS.length && made < keep; i++) {
      const [x, y, z, r, kind] = ISLETS[i];
      const depth = r * 1.5;
      if (pathDistance(samples, x, y - depth * 0.35, z) < r * 1.15 + 12) continue;
      const is = createIsland({
        radius: r, depth, seed: 20 + i, amp: r * 0.07, flatR: r * 0.5,
        segs: low ? 36 : 56, ringsTop: 8, ringsBody: 14, bands: 4, mats,
        merged: true, trees: kind === 'tower' || kind === 'shrine' ? 6 * d : 10 * d, rocks: 0, chunks: 0, stalactites: 0, treeScale: 0.7,
        exclude: [{ x: 0, z: 0, r: r * 0.5 }],
      });
      is.group.position.set(x, y - is.topY, z);
      scene.add(is.group);
      const ruin = createRuin(kind, Math.max(0.55, r / 17), i + 3, mats.stone);
      ruin.position.set(x, y + 0.2, z);
      ruin.rotation.y = i * 1.3;
      ruin.castShadow = false; ruin.receiveShadow = false;
      scene.add(ruin);
      crystalClusters.push({ x: x + r * 0.6, y: y, z: z + r * 0.3, scale: 0.8 + (i % 3) * 0.2, color: i % 3, n: 5 });
      cloudsAround(x, y - depth * 0.7, z, r, 3);
      made++;
    }
  });

  /* ---------- portal, chamber, finale ---------- */
  await step(84, 'Opening the portal and gift chamber…');
  const chamberTarget = V(LANDMARKS.chamber);
  const chamberTopY = 80;
  let chamberSpot = new THREE.Vector3(chamberTarget.x, chamberTopY + 6, chamberTarget.z);
  await safe('portal', async () => {
    const portal = createPortal({ rune: runeTex, mats, envMap, density: d });
    portal.group.position.copy(V(LANDMARKS.portal));
    scene.add(portal.group);
    addUpdater('portal', (t) => portal.update(t));
    cloudsAround(LANDMARKS.portal[0], LANDMARKS.portal[1] - 60, LANDMARKS.portal[2], 30, 4);
  });

  let chamberFloorY = chamberTopY;
  await safe('chamber', async () => {
    const ci = createIsland({
      radius: 38, depth: 36, seed: 31, amp: 1.2, flatR: 30, segs: low ? 56 : 72, ringsTop: 12, ringsBody: 22, bands: 5,
      mats, trees: 0, rocks: 4 * d, chunks: 6, stalactites: 14 * d,
      castShadow: false, receiveShadow: quality.shadows,
    });
    ci.group.position.set(chamberTarget.x, chamberTopY - ci.topY, chamberTarget.z);
    scene.add(ci.group);
    const temple = createChamberTemple({ mats, envMap });
    temple.group.position.set(chamberTarget.x, chamberTopY - 0.3, chamberTarget.z);
    shadowFlags(temple.group, true, true);
    scene.add(temple.group);
    addUpdater('temple', (t) => temple.update(t));
    chamberFloorY = chamberTopY - 0.3;
    chamberSpot = new THREE.Vector3(chamberTarget.x, chamberFloorY + temple.pedestalTop + 1.4, chamberTarget.z);
    const circle = createMagicCircle(20, circleTex, 0xbfe6ff);
    circle.mesh.position.set(chamberTarget.x, chamberFloorY + 1.85, chamberTarget.z);
    scene.add(circle.mesh);
    addUpdater('chamber circle', (t) => circle.update(t));

    /* floating stepping-stones from the portal to the chamber */
    const rr = rng(77);
    const slabs = [];
    for (let i = 0; i < 9; i++) {
      slabs.push(paint(xf(box(5 + rr() * 3, 1.2, 4 + rr() * 3, 4), { x: -163 - i * 6.6, y: 76 - Math.sin(i * 1.3) * 1.6 + i * 0.25, z: -700 + (rr() - 0.5) * 4, ry: rr() * 0.6 }), 0xa9aebb, 0.3, rr));
    }
    scene.add(new THREE.Mesh(merge(slabs), mats.stone));
    cloudsAround(chamberTarget.x, chamberTopY - 40, chamberTarget.z, 38, 8);
  });

  await safe('finale', async () => {
    const finale = createFinale({ glowTexture: glowTex, density: d });
    finale.group.position.set(chamberTarget.x, chamberSpot.y + 2.6, chamberTarget.z);
    scene.add(finale.group);
    addUpdater('finale', (t, dt, p) => finale.update(t, p));
  });

  /* ---------- floating books, clocks, gifts, crystals, armillary ---------- */
  await step(90, 'Scattering books, clocks and gifts…');
  await safe('floating objects', async () => {
    const r = rng(404);
    const items = [];
    const Dd = LANDMARKS.discovery;
    const place = (type, cx, cy, cz, spread, n) => {
      let made = 0, tries = 0;
      while (made < n && tries < n * 30) {
        tries++;
        const a = r() * TAU, dist = 10 + r() * spread;
        const x = cx + Math.cos(a) * dist, y = cy + (r() - 0.5) * 36, z = cz + Math.sin(a) * dist * 1.4;
        if (pathDistance(samples, x, y, z) < 7) continue;
        items.push({ type, x, y, z, s: type === 'gift' ? 1.1 + r() * 0.7 : 1.3 + r() * 0.9 });
        made++;
      }
    };
    place('book', Dd[0], Dd[1], Dd[2], 55, Math.round(16 * d) + 4);
    place('clock', Dd[0], Dd[1], Dd[2], 55, Math.round(9 * d) + 3);
    place('gift', Dd[0], Dd[1], Dd[2], 55, Math.round(12 * d) + 3);
    place('book', -30, 42, -655, 30, Math.round(6 * d) + 2);
    place('clock', 100, 20, -790, 40, Math.round(4 * d) + 2);
    for (let i = 0; i < Math.round(24 * d) + 6; i++) {
      const a = (i / (Math.round(24 * d) + 6)) * TAU + r() * 0.3;
      const rad = 14 + r() * 14;
      items.push({ type: 'gift', x: chamberTarget.x + Math.cos(a) * rad, y: chamberTarget.y - 8 + r() * 22, z: chamberTarget.z + Math.sin(a) * rad, s: 1.2 + r() * 1.0 });
    }
    const objs = createFloatingObjects(items, { envMap, clockTexture: clockTex });
    scene.add(objs.group);
    interactables.objects = objs.items;
    let frame = 0;
    addUpdater('floating objects', (t) => {
      if (frame++ % 20 === 0) {
        const near = items.some((it) => (it.x - camera.position.x) ** 2 + (it.y - camera.position.y) ** 2 + (it.z - camera.position.z) ** 2 < 340 * 340);
        objs.setActive(near);
      }
      objs.update(t);
    });
  });

  await safe('armillary', async () => {
    const a1 = createArmillary(7, envMap);
    a1.group.position.set(-38, 14, -318);
    const a2 = createArmillary(5, envMap);
    a2.group.position.set(150, 25, -790);
    scene.add(a1.group, a2.group);
    halos.push({ x: -38, y: 14, z: -318, size: 5, color: 0x7fd0ff }, { x: 150, y: 25, z: -790, size: 4, color: 0x7fd0ff });
    addUpdater('armillary', (t) => { a1.update(t); a2.update(t + 3); });
  });

  await safe('play field crystals', async () => {
    const r = rng(606);
    const P = LANDMARKS.playField;
    let made = 0, tries = 0;
    const n = Math.round(22 * d) + 6;
    while (made < n && tries < n * 30) {
      tries++;
      const a = r() * TAU, dist = 8 + r() * 60;
      const x = P[0] + Math.cos(a) * dist, y = P[1] + (r() - 0.5) * 40, z = P[2] + Math.sin(a) * dist;
      if (pathDistance(samples, x, y, z) < 12) continue;
      const c = { x, y, z, scale: 0.8 + r() * 0.9, color: made % 3, n: 5 };
      crystalClusters.push(c);
      interactables.crystals.push(c);
      made++;
    }
  });

  await safe('debris', async () => {
    const r = rng(707);
    const list = [];
    const n = Math.round(70 * d) + 14;
    let tries = 0;
    while (list.length < n && tries < n * 20) {
      tries++;
      const pt = samples[Math.floor(r() * samples.length)];
      const a = r() * TAU, dist = 20 + r() * 70;
      const x = pt.x + Math.cos(a) * dist, y = pt.y + (r() - 0.5) * 60, z = pt.z + Math.sin(a) * dist;
      if (pathDistance(samples, x, y, z) < 14) continue;
      list.push({ x, y, z, s: 0.8 + r() * r() * 3.2 });
    }
    const dm = new THREE.MeshStandardMaterial({ color: 0x8d877f, roughness: 0.95, flatShading: true });
    applyEnv(dm, envMap, 0.3);
    scene.add(createDebris(list, dm));
  });

  await safe('crystals', async () => {
    const cr = createCrystals(crystalClusters, { envMap });
    scene.add(cr.group);
    halos.push(...cr.halos);
  });
  await safe('halos', async () => { scene.add(createHalos(halos, { scale: low ? 0.7 : 0.85 })); });

  /* ---------- clouds and mist (one batch for the whole world) ---------- */
  await step(95, 'Drifting clouds into place…');
  let cloudMesh = null;
  await safe('clouds', async () => {
    const maxClouds = low ? 190 : quality.tier === 'medium' ? 290 : 440;
    const specs = cloudSpecs.length > maxClouds ? cloudSpecs.filter((_, i) => i % Math.ceil(cloudSpecs.length / maxClouds) === 0) : cloudSpecs;
    cloudMesh = createClouds(specs, cloudTex, { color: fog.color, density: fog.density });
    scene.add(cloudMesh);
  });

  /* ---------- Gojo (loads in the background so the world appears first) ---------- */
  const gojo = createGojo({
    camera, quality, glowTexture: glowTex, platformPos, chamberPos: chamberSpot, envMap,
    onStatus: (s) => { state.status = s; },
  });
  scene.add(gojo.root);
  addUpdater('gojo', (t, dt, p) => gojo.update(t, dt, p));
  gojo.load().catch((e) => { console.warn('Gojo failed to load', e); state.status = 'Gojo failed: ' + (e && e.message); });

  /* ---------- ONE shared warm/cool light that moves to wherever the camera is ---------- */
  const siteLight = new THREE.PointLight(0xffb26b, 0, 140, 2);
  scene.add(siteLight);
  const sites = [
    { pos: new THREE.Vector3(castlePos.x + 14 * Math.sin(CASTLE_YAW), castlePos.y + 14, castlePos.z + 14 * Math.cos(CASTLE_YAW)), color: new THREE.Color(0x7fa8ff), intensity: 260 * lightBoost, range: 150 },
    { pos: V(LANDMARKS.portal).add(new THREE.Vector3(14, 0, 0)), color: new THREE.Color(0x7aa8ff), intensity: 800 * lightBoost, range: 120 },
    { pos: new THREE.Vector3(chamberTarget.x, chamberFloorY + 16, chamberTarget.z), color: new THREE.Color(0xb9a8ff), intensity: 800 * lightBoost, range: 130 },
  ];
  addUpdater('site light', (t, dt) => {
    let best = 0, bd = Infinity;
    sites.forEach((s, i) => { const dd = s.pos.distanceTo(camera.position); if (dd < bd) { bd = dd; best = i; } });
    const s = sites[best];
    const fade = 1 - Math.min(Math.max((bd - s.range * 0.5) / (s.range * 0.5), 0), 1);
    const k = 1 - Math.exp(-dt * 3);
    siteLight.position.lerp(s.pos, k);
    siteLight.color.lerp(s.color, k);
    siteLight.intensity += (s.intensity * fade - siteLight.intensity) * k;
  });

  /* ---------- the sun's shadow follows the story ---------- */
  if (quality.shadows) {
    const sunDir = SUN_POSITION.clone().normalize();
    const tmp = { pos: new THREE.Vector3(), look: new THREE.Vector3(), side: 0, roll: 0 };
    const focus = new THREE.Vector3();
    let curSize = 0;
    addUpdater('shadow focus', (t, dt, p) => {
      let size;
      if (p < 0.2) { focus.copy(platformPos); size = 28; }
      else if (p > 0.86) { focus.copy(chamberSpot); size = 52; }
      else { journeyAt(p, tmp); focus.copy(tmp.look); size = 100; }
      const snap = size / 200;
      focus.set(Math.round(focus.x / snap) * snap, Math.round(focus.y / snap) * snap, Math.round(focus.z / snap) * snap);
      key.target.position.copy(focus);
      key.position.copy(focus).addScaledVector(sunDir, 320);
      key.target.updateMatrixWorld();
      if (size !== curSize) {
        const c = key.shadow.camera;
        c.left = -size; c.right = size; c.top = size; c.bottom = -size;
        c.updateProjectionMatrix();
        curSize = size;
      }
    });
  }

  if (failed.length) console.warn('[universe] parts that failed to build:', failed.join(', '));

  /* ---------- every frame ---------- */
  let loadLevel = 0;
  let pxTimer = 0;
  return {
    interactables,
    failed,
    update(time, delta, progress) {
      shared.uTime.value = time;
      pxTimer += delta;
      if (pxTimer > 1) { shared.uPixelRatio.value = renderer.getPixelRatio(); pxTimer = 0; }
      sky.position.copy(camera.position);
      for (let i = updaters.length - 1; i >= 0; i--) {
        const u = updaters[i];
        try { u.fn(time, delta, progress); } catch (e) {
          u.errors++;
          if (u.errors === 1) console.error('[universe] update "' + u.name + '" failed:', e);
          if (u.errors > 3) updaters.splice(i, 1);
        }
      }
    },
    reduceLoad() {
      loadLevel++;
      if (loadLevel === 1) { if (nebula) nebula.visible = false; if (dust) dust.visible = false; }
      if (loadLevel === 2) { sprays.forEach((s) => { s.visible = false; }); }
    },
    get status() {
      return state.status + (failed.length ? '\nfailed parts: ' + failed.join(', ') : '') + (FLAGS.safe ? '\nSAFE MODE' : '');
    },
  };
}
