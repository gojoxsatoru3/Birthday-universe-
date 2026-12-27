/* =========================================================
   BIRTHDAY UNIVERSE — js/ui.js   (NEW FILE)
   Connects the buttons in index.html to the music and the camera:
   - music on/off, volume slider, mute
   - camera: turn, tilt, zoom, "look at Gojo", reset
   - settings: graphics quality, automatic camera return
   - links to future pages (shown only when enabled in content.js)
   ========================================================= */

import { PAGES, BUILD } from './content.js';

export function initUI({ audio, controls, quality, universe }) {
  const $ = (id) => document.getElementById(id);
  const on = (id, fn) => { const el = $(id); if (el) el.addEventListener('click', fn); };

  /* ---------- music ---------- */
  const musicBtn = $('btn-music'), muteBtn = $('btn-mute'), vol = $('vol'), hint = $('music-hint');
  on('btn-music', async () => {
    await audio.toggle();
    if (hint) hint.classList.remove('show');
  });
  on('btn-mute', () => audio.setMuted(!audio.state().muted));
  if (vol) vol.addEventListener('input', () => audio.setVolume(vol.value / 100));
  audio.onChange((s) => {
    document.body.dataset.music = s.enabled ? 'on' : 'off';
    document.body.dataset.muted = s.muted ? 'yes' : 'no';
    if (musicBtn) {
      musicBtn.setAttribute('aria-pressed', s.enabled ? 'true' : 'false');
      musicBtn.title = s.enabled ? 'Pause music' : 'Play music';
    }
    if (muteBtn) muteBtn.title = s.muted ? 'Unmute' : 'Mute';
    if (vol && document.activeElement !== vol) vol.value = Math.round(s.volume * 100);
    if (!s.available && musicBtn) { musicBtn.disabled = true; musicBtn.title = 'Audio is not supported in this browser'; }
  });
  if (hint) setTimeout(() => { if (!audio.isEnabled()) hint.classList.add('show'); }, 5000);
  if (hint) setTimeout(() => hint.classList.remove('show'), 14000);

  /* ---------- camera ---------- */
  on('cam-left', () => controls.nudge(-0.3, 0, 0));
  on('cam-right', () => controls.nudge(0.3, 0, 0));
  on('cam-up', () => controls.nudge(0, -0.3, 0));
  on('cam-down', () => controls.nudge(0, 0.3, 0));
  on('cam-in', () => controls.nudge(0, 0, -0.3));
  on('cam-out', () => controls.nudge(0, 0, 0.3));
  on('cam-reset', () => controls.reset());
  on('cam-gojo', () => controls.focus(5));
  const panel = $('cam-panel');
  const syncReset = () => { const r = $('cam-reset'); if (r) r.classList.toggle('active', controls.isOffset()); };
  controls.onChange(syncReset);
  setInterval(syncReset, 600);
  on('cam-toggle', () => {
    if (!panel) return;
    const open = panel.classList.toggle('open');
    const t = $('cam-toggle');
    if (t) t.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  if (panel && window.innerWidth > 800) panel.classList.add('open');

  /* ---------- settings ---------- */
  const settings = $('settings');
  on('btn-settings', () => {
    if (!settings) return;
    const open = settings.classList.toggle('open');
    $('btn-settings').setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  const q = $('set-quality');
  if (q) {
    let saved = 'auto';
    try { saved = localStorage.getItem('bu_quality') || 'auto'; } catch (e) { /* ignore */ }
    q.value = saved;
    q.addEventListener('change', () => {
      try { localStorage.setItem('bu_quality', q.value); } catch (e) { /* ignore */ }
      window.location.reload();
    });
  }
  /* Gojo's red and blue particles: on / off (remembered). Press P as a shortcut. */
  const fx = $('set-fx');
  const setFx = (on) => {
    if (!universe || !universe.setGojoParticles) return;
    universe.setGojoParticles(on);
    if (fx) fx.checked = on;
  };
  if (fx && universe) {
    fx.checked = !!universe.gojoParticlesOn;
    fx.addEventListener('change', () => setFx(fx.checked));
  }
  window.addEventListener('keydown', (e) => {
    if ((e.key === 'p' || e.key === 'P') && !/input|select|textarea/i.test(e.target.tagName) && universe) setFx(!universe.gojoParticlesOn);
  });
  const ar = $('set-return');
  if (ar) ar.addEventListener('change', () => controls.setAutoReturn(ar.checked));
  const info = $('set-info');
  if (info) info.textContent = 'Graphics: ' + quality.tier + (quality.safe ? ' (safe mode)' : '') + (quality.reduceMotion ? ', reduced motion' : '');
  const build = $('build-info');
  if (build) build.textContent = 'Build ' + BUILD;
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && settings) settings.classList.remove('open');
  });

  /* ---------- links to future pages (only the ones that really exist) ---------- */
  const nav = $('nav-pages');
  if (nav) {
    PAGES.filter((p) => p.enabled).forEach((p) => {
      const a = document.createElement('a');
      a.href = p.href;
      a.textContent = p.label;
      a.className = 'tool-link';
      nav.appendChild(a);
    });
  }
}
