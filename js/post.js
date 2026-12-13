/* =========================================================
   BIRTHDAY UNIVERSE — js/post.js   (NEW FILE)
   The "camera lens" of the website, applied after the 3D picture is drawn:
   - a gentle bloom so only truly bright things (windows, portal, sparks)
     glow softly, kept low so Gojo's details stay sharp
   - proper filmic tone mapping (done in OutputPass)
   - a cool-shadows / warm-highlights colour grade
   - a vignette and very fine film grain

   Phones in the "low" tier skip all of this and draw directly.
   Add  ?safe  to the website link to turn it off.
   ========================================================= */

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const GRADE = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uGrain: { value: 0.028 },
    uVignette: { value: 0.38 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
    }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime; uniform float uGrain; uniform float uVignette;
    varying vec2 vUv;
    float hash( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
    void main() {
      vec4 c = texture2D( tDiffuse, vUv );
      float l = dot( c.rgb, vec3( 0.299, 0.587, 0.114 ) );
      vec3 shadowTint = vec3( 0.93, 0.98, 1.08 );
      vec3 highTint = vec3( 1.05, 1.0, 0.95 );
      c.rgb *= mix( shadowTint, highTint, smoothstep( 0.15, 0.8, l ) );
      c.rgb = mix( vec3( l ), c.rgb, 1.08 );
      c.rgb = ( c.rgb - 0.5 ) * 1.05 + 0.5;
      vec2 q = vUv - 0.5;
      c.rgb *= 1.0 - uVignette * smoothstep( 0.35, 0.95, length( q ) * 1.4 );
      c.rgb += ( hash( vUv * vec2( 1920.0, 1080.0 ) + uTime ) - 0.5 ) * uGrain;
      gl_FragColor = vec4( clamp( c.rgb, 0.0, 1.0 ), 1.0 );
    }`,
};

export function createPost(renderer, scene, camera, quality) {
  if (quality.safe || quality.tier === 'low') return null;
  const w = window.innerWidth, h = window.innerHeight;
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(w, h);
  if (quality.tier === 'high') {
    composer.renderTarget1.samples = 4; // smooth edges on desktop
    composer.renderTarget2.samples = 4;
  }
  composer.addPass(new RenderPass(scene, camera));

  const bloom = new UnrealBloomPass(new THREE.Vector2(w * 0.5, h * 0.5), 0.34, 0.55, 0.86);
  const baseSetSize = bloom.setSize.bind(bloom);
  bloom.setSize = (bw, bh) => baseSetSize(Math.max(2, Math.floor(bw * 0.5)), Math.max(2, Math.floor(bh * 0.5)));
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(GRADE);
  if (quality.reduceMotion) grade.uniforms.uGrain.value = 0.012;
  composer.addPass(grade);

  return {
    render(time) {
      if (!quality.reduceMotion) grade.uniforms.uTime.value = time % 100;
      composer.render();
    },
    setSize(width, height, pixelRatio) {
      composer.setPixelRatio(pixelRatio);
      composer.setSize(width, height);
    },
  };
}
