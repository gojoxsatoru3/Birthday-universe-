/* =========================================================
   BIRTHDAY UNIVERSE — js/crystals.js   (NEW FILE)
   Mineral crystal formations instead of coloured diamonds.

   Each cluster is a group of irregular, faceted crystal shards growing out of
   a rough rock base:
   - every shard has an uneven hexagonal body and an off-centre pointed tip,
     so no two look alike (two base shapes, many sizes and tilts)
   - the OUTSIDE is a smooth, glassy, slightly see-through material with
     strong reflections of the sky
   - the INSIDE is a smaller shard that glows softly, so you see depth
     through the glass instead of a flat glowing colour
   - the glow is kept gentle on purpose (no big halos)

   Clusters can be told to pulse, glow brighter, or be marked "found",
   which is how tapping a crystal works (see interact.js).
   ========================================================= */

import * as THREE from 'three';
import { TAU, rng, fbm3 } from './geo.js';
import { getRockGeometry } from './islands.js';

const PALETTE = [0x4aa8ff, 0xa078ff, 0xff4a66, 0xbfeeff]; // blue, violet, red, ice

function shardGeometry(seed, sides) {
  const rand = rng(seed);
  const R = 0.5, h1 = 1.5 + rand() * 1.3, h2 = 0.5 + rand() * 0.8;
  const base = [], mid = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * TAU + (rand() - 0.5) * 0.4;
    const r = R * (0.72 + rand() * 0.55);
    base.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
    const rm = r * (0.78 + rand() * 0.2);
    mid.push(new THREE.Vector3(Math.cos(a) * rm + (rand() - 0.5) * 0.06, h1 * (0.9 + rand() * 0.2), Math.sin(a) * rm + (rand() - 0.5) * 0.06));
  }
  const apex = new THREE.Vector3((rand() - 0.5) * 0.3, h1 + h2, (rand() - 0.5) * 0.3);
  const pos = [];
  const tri = (a, b, c) => { pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); };
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    tri(base[i], mid[i], base[j]);
    tri(base[j], mid[i], mid[j]);
    tri(mid[i], apex, mid[j]);
    tri(base[j], new THREE.Vector3(0, -0.02, 0), base[i]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals(); // not shared between triangles, so every facet stays flat
  return g;
}

