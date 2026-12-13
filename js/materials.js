/* =========================================================
   BIRTHDAY UNIVERSE — js/materials.js   (NEW FILE)
   Tools that make surfaces look believable instead of flat:

   1. createEnvironment(): a soft "lighting studio" made of a moonlit sky
      gradient plus a few cool/warm light panels. Shiny and rough surfaces
      reflect it, so stone, metal, glass and Gojo's clothes get natural
      light and reflections.
   2. patchWorldMaterial(): adds (a) atmospheric fog that is thicker down
      in the cloud sea, so distant things fade with real depth, and
      (b) a second, much larger copy of each stone/rock texture, so the
      pattern never visibly repeats.
   3. bakeShade(): darkens low corners and adds weathering to a shape's
      vertex colours (cheap "ambient occlusion").

   Add  ?safe  to the website link to switch all of these off (useful
   if a phone shows black objects).
   ========================================================= */

import * as THREE from 'three';
import { fbm3, smooth, lerp } from './geo.js';

export const FLAGS = {
  safe: new URLSearchParams(window.location.search).has('safe'),
};

function replaceOnce(src, marker, text) {
  return src.includes(marker) ? src.replace(marker, text) : src;
}

/* ---------------------------------------------------------
   Atmospheric fog + anti-tiling for ordinary lit materials
   --------------------------------------------------------- */
export function patchWorldMaterial(mat, opts = {}) {
  if (FLAGS.safe) return mat;
  const macro = opts.macro !== false && !!mat.map;
  const heightFog = opts.heightFog !== false;
  const key = 'wm' + (macro ? 1 : 0) + (heightFog ? 1 : 0);
  mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = (shader) => {
    if (heightFog) {
      shader.vertexShader = replaceOnce(shader.vertexShader, '#include <common>', '#include <common>\nvarying float vWorldY;');
      shader.vertexShader = replaceOnce(
        shader.vertexShader,
        '#include <fog_vertex>',
        `#include <fog_vertex>
         vec4 wp_ = vec4( transformed, 1.0 );
         #ifdef USE_INSTANCING
           wp_ = instanceMatrix * wp_;
         #endif
         vWorldY = ( modelMatrix * wp_ ).y;`
      );
      shader.fragmentShader = replaceOnce(shader.fragmentShader, '#include <common>', '#include <common>\nvarying float vWorldY;');
      shader.fragmentShader = replaceOnce(
        shader.fragmentShader,
        '#include <fog_fragment>',
        `#ifdef USE_FOG
           float hf_ = 1.0 + 2.6 * ( 1.0 - smoothstep( -65.0, 5.0, vWorldY ) );
           float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth * hf_ );
           gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
         #endif`
      );
    }
    if (macro) {
      shader.fragmentShader = replaceOnce(
        shader.fragmentShader,
        '#include <map_fragment>',
        `#ifdef USE_MAP
           vec4 sampledDiffuseColor = texture2D( map, vMapUv );
           float macroN_ = texture2D( map, vMapUv * 0.137 + vec2( 0.31, 0.17 ) ).g;
           sampledDiffuseColor.rgb *= 0.74 + 0.52 * macroN_;
           diffuseColor *= sampledDiffuseColor;
         #endif`
      );
    }
  };
  mat.needsUpdate = true;
  return mat;
}

/* ---------------------------------------------------------
   A small lighting studio rendered once into a reflection map
   --------------------------------------------------------- */
export function createEnvironment(renderer) {
  const scene = new THREE.Scene();
  const sphere = new THREE.SphereGeometry(50, 32, 16);
  const pos = sphere.getAttribute('position');
  const col = new Float32Array(pos.count * 3);
  const top = new THREE.Color(0x1a2552), mid = new THREE.Color(0x0b1130), low = new THREE.Color(0x0a0714), rim = new THREE.Color(0x3b2a55);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 50;
    if (y > 0) c.copy(mid).lerp(top, Math.pow(y, 0.7));
    else c.copy(mid).lerp(low, Math.pow(-y, 0.6));
    c.lerp(rim, Math.exp(-Math.pow(y / 0.12, 2)) * 0.5);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  sphere.setAttribute('color', new THREE.BufferAttribute(col, 3));
  scene.add(new THREE.Mesh(sphere, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));

  const panel = (w, h, color, strength, x, y, z) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength), side: THREE.DoubleSide, toneMapped: false })
    );
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    scene.add(m);
  };
  panel(26, 16, 0xcfe0ff, 3.2, 22, 30, 18);     // cool moon-like key from upper right
  panel(14, 30, 0xff3a5a, 2.0, -34, 6, -22);    // crimson rim from behind left
  panel(14, 30, 0x3a9dff, 2.4, 34, 8, -20);     // electric-blue rim from behind right
  panel(30, 10, 0xffa868, 0.8, -6, -26, 28);    // faint warm bounce from below
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(scene, 0.03);
  pm.dispose();
  return rt.texture;
}

export function applyEnv(mat, tex, intensity) {
  if (!mat || !tex) return;
  mat.envMap = tex;
  mat.envMapIntensity = intensity;
  mat.needsUpdate = true;
}

/* ---------------------------------------------------------
   Baked shading: darker near the ground and in grime patches
   --------------------------------------------------------- */
export function bakeShade(geo, o = {}) {
  const col = geo.getAttribute('color');
  const pos = geo.getAttribute('position');
  if (!col || !pos) return geo;
  const base = o.base === undefined ? 0 : o.base;
  const height = o.height || 9;
  const lowDark = o.lowDark === undefined ? 0.6 : o.lowDark;
  const grime = o.grime === undefined ? 0.28 : o.grime;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const ao = lerp(lowDark, 1.0, smooth(base, base + height, y));
    const n = fbm3(x * 0.11, y * 0.09, z * 0.11, 3, 11);
    const k = ao * (1 - grime + grime * 2 * n);
    col.setXYZ(i, col.getX(i) * k, col.getY(i) * k, col.getZ(i) * k);
  }
  col.needsUpdate = true;
  return geo;
}
