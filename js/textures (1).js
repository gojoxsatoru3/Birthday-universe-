/* =========================================================
   BIRTHDAY UNIVERSE — js/textures.js
   Every texture in the world is drawn by code when the page loads.
   No picture files, no AI images, no licences to worry about.
   ========================================================= */

import * as THREE from 'three';
import { TAU, clamp, smooth, rng, noise2, fbm2, fbm3 } from './geo.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function toTexture(c, o = {}) {
  const t = new THREE.CanvasTexture(c);
  if (o.srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
  if (o.repeat !== false) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
  }
  t.anisotropy = o.aniso || 4;
  return t;
}

/* Lets the page breathe between heavy jobs so the loading bar keeps moving */
export const tick = () => new Promise((r) => setTimeout(r, 0));

/* ---------- Soft glow dot ---------- */
export function makeGlowTexture(size = 64) {
  const c = makeCanvas(size, size);
  const x = c.getContext('2d');
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, size, size);
  return toTexture(c, { repeat: false });
}

/* ---------- Deep-space sky: nebulae + milky way, painted once ---------- */
export async function makeSkyTexture(w, h) {
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    const lat = (0.5 - (y + 0.5) / h) * Math.PI;
    const cl = Math.cos(lat), sl = Math.sin(lat);
    for (let x = 0; x < w; x++) {
      const lon = ((x + 0.5) / w) * TAU;
      const dx = cl * Math.cos(lon), dy = sl, dz = cl * Math.sin(lon);
      const wA = fbm3(dx * 2.2 + 31, dy * 2.2 + 7, dz * 2.2 + 13, 2, 41) - 0.5;
      const wB = fbm3(dx * 2.2 + 5, dy * 2.2 + 19, dz * 2.2 + 27, 2, 43) - 0.5;
      const n1 = fbm3(dx * 1.5 + 10 + wA * 2.2, dy * 1.5 + 3 + wB * 2.2, dz * 1.5 + 7 + wA * 1.6, 3, 3);
      const n2 = fbm3(dx * 3.2 + 1 + wB * 1.8, dy * 3.2 + 8 + wA * 1.8, dz * 3.2 + 2 + wB * 1.4, 3, 9);
      const n3 = fbm3(dx * 8 + 4, dy * 8 + 1, dz * 8 + 6, 2, 21);
      const dust = smooth(0.52, 0.78, fbm3(dx * 4.5 + 70, dy * 4.5 + 9, dz * 4.5 + 33, 3, 17));
      const mA = smooth(0.46, 0.70, n1);                 // blue-cyan gas
      const mB = smooth(0.50, 0.74, n2 * 0.6 + n1 * 0.4 + 0.05); // violet gas
      const mC = smooth(0.60, 0.80, n1 * 0.35 + n2 * 0.65);      // red gas
      const wisp = (0.35 + 0.65 * n2) * (0.6 + 0.8 * n3);
      const band = Math.exp(-Math.pow(dx * 0.3 + dy * 0.9 - dz * 0.2, 2) * 18);
      const bandI = band * (0.35 + 0.65 * n2) * (1 - dust * 0.75);
      let r = 3 + mA * wisp * 20 + mB * wisp * 62 + mC * wisp * 105 + bandI * 52;
      let g = 5 + mA * wisp * 88 + mB * wisp * 26 + mC * wisp * 16 + bandI * 58;
      let b = 20 + mA * wisp * 140 + mB * wisp * 118 + mC * wisp * 36 + bandI * 84;
      const k = 1 - dust * 0.45;
      r *= k; g *= k; b *= k;
      const i = (y * w + x) * 4;
      d[i] = Math.min(255, r);
      d[i + 1] = Math.min(255, g);
      d[i + 2] = Math.min(255, b);
      d[i + 3] = 255;
    }
    if (y % 24 === 23) await tick();
  }
  ctx.putImageData(img, 0, 0);
  const rand = rng(77);
  const stars = Math.floor((w * h) / 220);
  for (let i = 0; i < stars; i++) {
    const a = 0.25 + rand() * 0.75;
    const tint = rand();
    ctx.fillStyle = tint < 0.15 ? `rgba(160,200,255,${a})` : tint < 0.25 ? `rgba(255,170,170,${a})` : `rgba(255,255,255,${a})`;
    const s = rand() < 0.04 ? 2 : 1;
    ctx.fillRect(Math.floor(rand() * w), Math.floor(rand() * h), s, s);
  }
  return toTexture(c, { repeat: false, aniso: 1 });
}

