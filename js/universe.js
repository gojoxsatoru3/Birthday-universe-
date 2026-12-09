
import * as THREE from 'three';

export function createUniverse({
  scene,
  camera,
  renderer,
  quality = {},
  onStep = () => {}
}) {
  const world = new THREE.Group();
  scene.add(world);

  const mobile = quality.isMobile === true;

  const animated = [];
  const rotating = [];
  const geometries = [];

  const mat = {
    rock: new THREE.MeshStandardMaterial({
      color: 0x252e50,
      roughness: 0.9
    }),
    rockLight: new THREE.MeshStandardMaterial({
      color: 0x465276,
      roughness: 0.8
    }),
    dark: new THREE.MeshStandardMaterial({
      color: 0x11172f,
      roughness: 0.8
    }),
    gold: new THREE.MeshStandardMaterial({
      color: 0xd8b56f,
      metalness: 0.65,
      roughness: 0.35
    }),
    blue: new THREE.MeshStandardMaterial({
      color: 0x4e9fff,
      emissive: 0x164cba,
      emissiveIntensity: 1.8
    }),
    red: new THREE.MeshStandardMaterial({
      color: 0xff526e,
      emissive: 0x90142c,
      emissiveIntensity: 1.5
    }),
    water: new THREE.MeshStandardMaterial({
      color: 0x36c8ee,
      emissive: 0x0879b5,
      emissiveIntensity: 1.4,
      transparent: true,
      opacity: 0.8
    }),
    cloud: new THREE.MeshStandardMaterial({
      color: 0xaebfe7,
      transparent: true,
      opacity: 0.18,
      roughness: 1,
      depthWrite: false
    })
  };

  const sphere = new THREE.SphereGeometry(1, 20, 14);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const ring = new THREE.TorusGeometry(1, 0.045, 8, 48);

  geometries.push(sphere, box, ring);

  function vector(value, fallback) {
    if (Array.isArray(value)) {
      return [
        Number(value[0]) || 0,
        Number(value[1]) || 0,
        Number(value[2]) || 0
      ];
    }

    if (value && typeof value === 'object') {
      return [
        Number(value.x) || 0,
        Number(value.y) || 0,
        Number(value.z) || 0
      ];
    }

    return fallback.slice();
  }

  function addMesh(
    geometry,
    material,
    position = [0, 0, 0],
    scale = [1, 1, 1],
    rotation = [0, 0, 0]
  ) {
    const p = vector(position, [0, 0, 0]);
    const s = vector(scale, [1, 1, 1]);
    const r = vector(rotation, [0, 0, 0]);

    const mesh = new THREE.Mesh(geometry, material);

    mesh.position.set(p[0], p[1], p[2]);
    mesh.scale.set(s[0], s[1], s[2]);
    mesh.rotation.set(r[0], r[1], r[2]);

    mesh.castShadow = false;
    mesh.receiveShadow = false;

    world.add(mesh);
    return mesh;
  }

  function addRing(x, y, z, radius, material, tilt = 0) {
    return addMesh(
      ring,
      material,
      [x, y, z],
      [radius, radius, radius],
      [tilt, 0, 0]
    );
  }

  function addIsland(x, y, z, size = 1) {
    addMesh(
      sphere,
      mat.dark,
      [x, y, z],
      [5.5 * size, 1.2 * size, 4.4 * size]
    );

    const underside = new THREE.ConeGeometry(
      3.5 * size,
      6.5 * size,
      9
    );
    geometries.push(underside);

    addMesh(
      underside,
      mat.rock,
      [x, y - 3.1 * size, z],
      [1, 1, 1],
      [Math.PI, 0.2, 0]
    );

    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;

      addMesh(
        box,
        mat.rockLight,
        [
          x + Math.cos(a) * 3.6 * size,
          y + 0.55 * size,
          z + Math.sin(a) * 2.7 * size
        ],
        [1.8 * size, 0.35 * size, 1.25 * size],
        [0, -a, 0]
      );
    }
  }

  function addTower(x, y, z, height = 6, width = 1) {
    addMesh(
      box,
      mat.rockLight,
      [x, y + height / 2, z],
      [width, height, width]
    );

    const roof = new THREE.ConeGeometry(
      width * 0.9,
      height * 0.35,
      6
    );
    geometries.push(roof);

    addMesh(
      roof,
      mat.dark,
      [x, y + height + height * 0.16, z]
    );

    addMesh(
      box,
      mat.gold,
      [x, y + height * 0.55, z + width * 0.51],
      [width * 0.45, height * 0.15, 0.06]
    );
  }

  function addCastle(x, y, z, size = 1) {
    addMesh(
      box,
      mat.dark,
      [x, y + 2 * size, z],
      [9 * size, 4 * size, 6 * size]
    );

    addMesh(
      box,
      mat.rockLight,
      [x, y + 4.15 * size, z],
      [5.8 * size, 0.8 * size, 4.5 * size]
    );

    const towerPositions = [
      [-3.6, -2.2],
      [3.6, -2.2],
      [-3.6, 2.2],
      [3.6, 2.2]
    ];

    for (const [dx, dz] of towerPositions) {
      addTower(
        x + dx * size,
        y,
        z + dz * size,
        5.5 * size,
        1.05 * size
      );
    }

    addTower(x, y, z - 2.2 * size, 8 * size, 1.2 * size);

    for (let i = -2; i <= 2; i++) {
      addMesh(
        box,
        mat.blue,
        [
          x + i * 1.3 * size,
          y + 2.5 * size,
          z + 3.04 * size
        ],
        [0.22 * size, 0.95 * size, 0.06]
      );
    }

    addMesh(
      box,
      mat.gold,
      [x, y + 4.8 * size, z + 3.05 * size],
      [1.5 * size, 0.2 * size, 0.08]
    );
  }

  function addWaterfall(x, y, z, height = 9) {
    const water = addMesh(
      box,
      mat.water,
      [x, y - height / 2, z],
      [0.75, height, 0.22]
    );

    animated.push({
      mesh: water,
      y: water.position.y,
      phase: Math.random() * 6
    });

    for (let i = 0; i < 5; i++) {
      addMesh(
        sphere,
        mat.water,
        [
          x + (i - 2) * 0.23,
          y - height - i * 0.4,
          z
        ],
        [0.24, 0.38, 0.24]
      );
    }
  }

  function addCloud(x, y, z, size = 1) {
    for (let i = 0; i < 9; i++) {
      const a = i * 2.399;
      const radius = 1.3 + (i % 3) * 0.65;

      addMesh(
        sphere,
        mat.cloud,
        [
          x + Math.cos(a) * radius * size,
          y + Math.sin(a * 1.6) * 0.4 * size,
          z + Math.sin(a) * radius * size
        ],
        [
          (1.5 + (i % 2) * 0.5) * size,
          0.8 * size,
          1.2 * size
        ]
      );
    }
  }

  function addPortal(x, y, z, radius = 6) {
    addRing(x, y, z, radius, mat.blue, Math.PI / 2);
    addRing(x, y, z, radius * 0.82, mat.gold, Math.PI / 2);

    const portalMaterial = new THREE.MeshBasicMaterial({
      color: 0x152c70,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false
    });

    const portalGeometry = new THREE.CircleGeometry(
      radius * 0.78,
      40
    );
    geometries.push(portalGeometry);

    addMesh(
      portalGeometry,
      portalMaterial,
      [x, y, z]
    );
  }

  function addPlanet(x, y, z, radius, color) {
    const planetMaterial = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.85,
      metalness: 0.08
    });

    const planet = addMesh(
      sphere,
      planetMaterial,
      [x, y, z],
      [radius, radius, radius]
    );

    addRing(
      x,
      y,
      z,
      radius * 1.5,
      mat.gold,
      0.4
    );

    rotating.push({
      mesh: planet,
      speed: 0.035
    });
  }

  // Star field.
  const starCount = mobile ? 1100 : 2200;
  const starPositions = new Float32Array(starCount * 3);

  for (let i = 0; i < starCount; i++) {
    starPositions[i * 3] = (Math.random() - 0.5) * 260;
    starPositions[i * 3 + 1] = (Math.random() - 0.5) * 150;
    starPositions[i * 3 + 2] = -Math.random() * 1800;
  }

  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute(
    'position',
    new THREE.BufferAttribute(starPositions, 3)
  );

  const stars = new THREE.Points(
    starGeometry,
    new THREE.PointsMaterial({
      color: 0xc6d9ff,
      size: 0.35,
      transparent: true,
      opacity: 0.85
    })
  );

  world.add(stars);

  // Red and blue magical particles.
  const particleCount = mobile ? 140 : 300;
  const particlePositions = new Float32Array(particleCount * 3);
  const particleColors = new Float32Array(particleCount * 3);

  for (let i = 0; i < particleCount; i++) {
    particlePositions[i * 3] = (Math.random() - 0.5) * 75;
    particlePositions[i * 3 + 1] = (Math.random() - 0.5) * 50;
    particlePositions[i * 3 + 2] = -Math.random() * 1800;

    const isRed = i % 2 === 0;

    particleColors[i * 3] = isRed ? 1 : 0.2;
    particleColors[i * 3 + 1] = isRed ? 0.12 : 0.55;
    particleColors[i * 3 + 2] = isRed ? 0.3 : 1;
  }

  const particleGeometry = new THREE.BufferGeometry();

  particleGeometry.setAttribute(
    'position',
    new THREE.BufferAttribute(particlePositions, 3)
  );

  particleGeometry.setAttribute(
    'color',
    new THREE.BufferAttribute(particleColors, 3)
  );

  const particles = new THREE.Points(
    particleGeometry,
    new THREE.PointsMaterial({
      size: 0.42,
      vertexColors: true,
      transparent: true,
      opacity: 0.9
    })
  );

  world.add(particles);

  // --------------------------------------------------
  // THE CONTINUOUS COSMIC WORLD
  // --------------------------------------------------

  // Distant planetary opening.
  addPlanet(-32, 13, -95, 13, 0x343e86);
  addPlanet(37, -12, -145, 8, 0x8b436c);
  addCloud(-17, 8, -80, 2.2);
  addCloud(20, -9, -125, 1.8);

  // First floating kingdom.
  addIsland(-13, -2, -245, 1.3);
  addCastle(-13, -0.5, -245, 1.05);
  addWaterfall(-17, -1, -243, 10);
  addWaterfall(-9, -1, -243, 7);
  addCloud(-23, -7, -250, 1.5);

  // Ancient ruins.
  addIsland(17, 8, -440, 0.9);

  for (let i = 0; i < 7; i++) {
    const a = i * Math.PI * 2 / 7;

    addTower(
      17 + Math.cos(a) * 5,
      8,
      -440 + Math.sin(a) * 4,
      4 + (i % 3) * 2,
      0.8
    );
  }

  addRing(17, 15, -440, 5, mat.gold, 0.3);

  // Portal passage.
  addCloud(-10, 3, -625, 2.4);
  addPortal(-10, 2, -635, 8);
  addPlanet(35, 14, -650, 11, 0x315b9c);

  // Second kingdom.
  addIsland(15, -5, -835, 1.4);
  addCastle(15, -4, -835, 1.25);
  addWaterfall(10, -4, -832, 13);
  addWaterfall(20, -4, -832, 10);
  addCloud(28, -9, -840, 1.8);

  // Crystal garden.
  for (let i = 0; i < 28; i++) {
    const a = i * 2.399;
    const radius = 5 + (i % 5) * 1.5;

    const crystalGeometry = new THREE.OctahedronGeometry(
      0.6 + (i % 4) * 0.2,
      0
    );

    geometries.push(crystalGeometry);

    const crystal = addMesh(
      crystalGeometry,
      i % 2 ? mat.blue : mat.red,
      [
        -16 + Math.cos(a) * radius,
        -2 + (i % 6) * 0.8,
        -1080 + Math.sin(a) * radius
      ],
      [0.8, 2.5, 0.8],
      [0.1, a, 0.15]
    );

    rotating.push({
      mesh: crystal,
      speed: 0.12 + (i % 5) * 0.025
    });
  }

  // Final celestial sanctuary.
  addIsland(0, 2, -1450, 1.7);
  addCastle(0, 3, -1450, 1.5);
  addPortal(0, 12, -1467, 11);
  addPlanet(-38, 20, -1510, 15, 0x55417e);
  addPlanet(42, -5, -1490, 9, 0x345c8b);
  addCloud(-23, -4, -1440, 2.4);
  addCloud(24, 4, -1470, 2.2);

  // Atmospheric clouds along the route.
  for (let i = 0; i < 22; i++) {
    const z = -80 - i * 68;

    addCloud(
      Math.sin(i * 1.9) * 38,
      Math.cos(i * 1.3) * 15,
      z,
      0.8 + (i % 3) * 0.3
    );
  }

  // --------------------------------------------------
  // FRAME UPDATE
  // --------------------------------------------------

  function update(time, delta, progress) {
    for (const item of rotating) {
      item.mesh.rotation.y += delta * item.speed;
    }

    for (const item of animated) {
      item.mesh.position.y =
        item.y + Math.sin(time * 1.5 + item.phase) * 0.12;
    }

    stars.rotation.z = Math.sin(time * 0.025) * 0.012;
    particles.rotation.z = Math.sin(time * 0.08) * 0.025;

    const positions = particleGeometry.attributes.position;

    for (let i = 0; i < particleCount; i++) {
      const y = i * 3 + 1;
      positions.array[y] += Math.sin(time + i) * 0.001;
    }

    positions.needsUpdate = true;

    const chapter = Math.min(
      8,
      Math.floor(THREE.MathUtils.clamp(progress, 0, 1) * 9)
    );

    onStep(chapter);
  }

  function reduceLoad() {
    particles.visible = false;
    stars.material.size = 0.22;
  }

  return {
    update,
    reduceLoad
  };
}
