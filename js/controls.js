/* =========================================================
   BIRTHDAY UNIVERSE — js/controls.js   (NEW FILE)
   Lets the visitor look around WITHOUT breaking the cinematic journey.

   How it works: the journey camera is still in charge. The visitor only
   adds a small offset around whatever the camera is looking at:
     - turn left / right (yaw)
     - tilt up / down (pitch)
     - move closer / further (zoom)
   Limits are small near landmarks, and camera.js also pushes the camera
   out of the castle, islands and chamber so nobody can end up inside them.
   The view drifts back to the director's shot after a few quiet seconds,
   or instantly with the reset button.

   Inputs: mouse drag, one-finger sideways drag, two-finger pinch, buttons,
   and arrow keys / + / - / 0 on a keyboard.
   Vertical finger drags are left alone so the page can still scroll.
   ========================================================= */

const clamp = (v, a, b) => Math.min(Math.max(v, a), b);

export function createCameraControls(canvas) {
  /* targets are in "user units" from -1 to +1; camera.js turns them into angles */
  const target = { yaw: 0, pitch: 0, zoom: 0 };
  const value = { yaw: 0, pitch: 0, zoom: 0 };
  let idle = 0;
  let autoReturn = true;
  let focusTimer = 0, focusSource = null;
  const focusState = { value: 0 };
  let dragging = false, dragMoved = false;
  const pointers = new Map();
  let pinchStart = 0, pinchZoom = 0;
  let downX = 0, downY = 0, downT = 0;
  const listeners = new Set();

  const touched = () => { idle = 0; listeners.forEach((f) => f()); };

  function onDown(e) {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      downX = e.clientX; downY = e.clientY; downT = performance.now();
      dragging = true; dragMoved = false;
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchStart = Math.hypot(a.x - b.x, a.y - b.y);
      pinchZoom = target.zoom;
    }
  }

  function onMove(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchStart > 10) target.zoom = clamp(pinchZoom - (d - pinchStart) / 260, -1, 1);
      dragMoved = true;
      touched();
      return;
    }
    const total = Math.hypot(e.clientX - downX, e.clientY - downY);
    if (total > 8) dragMoved = true;
    const mouse = e.pointerType === 'mouse';
    if (!dragging || total < 6) return;
    if (mouse) {
      target.yaw = clamp(target.yaw - dx / 220, -1, 1);
      target.pitch = clamp(target.pitch + dy / 260, -1, 1);
      touched();
    } else if (Math.abs(e.clientX - downX) > Math.abs(e.clientY - downY) * 1.2) {
      target.yaw = clamp(target.yaw - dx / 200, -1, 1);
      touched();
    }
  }

  function onUp(e) {
    pointers.delete(e.pointerId);
    if (pointers.size === 0) dragging = false;
  }

  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  canvas.addEventListener('wheel', (e) => {
    if (!e.ctrlKey && !e.shiftKey) return; // normal wheel keeps scrolling the story
    e.preventDefault();
    target.zoom = clamp(target.zoom + e.deltaY / 800, -1, 1);
    touched();
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (/input|select|textarea/i.test(e.target.tagName)) return;
    const k = e.key;
    if (k === 'ArrowLeft') nudge(-0.25, 0, 0);
    else if (k === 'ArrowRight') nudge(0.25, 0, 0);
    else if (k === 'ArrowUp' && e.shiftKey) nudge(0, -0.25, 0);
    else if (k === 'ArrowDown' && e.shiftKey) nudge(0, 0.25, 0);
    else if (k === '+' || k === '=') nudge(0, 0, -0.25);
    else if (k === '-' || k === '_') nudge(0, 0, 0.25);
    else if (k === '0') reset();
  });

  function nudge(dyaw, dpitch, dzoom) {
    target.yaw = clamp(target.yaw + dyaw, -1, 1);
    target.pitch = clamp(target.pitch + dpitch, -1, 1);
    target.zoom = clamp(target.zoom + dzoom, -1, 1);
    touched();
  }

  function reset() {
    target.yaw = 0; target.pitch = 0; target.zoom = 0;
    listeners.forEach((f) => f());
  }

  return {
    /* smoothed values that camera.js reads each frame */
    value,
    nudge,
    reset,
    setAutoReturn(v) { autoReturn = !!v; },
    /* 'Look at Gojo': the camera turns toward him for a few seconds, then lets go */
    setFocusSource(fn) { focusSource = fn; },
    focus(seconds = 5) { focusTimer = seconds; listeners.forEach((f) => f()); },
    get focusValue() { return focusState.value; },
    get focusSource() { return focusSource; },
    isOffset: () => Math.abs(target.yaw) + Math.abs(target.pitch) + Math.abs(target.zoom) > 0.02,
    wasDrag: () => dragMoved,
    lastDown: () => ({ x: downX, y: downY, t: downT }),
    onChange(fn) { listeners.add(fn); },
    update(dt, reducedMotion) {
      idle += dt;
      focusTimer = Math.max(0, focusTimer - dt);
      focusState.value += ((focusTimer > 0 ? 1 : 0) - focusState.value) * (1 - Math.exp(-dt * 2.5));
      if (autoReturn && idle > 9 && (target.yaw || target.pitch || target.zoom)) {
        const k = 1 - Math.exp(-dt * 0.8);
        target.yaw -= target.yaw * k;
        target.pitch -= target.pitch * k;
        target.zoom -= target.zoom * k;
        if (Math.abs(target.yaw) + Math.abs(target.pitch) + Math.abs(target.zoom) < 0.004) reset();
      }
      const s = 1 - Math.exp(-dt * (reducedMotion ? 14 : 6));
      value.yaw += (target.yaw - value.yaw) * s;
      value.pitch += (target.pitch - value.pitch) * s;
      value.zoom += (target.zoom - value.zoom) * s;
    },
  };
}
