/* =========================================================
   BIRTHDAY UNIVERSE — js/audio.js   (NEW FILE)
   Music and sound effects.

   - NOTHING plays until the visitor taps the music button.
   - If you add your own song at assets/audio/theme.mp3 (see content.js),
     it plays. If not, the website plays ambient music that it creates
     itself with the browser's audio engine: slow chords, soft bell notes
     and a little wind. It is original, so there is nothing to license.
   - Music and effects have separate volume paths and share one master
     volume, so a sound effect never cuts the music off.
   - I could not listen to the result while writing it. If the music
     sounds wrong to you, tell me what you hear and I will adjust it.
   ========================================================= */

import { MUSIC } from './content.js';

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const CHORDS = [
  [45, 52, 57, 60, 64], // A minor
  [41, 48, 53, 57, 60], // F major
  [48, 55, 60, 64, 67], // C major
  [43, 50, 55, 59, 62], // G major
];
const BELLS = [69, 72, 74, 76, 79, 81, 84]; // A minor pentatonic-ish, bright octave

export function createAudio() {
  let ctx = null, master = null, musicBus = null, sfxBus = null, reverb = null, delay = null;
  let enabled = false, muted = false, volume = MUSIC.defaultVolume;
  let usingFile = false, fileEl = null, fileChecked = false, fileOk = false;
  let chordIndex = 0, padNodes = [], timers = [];
  const listeners = new Set();

  try {
    const v = parseFloat(localStorage.getItem('bu_volume'));
    if (!isNaN(v)) volume = Math.min(Math.max(v, 0), 1);
    muted = localStorage.getItem('bu_muted') === '1';
  } catch (e) { /* storage may be blocked */ }

  const state = () => ({ enabled, muted, volume, usingFile, available: !!(window.AudioContext || window.webkitAudioContext) });
  const emit = () => listeners.forEach((f) => f(state()));

  function applyGain(fast) {
    if (!ctx) return;
    const target = enabled && !muted ? volume * 0.8 : 0;
    master.gain.setTargetAtTime(target, ctx.currentTime, fast ? 0.05 : 0.5);
  }

  function makeReverb() {
    const len = Math.floor(ctx.sampleRate * 2.8);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    const conv = ctx.createConvolver();
    conv.buffer = buf;
    return conv;
  }

  function ensureContext() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    musicBus = ctx.createGain();
    musicBus.gain.value = 1;
    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.55;
    reverb = makeReverb();
    const wet = ctx.createGain();
    wet.gain.value = 0.55;
    reverb.connect(wet);
    wet.connect(master);
    delay = ctx.createDelay(1.5);
    delay.delayTime.value = 0.42;
    const fb = ctx.createGain();
    fb.gain.value = 0.32;
    delay.connect(fb);
    fb.connect(delay);
    delay.connect(reverb);
    musicBus.connect(master);
    musicBus.connect(reverb);
    sfxBus.connect(master);
    sfxBus.connect(reverb);
    return true;
  }

  /* ---------- generative ambient music ---------- */
  function playChord(idx) {
    const t = ctx.currentTime;
    const old = padNodes;
    padNodes = [];
    old.forEach(({ g, oscs }) => {
      g.gain.cancelScheduledValues(t);
      g.gain.setTargetAtTime(0, t, 2.2);
      oscs.forEach((o) => { try { o.stop(t + 9); } catch (e) { /* already stopped */ } });
    });
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    lp.Q.value = 0.4;
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 350;
    lfo.connect(lfoGain);
    lfoGain.connect(lp.frequency);
    lfo.start(t);
    const g = ctx.createGain();
    g.gain.value = 0;
    g.gain.setTargetAtTime(0.16, t, 2.6);
    lp.connect(g);
    g.connect(musicBus);
    const oscs = [lfo];
    CHORDS[idx].forEach((m, i) => {
      [['triangle', 0], ['sine', 6]].forEach(([type, detune]) => {
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.value = mtof(m);
        o.detune.value = detune + (i - 2) * 1.5;
        const og = ctx.createGain();
        og.gain.value = type === 'sine' ? 0.12 : 0.07;
        o.connect(og);
        og.connect(lp);
        o.start(t);
        oscs.push(o);
      });
    });
    padNodes.push({ g, oscs });
  }

  function bell() {
    if (!ctx || !enabled || usingFile) return;
    const t = ctx.currentTime;
    const note = BELLS[Math.floor(Math.random() * BELLS.length)] + (Math.random() < 0.2 ? 12 : 0);
    const o = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o2.type = 'triangle';
    o.frequency.value = mtof(note);
    o2.frequency.value = mtof(note) * 2.01;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.09, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);
    o.connect(g);
    o2.connect(g);
    g.connect(musicBus);
    g.connect(delay);
    o.start(t); o2.start(t);
    o.stop(t + 3.4); o2.stop(t + 3.4);
    timers.push(setTimeout(bell, 1600 + Math.random() * 2600));
  }

  function wind() {
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 420;
    bp.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.value = 0.025;
    const lfo = ctx.createOscillator();
    const lg = ctx.createGain();
    lfo.frequency.value = 0.09;
    lg.gain.value = 0.02;
    lfo.connect(lg);
    lg.connect(g.gain);
    lfo.start();
    src.connect(bp);
    bp.connect(g);
    g.connect(musicBus);
    src.start();
    return [src, lfo];
  }

  let windNodes = null;
  function startGenerative() {
    playChord(chordIndex);
    const loop = () => {
      if (!enabled || usingFile) return;
      chordIndex = (chordIndex + 1) % CHORDS.length;
      playChord(chordIndex);
      timers.push(setTimeout(loop, 14000));
    };
    timers.push(setTimeout(loop, 14000));
    timers.push(setTimeout(bell, 1800));
    if (!windNodes) windNodes = wind();
  }

  function stopGenerative() {
    timers.forEach(clearTimeout);
    timers = [];
  }

  async function checkFile() {
    if (fileChecked) return fileOk;
    fileChecked = true;
    try {
      const r = await fetch(new URL('../' + MUSIC.file, import.meta.url).href, { method: 'HEAD' });
      fileOk = r.ok;
    } catch (e) { fileOk = false; }
    return fileOk;
  }

  async function start() {
    if (!ensureContext()) return false;
    try { await ctx.resume(); } catch (e) { /* ignore */ }
    enabled = true;
    applyGain(false);
    if (await checkFile()) {
      if (!fileEl) {
        fileEl = new Audio(new URL('../' + MUSIC.file, import.meta.url).href);
        fileEl.loop = true;
        const src = ctx.createMediaElementSource(fileEl);
        src.connect(musicBus);
      }
      usingFile = true;
      try { await fileEl.play(); } catch (e) { usingFile = false; startGenerative(); }
    } else {
      usingFile = false;
      startGenerative();
    }
    emit();
    return true;
  }

  function stop() {
    enabled = false;
    applyGain(false);
    stopGenerative();
    if (fileEl) fileEl.pause();
    emit();
  }

  /* ---------- sound effects (silent unless the visitor turned sound on) ---------- */
  function tone(freq, t0, dur, type = 'sine', vol = 0.12) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(sfxBus);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  function sfx(name) {
    if (!ctx || !enabled || muted) return;
    const t = ctx.currentTime;
    if (name === 'chime') { tone(mtof(81), t, 1.6); tone(mtof(88), t + 0.12, 1.8, 'triangle', 0.07); }
    else if (name === 'collect') { [76, 81, 88].forEach((m, i) => tone(mtof(m), t + i * 0.09, 1.2, 'sine', 0.11)); }
    else if (name === 'open') { tone(mtof(45), t, 1.4, 'triangle', 0.2); [84, 88, 91].forEach((m, i) => tone(mtof(m), t + 0.25 + i * 0.12, 1.6, 'sine', 0.09)); }
    else if (name === 'whoosh') {
      const len = Math.floor(ctx.sampleRate * 0.9);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(300, t);
      bp.frequency.exponentialRampToValueAtTime(2400, t + 0.8);
      const g = ctx.createGain();
      g.gain.value = 0.18;
      src.connect(bp); bp.connect(g); g.connect(sfxBus);
      src.start(t);
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (!ctx || !enabled) return;
    if (document.hidden) ctx.suspend(); else ctx.resume();
  });

  return {
    toggle() { return enabled ? (stop(), false) : start(); },
    isEnabled: () => enabled,
    setVolume(v) {
      volume = Math.min(Math.max(v, 0), 1);
      try { localStorage.setItem('bu_volume', String(volume)); } catch (e) { /* ignore */ }
      if (muted && volume > 0) muted = false;
      applyGain(true);
      emit();
    },
    setMuted(m) {
      muted = !!m;
      try { localStorage.setItem('bu_muted', muted ? '1' : '0'); } catch (e) { /* ignore */ }
      applyGain(true);
      emit();
    },
    sfx,
    state,
    onChange(fn) { listeners.add(fn); fn(state()); return () => listeners.delete(fn); },
  };
}