export function createCrystalSystem(opts = {}) {
  const { envMap, rockMaterial } = opts;
  const geoA = shardGeometry(401, 6);
  const geoB = shardGeometry(402, 5);
  const geos = [geoA, geoB];

  const outerMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, transparent: true, opacity: 0.58, roughness: 0.05, metalness: 0,
    clearcoat: 1, clearcoatRoughness: 0.05, ior: 1.7, side: THREE.DoubleSide, depthWrite: false,
    envMapIntensity: 2.4,
  });
  if (envMap) outerMat.envMap = envMap;
  const innerMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: true });

  const clusters = [];
  let built = null;

  function addCluster(c) {
    const cluster = {
      id: c.id === undefined ? clusters.length : c.id,
      x: c.x, y: c.y, z: c.z, scale: c.scale || 1, color: c.color || 0, n: c.n || 6, down: !!c.down,
      shards: [], rock: -1, pulse: 0, glow: 1, found: false,
    };
    clusters.push(cluster);
    return cluster;
  }

  function build() {
    const rand = rng(777);
    const group = new THREE.Group();
    const perVariant = [0, 0];
    clusters.forEach((cl) => {
      for (let i = 0; i < cl.n; i++) {
        const variant = rand() < 0.55 ? 0 : 1;
        const main = i === 0;
        const a = rand() * TAU, d = main ? 0 : (0.25 + rand() * 0.9) * cl.scale;
        const tilt = main ? 0.1 : 0.22 + rand() * 0.55;
        const s = cl.scale * (main ? 1.35 : 0.3 + rand() * 0.85);
        cl.shards.push({
          variant, index: perVariant[variant]++, s,
          pos: new THREE.Vector3(cl.x + Math.cos(a) * d, cl.y, cl.z + Math.sin(a) * d),
          rot: new THREE.Euler(Math.sin(a) * tilt + (cl.down ? Math.PI : 0), rand() * TAU, -Math.cos(a) * tilt),
          squash: 0.85 + rand() * 0.5,
          tint: new THREE.Color().set(PALETTE[cl.color]).lerp(new THREE.Color(1, 1, 1), 0.5),
          glow: new THREE.Color().set(PALETTE[cl.color]).multiplyScalar(1.1 + rand() * 0.7),
        });
      }
    });

    const outer = [], inner = [];
    geos.forEach((g, v) => {
      if (!perVariant[v]) { outer.push(null); inner.push(null); return; }
      const o = new THREE.InstancedMesh(g, outerMat, perVariant[v]);
      const inn = new THREE.InstancedMesh(g, innerMat, perVariant[v]);
      [o, inn].forEach((m) => { m.frustumCulled = false; group.add(m); });
      o.renderOrder = 3;
      outer.push(o); inner.push(inn);
    });

    /* rock bases */
    let rocks = null;
    if (rockMaterial && clusters.length) {
      rocks = new THREE.InstancedMesh(getRockGeometry(), rockMaterial, clusters.length);
      rocks.frustumCulled = false;
      group.add(rocks);
    }

    const dummy = new THREE.Object3D();
    function writeCluster(cl, scaleMul) {
      cl.shards.forEach((sh) => {
        dummy.position.copy(sh.pos);
        dummy.rotation.copy(sh.rot);
        const s = sh.s * scaleMul;
        dummy.scale.set(s, s * sh.squash, s);
        dummy.updateMatrix();
        outer[sh.variant].setMatrixAt(sh.index, dummy.matrix);
        dummy.scale.set(s * 0.6, s * sh.squash * 0.62, s * 0.6);
        dummy.updateMatrix();
        inner[sh.variant].setMatrixAt(sh.index, dummy.matrix);
      });
    }
    const col = new THREE.Color();
    function writeColors(cl, glowMul, goldMix) {
      cl.shards.forEach((sh) => {
        outer[sh.variant].setColorAt(sh.index, sh.tint);
        col.copy(sh.glow).multiplyScalar(glowMul);
        if (goldMix > 0) col.lerp(new THREE.Color(1.8, 1.4, 0.7), goldMix);
        inner[sh.variant].setColorAt(sh.index, col);
      });
    }
    clusters.forEach((cl, i) => {
      writeCluster(cl, 1);
      writeColors(cl, 1, 0);
      if (rocks) {
        const rs = cl.scale * 1.5;
        dummy.position.set(cl.x, cl.y + (cl.down ? 0.2 : -0.1) * rs, cl.z);
        dummy.rotation.set(rand() * 2, rand() * TAU, rand() * 2);
        dummy.scale.set(rs * 1.1, rs * 0.75, rs * 1.1);
        dummy.updateMatrix();
        rocks.setMatrixAt(i, dummy.matrix);
      }
    });
    const flush = () => {
      outer.concat(inner).forEach((m) => {
        if (!m) return;
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      });
    };
    flush();
    if (rocks) rocks.instanceMatrix.needsUpdate = true;

    built = { writeCluster, writeColors, flush };
    return group;
  }

  /* called every frame: only clusters that are animating are touched */
  function update(time, dt) {
    if (!built) return;
    let dirty = false;
    clusters.forEach((cl) => {
      if (cl.pulse > 0) {
        cl.pulse = Math.max(0, cl.pulse - dt * 1.1);
        const k = Math.sin((1 - cl.pulse) * Math.PI);
        built.writeCluster(cl, 1 + k * 0.22);
        built.writeColors(cl, cl.glow + k * 1.6, cl.found ? 0.7 : 0);
        dirty = true;
        if (cl.pulse === 0) {
          built.writeCluster(cl, 1);
          built.writeColors(cl, cl.glow, cl.found ? 0.7 : 0);
        }
      }
    });
    if (dirty) built.flush();
  }

  return {
    clusters,
    addCluster,
    build,
    update,
    pulse(cl) { cl.pulse = 1; },
    markFound(cl) { cl.found = true; cl.glow = 1.5; cl.pulse = 1; },
  };
}
