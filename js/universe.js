/* =========================================================
   BIRTHDAY UNIVERSE — js/universe.js   (REPLACES the old file)
   Builds ONE connected world and runs it every frame:
   space (warped nebula, galaxies, planets), a sea of clouds and mist,
   floating islands with ruins, the big island with the dark Gothic citadel
   and waterfalls, a rock ledge with a resting rock beside the waterfall, real
   branching trees, mineral crystals, floating books / clocks / gifts,
   the portal, the gift chamber, Gojo, and subtle red-and-blue magic.

   New in this version:
   - the vegetation is one shared forest (flora.js), crystals are mineral
     formations (crystals.js), islands are placed from world positions
   - Gojo gets anchors (platform, castle gate, rock ledge, pedestal)
   - special objects can be tapped (interact.js)
   - visitor camera controls and music are passed in from main.js
   If one part fails to build, the rest still appears (?debug shows which).
   ========================================================= */

import * as THREE from 'three';
import { LANDMARKS, journeyAt } from './camera.js';
import { rng, TAU, xf, box, cyl, paint, merge } from './geo.js';
import * as TX from './textures.js';
import { shared, createHalos, createFallingSpray } from './effects.js';
import { createIsland, createRuin, createWaterfall } from './islands.js';
import { createCastle } from './castle.js';
import { createFlora } from './flora.js';
import { createCrystalSystem } from './crystals.js';
import { createFloatingObjects, createArmillary, createDebris, createMagicCircle, createChest, createHeroBook } from './props.js';
import { createPortal, createChamberTemple, createFinale } from './portal.js';
import {
  buildPathSamples, pathDistance, createSky, addGalaxies, createStars, createNebulaCards, createSuns, createPlanets,
  createClouds, islandCloudSpecs, worldCloudSpecs, createDust, SUN_POSITION,
} from './cosmos.js';
import { patchWorldMaterial, createEnvironment, applyEnv, FLAGS } from './materials.js';
import { createGojo } from './gojo.js';
import { createInteractions } from './interact.js';
import { INTERACTIONS, CRYSTAL_GOAL } from './content.js';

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
  obj.traverse((m) => { if (m.isMesh) { m.castShadow = cast; m.receiveShadow = receive; } });
}
/* =========================================================
   SMALL FLOATING BIRTHDAY DISPLAY
   Cake, candle, cup and three little presents.
   ========================================================= */