/* ---------- Soft smoke for nebula cards ---------- */
export function makeSmokeTexture(size = 256, seed = 5) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x / size) * 2 - 1, ny = (y / size) * 2 - 1;
      const r = Math.hypot(nx, ny);
      const n = fbm2((x / size) * 4, (y / size) * 4, 5, seed, 4, 4);
      const a = clamp((n - 0.28) * 2.4, 0, 1) * Math.pow(1 - smooth(0.15, 1, r), 1.4);
      const i = (y * size + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = 255;
      d[i + 3] = a * 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return toTexture(c, { repeat: false });
}

/* ---------- Puffy cloud blob (white, with soft edges and lighter top) ---------- */
export function makeCloudTexture(size = 256, seed = 11) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x / size) * 2 - 1, ny = (y / size) * 2 - 1;
      const r = Math.hypot(nx * 0.9, ny * 1.25);
      const n = fbm2((x / size) * 5, (y / size) * 5, 5, seed, 5, 5);
      const body = clamp((n - 0.30 + (1 - r) * 0.62) * 2.3, 0, 1);
      const a = body * Math.pow(1 - smooth(0.35, 1, r), 1.1);
      const shade = 0.72 + 0.28 * (1 - (y / size)) + 0.1 * n;
      const i = (y * size + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = Math.min(255, 255 * shade);
      d[i + 3] = a * 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return toTexture(c, { repeat: false });
}

/* ---------- Stone blocks (colour + bump) ---------- */
export function makeStoneTextures(S = 512, seed = 3) {
  const rand = rng(seed);
  const cm = makeCanvas(S, S), cb = makeCanvas(S, S);
  const m = cm.getContext('2d'), b = cb.getContext('2d');
  m.fillStyle = '#3a3633'; m.fillRect(0, 0, S, S);
  b.fillStyle = '#000'; b.fillRect(0, 0, S, S);
  const rows = 8, rh = S / rows;
  for (let r = 0; r < rows; r++) {
    const n = 4 + ((rand() * 2) | 0);
    const ws = []; let sum = 0;
    for (let i = 0; i < n; i++) { const v = 0.7 + rand() * 0.7; ws.push(v); sum += v; }
    const off = rand() * S;
    let x = 0;
    for (let i = 0; i < n; i++) {
      const bw = (ws[i] / sum) * S;
      const lum = 150 + rand() * 60, warm = rand() * 14 - 7, bump = 150 + rand() * 80;
      const col = `rgb(${(lum + warm) | 0},${lum | 0},${(lum - warm) | 0})`;
      const bcol = `rgb(${bump | 0},${bump | 0},${bump | 0})`;
      for (const ox of [off - S, off, off + S]) {
        const px = x + ox;
        if (px > S || px + bw < 0) continue;
        m.fillStyle = col; m.fillRect(px + 1.5, r * rh + 1.5, bw - 3, rh - 3);
        b.fillStyle = bcol; b.fillRect(px + 1.5, r * rh + 1.5, bw - 3, rh - 3);
      }
      x += bw;
    }
  }
  for (const [ctx, amp, stain] of [[m, 26, true], [b, 30, false]]) {
    const im = ctx.getImageData(0, 0, S, S), q = im.data;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const i = (y * S + x) * 4;
        let v = (rand() - 0.5) * amp;
        if (stain) v -= (fbm2((x / S) * 6, (y / S) * 6, 3, seed + 9, 6, 6) - 0.5) * 70;
        q[i] = clamp(q[i] + v, 0, 255); q[i + 1] = clamp(q[i + 1] + v, 0, 255); q[i + 2] = clamp(q[i + 2] + v, 0, 255);
      }
    }
    ctx.putImageData(im, 0, 0);
  }
  return { map: toTexture(cm), bump: toTexture(cb, { srgb: false }) };
}

