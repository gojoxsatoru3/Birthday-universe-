/* =========================================================
   BIRTHDAY UNIVERSE — js/interact.js   (NEW FILE)
   Makes chosen 3D objects respond to a click or a finger tap.

   How it works:
   - Every interactive object has an invisible "touch sphere" around it
     (bigger when far away, so a finger can hit it on a phone).
   - A tap is only counted if the finger did not drag or scroll.
   - A soft pulsing ring floats over each object that has not been found
     yet, so visitors can discover what is special without everything glowing.
   - A tapped object runs its own animation, a ripple of light spreads,
     a short card with a message appears, and Gojo looks toward it.
   - An object cannot be triggered again while it is animating, and the
     card can be closed with the X button, the Esc key, or by tapping the card.
   ========================================================= */

import * as THREE from 'three';

function ringTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.strokeStyle = 'rgba(255,255,255,0.95)';
  x.lineWidth = 7;
  x.beginPath(); x.arc(64, 64, 44, 0, Math.PI * 2); x.stroke();
  x.strokeStyle = 'rgba(255,255,255,0.35)';
  x.lineWidth = 3;
  x.beginPath(); x.arc(64, 64, 56, 0, Math.PI * 2); x.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createInteractions(o) {
  const { scene, camera, canvas, controls } = o;
  const $ = (id) => document.getElementById(id);
  const cardEl = $('card'), titleEl = $('card-title'), textEl = $('card-text'), closeEl = $('card-close');
  const counterEl = $('counter');

  const items = [];
  const tweens = [];
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const tmp = new THREE.Vector3();
  const ringTex = ringTexture();
  const proxyGeo = new THREE.SphereGeometry(1, 8, 6);
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  let cardOpen = false, cardTimer = 0, lastClose = 0;

  /* ---------- the message card ---------- */
  function showCard(title, text) {
    if (!cardEl) return;
    titleEl.textContent = title;
    textEl.textContent = text;
    cardEl.classList.add('open');
    cardEl.setAttribute('aria-hidden', 'false');
    cardOpen = true;
    cardTimer = 16;
  }
  function hideCard() {
    if (!cardEl || !cardOpen) return;
    cardEl.classList.remove('open');
    cardEl.setAttribute('aria-hidden', 'true');
    cardOpen = false;
    lastClose = performance.now();
  }
  if (closeEl) closeEl.addEventListener('click', hideCard);
  if (cardEl) cardEl.addEventListener('click', (e) => { if (e.target === cardEl) hideCard(); });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideCard(); });

  /* ---------- tiny animation helper ---------- */
  function tween(seconds, fn, done) {
    tweens.push({ t: 0, d: Math.max(seconds, 0.01), fn, done });
  }

  /* a ring of light that spreads outward from a point */
  function ripple(pos, color = 0xbfe6ff, size = 8) {
    const mat = new THREE.SpriteMaterial({
      map: ringTex, color, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.position.copy(pos);
    scene.add(sp);
    tween(1.1, (k) => {
      const s = size * (0.3 + k * 2.2);
      sp.scale.set(s, s, 1);
      mat.opacity = 0.9 * (1 - k);
    }, () => { scene.remove(sp); mat.dispose(); });
  }

  const api = { showCard, hideCard, tween, ripple, setCounter(text) { if (counterEl) { counterEl.textContent = text; counterEl.classList.toggle('show', !!text); } } };

  /* ---------- registering objects ---------- */
  /* spec = { id, position: Vector3 | () => Vector3, radius, color, hint:true, repeatable:false, onActivate(api, item) } */
  function register(spec) {
    const item = {
      id: spec.id, getPos: typeof spec.position === 'function' ? spec.position : () => spec.position,
      radius: spec.radius || 3, onActivate: spec.onActivate, repeatable: !!spec.repeatable,
      busy: false, done: false, hintOn: spec.hint !== false,
    };
    item.proxy = new THREE.Mesh(proxyGeo, proxyMat);
    item.proxy.userData.item = item;
    item.proxy.frustumCulled = false;
    scene.add(item.proxy);
    if (item.hintOn) {
      item.hint = new THREE.Sprite(new THREE.SpriteMaterial({
        map: ringTex, color: spec.color === undefined ? 0xcfe6ff : spec.color, transparent: true, opacity: 0.5,
        depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      }));
      item.hint.renderOrder = 20;
      scene.add(item.hint);
    }
    items.push(item);
    return item;
  }

  /* ---------- picking ---------- */
  function pick(clientX, clientY) {
    ndc.set((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);
    camera.updateMatrixWorld();
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(items.map((i) => i.proxy), false);
    return hits.length ? hits[0].object.userData.item : null;
  }

  function activate(item) {
    if (!item || item.busy) return;
    if (item.done && !item.repeatable) return;
    if (performance.now() - lastClose < 250) return;
    item.busy = true;
    if (!item.repeatable) item.done = true;
    const finish = () => { item.busy = false; };
    item.onActivate(api, item, finish);
  }

  canvas.addEventListener('pointerup', (e) => {
    if (controls && controls.wasDrag()) return;
    const d = controls ? controls.lastDown() : null;
    if (d && (performance.now() - d.t > 700 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10)) return;
    const hit = pick(e.clientX, e.clientY);
    if (hit) activate(hit);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    canvas.style.cursor = pick(e.clientX, e.clientY) ? 'pointer' : '';
  });

  /* ---------- every frame ---------- */
  function update(time, dt) {
    for (let i = tweens.length - 1; i >= 0; i--) {
      const t = tweens[i];
      t.t += dt;
      const k = Math.min(t.t / t.d, 1);
      t.fn(k);
      if (k >= 1) { tweens.splice(i, 1); if (t.done) t.done(); }
    }
    if (cardOpen) {
      cardTimer -= dt;
      if (cardTimer <= 0) hideCard();
    }
    for (const it of items) {
      const pos = it.getPos();
      const d = camera.position.distanceTo(pos);
      it.proxy.position.copy(pos);
      const s = Math.max(it.radius, d * 0.05);
      it.proxy.scale.setScalar(s);
      if (it.hint) {
        const show = !it.done && d < 140 && d > 5;
        it.hint.visible = show;
        if (show) {
          tmp.copy(pos);
          it.hint.position.copy(tmp);
          const base = Math.max(it.radius * 2.0, d * 0.05);
          const pulse = 1 + Math.sin(time * 2.4 + it.radius) * 0.12;
          it.hint.scale.set(base * pulse, base * pulse, 1);
          it.hint.material.opacity = 0.35 + 0.2 * Math.sin(time * 2.4 + it.radius);
        }
      }
    }
  }

  return { register, update, api, items, isCardOpen: () => cardOpen };
}