function createBirthdayDisplay() {
  const group = new THREE.Group();

  const cakeMat = new THREE.MeshStandardMaterial({
    color: 0x8c4c78, roughness: 0.72
  });
  const icingMat = new THREE.MeshStandardMaterial({
    color: 0xffd8e5, roughness: 0.55
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe9bd65, roughness: 0.35, metalness: 0.45
  });
  const candleMat = new THREE.MeshStandardMaterial({
    color: 0x9edcff, roughness: 0.4
  });
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xffb34d, toneMapped: false
  });
  const cupMat = new THREE.MeshStandardMaterial({
    color: 0x4c9fe8, roughness: 0.3, metalness: 0.18
  });

  // Small birthday cake
  const bottom = new THREE.Mesh(
    new THREE.CylinderGeometry(1.05, 1.12, 0.72, 32),
    cakeMat
  );
  bottom.position.y = 0.38;
  group.add(bottom);

  const top = new THREE.Mesh(
    new THREE.CylinderGeometry(0.76, 0.82, 0.52, 32),
    icingMat
  );
  top.position.y = 0.98;
  group.add(top);

  const icingRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.77, 0.09, 8, 32),
    icingMat
  );
  icingRing.rotation.x = Math.PI / 2;
  icingRing.position.y = 1.24;
  group.add(icingRing);

  // Candle and flame
  const candle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, 0.55, 12),
    candleMat
  );
  candle.position.set(0, 1.75, 0);
  group.add(candle);

  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.13, 0.34, 10),
    flameMat
  );
  flame.position.set(0, 2.19, 0);
  group.add(flame);

  // Blue cup
  const cup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.25, 0.48, 20, 1, true),
    cupMat
  );
  cup.position.set(1.65, 0.27, 0.15);
  group.add(cup);

  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(0.23, 0.065, 8, 20),
    cupMat
  );
  handle.rotation.y = Math.PI / 2;
  handle.position.set(1.96, 0.3, 0.15);
  group.add(handle);

  // Three small presents
  const giftColors = [0x345fbd, 0xb34a67, 0x7352b5];
  const giftPositions = [
    [-1.65, 0.32, 0.25],
    [-2.55, 0.25, -0.25],
    [-1.95, 0.28, 1.15],
  ];

  giftPositions.forEach((p, i) => {
    const gift = new THREE.Group();

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.58, 0.68),
      new THREE.MeshStandardMaterial({
        color: giftColors[i],
        roughness: 0.48
      })
    );
    body.position.y = 0.29;
    gift.add(body);

    const ribbon = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.6, 0.72),
      goldMat
    );
    ribbon.position.y = 0.3;
    gift.add(ribbon);

    const ribbonCross = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.6, 0.14),
      goldMat
    );
    ribbonCross.position.y = 0.3;
    gift.add(ribbonCross);

    gift.position.set(p[0], p[1], p[2]);
    group.add(gift);
  });

  return group;
}
function createBirthdayDisplay() {
  const group = new THREE.Group();

  const cakeMat = new THREE.MeshStandardMaterial({
    color: 0xf0b7c9,
    roughness: 0.72
  });
  const icingMat = new THREE.MeshStandardMaterial({
    color: 0xffe5ee,
    roughness: 0.55
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd9ad62,
    metalness: 0.55,
    roughness: 0.35
  });
  const cupMat = new THREE.MeshStandardMaterial({
    color: 0x9bc9ed,
    roughness: 0.3,
    metalness: 0.12
  });

  // Small two-layer birthday cake
  const bottom = new THREE.Mesh(
    new THREE.CylinderGeometry(1.25, 1.3, 0.75, 32),
    cakeMat
  );
  bottom.position.y = 0.55;
  group.add(bottom);

  const top = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.05, 0.35, 32),
    icingMat
  );
  top.position.y = 1.08;
  group.add(top);

  // Icing decoration
  const icingRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.88, 0.09, 8, 32),
    icingMat
  );
  icingRing.rotation.x = Math.PI / 2;
  icingRing.position.y = 1.27;
  group.add(icingRing);

  // One candle
  const candle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.55, 10),
    icingMat
  );
  candle.position.set(0, 1.55, 0);
  group.add(candle);

  const flame = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xffb64d })
  );
  flame.scale.set(0.7, 1.5, 0.7);
  flame.position.set(0, 1.88, 0);
  group.add(flame);

  // Small cup beside the cake
  const cup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.25, 0.65, 24),
    cupMat
  );
  cup.position.set(2.05, 0.55, 0.15);
  group.add(cup);

  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.065, 8, 20),
    cupMat
  );
  handle.position.set(2.38, 0.6, 0.15);
  handle.rotation.y = Math.PI / 2;
  group.add(handle);

  // Three small wrapped gifts
  const giftColors = [0x8a78d8, 0xc85b78, 0x5a9fba];
  const giftPositions = [
    [-1.9, 0.35, 0.1],
    [-2.7, 0.3, -0.8],
    [1.0, 0.3, 1.8]
  ];

  giftPositions.forEach((p, i) => {
    const gift = new THREE.Group();
    const material = new THREE.MeshStandardMaterial({
      color: giftColors[i],
      roughness: 0.65
    });

    const boxMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.6, 0.65),
      material
    );
    gift.add(boxMesh);

    const ribbon = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.63, 0.68),
      goldMat
    );
    gift.add(ribbon);

    const ribbonTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.12, 0.12),
      goldMat
    );
    ribbonTop.position.y = 0.02;
    gift.add(ribbonTop);

    gift.position.set(...p);
    gift.rotation.y = i * 0.65;
    group.add(gift);
  });

  group.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  return group;
}