/* ---------- Roof tiles ---------- */
export function makeRoofTexture(S = 256, seed = 8) {
  const rand = rng(seed);
  const c = makeCanvas(S, S), x = c.getContext('2d');
  x.fillStyle = '#2b2b30'; x.fillRect(0, 0, S, S);
  const w = S / 8, h = S / 8;
  for (let row = -1; row < 17; row++) {
    const y0 = row * h * 0.5;
    const off = row % 2 ? w / 2 : 0;
    for (let cx = -w; cx < S + w; cx += w) {
      const px = cx + off;
      const l = 150 + rand() * 80;
      x.fillStyle = `rgb(${l | 0},${l | 0},${(l + 8) | 0})`;
      x.beginPath();
      x.moveTo(px, y0);
      x.lineTo(px + w, y0);
      x.lineTo(px + w, y0 + h * 0.55);
      x.quadraticCurveTo(px + w / 2, y0 + h * 1.15, px, y0 + h * 0.55);
      x.closePath();
      x.fill();
      x.strokeStyle = 'rgba(15,15,20,0.75)';
      x.lineWidth = 1.5;
      x.stroke();
    }
  }
  return toTexture(c);
}

/* ---------- Cliff rock with horizontal layers ---------- */
export function makeRockTexture(S = 256, seed = 4) {
  const c = makeCanvas(S, S), x = c.getContext('2d');
  const im = x.createImageData(S, S), d = im.data;
  for (let y = 0; y < S; y++) {
    for (let px = 0; px < S; px++) {
      const u = px / S, v = y / S;
      const strata = fbm2(u * 3, v * 14, 3, seed, 3, 14);
      const grain = fbm2(u * 16, v * 16, 3, seed + 3, 16, 16);
      const crack = Math.abs(fbm2(u * 7, v * 5, 3, seed + 6, 7, 5) - 0.5) < 0.018 ? 0.55 : 1;
      const l = (0.45 + 0.4 * strata + 0.3 * grain) * crack;
      const i = (y * S + px) * 4;
      d[i] = clamp(l * 190, 0, 255);
      d[i + 1] = clamp(l * 178, 0, 255);
      d[i + 2] = clamp(l * 170, 0, 255);
      d[i + 3] = 255;
    }
  }
  x.putImageData(im, 0, 0);
  return toTexture(c);
}

/* ---------- Grass ---------- */
export function makeGrassTexture(S = 256, seed = 6) {
  const rand = rng(seed);
  const c = makeCanvas(S, S), x = c.getContext('2d');
  const im = x.createImageData(S, S), d = im.data;
  for (let y = 0; y < S; y++) {
    for (let px = 0; px < S; px++) {
      const n = fbm2((px / S) * 9, (y / S) * 9, 4, seed, 9, 9);
      const l = 0.55 + 0.7 * n;
      const i = (y * S + px) * 4;
      d[i] = clamp(l * 150, 0, 255);
      d[i + 1] = clamp(l * 215, 0, 255);
      d[i + 2] = clamp(l * 120, 0, 255);
      d[i + 3] = 255;
    }
  }
  x.putImageData(im, 0, 0);
  for (let i = 0; i < 900; i++) {
    const px = rand() * S, py = rand() * S;
    x.strokeStyle = rand() < 0.5 ? 'rgba(210,255,170,0.35)' : 'rgba(10,50,30,0.35)';
    x.lineWidth = 1;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + (rand() - 0.5) * 3, py - 2 - rand() * 4); x.stroke();
  }
  return toTexture(c);
}

/* ---------- Carved runes for the portal ring (stone + glowing version) ---------- */
export function makeRuneTextures() {
  const W = 1024, H = 128, rand = rng(21);
  const cm = makeCanvas(W, H), ce = makeCanvas(W, H);
  const m = cm.getContext('2d'), e = ce.getContext('2d');
  m.fillStyle = '#6d6a72'; m.fillRect(0, 0, W, H);
  e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
  for (let i = 0; i < 4000; i++) {
    const l = 80 + rand() * 60;
    m.fillStyle = `rgba(${l | 0},${l | 0},${(l + 6) | 0},0.35)`;
    m.fillRect(rand() * W, rand() * H, 2, 2);
  }
  for (let i = 0; i < 40; i++) {
    const gx = i * (W / 40) + 6, gy = 34;
    const strokes = 3 + ((rand() * 3) | 0);
    for (const [ctx, col, lw] of [[m, 'rgba(24,24,32,0.95)', 5], [e, 'rgba(110,225,255,1)', 3]]) {
      ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round';
      const r2 = rng(100 + i);
      ctx.beginPath();
      for (let s = 0; s < strokes; s++) {
        const ax = gx + r2() * 14, ay = gy + r2() * 60, bx = gx + r2() * 14, by = gy + r2() * 60;
        ctx.moveTo(ax, ay); ctx.lineTo(bx, by);
      }
      ctx.stroke();
    }
  }
  return { map: toTexture(cm), emissive: toTexture(ce) };
}

