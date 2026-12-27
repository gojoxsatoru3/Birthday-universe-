/* =========================================================
   BIRTHDAY UNIVERSE — js/main.js   (REPLACES the old file)
   The "conductor": starts the 3D world, follows your scrolling, and
   draws every frame.

   Rendering pipeline (new):
     scene -> (shadows) -> RenderPass -> gentle bloom -> filmic tone
     mapping -> colour grade, vignette and grain -> screen
   Weak phones ("low" tier) skip the post-processing and shadows.

   Helpful link options (add to the end of the website link):
     ?debug          small info box (frame rate, Gojo status, failed parts)
     ?quality=low|medium|high   force a quality level
     ?safe           turn off shadows, post-processing and shader upgrades
     ?exp=1.3        brightness (exposure)
     ?light=1.5      strength of the lights
     ?shadows=0      turn shadows off
     ?clip=Idle      play one of Gojo's clips (see ?debug for the names)
   ========================================================= */

import * as THREE from 'three';
import { createUniverse } from './universe.js';
import { createCameraRig } from './camera.js';
import { createPost } from './post.js';
import { createCameraControls } from './controls.js';
import { createAudio } from './audio.js';
import { initUI } from './ui.js';
import { BUILD } from './content.js';

/* ---------- Small helpers ---------- */
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
const wait = (ms = 40) => new Promise((resolve) => setTimeout(resolve, ms));

const loaderEl = $('loader');
const fillEl = $('loader-fill');
const statusEl = $('loader-status');
const hudChapter = $('hud-chapter');
const hudFill = $('hud-progress-fill');

function setLoader(percent, message) {
  if (fillEl) fillEl.style.width = clamp(percent, 0, 100) + '%';
  if (statusEl && message) statusEl.textContent = message;
}

const reported = {};
function reportOnce(name, err) {
  if (reported[name]) return;
  reported[name] = true;
  console.error('[' + name + '] frame error:', err);
}

function fail(message) {
  if (statusEl) {
    statusEl.textContent = message;
    statusEl.style.color = '#ff6b81';
  }
}

/* ---------- How strong is this device? ---------- */
function detectQuality() {
  const params = new URLSearchParams(window.location.search);
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const isMobile = coarse || small;
  const cores = navigator.hardwareConcurrency || 4;
  const memory = navigator.deviceMemory || 4;

  let saved = null;
  try { saved = localStorage.getItem('bu_quality'); } catch (e) { /* storage may be blocked */ }
  let tier;
  if (isMobile) tier = cores <= 3 || memory <= 2 ? 'low' : 'medium';
  else tier = cores <= 2 || memory <= 2 ? 'low' : cores <= 4 || memory <= 4 ? 'medium' : 'high';

  const forced = params.get('quality') || (saved && saved !== 'auto' ? saved : null);
  if (forced === 'low' || forced === 'medium' || forced === 'high') tier = forced;

  const safe = params.has('safe');
  const maxRatio = { low: 1.25, medium: 1.5, high: 2 }[tier];
  const density = { low: 0.45, medium: 0.7, high: 1 }[tier];
  const shadowMap = { low: 0, medium: 1024, high: 2048 }[tier];

  return {
    tier,
    autoTier: !forced,
    cores, memory,
    isMobile,
    safe,
    density, // 0.45 = fewer objects, 1 = everything
    pixelRatio: Math.min(window.devicePixelRatio || 1, maxRatio),
    antialias: !isMobile && tier !== 'low',
    shadows: !safe && params.get('shadows') !== '0' && shadowMap > 0,
    shadowMap,
    reduceMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    debug: params.has('debug'),
  };
}

