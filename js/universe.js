/* =========================================================
   BIRTHDAY UNIVERSE — js/universe.js
   One connected space-fantasy environment.
   Built with Three.js geometry — no external 3D assets.
   ========================================================= */

import * as THREE from 'three';

export async function createUniverse({
  scene,
  camera,
  renderer,
  quality,
  onStep = () => {},
}) {
  const world = new THREE.Group();
  scene.add(world);

  const decorative = [];
  const animated = [];
  const rotating = [];

  const density = quality.density || 0.7;
  const reducedMotion = quality.reduceMotion;

  const random = (min, max) => min + Math.random() * (max - min);

  const material = (color, options = {}) =>
    new THREE.MeshStandardMaterial({
      color,
      roughness: 0.65,
      metalness: 0.15,
      ...options,
    });

  const purple = material(0x6650b8);
  const darkPurple = material(0x211a4d);
  const blue = material(0x3266b5);
  const cyan = material(0x65dfff, {
    emissive: 0x126080,
    emissiveIntensity: 1.4,
  });
  const gold = material(0xffd58a, {
    metalness: 0.65,
    roughness: 0.3,
    emissive: 0x56320b,
    emissiveIntensity: 0.4,
  });

  // Background and lighting
  scene.background = new THREE.Color(0x05061a);
  scene.fog = new THREE.FogExp2(0x08091f, 0.00075);

  scene.add(new THREE.AmbientLight(0x8793d9, 1.15));

  const moonLight = new THREE.DirectionalLight(0xc5d3ff, 2.1);
  moonLight.position.set(-30, 70, 80);
  scene.add(moonLight);

  const blueLight = new THREE.PointLight(0x347dff, 65, 250);
  blueLight.position.set(25, 20, -100);
  scene.add(blueLight);

  const pinkLight = new THREE.PointLight(0x9c45ff, 55, 250);
  pinkLight.position.set(-35, -10, -400);
  scene.add(pinkLight);

  // Helpers
  function addMesh(geometry, mat, position, scale, parent = world) {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    parent.add(mesh);
    decorative.push(mesh);
    return mesh;
  }

  function addGroup(position) {
    const group = new THREE.Group();
    group.position.set(...position);
    world.add(group);
    animated.push(group);
    return group;
  }

  function makeCloud(position, size = 1) {
    const cloud = new THREE.Group();
    cloud.position.set(...position);

    const cloudMat = material(0xaaa8d8, {
      transparent: true,
      opacity: 0.32,
      roughness: 1,
    });

    for (let i = 0; i < 5; i++) {
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(random(2.5, 4), 10, 8),
        cloudMat
      );

      puff.position.set(
        random(-4, 4),
        random(-1, 1),
        random(-2, 2)
      );

      puff.scale.set(1.5, 0.65, 1);
      cloud.add(puff);
    }

    cloud.scale.setScalar(size);
    world.add(cloud);
    animated.push(cloud);
    decorative.push(cloud);

    return cloud;
  }

  function makeIsland(position, size = 1) {
    const island = new THREE.Group();
    island.position.set(...position);
    island.scale.setScalar(size);

    const top = new THREE.Mesh(
      new THREE.CylinderGeometry(5, 3.5, 1.5, 8),
      purple
    );
    top.position.y = 0;
    island.add(top);

    const underside = new THREE.Mesh(
      new THREE.ConeGeometry(4, 8, 7),
      darkPurple
    );
    underside.position.y = -4;
    island.add(underside);

    const grass = new THREE.Mesh(
      new THREE.CylinderGeometry(4.8, 4.8, 0.25, 8),
      material(0x425d76)
    );
    grass.position.y = 0.85;
    island.add(grass);

    // Small glowing crystals
    for (let i = 0; i < 4; i++) {
      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(random(0.5, 1.1)),
        i % 2 ? cyan : gold
      );

      crystal.position.set(
        random(-3, 3),
        random(1.2, 2.2),
        random(-3, 3)
      );

      island.add(crystal);
      rotating.push({
        object: crystal,
        speed: random(0.3, 0.8),
      });
    }

    world.add(island);
    animated.push(island);
    decorative.push(island);

    return island;
  }

  function makePlanet(position, radius, color) {
    const group = new THREE.Group();
    group.position.set(...position);

    const planet = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 24, 20),
      material(color, {
        roughness: 0.9,
        emissive: color,
        emissiveIntensity: 0.08,
      })
    );

    group.add(planet);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.55, radius * 0.035, 8, 64),
      gold
    );

    ring.rotation.x = Math.PI * 0.35;
    group.add(ring);

    world.add(group);
    rotating.push({ object: group, speed: 0.08 });
    decorative.push(group);

    return group;
  }

  function makeCrystal(position, size = 1) {
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(size, 0),
      cyan
    );

    crystal.position.set(...position);
    crystal.scale.y = 2.1;
    world.add(crystal);

    rotating.push({ object: crystal, speed: 0.35 });
    decorative.push(crystal);

    return crystal;
  }

  function makePillar(position, height = 8) {
    const pillar = new THREE.Group();
    pillar.position.set(...position);

    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.8, 1.1, height, 8),
      darkPurple
    );
    pillar.add(body);

    const top = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 1.5, 0.45, 8),
      gold
    );
    top.position.y = height / 2;
    pillar.add(top);

    world.add(pillar);
    decorative.push(pillar);
    return pillar;
  }

  // 1. Deep-space star field
  onStep(8, 'Scattering the stars…');

  const starCount = Math.floor(1700 * density);
  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);

  for (let i = 0; i < starCount; i++) {
    starPositions[i * 3] = random(-250, 250);
    starPositions[i * 3 + 1] = random(-130, 130);
    starPositions[i * 3 + 2] = random(-1900, 100);

    const tint = Math.random();
    starColors[i * 3] = tint < 0.5 ? 0.55 : 0.9;
    starColors[i * 3 + 1] = tint < 0.5 ? 0.7 : 0.75;
    starColors[i * 3 + 2] = 1;
  }

  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute(
    'position',
    new THREE.BufferAttribute(starPositions, 3)
  );
  starGeometry.setAttribute(
    'color',
    new THREE.BufferAttribute(starColors, 3)
  );

  const stars = new THREE.Points(
    starGeometry,
    new THREE.PointsMaterial({
      size: 0.85,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      sizeAttenuation: true,
    })
  );

  world.add(stars);

  // 2. Red and blue floating energy particles
  onStep(22, 'Awakening cosmic energy…');

  const energyCount = Math.floor(260 * density);
  const energyPositions = new Float32Array(energyCount * 3);
  const energyColors = new Float32Array(energyCount * 3);

  for (let i = 0; i < energyCount; i++) {
    energyPositions[i * 3] = random(-65, 65);
    energyPositions[i * 3 + 1] = random(-35, 35);
    energyPositions[i * 3 + 2] = random(-1850, 80);

    const red = i % 2 === 0;
    energyColors[i * 3] = red ? 1 : 0.15;
    energyColors[i * 3 + 1] = red ? 0.12 : 0.45;
    energyColors[i * 3 + 2] = red ? 0.2 : 1;
  }

  const energyGeometry = new THREE.BufferGeometry();
  energyGeometry.setAttribute(
    'position',
    new THREE.BufferAttribute(energyPositions, 3)
  );
  energyGeometry.setAttribute(
    'color',
    new THREE.BufferAttribute(energyColors, 3)
  );

  const energy = new THREE.Points(
    energyGeometry,
    new THREE.PointsMaterial({
      size: 1.5,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );

  world.add(energy);

  // 3. Floating islands along one continuous journey
  onStep(38, 'Raising floating islands…');

  const islandCount = Math.max(5, Math.floor(15 * density));

  for (let i = 0; i < islandCount; i++) {
    const z = -35 - i * 115;

    makeIsland(
      [
        random(-25, 25),
        random(-13, 13),
        z,
      ],
      random(0.65, 1.15)
    );

    if (i % 2 === 0) {
      makeCloud([random(-35, 35), random(-18, 18), z - 15], random(0.8, 1.5));
    }
  }

  // 4. Distant planets
  onStep(53, 'Placing distant planets…');

  makePlanet([-65, 30, -180], 13, 0x55418e);
  makePlanet([55, -18, -520], 9, 0x285b93);
  makePlanet([-70, 20, -960], 15, 0x783b83);
  makePlanet([65, 25, -1450], 11, 0x365b9c);

  // 5. Crystal formations
  onStep(65, 'Growing glowing crystals…');

  for (let i = 0; i < Math.floor(35 * density); i++) {
    makeCrystal(
      [
        random(-35, 35),
        random(-17, 17),
        random(-1750, -40),
      ],
      random(0.5, 1.7)
    );
  }

  // 6. Ancient space pillars
  onStep(76, 'Building ancient structures…');

  for (let i = 0; i < 12; i++) {
    const z = -100 - i * 130;
    const side = i % 2 === 0 ? -1 : 1;

    makePillar(
      [side * random(18, 32), -5, z],
      random(5, 12)
    );
  }

  // 7. Additional drifting clouds
  onStep(88, 'Painting the cosmic clouds…');

  for (let i = 0; i < Math.floor(28 * density); i++) {
    makeCloud(
      [
        random(-55, 55),
        random(-24, 24),
        random(-1800, 0),
      ],
      random(0.6, 1.4)
    );
  }

  // 8. Floating decorative rings
  onStep(96, 'Finishing the universe…');

  for (let i = 0; i < 9; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(random(3, 7), 0.12, 8, 48),
      i % 2 ? cyan : gold
    );

    ring.position.set(
      random(-35, 35),
      random(-18, 18),
      -80 - i * 190
    );

    ring.rotation.set(random(0, 3), random(0, 3), random(0, 3));
    world.add(ring);

    rotating.push({ object: ring, speed: 0.12 });
    decorative.push(ring);
  }

  onStep(100, 'The universe is ready.');

  // Animation update
  function update(time, delta, progress) {
    if (!reducedMotion) {
      stars.rotation.y = Math.sin(time * 0.025) * 0.025;
      energy.rotation.y = Math.sin(time * 0.12) * 0.08;

      animated.forEach((object, index) => {
        object.position.y +=
          Math.sin(time * 0.65 + index) * 0.0025;
      });

      rotating.forEach(({ object, speed }, index) => {
        object.rotation.y += delta * speed;
        object.rotation.x += delta * speed * 0.35;

        object.position.y +=
          Math.sin(time * 0.7 + index) * 0.0015;
      });
    }

    // A gentle light shift as the visitor scrolls
    blueLight.intensity = 55 + Math.sin(time * 0.5) * 10;
    pinkLight.intensity = 45 + Math.cos(time * 0.4) * 10;
  }

  // If the tablet struggles, hide some decorative objects.
  function reduceLoad() {
    let hidden = 0;

    for (let i = decorative.length - 1; i >= 0; i--) {
      if (i % 2 === 0 && decorative[i].visible) {
        decorative[i].visible = false;
        hidden++;
      }
    }

    return hidden;
  }

  return {
    update,
    reduceLoad,
  };
}