/* ---------- Glowing magic circle drawn on the ground ---------- */
export function makeMagicCircleTexture(size = 512) {
  const c = makeCanvas(size, size), x = c.getContext('2d');
  const m = size / 2;
  x.clearRect(0, 0, size, size);
  x.lineCap = 'round';
  const ring = (r, w, a) => { x.strokeStyle = `rgba(120,225,255,${a})`; x.lineWidth = w; x.beginPath(); x.arc(m, m, r, 0, TAU); x.stroke(); };
  ring(m * 0.94, 5, 0.95); ring(m * 0.86, 2, 0.6); ring(m * 0.55, 3, 0.8); ring(m * 0.30, 2, 0.6);
  x.strokeStyle = 'rgba(255,90,120,0.9)'; x.lineWidth = 3;
  for (let k = 0; k < 2; k++) {
    x.beginPath();
    for (let i = 0; i <= 6; i++) {
      const a = (i / 6) * TAU + (k ? Math.PI / 6 : 0);
      const px = m + Math.cos(a) * m * 0.55, py = m + Math.sin(a) * m * 0.55;
      if (i === 0) x.moveTo(px, py); else x.lineTo(px, py);
    }
    x.stroke();
  }
  x.strokeStyle = 'rgba(160,235,255,0.9)'; x.lineWidth = 3;
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * TAU, r1 = m * 0.86, r2 = m * (i % 4 === 0 ? 0.76 : 0.81);
    x.beginPath(); x.moveTo(m + Math.cos(a) * r1, m + Math.sin(a) * r1); x.lineTo(m + Math.cos(a) * r2, m + Math.sin(a) * r2); x.stroke();
  }
  return toTexture(c, { repeat: false });
}

/* ---------- Stained-glass rose window ---------- */
export function makeRoseWindowTexture(S = 512) {
  const c = makeCanvas(S, S), x = c.getContext('2d');
  const m = S / 2, R = S * 0.48;
  x.fillStyle = '#0b0d1c'; x.fillRect(0, 0, S, S);
  const cols = ['#2f7dff', '#e0294a', '#5ac8ff', '#ffcf6a', '#1b4fd0', '#ff5a6e'];
  const petals = 12;
  for (let k = 0; k < petals; k++) {
    const a0 = (k / petals) * TAU, a1 = ((k + 1) / petals) * TAU;
    for (let ring = 0; ring < 3; ring++) {
      const r0 = R * (0.18 + ring * 0.27), r1 = R * (0.18 + (ring + 1) * 0.27);
      x.fillStyle = cols[(k + ring * 2) % cols.length];
      x.beginPath(); x.arc(m, m, r1, a0, a1); x.arc(m, m, r0, a1, a0, true); x.closePath(); x.fill();
    }
  }
  x.fillStyle = '#ffcf6a'; x.beginPath(); x.arc(m, m, R * 0.16, 0, TAU); x.fill();
  x.strokeStyle = '#0b0d1c'; x.lineWidth = 7;
  for (let k = 0; k < petals; k++) {
    const a = (k / petals) * TAU; x.beginPath(); x.moveTo(m, m); x.lineTo(m + Math.cos(a) * R, m + Math.sin(a) * R); x.stroke();
  }
  for (let ring = 0; ring <= 3; ring++) { x.beginPath(); x.arc(m, m, R * (0.18 + ring * 0.27), 0, TAU); x.stroke(); }
  x.lineWidth = 12; x.beginPath(); x.arc(m, m, R, 0, TAU); x.stroke();
  return toTexture(c, { repeat: false });
}