export async function createUniverse({ scene, camera, renderer, quality, onStep, controls, audio }) {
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
  const sfx = (n) => { if (audio) audio.sfx(n); };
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
  await step(24, 'Drawing runes and glass…');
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
    applyEnv(mats.grass, envMap, 0.3); applyEnv(mats.rock, envMap, 0.4); applyEnv(mats.tree, envMap, 0.3);
    applyEnv(mats.stone, envMap, 0.55); applyEnv(mats.roof, envMap, 0.85); applyEnv(mats.gold, envMap, 1.3);
    applyEnv(mats.glassDark, envMap, 1.6); applyEnv(mats.cloth, envMap, 0.3);
  }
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

  /* the shared forest and the crystal system (both collect placements from every island) */
  let flora = null, crystals = null;
  await safe('forest kit', async () => { flora = createFlora(quality, envMap); });
  await safe('crystal kit', async () => { crystals = createCrystalSystem({ envMap, rockMaterial: mats.rock }); });

  /* ---------- space ---------- */
  await step(44, 'Lighting stars and planets…');
  const samples = buildPathSamples();
  const sky = createSky(skyTex);
  addGalaxies(sky, galaxyTex);
  scene.add(sky);
  scene.add(createStars(d));
  scene.add(createSuns(glowTex));
  let nebula = null, dust = null, planets = null;
  await safe('nebula', async () => { nebula = createNebulaCards(smokeTex, Math.max(3, Math.round(8 * d)), samples); scene.add(nebula); });
  await safe('planets', async () => {
    planets = createPlanets(planetTex, quality);
    scene.add(planets.group);
    addUpdater('planets', (t, dt) => planets.update(dt));
  });
  await safe('dust', async () => { dust = createDust(d); scene.add(dust); });

  const rand = rng(2024);
  const cloudSpecs = worldCloudSpecs(rand, d, samples);
  const halos = [];
  const sprays = [];
  const interactables = { crystals: [], objects: null };
  const cloudsAround = (x, y, z, r, n) => cloudSpecs.push(...islandCloudSpecs(rand, x, y, z, r, Math.max(2, Math.round(n * d))));
  const crystalSpots = []; // {x,y,z,scale,color,n,down,play}

  /* ---------- the big island with the citadel ---------- */
  await step(56, 'Raising the floating island and citadel…');
  const isl = V(LANDMARKS.island);
  const castlePos = V(LANDMARKS.castle);
  const castleRel = castlePos.clone().sub(isl);
  const CASTLE_YAW = LANDMARKS.castleYaw;
  let mainIsland = null;
  await safe('main island', async () => {
    const roadX = (z) => castleRel.x + z * Math.sin(CASTLE_YAW);
    const roadZ = (z) => castleRel.z + z * Math.cos(CASTLE_YAW);
    mainIsland = createIsland({
      radius: LANDMARKS.islandRadius, depth: 78, seed: 3, amp: 3.2, flatR: 34, position: isl,
      segs: low ? 72 : 112, ringsTop: 20, ringsBody: low ? 30 : 44, bands: 8, mats, flora,
      trees: 70 * d, grass: 260 * d, rocks: 34 * d, chunks: Math.round(18 * d), stalactites: 26 * d, treeScale: 1.25,
      mix: { oak: 3, pine: 2.5, birch: 1.5, gnarl: 1.2, spirit: 0.5 },
      castShadow: quality.shadows, receiveShadow: quality.shadows,
      exclude: [
        { x: castleRel.x, z: castleRel.z, r: 48 },
        { x: roadX(40), z: roadZ(40), r: 9 },
        { x: roadX(50), z: roadZ(50), r: 9 },
      ],
    });
    scene.add(mainIsland.group);
    const iy = mainIsland.origin.y;

    /* waterfalls pour off the rim into the cloud sea */
    const baseTh = Math.atan2(LANDMARKS.waterfall[2] - isl.z, LANDMARKS.waterfall[0] - isl.x);
    const falls = [[baseTh, 9, 74], [baseTh + 2.3, 6, 70], [baseTh - 2.2, 5, 66]];
    falls.slice(0, low ? 2 : 3).forEach(([th, width, height], i) => {
      const rim = mainIsland.rimR(th);
      const hy = mainIsland.heightAt(Math.cos(th) * rim * 0.93, Math.sin(th) * rim * 0.93);
      const origin = new THREE.Vector3(isl.x + Math.cos(th) * rim * 0.99, iy + (hy === null ? 0 : hy) - 0.8, isl.z + Math.sin(th) * rim * 0.99);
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
      cloudSpecs.push({ x: origin.x + out.x * 5, y: origin.y - 4, z: origin.z + out.z * 5, w: 26, h: 16, color: 0xd5e4ff, a: 0.3 });
    });

    /* low mist hugging the rim */
    const mr = rng(321);
    for (let i = 0; i < Math.round(16 * d) + 4; i++) {
      const th = mr() * TAU, rim = mainIsland.rimR(th);
      cloudSpecs.push({
        x: isl.x + Math.cos(th) * rim * (0.9 + mr() * 0.25), y: iy - 2 + mr() * 9, z: isl.z + Math.sin(th) * rim * (0.9 + mr() * 0.25),
        w: 50 + mr() * 50, h: 14 + mr() * 8, color: 0x9fb4ff, a: 0.14 + mr() * 0.1,
      });
    }

    /* crystals: a few formations near the rim, and some hanging under the island */
    const rr = rng(5);
    for (let i = 0; i < 6; i++) {
      const th = (i / 6) * TAU + rr() * 0.5;
      const rim = mainIsland.rimR(th);
      const x = Math.cos(th) * rim * 0.84, z = Math.sin(th) * rim * 0.84;
      const y = mainIsland.heightAt(x, z);
      if (y === null) continue;
      crystalSpots.push({ x: isl.x + x, y: iy + y, z: isl.z + z, scale: 1.1 + rr() * 1.1, color: i % 4, n: 8 });
    }
    for (let i = 0; i < 6; i++) {
      const p = mainIsland.bodyPoint(rr() * TAU, 0.3 + rr() * 0.35);
      crystalSpots.push({ x: isl.x + p.x, y: iy + p.y, z: isl.z + p.z, scale: 1.2 + rr() * 0.8, color: i % 2 ? 0 : 1, n: 6, down: true });
    }
    cloudsAround(isl.x, iy - 50, isl.z, 62, 9);
  });

  let castleGroup = null;
  await safe('castle', async () => {
    const castle = createCastle({ mats, roseTexture: roseTex, seed: 7 });
    castle.group.position.set(castlePos.x, castlePos.y, castlePos.z);
    castle.group.rotation.y = CASTLE_YAW;
    castle.group.add(createHalos(castle.halos, { scale: low ? 0.7 : 0.85 }));
    scene.add(castle.group);
    castleGroup = castle.group;
    addUpdater('castle', (t) => castle.update(t));
  });

  /* ---------- Gojo's platform ---------- */
  await step(66, 'Building Gojo\'s platform…');
  const gojoPos = V(LANDMARKS.gojo);
  let platformPos = gojoPos.clone();
  await safe('gojo platform', async () => {
    const pl = createIsland({
      radius: 14, depth: 20, seed: 11, amp: 0.9, flatR: 9, segs: 48, ringsTop: 10, ringsBody: 16, bands: 4,
      position: gojoPos, mats, rocks: 3, chunks: 0, stalactites: 0, merged: true,
      castShadow: false, receiveShadow: quality.shadows,
    });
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
    crystalSpots.push({ x: gojoPos.x + 9, y: gojoPos.y + 0.2, z: gojoPos.z + 2, scale: 1.0, color: 0, n: 7 });
    crystalSpots.push({ x: gojoPos.x - 8, y: gojoPos.y + 0.2, z: gojoPos.z - 6, scale: 0.9, color: 2, n: 6 });
    cloudsAround(gojoPos.x, gojoPos.y - 12, gojoPos.z, 14, 10);
  });

  /* ---------- the memory ledge: a small rock shelf beside the waterfall. Gojo stands on it, beside a resting rock and a chest ---------- */
  await step(70, 'Carving a ledge beside the waterfall…');
  const ledgePos = V(LANDMARKS.ledge);
  const ledgeStand = new THREE.Vector3(ledgePos.x - 4.4, ledgePos.y, ledgePos.z + 0.8);
  const ledgeFaceTo = new THREE.Vector3(LANDMARKS.waterfall[0] + 3, ledgePos.y, LANDMARKS.waterfall[2] - 2);
  let chest = null;
  await safe('memory ledge', async () => {
    const lg = createIsland({
      radius: 7.5, depth: 11, seed: 71, amp: 0.4, flatR: 5, segs: 40, ringsTop: 8, ringsBody: 12, bands: 3,
      position: ledgePos, mats, rocks: 0, chunks: 0, stalactites: 0, merged: true,
      castShadow: false, receiveShadow: quality.shadows,
    });
    scene.add(lg.group);
    const r = rng(33);
    const seatGeo = merge([
      paint(xf(cyl(2.3, 2.7, 1.0, 9, 4), { y: 0.5 }), 0x8a8f9c, 0.3, r),
      paint(xf(cyl(2.0, 2.3, 0.8, 9, 4), { y: 1.4, ry: 0.4 }), 0x9aa0ad, 0.3, r),
    ]);
    const restingRock = new THREE.Mesh(seatGeo, mats.stone);
    restingRock.position.set(ledgePos.x - 0.6, ledgePos.y, ledgePos.z + 2.8);
    restingRock.castShadow = true; restingRock.receiveShadow = true;
    scene.add(restingRock);
    chest = createChest(envMap);
    chest.group.position.set(ledgePos.x + 2.6, ledgePos.y + 0.05, ledgePos.z - 2.2);
    chest.group.rotation.y = Math.atan2(76 - ledgePos.x, -612 - ledgePos.z) - 0.2;
    shadowFlags(chest.group, true, true);
    scene.add(chest.group);
    crystalSpots.push({ x: ledgePos.x + 0.6, y: ledgePos.y + 0.05, z: ledgePos.z + 3.6, scale: 0.7, color: 3, n: 6 });
    cloudsAround(ledgePos.x, ledgePos.y - 8, ledgePos.z, 8, 4);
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
        radius: r, depth, seed: 20 + i, amp: r * 0.07, flatR: r * 0.5, position: new THREE.Vector3(x, y, z),
        segs: low ? 36 : 56, ringsTop: 8, ringsBody: 14, bands: 4, mats, flora,
        merged: true, trees: (kind === 'tower' || kind === 'shrine' ? 5 : 8) * d, grass: 20 * d, rocks: 0, chunks: 0, stalactites: 0, treeScale: 0.75,
        mix: i % 3 === 0 ? { oak: 3, birch: 2, spirit: 0.5 } : i % 3 === 1 ? { pine: 3, gnarl: 1.5, oak: 1 } : { oak: 2, gnarl: 2, spirit: 1 },
        exclude: [{ x: 0, z: 0, r: r * 0.5 }],
      });
      scene.add(is.group);
      const ruin = createRuin(kind, Math.max(0.55, r / 17), i + 3, mats.stone);
      ruin.position.set(x, y + 0.2, z);
      ruin.rotation.y = i * 1.3;
      ruin.castShadow = false; ruin.receiveShadow = false;
      scene.add(ruin);
      if (i % 2 === 0) crystalSpots.push({ x: x + r * 0.6, y, z: z + r * 0.3, scale: 0.8 + (i % 3) * 0.2, color: i % 4, n: 6 });
      cloudsAround(x, y - depth * 0.7, z, r, 3);
      made++;
    }
  });

  /* ---------- portal, chamber, finale ---------- */
  await step(84, 'Opening the portal and gift chamber…');
  const chamberTarget = V(LANDMARKS.chamber);
  const chamberTopY = 80;
  let chamberSpot = new THREE.Vector3(chamberTarget.x, chamberTopY + 6, chamberTarget.z);
  let portal = null;
  await safe('portal', async () => {
    portal = createPortal({ rune: runeTex, mats, envMap, density: d });
    portal.group.position.copy(V(LANDMARKS.portal));
    scene.add(portal.group);
    addUpdater('portal', (t) => portal.update(t));
    cloudsAround(LANDMARKS.portal[0], LANDMARKS.portal[1] - 60, LANDMARKS.portal[2], 30, 4);
  });

  let chamberFloorY = chamberTopY;
  await safe('chamber', async () => {
    const ci = createIsland({
      radius: 38, depth: 36, seed: 31, amp: 1.2, flatR: 30, position: new THREE.Vector3(chamberTarget.x, chamberTopY, chamberTarget.z),
      segs: low ? 56 : 72, ringsTop: 12, ringsBody: 22, bands: 5, mats, rocks: 4 * d, chunks: 6, stalactites: 14 * d,
      castShadow: false, receiveShadow: quality.shadows,
    });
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

  /* ---------- floating books, clocks, gifts, armillary, hero book ---------- */
  await step(90, 'Scattering books, clocks and gifts…');
  let armA = null, armTime = 0, armSpeed = 1;
  let heroBook = null;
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
    place('book', Dd[0], Dd[1], Dd[2], 55, Math.round(14 * d) + 4);
    place('clock', Dd[0], Dd[1], Dd[2], 55, Math.round(9 * d) + 3);
    place('gift', Dd[0], Dd[1], Dd[2], 55, Math.round(12 * d) + 3);
    place('book', -30, 42, -655, 30, Math.round(6 * d) + 2);
    place('clock', 100, 20, -790, 40, Math.round(4 * d) + 2);
    for (let i = 0; i < Math.round(24 * d) + 6; i++) {
      const a = (i / (Math.round(24 * d) + 6)) * TAU + r() * 0.3;
      const rad = 14 + r() * 14;
      const gx = chamberTarget.x + Math.cos(a) * rad, gy = chamberTarget.y - 8 + r() * 22, gz = chamberTarget.z + Math.sin(a) * rad;
      if (pathDistance(samples, gx, gy, gz) < 8) continue; // never place a gift on the camera's route
      items.push({ type: 'gift', x: gx, y: gy, z: gz, s: 1.2 + r() * 1.0 });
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
    heroBook = createHeroBook();
    heroBook.group.position.set(-27, 12, -301);
    heroBook.group.rotation.y = 0.6;
    heroBook.group.rotation.x = -0.25;
    scene.add(heroBook.group);
    addUpdater('hero book', (t) => { heroBook.group.position.y = 12 + Math.sin(t * 0.8) * 0.5; });// Small birthday display floating beside the memory book
const birthdayDisplay = createBirthdayDisplay();

birthdayDisplay.position.set(-16, 9, -302);
birthdayDisplay.rotation.y = -0.35;
birthdayDisplay.scale.setScalar(0.85);

shadowFlags(birthdayDisplay, true, true);
scene.add(birthdayDisplay);

addUpdater('birthday display', (t) => {
  birthdayDisplay.position.y = 9 + Math.sin(t * 0.7 + 1) * 0.28;
  birthdayDisplay.rotation.y = -0.35 + Math.sin(t * 0.25) * 0.035;
});
  });
   // Small birthday display: cake, cup and wrapped presents
const birthdayDisplay = createBirthdayDisplay();
birthdayDisplay.position.set(-12, 8, -285);
birthdayDisplay.rotation.y = -0.35;
birthdayDisplay.scale.setScalar(0.85);
scene.add(birthdayDisplay);

addUpdater('birthday display', (t) => {
  birthdayDisplay.position.y = 8 + Math.sin(t * 0.65) * 0.25;
  birthdayDisplay.rotation.y = -0.35 + Math.sin(t * 0.25) * 0.035;
});

  await safe('armillary', async () => {
    armA = createArmillary(7, envMap);
    armA.group.position.set(-38, 14, -318);
    const a2 = createArmillary(5, envMap);
    a2.group.position.set(150, 25, -790);
    scene.add(armA.group, a2.group);
    halos.push({ x: -38, y: 14, z: -318, size: 4, color: 0x7fd0ff }, { x: 150, y: 25, z: -790, size: 3.5, color: 0x7fd0ff });
    addUpdater('armillary', (t, dt) => { armTime += dt * armSpeed; armA.update(armTime); a2.update(t + 3); });
  });

  const playClusters = [];
  await safe('play field crystals', async () => {
    const r = rng(606);
    const P = LANDMARKS.playField;
    let made = 0, tries = 0;
    const n = Math.round(14 * d) + 6;
    while (made < n && tries < n * 30) {
      tries++;
      const a = r() * TAU, dist = 8 + r() * 60;
      const x = P[0] + Math.cos(a) * dist, y = P[1] + (r() - 0.5) * 40, z = P[2] + Math.sin(a) * dist;
      if (pathDistance(samples, x, y, z) < 12) continue;
      crystalSpots.push({ x, y, z, scale: 0.9 + r() * 0.9, color: made % 4, n: 8, play: true });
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

  /* ---------- forest and crystals are built once, from every island's placements ---------- */
  await safe('forest', async () => {
    if (flora) scene.add(flora.build({ treeShadows: quality.shadows && quality.tier === "high", receiveShadow: quality.shadows }));
  });
  await safe('crystals', async () => {
    if (!crystals) return;
    crystalSpots.forEach((c, i) => {
      const cl = crystals.addCluster({ ...c, id: i });
      if (c.play) playClusters.push(cl);
      if (i % 3 === 0) halos.push({ x: c.x, y: c.y + c.scale * 2, z: c.z, size: 2 + c.scale, color: [0x4aa8ff, 0xa078ff, 0xff4a66, 0xbfeeff][c.color] });
    });
    const group = crystals.build();
    group.children.forEach((m) => { m.castShadow = false; });
    scene.add(group);
    addUpdater('crystals', (t, dt) => crystals.update(t, dt));
  });
  await safe('halos', async () => { scene.add(createHalos(halos, { scale: low ? 0.7 : 0.85 })); });

  /* ---------- clouds and mist ---------- */
  await step(95, 'Drifting clouds into place…');
  await safe('clouds', async () => {
    const maxClouds = low ? 190 : quality.tier === 'medium' ? 290 : 440;
    const specs = cloudSpecs.length > maxClouds ? cloudSpecs.filter((_, i) => i % Math.ceil(cloudSpecs.length / maxClouds) === 0) : cloudSpecs;
    scene.add(createClouds(specs, cloudTex, { color: fog.color, density: fog.density }));
  });

  /* ---------- where Gojo goes ---------- */
  const roadFront = new THREE.Vector3(
    castlePos.x + 46 * Math.sin(CASTLE_YAW), castlePos.y + 0.62, castlePos.z + 46 * Math.cos(CASTLE_YAW)
  );
  const gojo = createGojo({
    camera, quality, glowTexture: glowTex, envMap,
    anchors: {
      platform: platformPos,
      gate: roadFront,
      ledge: { pos: ledgeStand, faceTo: ledgeFaceTo },
      chamber: chamberSpot,
    },
    onStatus: (s) => { state.status = s; },
  });
  scene.add(gojo.root);
  addUpdater('gojo', (t, dt, p) => gojo.update(t, dt, p));
  gojo.load().catch((e) => { console.warn('Gojo failed to load', e); state.status = 'Gojo failed: ' + (e && e.message); });

  /* ---------- tappable objects ---------- */
  const interactions = createInteractions({ scene, camera, canvas: renderer.domElement, controls });
  await safe('interactions', async () => {
    const I = interactions;
    const tmpV = new THREE.Vector3();
    const info = (key) => INTERACTIONS[key] || { title: key, text: '' };
    const finishAfter = (seconds, finish) => I.api.tween(seconds, () => {}, finish);

    /* Gojo: tap him and he waves */
    I.register({
      id: 'gojo', hint: false, repeatable: true, radius: 3,
      position: () => gojo.focusPoint(tmpV),
      onActivate(api, item, finish) {
        gojo.greet();
        api.ripple(gojo.focusPoint(new THREE.Vector3()), 0x7fd0ff, 7);
        sfx('chime');
        api.showCard(info('gojo').title, info('gojo').text);
        finishAfter(1.5, finish);
      },
    });

    /* the big Book of Memories near the camera in chapter III */
    if (heroBook) {
      I.register({
        id: 'memoryBook', radius: 5, color: 0xffe9b0,
        position: () => heroBook.group.position,
        onActivate(api, item, finish) {
          gojo.attend(heroBook.group.position, 3);
          sfx('open');
          api.ripple(heroBook.group.position, 0xffe9b0, 12);
          api.tween(2.6, (k) => heroBook.flip(k), () => {
            api.showCard(info('memoryBook').title, info('memoryBook').text);
            api.tween(1.8, (k) => heroBook.flip(1 - k), finish);
          });
        },
      });
    }

    /* the treasure chest on the memory ledge */
    if (chest) {
      I.register({
        id: 'chest', radius: 3.2, color: 0xffe2a0,
        position: () => tmpV.set(ledgePos.x + 2.6, ledgePos.y + 1.2, ledgePos.z - 2.2).clone(),
        onActivate(api, item, finish) {
          gojo.attend(tmpV.set(ledgePos.x + 2.6, ledgePos.y + 1.2, ledgePos.z - 2.2), 4);
          sfx('open');
          api.ripple(new THREE.Vector3(ledgePos.x + 2.6, ledgePos.y + 1.5, ledgePos.z - 2.2), 0xffe2a0, 9);
          api.tween(1.5, (k) => chest.open(k * k * (3 - 2 * k)), () => {
            api.showCard(info('chest').title, info('chest').text);
            finishAfter(6, () => api.tween(1.2, (k) => chest.open(1 - k), finish));
          });
        },
      });
    }

    /* the armillary sphere spins up */
    if (armA) {
      I.register({
        id: 'armillary', radius: 8, color: 0x9fe0ff,
        position: () => armA.group.position,
        onActivate(api, item, finish) {
          sfx('chime');
          api.ripple(armA.group.position, 0x9fe0ff, 16);
          api.showCard(info('armillary').title, info('armillary').text);
          api.tween(3.5, (k) => { armSpeed = 1 + 7 * Math.sin(k * Math.PI); }, () => { armSpeed = 1; finish(); });
        },
      });
    }

    /* the portal */
    if (portal) {
      I.register({
        id: 'portal', radius: 18, color: 0x9fc8ff,
        position: () => V(LANDMARKS.portal),
        onActivate(api, item, finish) {
          sfx('whoosh');
          api.ripple(V(LANDMARKS.portal), 0x9fc8ff, 40);
          api.showCard(info('portal').title, info('portal').text);
          finishAfter(2, finish);
        },
      });
    }

    /* the moon */
    const moon = planets && planets.bodies.find((b) => b.name === 'moon');
    if (moon) {
      I.register({
        id: 'moon', radius: moon.r * 0.9, color: 0xcfe0ff,
        position: () => moon.pos,
        onActivate(api, item, finish) {
          sfx('chime');
          api.ripple(moon.pos, 0xcfe0ff, moon.r * 3);
          api.showCard(info('moon').title, info('moon').text);
          finishAfter(2, finish);
        },
      });
    }

    /* five wish crystals in the play field: find them all for a hidden message */
    let found = 0;
    const chosen = playClusters.slice(0, CRYSTAL_GOAL);
    I.api.setCounter('');
    chosen.forEach((cl, idx) => {
      I.register({
        id: 'crystal-' + idx, radius: 3.4 * cl.scale, color: 0xbfeeff,
        position: () => tmpV.set(cl.x, cl.y + cl.scale * 1.8, cl.z).clone(),
        onActivate(api, item, finish) {
          found += 1;
          if (crystals) crystals.markFound(cl);
          gojo.attend(new THREE.Vector3(cl.x, cl.y + 2, cl.z), 2.5);
          sfx('collect');
          api.ripple(new THREE.Vector3(cl.x, cl.y + cl.scale * 1.8, cl.z), 0xbfeeff, 10);
          api.setCounter('Crystals ' + found + ' / ' + chosen.length);
          if (found === 1) api.showCard(info('crystal').title, info('crystal').text);
          if (found === chosen.length) {
            sfx('open');
            api.ripple(V(LANDMARKS.portal), 0xffe2a0, 46);
            api.showCard(info('secret').title, info('secret').text);
          }
          finishAfter(0.8, finish);
        },
      });
    });
    interactables.crystals = chosen;
  });
  addUpdater('interactions', (t, dt) => interactions.update(t, dt));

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
    const tmp = { pos: new THREE.Vector3(), look: new THREE.Vector3(), side: 0, roll: 0, free: 1 };
    const focus = new THREE.Vector3();
    let curSize = 0;
    addUpdater('shadow focus', (t, dt, p) => {
      let size;
      if (p < 0.2) { focus.copy(platformPos); size = 28; }
      else if (p > 0.86) { focus.copy(chamberSpot); size = 52; }
      else if (p > 0.445 && p < 0.56) { focus.copy(ledgeStand); size = 34; }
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

  if (controls) controls.setFocusSource((out) => gojo.focusPoint(out));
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
    focusPoint(out) { return gojo.focusPoint(out); },
    setGojoParticles(on) { gojo.setParticles(on); },
    get gojoParticlesOn() { return gojo.particlesOn; },
    get status() {
      return state.status + ' | ' + gojo.status.split(' | ').slice(1).join(' | ') +
        (failed.length ? '\nfailed parts: ' + failed.join(', ') : '') + (FLAGS.safe ? '\nSAFE MODE' : '');
    },
  };
}
