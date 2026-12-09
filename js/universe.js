
import * as THREE from 'three';

export function createUniverse({
  scene,
  camera,
  renderer,
  quality,
  onStep = () => {}
}) {
  const world = new THREE.Group();
  scene.add(world);

  const clockObjects = [];
  const animatedObjects = [];
  const disposable = [];

  const materials = {
    deep: new THREE.MeshStandardMaterial({
      color: 0x10152e, roughness: 0.8, metalness: 0.2
    }),
    stone: new THREE.MeshStandardMaterial({
      color: 0x343c62, roughness: 0.85
    }),
    pale: new THREE.MeshStandardMaterial({
      color: 0x9ba9c9, roughness: 0.65
    }),
    gold: new THREE.MeshStandardMaterial({
      color: 0xd9b875, metalness: 0.65, roughness: 0.35
    }),
    blue: new THREE.MeshStandardMaterial({
      color: 0x4b9dff, emissive: 0x1254c7,
      emissiveIntensity: 1.8, roughness: 0.3
    }),
    red: new THREE.MeshStandardMaterial({
      color: 0xff526d, emissive: 0x9e102d,
      emissiveIntensity: 1.5
    }),
    water: new THREE.MeshStandardMaterial({
      color: 0x39c9ee, emissive: 0x087bba,
      emissiveIntensity: 1.5, transparent: true,
      opacity: 0.78, roughness: 0.2
    }),
    cloud: new THREE.MeshStandardMaterial({
      color: 0xb9c9ed, transparent: true,
      opacity: 0.22, roughness: 1
    })
  };

  const sphereGeometry = new THREE.SphereGeometry(1, 20, 14);
  const boxGeometry = new THREE.BoxGeometry(1, 1, 1);
  const cylinderGeometry = new THREE.CylinderGeometry(1, 1, 1, 12);
  const torusGeometry = new THREE.TorusGeometry(1, 0.055, 8, 48);

function addMesh(
  geometry,
  material,
  position,
  scale = [1, 1, 1],
  rotation = [0, 0, 0]
) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    mesh.rotation.set(...rotation);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    world.add(mesh);
    return mesh;
  }

  function addGlowRing(x, y, z, radius, material, tilt = 0) {
    const ring = addMesh(
      torusGeometry, material,
      [x, y, z], [radius, radius, radius],
      [tilt, 0, 0]
    );
    return ring;
  }

  function addIsland(x, y, z, size = 1) {
    // Broad layered island with a tapered rocky underside.
    addMesh(
      new THREE.SphereGeometry(1, 24, 16),
      materials.deep,
      [x, y, z],
      [5.2 * size, 1.05 * size, 4.1 * size]
    );

    addMesh(
      new THREE.CylinderGeometry(0.4, 3.1, 5.5, 9, 1),
      materials.stone,
      [x, y - 2.8 * size, z],
      [1.7 * size, size, 1.4 * size],
      [0, 0.2, 0.04]
    );

    addMesh(
      new THREE.CylinderGeometry(0.3, 1.8, 2.8, 8),
      materials.deep,
      [x + 0.7 * size, y - 5.1 * size, z - 0.4 * size],
      [size, size, size],
      [0, 0.5, 0]
    );

    // Floating stone terraces.
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5;
      addMesh(
        boxGeometry,
        materials.stone,
        [
          x + Math.cos(a) * 3.6 * size,
          y + 0.3 * size,
          z + Math.sin(a) * 2.7 * size
        ],
        [1.6 * size, 0.35 * size, 1.2 * size],
        [0, -a, 0.04]
      );
    }
  }

  function addTower(x, y, z, height = 7, width = 1) {
    addMesh(
      boxGeometry, materials.stone,
      [x, y + height / 2, z],
      [width, height, width]
    );

    addMesh(
      new THREE.ConeGeometry(width * 0.9, height * 0.42, 6),
      materials.deep,
      [x, y + height + height * 0.2, z]
    );

    addMesh(
      boxGeometry, materials.gold,
      [x, y + height * 0.55, z + width * 0.51],
      [width * 0.55, height * 0.18, 0.08]
    );
  }

  function addCastle(x, y, z, scale = 1) {
    addMesh(
      boxGeometry, materials.deep,
      [x, y + 2.1 * scale, z],
      [9 * scale, 4.2 * scale, 6 * scale]
    );

    addMesh(
      boxGeometry, materials.stone,
      [x, y + 4.5 * scale, z],
      [5.5 * scale, 1 * scale, 4.5 * scale]
    );

    const towers = [
      [-3.6, 0, -2.2],
      [3.6, 0, -2.2],
      [-3.6, 0, 2.2],
      [3.6, 0, 2.2],
      [0, 0, -2.4]
    ];

    for (const [dx, dy, dz] of towers) {
      addTower(
        x + dx * scale,
        y + dy * scale,
        z + dz * scale,
        5.5 * scale,
        1.05 * scale
      );
    }

    addMesh(
      new THREE.ConeGeometry(2.1 * scale, 3.2 * scale, 4),
      materials.gold,
      [x, y + 7.1 * scale, z],
      [1, 1, 1],
      [0, Math.PI / 4, 0]
    );

    // Tall luminous windows.
    for (let i = -2; i <= 2; i++) {
      addMesh(
        boxGeometry,
        materials.blue,
        [x + i * 1.3 * scale, y + 2.6 * scale, z + 3.04 * scale],
        [0.24 * scale, 1.05 * scale, 0.07]
      );
    }
  }

  function addWaterfall(x, y, z, height = 8) {
    const water = addMesh(
      boxGeometry,
      materials.water,
      [x, y - height / 2, z],
      [0.85, height, 0.3]
    );
    animatedObjects.push({
      object: water,
      baseY: water.position.y,
      phase: Math.random() * 6
    });

    for (let i = 0; i < 4; i++) {
      addMesh(
        sphereGeometry,
        materials.water,
        [x + (i - 1.5) * 0.28, y - height - i * 0.45, z],
        [0.25, 0.45, 0.25]
      );
    }
  }

  function addCloudBank(x, y, z, scale = 1) {
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4;
      const radius = 1.5 + (i % 3) * 0.65;
      addMesh(
        sphereGeometry,
        materials.cloud,
        [
          x + Math.cos(a) * radius * scale,
          y + Math.sin(a * 1.7) * 0.5 * scale,
          z + Math.sin(a) * radius * scale
        ],
        [
          (1.5 + (i % 3) * 0.35) * scale,
          (0.8 + (i % 2) * 0.25) * scale,
          1.3 * scale
        ]
      );
    }
  }

  function addPortal(x, y, z, radius = 5) {
    addGlowRing(x, y, z, radius, materials.blue, Math.PI / 2);
    addGlowRing(x, y, z, radius * 0.82, materials.gold, Math.PI / 2);

    addMesh(
      new THREE.CircleGeometry(radius * 0.78, 48),
      new THREE.MeshBasicMaterial({
        color: 0x142b70,
        transparent: true,
        opacity: 0.6,
        side: THREE.DoubleSide
      }),
      [x, y, z],
      [1, 1, 1],
      [0, 0, 0]
    );
  }

  function addPlanet(x, y, z, radius, color) {
    const planet = addMesh(
      sphereGeometry,
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.9,
        metalness: 0.05
      }),
      [x, y, z],
      [radius, radius, radius]
    );

    addGlowRing(x, y, z, radius * 1.5, materials.gold, 0.4);
    clockObjects.push({
      object: planet,
      speed: 0.035,
      baseRotation: planet.rotation.y
    });
  }

  // One continuous star field.
  const starCount = quality?.isMobile ? 1300 : 2600;
  const starPositions = new Float32Array(starCount * 3);

  for (let i = 0; i < starCount; i++) {
    starPositions[i * 3] = (Math.random() - 0.5) * 260;
    starPositions[i * 3 + 1] = (Math.random() - 0.5) * 150;
    starPositions[i * 3 + 2] = -Math.random() * 1900;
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
      size: 0.38,
      transparent: true,
      opacity: 0.85,
      sizeAttenuation: true
    })
  );
  world.add(stars);

  // Red and blue magical particles.
  const particleCount = quality?.isMobile ? 180 : 360;
  const particlePositions = new Float32Array(particleCount * 3);
  const particleColors = new Float32Array(particleCount * 3);

  for (let i = 0; i < particleCount; i++) {
    particlePositions[i * 3] = (Math.random() - 0.5) * 70;
    particlePositions[i * 3 + 1] = (Math.random() - 0.5) * 45;
    particlePositions[i * 3 + 2] = -Math.random() * 1800;

    const red = i % 2 === 0;
    particleColors[i * 3] = red ? 1 : 0.2;
    particleColors[i * 3 + 1] = red ? 0.12 : 0.55;
    particleColors[i * 3 + 2] = red ? 0.3 : 1;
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
      size: 0.45,
      vertexColors: true,
      transparent: true,
      opacity: 0.9
    })
  );
  world.add(particles);

  // Authored landmark layout along one continuous journey.
  // Opening: distant planetary vista.
  addPlanet(-32, 13, -95, 13, 0x343e86);
  addPlanet(37, -12, -145, 8, 0x8b436c);
  addCloudBank(-17, 8, -80, 2.4);
  addCloudBank(20, -9, -125, 2);

  // First kingdom.
  addIsland(-13, -2, -245, 1.35);
  addCastle(-13, -0.5, -245, 1.1);
  addWaterfall(-17, -1, -243, 10);
  addWaterfall(-9, -1, -243, 7);
  addCloudBank(-23, -7, -250, 1.6);

  // Ancient floating ruins.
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
  addGlowRing(17, 15, -440, 5, materials.gold, 0.3);

  // Giant portal passage.
  addCloudBank(-10, 3, -625, 2.8);
  addPortal(-10, 2, -635, 8);
  addPlanet(35, 14, -650, 11, 0x315b9c);

  // Second kingdom.
  addIsland(15, -5, -835, 1.5);
  addCastle(15, -4, -835, 1.35);
  addWaterfall(10, -4, -832, 13);
  addWaterfall(20, -4, -832, 10);
  addCloudBank(28, -9, -840, 2);

  // Crystal garden.
  for (let i = 0; i < 35; i++) {
    const a = i * 2.399;
    const r = 5 + (i % 5) * 1.5;
    const crystal = addMesh(
      new THREE.OctahedronGeometry(0.5 + (i % 4) * 0.25, 0),
      i % 2 ? materials.blue : materials.red,
      [
        -16 + Math.cos(a) * r,
        -2 + (i % 6) * 0.8,
        -1080 + Math.sin(a) * r
      ],
      [0.8, 2.5, 0.8],
      [0.1, a, 0.15]
    );

    clockObjects.push({
      object: crystal,
      speed: 0.18 + (i % 5) * 0.025,
      baseRotation: crystal.rotation.y
    });
  }

  // Final celestial sanctuary.
  addIsland(0, 2, -1450, 1.9);
  addCastle(0, 3, -1450, 1.65);
  addPortal(0, 12, -1467, 11);
  addPlanet(-38, 20, -1510, 15, 0x55417e);
  addPlanet(42, -5, -1490, 9, 0x345c8b);
  addCloudBank(-23, -4, -1440, 2.8);
  addCloudBank(24, 4, -1470, 2.6);

  // Additional drifting cloud layers add depth.
  for (let i = 0; i < 24; i++) {
    const z = -80 - i * 68;
    addCloudBank(
      Math.sin(i * 1.9) * 38,
      Math.cos(i * 1.3) * 15,
      z,
      0.8 + (i % 3) * 0.35
    );
  }

  function update(time, delta, progress) {
    for (const item of clockObjects) {
      item.object.rotation.y =
        item.baseRotation + time * item.speed;
    }

    for (const item of animatedObjects) {
      item.object.position.y =
        item.baseY + Math.sin(time * 1.5 + item.phase) * 0.12;
    }

    stars.rotation.z = Math.sin(time * 0.025) * 0.012;
    particles.rotation.z = Math.sin(time * 0.08) * 0.035;

    const position = particleGeometry.attributes.position;
    for (let i = 0; i < particleCount; i++) {
      const yIndex = i * 3 + 1;
      position.array[yIndex] += Math.sin(time + i) * 0.001;
    }
    position.needsUpdate = true;

    const chapter = Math.min(8, Math.floor(progress * 9));
    onStep(chapter);
  }

  function reduceLoad() {
    particles.visible = false;
    stars.material.size = 0.25;
  }

  return { update, reduceLoad };
}