/* ---------- Clock face ---------- */
export function makeClockTexture(S = 256) {
  const c = makeCanvas(S, S), x = c.getContext('2d');
  const m = S / 2;
  x.fillStyle = '#efe4c8'; x.beginPath(); x.arc(m, m, m, 0, TAU); x.fill();
  x.strokeStyle = '#3b2f1e'; x.fillStyle = '#3b2f1e';
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU, l = i % 5 === 0 ? 0.14 : 0.06;
    x.lineWidth = i % 5 === 0 ? 4 : 2;
    x.beginPath(); x.moveTo(m + Math.cos(a) * m * 0.9, m + Math.sin(a) * m * 0.9); x.lineTo(m + Math.cos(a) * m * (0.9 - l), m + Math.sin(a) * m * (0.9 - l)); x.stroke();
  }
  x.font = `bold ${S * 0.1}px serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  const rom = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU - Math.PI / 2;
    x.fillText(rom[i], m + Math.cos(a) * m * 0.62, m + Math.sin(a) * m * 0.62);
  }
  return toTexture(c, { repeat: false });
}

/* ---------- Falling-water streaks (tiles up and down) ---------- */
export function makeWaterTexture() {
  const W = 64, H = 256;
  const c = makeCanvas(W, H), x = c.getContext('2d');
  const im = x.createImageData(W, H), d = im.data;
  for (let y = 0; y < H; y++) {
    for (let px = 0; px < W; px++) {
      const v = fbm2((px / W) * 5, (y / H) * 9, 3, 12, 5, 9);
      const s = smooth(0.38, 0.78, v);
      const i = (y * W + px) * 4;
      d[i] = d[i + 1] = d[i + 2] = s * 255;
      d[i + 3] = 255;
    }
  }
  x.putImageData(im, 0, 0);
  return toTexture(c, { srgb: false });
}

/* ---------- Planet surfaces ---------- */
export function makePlanetTexture(kind, W = 512, H = 256) {
  const c = makeCanvas(W, H), x = c.getContext('2d');
  const im = x.createImageData(W, H), d = im.data;
  const rand = rng(kind.length * 31 + 5);
  const pal = {
    gas: [[236, 214, 170], [196, 148, 96], [150, 96, 66], [176, 186, 206]],
    ice: [[210, 235, 255], [140, 190, 235], [90, 140, 210], [235, 245, 255]],
  };
  for (let y = 0; y < H; y++) {
    for (let px = 0; px < W; px++) {
      const u = px / W, v = y / H;
      let r, g, b;
      if (kind === 'gas' || kind === 'ice') {
        const warp = (fbm2(u * 6, v * 3, 3, 4, 6, 3) - 0.5) * 0.14;
        const band = noise2(2, (v + warp) * (kind === 'gas' ? 15 : 9), 8);
        const p = pal[kind];
        const f = band * (p.length - 1), i0 = Math.floor(f), t = f - i0;
        const a = p[i0], bb = p[Math.min(i0 + 1, p.length - 1)];
        const detail = 0.88 + 0.24 * fbm2(u * 30, v * 14, 3, 9, 30, 14);
        r = (a[0] + (bb[0] - a[0]) * t) * detail; g = (a[1] + (bb[1] - a[1]) * t) * detail; b = (a[2] + (bb[2] - a[2]) * t) * detail;
      } else if (kind === 'moon') {
        const n = fbm2(u * 8, v * 4, 5, 3, 8, 4);
        const l = 105 + n * 110;
        r = l; g = l * 0.98; b = l * 0.95;
      } else { // 'ember': a dark red world with glowing cracks
        const n = fbm2(u * 7, v * 3.5, 5, 7, 7, 4);
        const crack = 1 - smooth(0.0, 0.035, Math.abs(n - 0.5));
        r = 70 + n * 70 + crack * 185; g = 28 + n * 30 + crack * 90; b = 26 + n * 20 + crack * 20;
      }
      const i = (y * W + px) * 4;
      d[i] = clamp(r, 0, 255); d[i + 1] = clamp(g, 0, 255); d[i + 2] = clamp(b, 0, 255); d[i + 3] = 255;
    }
  }
  x.putImageData(im, 0, 0);
  if (kind === 'moon') {
    for (let i = 0; i < 110; i++) {
      const cx = rand() * W, cy = rand() * H, r = 2 + rand() * rand() * 22;
      const g = x.createRadialGradient(cx, cy, r * 0.2, cx, cy, r);
      g.addColorStop(0, 'rgba(30,30,34,0.45)');
      g.addColorStop(0.8, 'rgba(30,30,34,0.2)');
      g.addColorStop(0.92, 'rgba(235,235,240,0.35)');
      g.addColorStop(1, 'rgba(235,235,240,0)');
      x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill();
    }
  }
  return toTexture(c, { aniso: 2 });
}

/* ---------- Planet ring ---------- */
export function makeRingTexture() {
  const W = 256, H = 4;
  const c = makeCanvas(W, H), x = c.getContext('2d');
  const im = x.createImageData(W, H), d = im.data;
  for (let px = 0; px < W; px++) {
    const r = px / W;
    const band = 0.5 + 0.5 * Math.sin(r * 90) * Math.sin(r * 37 + 1);
    const gap = smooth(0.60, 0.63, r) * (1 - smooth(0.67, 0.70, r));
    const edge = smooth(0, 0.06, r) * (1 - smooth(0.94, 1, r));
    const a = clamp((0.25 + 0.6 * band) * (1 - gap * 0.95) * edge, 0, 1);
    for (let y = 0; y < H; y++) {
      const i = (y * W + px) * 4;
      d[i] = 232; d[i + 1] = 212; d[i + 2] = 178; d[i + 3] = a * 255;
    }
  }
  x.putImageData(im, 0, 0);
  return toTexture(c, { repeat: false });
}

/* ---------- A spiral galaxy seen from far away (drawn star by star) ---------- */
export function makeGalaxyTexture(seed = 1, tilt = 0.6, flatten = 0.42, hue = 0) {
  const S = 256, c = makeCanvas(S, S), x = c.getContext('2d');
  const rand = rng(seed * 97 + 3);
  x.clearRect(0, 0, S, S);
  x.globalCompositeOperation = 'lighter';
  const m = S / 2;
  const core = x.createRadialGradient(m, m, 0, m, m, S * 0.22);
  core.addColorStop(0, 'rgba(255,236,205,0.95)');
  core.addColorStop(0.35, 'rgba(255,210,160,0.35)');
  core.addColorStop(1, 'rgba(255,200,150,0)');
  const glow = x.createRadialGradient(m, m, 0, m, m, S * 0.5);
  glow.addColorStop(0, 'rgba(120,150,255,0.22)');
  glow.addColorStop(1, 'rgba(120,150,255,0)');
  const cs = Math.cos(tilt), sn = Math.sin(tilt);
  const put = (px, py, r, col) => {
    const ex = px, ey = py * flatten;
    const rx = ex * cs - ey * sn, ry = ex * sn + ey * cs;
    x.fillStyle = col;
    x.fillRect(m + rx, m + ry, r, r);
  };
  const arms = 2;
  for (let i = 0; i < 7000; i++) {
    const arm = i % arms;
    const r = Math.pow(rand(), 0.62) * m * 0.92;
    const a = arm * Math.PI + r * 0.05 + (rand() - 0.5) * (0.5 + r * 0.004);
    const px = Math.cos(a) * r, py = Math.sin(a) * r;
    const k = r / (m * 0.92);
    const R = Math.round(lerpN(255, 140 + hue, k)), G = Math.round(lerpN(225, 175, k)), B = Math.round(lerpN(190, 255, k));
    put(px + (rand() - 0.5) * 6, py + (rand() - 0.5) * 6, rand() < 0.04 ? 2 : 1, `rgba(${R},${G},${B},${0.15 + rand() * 0.45})`);
  }
  x.save();
  x.translate(m, m); x.rotate(tilt); x.scale(1, flatten); x.translate(-m, -m);
  x.fillStyle = glow; x.fillRect(0, 0, S, S);
  x.fillStyle = core; x.fillRect(0, 0, S, S);
  x.restore();
  return toTexture(c, { repeat: false, aniso: 1 });
}
function lerpN(a, b, t) { return a + (b - a) * t; }
