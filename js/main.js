/* =========================================================
   BIRTHDAY UNIVERSE — js/main.js
   The "conductor": starts the 3D world, follows your scrolling,
   and draws every frame.
   It needs two helper files:
     js/universe.js  -> builds the 3D world
     js/camera.js    -> moves the camera along the journey
   ========================================================= */

import * as THREE from 'three';
import { createUniverse } from './universe.js';
import { createCameraRig } from './camera.js';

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

/* ---------- How strong is this device? ----------
   Phones get a lighter universe so it stays smooth.
   Test tip: add  ?quality=low  or  ?quality=high  to the website link. */
function detectQuality() {
  const params = new URLSearchParams(window.location.search);
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const isMobile = coarse || small;
  const cores = navigator.hardwareConcurrency || 4;
  const memory = navigator.deviceMemory || 4;

  let tier = 'high';
  if (isMobile) tier = cores <= 4 || memory <= 3 ? 'low' : 'medium';
  else if (cores <= 4 || memory <= 4) tier = 'medium';

  const forced = params.get('quality');
  if (forced === 'low' || forced === 'medium' || forced === 'high') tier = forced;

  const maxRatio = { low: 1.25, medium: 1.5, high: 2 }[tier];
  const density = { low: 0.45, medium: 0.7, high: 1 }[tier];

  return {
    tier,
    isMobile,
    density, // 0.45 = fewer objects, 1 = everything
    pixelRatio: Math.min(window.devicePixelRatio || 1, maxRatio),
    antialias: !isMobile && tier !== 'low',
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
  renderer.toneMappingExposure = parseFloat(new URLSearchParams(window.location.search).get('exp')) || 1.05;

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
  const universe = await createUniverse({
    scene,
    camera,
    renderer,
    quality,
    onStep: (percent, message) => setLoader(14 + percent * 0.7, message),
  });

  setLoader(88, 'Preparing the journey…');
  await wait();
  const rig = createCameraRig(camera, quality);

  /* 4. Scroll position -> a number from 0 (start) to 1 (end) */
  let targetProgress = 0;
  let progress = 0;
  function readScroll() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    targetProgress = max > 0 ? clamp(window.scrollY / max, 0, 1) : 0;
  }
  readScroll();
  window.addEventListener('scroll', readScroll, { passive: true });

  /* 5. Finger / mouse position for a little depth movement */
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

  /* 6. Resize (ignores the tiny height changes when a phone's address bar hides) */
  let lastW = window.innerWidth;
  let lastH = window.innerHeight;
  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (w === lastW && Math.abs(h - lastH) < 160) return;
    lastW = w;
    lastH = h;
    renderer.setSize(w, h, false);
    fitCamera();
    readScroll();
  });

  /* 7. Chapter words: fade in, and show the chapter name at the top */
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

  /* 8. Optional small info box: add  ?debug  to the website link */
  let debugEl = null;
  if (quality.debug) {
    debugEl = document.createElement('div');
    debugEl.style.cssText =
      'position:fixed;left:8px;bottom:8px;z-index:50;padding:6px 10px;border-radius:8px;' +
      'background:rgba(0,0,0,.65);color:#9fe6ff;font:12px/1.4 monospace;pointer-events:none;white-space:pre';
    document.body.appendChild(debugEl);
  }

  /* 9. Compile shaders now so the first scroll is smooth, then show the world */
  try {
    renderer.compile(scene, camera);
  } catch (err) {
    /* not important */
  }
  rig.update(0, 0, 0.016, pointer);
  universe.update(0, 0.016, 0);
  renderer.render(scene, camera);

  setLoader(100, 'Welcome.');
  await wait(350);
  document.documentElement.classList.add('js-ready');
  loaderEl.classList.add('done');

  /* 10. The animation loop: runs about 60 times every second */
  const clock = new THREE.Clock();
  let shownProgress = -1;
  let fpsFrames = 0;
  let fpsTime = 0;
  let warmup = 3; // seconds to ignore at the start
  let lastFps = 60;
  let debugTimer = 0;

  renderer.setAnimationLoop(() => {
    const delta = Math.min(clock.getDelta(), 0.1);
    const time = clock.elapsedTime;

    progress += (targetProgress - progress) * (1 - Math.exp(-delta * 5));
    pointer.x += (pointerTarget.x - pointer.x) * (1 - Math.exp(-delta * 3));
    pointer.y += (pointerTarget.y - pointer.y) * (1 - Math.exp(-delta * 3));

    try { rig.update(progress, time, delta, pointer); } catch (err) { reportOnce('camera', err); }
    try { universe.update(time, delta, progress); } catch (err) { reportOnce('universe', err); }
    renderer.render(scene, camera);

    if (hudFill && Math.abs(progress - shownProgress) > 0.001) {
      hudFill.style.width = (progress * 100).toFixed(2) + '%';
      shownProgress = progress;
    }

    /* Automatic speed protection: if the device is slow, draw fewer pixels */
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
          const current = renderer.getPixelRatio();
          if (current > 0.75) {
            renderer.setPixelRatio(Math.max(0.75, current - 0.25));
            renderer.setSize(window.innerWidth, window.innerHeight, false);
          } else if (universe.reduceLoad) {
            universe.reduceLoad();
          }
        }
      }
    }

    if (debugEl) {
      debugTimer += delta;
      if (debugTimer > 0.4) {
        debugTimer = 0;
        debugEl.textContent =
          'quality: ' + quality.tier + '\n' +
          'fps: ' + lastFps.toFixed(0) + '\n' +
          'pixel ratio: ' + renderer.getPixelRatio().toFixed(2) + '\n' +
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