/* ---------- Main start-up ---------- */
async function start() {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);

  const canvas = $('universe');
  const quality = detectQuality();

  setLoader(6, 'Opening the universe…');
  await wait();

  /* 1. The 3D drawing machine (renderer) */
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: quality.antialias,
      alpha: false,
      powerPreference: 'high-performance',
    });
  } catch (err) {
    fail('Your browser could not start 3D graphics. Please try Chrome, and update it.');
    return;
  }
  renderer.setPixelRatio(quality.pixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.setClearColor(0x05061a, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = parseFloat(new URLSearchParams(window.location.search).get('exp')) || 1.1;
  if (quality.shadows) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    fail('The 3D graphics were interrupted. Reloading…');
  });
  canvas.addEventListener('webglcontextrestored', () => window.location.reload());

  /* 2. Scene and camera */
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 2600);

  function fitCamera() {
    const aspect = window.innerWidth / window.innerHeight;
    camera.aspect = aspect;
    camera.fov = aspect < 0.8 ? 74 : aspect < 1.2 ? 64 : 56; // wider view on tall phones
    camera.updateProjectionMatrix();
  }
  fitCamera();

  /* 3. Build the universe (universe.js reports its own progress) */
  setLoader(14, 'Creating space…');
  await wait();
  const controls = createCameraControls(canvas);
  const audio = createAudio();
  const universe = await createUniverse({
    scene,
    camera,
    renderer,
    quality,
    controls,
    audio,
    onStep: (percent, message) => setLoader(14 + percent * 0.7, message),
  });

  setLoader(88, 'Preparing the journey…');
  await wait();
  const rig = createCameraRig(camera, quality, controls);
  try { initUI({ audio, controls, quality, universe }); } catch (err) { console.warn('Interface buttons could not start:', err); }

  /* 4. Cinematic post-processing (skipped on weak devices) */
  let post = null;
  try {
    post = createPost(renderer, scene, camera, quality);
  } catch (err) {
    console.warn('Post-processing could not start, drawing directly:', err);
    post = null;
  }

  /* 5. Scroll position -> a number from 0 (start) to 1 (end) */
  let targetProgress = 0;
  let progress = 0;
  function readScroll() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    targetProgress = max > 0 ? clamp(window.scrollY / max, 0, 1) : 0;
  }
  readScroll();
  window.addEventListener('scroll', readScroll, { passive: true });

  /* 6. Finger / mouse position for a little depth movement */
  const pointer = { x: 0, y: 0 };
  const pointerTarget = { x: 0, y: 0 };
  window.addEventListener(
    'pointermove',
    (e) => {
      pointerTarget.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointerTarget.y = (e.clientY / window.innerHeight) * 2 - 1;
    },
    { passive: true }
  );

  /* 7. Resize (ignores the tiny height changes when a phone's address bar hides) */
  let lastW = window.innerWidth;
  let lastH = window.innerHeight;
  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (w === lastW && Math.abs(h - lastH) < 160) return;
    lastW = w;
    lastH = h;
    renderer.setSize(w, h, false);
    if (post) post.setSize(w, h, renderer.getPixelRatio());
    fitCamera();
    readScroll();
  });

  /* 8. Chapter words: fade in, and show the chapter name at the top */
  const chapters = Array.from(document.querySelectorAll('.chapter'));
  if ('IntersectionObserver' in window) {
    const fadeObserver = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.target.classList.toggle('in-view', e.isIntersecting)),
      { rootMargin: '-18% 0px -18% 0px' }
    );
    const titleObserver = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting && hudChapter) hudChapter.textContent = e.target.dataset.title || '';
        }),
      { rootMargin: '-45% 0px -45% 0px' }
    );
    chapters.forEach((c) => {
      fadeObserver.observe(c);
      titleObserver.observe(c);
    });
  } else {
    chapters.forEach((c) => c.classList.add('in-view'));
  }

  /* 9. Optional small info box: add  ?debug  to the website link */
  let debugEl = null;
  if (quality.debug) {
    debugEl = document.createElement('div');
    debugEl.style.cssText =
      'position:fixed;left:8px;bottom:8px;z-index:50;padding:6px 10px;border-radius:8px;' +
      'background:rgba(0,0,0,.65);color:#9fe6ff;font:12px/1.4 monospace;pointer-events:none;white-space:pre;max-width:92vw';
    document.body.appendChild(debugEl);
  }

  /* 10. Compile shaders now so the first scroll is smooth, then show the world */
  try {
    renderer.compile(scene, camera);
  } catch (err) {
    /* not important */
  }
  rig.update(0, 0, 0.016, pointer);
  universe.update(0, 0.016, 0);
  if (post) post.render(0); else renderer.render(scene, camera);

  setLoader(100, 'Welcome.');
  await wait(350);
  document.documentElement.classList.add('js-ready');
  loaderEl.classList.add('done');

  /* 11. The animation loop: runs about 60 times every second */
  const clock = new THREE.Clock();
  let shownProgress = -1;
  let fpsFrames = 0;
  let fpsTime = 0;
  let warmup = 3; // seconds to ignore at the start
  let lastFps = 60;
  let debugTimer = 0;
  let slowChecks = 0;

  renderer.setAnimationLoop(() => {
    const delta = Math.min(clock.getDelta(), 0.1);
    const time = clock.elapsedTime;

    progress += (targetProgress - progress) * (1 - Math.exp(-delta * 5));
    pointer.x += (pointerTarget.x - pointer.x) * (1 - Math.exp(-delta * 3));
    pointer.y += (pointerTarget.y - pointer.y) * (1 - Math.exp(-delta * 3));

    try { rig.update(progress, time, delta, pointer); } catch (err) { reportOnce('camera', err); }
    try { universe.update(time, delta, progress); } catch (err) { reportOnce('universe', err); }
    try {
      if (post) post.render(time); else renderer.render(scene, camera);
    } catch (err) {
      reportOnce('render', err);
      post = null; // fall back to plain drawing if post-processing fails
    }

    if (hudFill && Math.abs(progress - shownProgress) > 0.001) {
      hudFill.style.width = (progress * 100).toFixed(2) + '%';
      shownProgress = progress;
    }

    /* Automatic speed protection, in steps: fewer pixels, then fewer
       effects, then plain drawing */
    if (warmup > 0) {
      warmup -= delta;
    } else {
      fpsFrames += 1;
      fpsTime += delta;
      if (fpsTime >= 2) {
        lastFps = fpsFrames / fpsTime;
        fpsFrames = 0;
        fpsTime = 0;
        if (lastFps < 38) {
          slowChecks += 1;
          const current = renderer.getPixelRatio();
          if (current > 0.75) {
            const next = Math.max(0.75, current - 0.25);
            renderer.setPixelRatio(next);
            renderer.setSize(window.innerWidth, window.innerHeight, false);
            if (post) post.setSize(window.innerWidth, window.innerHeight, next);
          } else if (universe.reduceLoad) {
            universe.reduceLoad();
          }
          if (slowChecks >= 4 && post) post = null; // last resort: plain drawing
        }
      }
    }

    if (debugEl) {
      debugTimer += delta;
      if (debugTimer > 0.4) {
        debugTimer = 0;
        debugEl.textContent =
          'build: ' + BUILD + '\n' +
          'quality: ' + quality.tier + (quality.autoTier ? ' (auto: ' + quality.cores + ' cores, ' + quality.memory + 'GB)' : ' (chosen)') + (quality.safe ? ' SAFE' : '') + '\n' +
          'fps: ' + lastFps.toFixed(0) + '\n' +
          'pixel ratio: ' + renderer.getPixelRatio().toFixed(2) + '\n' +
          'post: ' + (post ? 'on' : 'off') + '  shadows: ' + (renderer.shadowMap.enabled ? 'on' : 'off') + '\n' +
          'scroll: ' + (progress * 100).toFixed(1) + '%' +
          (universe.status ? '\n' + universe.status : '');
      }
    }
  });
}

start().catch((err) => {
  console.error(err);
  fail('Problem: ' + (err && err.message ? err.message : err));
});
