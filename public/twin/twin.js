/* Smart Green Building - 3D digital twin
   A hand-built three.js model of the hotel and its energy plant. Every figure comes from
   twin-data.js, which is the project's own content record: nothing here invents a number. */

import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { Sky } from './vendor/Sky.js';
import { EffectComposer } from './vendor/EffectComposer.js';
import { RenderPass } from './vendor/RenderPass.js';
import { UnrealBloomPass } from './vendor/UnrealBloomPass.js';
import { OutputPass } from './vendor/OutputPass.js';
import { FLOORS, DIMS, KPIS, EMS_SAMPLE, EMS_PARAMS } from './twin-data.js';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let paused = false;
try {
  if ((localStorage.getItem('sgb_app_theme') || 'dark') === 'light') document.body.classList.add('light');
} catch (e) { /* storage blocked */ }
const small = () => window.innerWidth < 760;
const qualityTier = (small() || (navigator.hardwareConcurrency || 8) <= 4) ? 'balanced' : 'high';
const dprCap = () => qualityTier === 'high' ? 1.75 : 1.35;
const sharedUniforms = { uTime: { value: 0 }, uWind: { value: reduceMotion ? 0 : 1 }, uNight: { value: 0 } };

/* Photoreal poster: gentle pointer parallax only where it cannot fight touch orbit. */
(function photoBackdropMotion() {
  const backdrop = document.getElementById('photoBackdrop');
  if (!backdrop) return;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      document.body.classList.toggle('backdrop-offscreen', !entries[0].isIntersecting);
    }).observe(backdrop);
  }
  document.addEventListener('visibilitychange', () => {
    document.body.classList.toggle('tab-hidden', document.hidden);
    syncDuskVideo();
  });
  const duskVideo = document.getElementById('duskVideo');
  let videoWanted = false;
  function syncDuskVideo() {
    if (!duskVideo || reduceMotion) return;
    const shouldPlay = videoWanted && !document.hidden && !document.body.classList.contains('backdrop-offscreen');
    if (shouldPlay) { duskVideo.play().then(() => duskVideo.classList.add('playing')).catch(() => {}); } else { duskVideo.pause(); }
  }
  if (duskVideo && !reduceMotion && 'IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      videoWanted = entries[0].isIntersecting;
      if (videoWanted && !duskVideo.src) { duskVideo.src = duskVideo.dataset.src; duskVideo.load(); }
      syncDuskVideo();
    }, { threshold: 0.05 }).observe(backdrop);
  }
  if (reduceMotion || !window.matchMedia('(pointer: fine)').matches) return;
  let raf = 0;
  window.addEventListener('pointermove', e => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const x = (e.clientX / window.innerWidth - 0.5) * -14;
      const y = (e.clientY / window.innerHeight - 0.5) * -9;
      backdrop.style.setProperty('--px', x.toFixed(1) + 'px');
      backdrop.style.setProperty('--py', y.toFixed(1) + 'px');
    });
  }, { passive: true });
})();

/* ------------------------------------------------------------------ helpers */

function canvasTexture(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 4;
  return t;
}

// fine grain, so large stone and paving surfaces are not flat colour
function grainTexture(base, amount, size = 128) {
  return canvasTexture(size, size, (ctx, w, h) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    const img = ctx.getImageData(0, 0, w, h), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * amount;
      d[i] += n; d[i + 1] += n; d[i + 2] += n;
    }
    ctx.putImageData(img, 0, 0);
  });
}

function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// curtain wall v7: a 2048x1024 atlas of 16 bays x 4 floor-rows = 64 unique
// windows, seeded so the same rooms light on every load. One shared layout for
// day and night: the rooms that glow after dark are the same rooms with
// curtains/blinds/silhouettes by day. Exactly 35 of 64 lit (~55%), brightness
// spread 0.25-1.15, two cool rooms (~3%), and atlas row 2 is a darker cluster
// (fewer lit, dimmer) so whole floors read quieter than their neighbours.
// This block is pure JS (no DOM) so the lit count can be verified in node.
const FACADE_COLS = 16, FACADE_ROWS = 4;
const FACADE_ROW_FACTOR = [0.88, 1.0, 0.58, 0.95]; // per-row cluster darkening
const FACADE_CELLS = (() => {
  const rand = seededRandom(20261219);
  const cells = [];
  for (let r = 0; r < FACADE_ROWS; r++) {
    for (let c = 0; c < FACADE_COLS; c++) {
      const silRoll = rand();
      cells.push({
        row: r, col: c, lit: false, cool: false,
        brightness: 0.25 + 0.9 * Math.pow(rand(), 1.35), // wide variance, few bright
        warm: rand(),                                    // 0 = deep amber 2700K, 1 = pale 4000K
        tone: rand(),                                    // interior depth / day glass tone
        hue: rand() * 2 - 1,                             // per-room glass hue shift
        curtain: rand() < 0.15 ? 0 : 0.08 + rand() * 0.54,
        curtainSide: rand() < 0.5, folds: 3 + (rand() * 5 | 0), foldPhase: rand(),
        blind: rand() < 0.35, blindCover: 0.25 + rand() * 0.6,
        blindAngle: (rand() - 0.5) * 0.16, blindGap: 7 + rand() * 6,
        streakX: 0.05 + rand() * 0.75, streakW: 0.08 + rand() * 0.22,
        streakSlope: -0.45 + rand() * 1.25, streakA: 0.04 + rand() * 0.14,
        streak2: rand() < 0.4, streak2X: rand() * 0.85, streak2A: 0.03 + rand() * 0.07,
        sil: silRoll < 0.30 ? 'none' : silRoll < 0.50 ? 'person' : silRoll < 0.70 ? 'plant' : 'furniture',
        silX: 0.18 + rand() * 0.64, silScale: 0.75 + rand() * 0.5, furnKind: rand(),
        lamp: rand() < 0.42, lampX: 0.2 + rand() * 0.6, lampY: 0.38 + rand() * 0.3,
        transom: 0.55 + rand() * 0.15
      });
    }
  }
  // lit counts per row: 9 + 10 + 7 + 9 = 35 of 64 (~55%)
  const litPerRow = [9, 10, 7, 9];
  const litCells = [];
  for (let r = 0; r < FACADE_ROWS; r++) {
    const rowCells = cells.filter(cell => cell.row === r);
    const order = rowCells.map((_, i) => i).sort(() => rand() - 0.5);
    order.slice(0, litPerRow[r]).forEach(i => { rowCells[i].lit = true; litCells.push(rowCells[i]); });
  }
  // exactly 2 cool rooms among the lit (~3% of the atlas)
  const coolOrder = litCells.map((_, i) => i).sort(() => rand() - 0.5);
  coolOrder.slice(0, 2).forEach(i => { litCells[i].cool = true; });
  return cells;
})();

function drawSilhouette(ctx, cell, gx, gy, gw, gh, style) {
  if (cell.sil === 'none') return;
  ctx.fillStyle = style;
  const cx = gx + gw * cell.silX, base = gy + gh, s = cell.silScale;
  if (cell.sil === 'person') {
    // drawn narrow: the 128px cell is stretched ~1.8x horizontally on a 3 m bay
    const headR = gw * 0.055 * s, headY = base - gh * 0.52 * s;
    ctx.beginPath(); ctx.arc(cx, headY, headR, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - gw * 0.10 * s, base);
    ctx.lineTo(cx - gw * 0.075 * s, headY + headR * 1.5);
    ctx.quadraticCurveTo(cx, headY + headR * 0.9, cx + gw * 0.075 * s, headY + headR * 1.5);
    ctx.lineTo(cx + gw * 0.10 * s, base);
    ctx.closePath(); ctx.fill();
  } else if (cell.sil === 'plant') {
    const potW = gw * 0.16 * s, potH = gh * 0.14 * s;
    ctx.beginPath();
    ctx.moveTo(cx - potW / 2, base - potH); ctx.lineTo(cx + potW / 2, base - potH);
    ctx.lineTo(cx + potW * 0.36, base); ctx.lineTo(cx - potW * 0.36, base);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = style; ctx.lineWidth = 2.5;
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (i - 3) * 0.34, len = gh * (0.30 + (i % 3) * 0.07) * s;
      const ex = cx + Math.cos(a) * len * 0.55, ey = base - potH + Math.sin(a) * len;
      ctx.beginPath(); ctx.moveTo(cx, base - potH);
      ctx.quadraticCurveTo(cx + Math.cos(a) * len * 0.2, base - potH + Math.sin(a) * len * 0.6, ex, ey);
      ctx.stroke();
      ctx.beginPath(); ctx.ellipse(ex, ey, gw * 0.045 * s, gh * 0.035 * s, a, 0, Math.PI * 2); ctx.fill();
    }
  } else if (cell.furnKind < 0.5) {
    // sofa: back + seat + arms
    const w = gw * 0.52 * s, x = cx - w / 2;
    ctx.fillRect(x, base - gh * 0.30 * s, w, gh * 0.16 * s);
    ctx.fillRect(x - gw * 0.03, base - gh * 0.24 * s, gw * 0.07, gh * 0.24 * s);
    ctx.fillRect(x + w - gw * 0.04, base - gh * 0.24 * s, gw * 0.07, gh * 0.24 * s);
    ctx.fillRect(x, base - gh * 0.15 * s, w, gh * 0.15 * s);
  } else {
    // desk/table with a chair back
    const w = gw * 0.46 * s, x = cx - w / 2;
    ctx.fillRect(x, base - gh * 0.26 * s, w, 5);
    ctx.fillRect(x + 3, base - gh * 0.26 * s, 5, gh * 0.26 * s);
    ctx.fillRect(x + w - 8, base - gh * 0.26 * s, 5, gh * 0.26 * s);
    ctx.fillRect(cx + gw * 0.10 * s, base - gh * 0.38 * s, gw * 0.16 * s, gh * 0.38 * s);
  }
}

function facadeTexture(lit) {
  return canvasTexture(2048, 1024, (ctx, w, h) => {
    const bw = w / FACADE_COLS, bh = h / FACADE_ROWS;
    const spandrel = 12;                       // thin dark-bronze shadow gap only: glass is floor-to-ceiling
    ctx.fillStyle = lit ? '#000000' : '#0d1c26';
    ctx.fillRect(0, 0, w, h);
    FACADE_CELLS.forEach(cell => {
      const x = cell.col * bw, y = cell.row * bh;
      const gx = x + 2, gw = bw - 4, gy = y + 2, gh = bh - spandrel - 4;
      const rowF = FACADE_ROW_FACTOR[cell.row];
      const curtainX = cell.curtainSide ? gx : gx + gw - gw * cell.curtain;
      const drawCurtain = (style, foldStyle) => {
        if (!cell.curtain) return;
        const cw = gw * cell.curtain;
        ctx.fillStyle = style;
        ctx.fillRect(curtainX, gy, cw, gh);
        ctx.fillStyle = foldStyle;
        for (let i = 0; i < cell.folds; i++) {
          const fx = curtainX + ((i + cell.foldPhase) / cell.folds) * cw;
          ctx.fillRect(fx, gy, 2.5, gh);
        }
      };
      const drawBlind = style => {
        if (!cell.blind) return;
        ctx.save();
        ctx.beginPath(); ctx.rect(gx, gy, gw, gh * cell.blindCover); ctx.clip();
        ctx.strokeStyle = style; ctx.lineWidth = 3;
        for (let yy = gy + 8; yy < gy + gh * cell.blindCover + gw * 0.2; yy += cell.blindGap) {
          ctx.beginPath();
          ctx.moveTo(gx, yy);
          ctx.lineTo(gx + gw, yy + cell.blindAngle * gw);
          ctx.stroke();
        }
        ctx.restore();
      };
      const drawStreak = (sx, sw, slope, style) => {
        ctx.fillStyle = style;
        ctx.beginPath();
        ctx.moveTo(gx + gw * sx, gy + gh);
        ctx.lineTo(gx + gw * (sx + slope), gy);
        ctx.lineTo(gx + gw * (sx + slope + sw), gy);
        ctx.lineTo(gx + gw * (sx + sw), gy + gh);
        ctx.closePath(); ctx.fill();
      };
      if (lit) {
        if (!cell.lit) {
          // dark room: near-black blue-grey with per-room depth variance, never orange
          const d = cell.tone;
          const g = ctx.createLinearGradient(0, gy, 0, gy + gh);
          g.addColorStop(0, `rgb(${6 + d * 7 | 0},${11 + d * 9 | 0},${18 + d * 12 | 0})`);
          g.addColorStop(1, `rgb(${3 + d * 4 | 0},${6 + d * 6 | 0},${10 + d * 8 | 0})`);
          ctx.fillStyle = g;
          ctx.fillRect(gx, gy, gw, gh);
          drawCurtain('rgba(90,110,130,0.10)', 'rgba(0,0,0,0.25)');
          drawBlind('rgba(110,135,155,0.10)');
          drawStreak(cell.streakX, cell.streakW, cell.streakSlope, `rgba(150,185,215,${cell.streakA * 0.55})`);
          return;
        }
        const dim = Math.min(1.15, cell.brightness * rowF);
        const warm = cell.warm;                 // 0 = deep amber 2700K, 1 = pale 4000K
        const depth = 0.82 + cell.tone * 0.18;  // deeper rooms glow a touch less at the back
        const top = cell.cool ? [214, 226, 238]
          : [255, 148 + warm * 46 | 0, 66 + warm * 66 | 0];
        const bot = cell.cool ? [132, 152, 176]
          : [196, 92 + warm * 42 | 0, 34 + warm * 44 | 0];
        const g = ctx.createLinearGradient(0, gy, 0, gy + gh);
        g.addColorStop(0, `rgb(${top.map(v => Math.min(255, v * dim * depth) | 0).join(',')})`);
        g.addColorStop(0.68, `rgb(${top.map((v, i) => Math.min(255, (v * 0.72 + bot[i] * 0.28) * dim * depth) | 0).join(',')})`);
        g.addColorStop(1, `rgb(${bot.map(v => Math.min(255, v * dim * depth) | 0).join(',')})`);
        ctx.fillStyle = g;
        ctx.fillRect(gx, gy, gw, gh);
        // ceiling cove light
        ctx.fillStyle = `rgba(255,248,226,${0.7 * Math.min(1, dim)})`;
        ctx.fillRect(gx + 6, gy + 5, gw - 12, 5);
        drawCurtain('rgba(52,36,24,0.42)', 'rgba(255,240,214,0.15)');
        drawBlind('rgba(60,44,30,0.32)');
        drawSilhouette(ctx, cell, gx, gy, gw, gh, 'rgba(34,23,17,0.52)');
        if (cell.lamp) {
          const lx = gx + gw * cell.lampX, ly = gy + gh * cell.lampY;
          const rg = ctx.createRadialGradient(lx, ly, 0, lx, ly, 46);
          rg.addColorStop(0, `rgba(255,250,226,${0.9 * Math.min(1, dim)})`);
          rg.addColorStop(1, 'rgba(255,216,150,0)');
          ctx.fillStyle = rg; ctx.fillRect(gx, gy, gw, gh);
        }
      } else {
        // daytime glass: deep saturated blue-teal, per-room tone + hue shift,
        // deliberately dark stops so env reflection cannot wash it pale
        const t = cell.tone, hs = cell.hue;
        const g = ctx.createLinearGradient(gx, gy, gx + gw * 0.6, gy + gh);
        g.addColorStop(0, `rgb(${8 + t * 16 + hs * 3 | 0},${58 + t * 26 + hs * 9 | 0},${92 + t * 26 - hs * 7 | 0})`);
        g.addColorStop(0.45, `rgb(${5 + t * 11 + hs * 2 | 0},${40 + t * 20 + hs * 7 | 0},${70 + t * 22 - hs * 6 | 0})`);
        g.addColorStop(1, `rgb(${3 + t * 7 | 0},${23 + t * 14 + hs * 5 | 0},${46 + t * 16 - hs * 4 | 0})`);
        ctx.fillStyle = g;
        ctx.fillRect(gx, gy, gw, gh);
        // interior depth behind the glass
        ctx.fillStyle = `rgba(4,14,20,${0.10 + cell.tone * 0.16})`;
        ctx.fillRect(gx, gy + gh * (0.35 + cell.tone * 0.2), gw, gh);
        drawCurtain('rgba(238,228,205,0.10)', 'rgba(10,24,32,0.14)');
        drawBlind('rgba(214,224,228,0.13)');
        drawSilhouette(ctx, cell, gx, gy, gw, gh, 'rgba(6,18,26,0.30)');
        // sky-reflection streaks: varied angle/position, low alpha
        drawStreak(cell.streakX, cell.streakW, cell.streakSlope, `rgba(205,232,244,${cell.streakA})`);
        if (cell.streak2) drawStreak(cell.streak2X, cell.streakW * 0.5, cell.streakSlope * 0.8, `rgba(205,232,244,${cell.streak2A})`);
      }
      // mullions + transom over every bay, day and night alike
      ctx.fillStyle = lit ? 'rgba(0,0,0,0.88)' : 'rgba(10,22,30,0.95)';
      ctx.fillRect(x - 2, y, 4, bh - spandrel);
      ctx.fillRect(x + bw - 2, y, 4, bh - spandrel);
      ctx.fillRect(x, y + bh - spandrel - 5, bw, 5);
      ctx.fillStyle = lit ? 'rgba(0,0,0,0.5)' : 'rgba(90,115,128,0.45)';
      ctx.fillRect(x, y + (bh - spandrel) * cell.transom, bw, 4);
      // spandrel: dark bronze by day, black in the emissive map
      if (!lit) {
        const sg = ctx.createLinearGradient(0, y + bh - spandrel, 0, y + bh);
        sg.addColorStop(0, '#2e251b'); sg.addColorStop(1, '#171208');
        ctx.fillStyle = sg; ctx.fillRect(x, y + bh - spandrel, bw, spandrel);
        ctx.fillStyle = 'rgba(150,112,62,0.55)'; ctx.fillRect(x, y + bh - spandrel, bw, 2);
      }
    });
  });
}

// podium band glazing: one 12 m tile of 8 lobby panels with a real mullion
// grid, ceiling lights, plants and people, so the podium floors read as lit
// interiors instead of empty glowing slabs. Shared layout day/night.
const BAND_PANELS = (() => {
  const rand = seededRandom(20261220);
  return Array.from({ length: 8 }, () => ({
    bright: 0.45 + rand() * 0.55, warm: rand(), tone: rand(),
    sil: ['plant', 'person', 'furniture', 'plant', 'none'][rand() * 5 | 0],
    silX: 0.25 + rand() * 0.5, silScale: 0.9 + rand() * 0.45,
    furnKind: rand(), lampX: 0.3 + rand() * 0.4
  }));
})();
function bandTexture(lit) {
  return canvasTexture(1024, 256, (ctx, w, h) => {
    const pw = w / BAND_PANELS.length;
    ctx.fillStyle = lit ? '#000000' : '#0e202c';
    ctx.fillRect(0, 0, w, h);
    BAND_PANELS.forEach((p, i) => {
      const x = i * pw, gx = x + 2, gw = pw - 4, gy = 2, gh = h - 14;
      if (lit) {
        const dim = p.bright;
        const g = ctx.createLinearGradient(0, gy, 0, gy + gh);
        g.addColorStop(0, `rgb(${255 * dim | 0},${196 * dim + p.warm * 22 * dim | 0},${128 * dim + p.warm * 30 * dim | 0})`);
        g.addColorStop(1, `rgb(${198 * dim | 0},${128 * dim | 0},${70 * dim | 0})`);
        ctx.fillStyle = g; ctx.fillRect(gx, gy, gw, gh);
        ctx.fillStyle = `rgba(255,250,232,${0.85 * dim})`;
        for (let k = 0; k < 3; k++) ctx.fillRect(gx + gw * (0.18 + k * 0.32), gy + 12, 16, 4);
        const rg = ctx.createRadialGradient(gx + gw * p.lampX, gy + gh * 0.42, 0, gx + gw * p.lampX, gy + gh * 0.42, 58);
        rg.addColorStop(0, `rgba(255,250,226,${0.75 * dim})`);
        rg.addColorStop(1, 'rgba(255,216,150,0)');
        ctx.fillStyle = rg; ctx.fillRect(gx, gy, gw, gh);
        drawSilhouette(ctx, p, gx, gy, gw, gh, 'rgba(40,27,18,0.55)');
      } else {
        const t = p.tone;
        const g = ctx.createLinearGradient(gx, gy, gx + gw * 0.5, gy + gh);
        g.addColorStop(0, `rgb(${10 + t * 14 | 0},${54 + t * 22 | 0},${84 + t * 24 | 0})`);
        g.addColorStop(1, `rgb(${4 + t * 8 | 0},${28 + t * 14 | 0},${52 + t * 16 | 0})`);
        ctx.fillStyle = g; ctx.fillRect(gx, gy, gw, gh);
        ctx.fillStyle = 'rgba(210,235,246,0.10)';
        ctx.beginPath();
        ctx.moveTo(gx + gw * 0.1, gy + gh); ctx.lineTo(gx + gw * 0.5, gy);
        ctx.lineTo(gx + gw * 0.66, gy); ctx.lineTo(gx + gw * 0.26, gy + gh);
        ctx.closePath(); ctx.fill();
        drawSilhouette(ctx, p, gx, gy, gw, gh, 'rgba(6,18,26,0.34)');
      }
      // mullion grid: verticals, head + sill rails, mid transom
      ctx.fillStyle = lit ? 'rgba(0,0,0,0.9)' : 'rgba(12,24,32,0.95)';
      ctx.fillRect(x - 2, 0, 5, h - 10);
      ctx.fillRect(x + pw - 3, 0, 5, h - 10);
      ctx.fillRect(x, 0, pw, 7);
      ctx.fillRect(x, h - 17, pw, 7);
      ctx.fillStyle = lit ? 'rgba(0,0,0,0.55)' : 'rgba(90,115,128,0.5)';
      ctx.fillRect(x, h * 0.30, pw, 4);
    });
    if (!lit) {
      ctx.fillStyle = '#241b12'; ctx.fillRect(0, h - 10, w, 10);
      ctx.fillStyle = 'rgba(150,112,62,0.5)'; ctx.fillRect(0, h - 10, w, 2);
    }
  });
}

// paving: slabs with joints
function pavingTexture() {
  return canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#b9b2a4'; ctx.fillRect(0, 0, w, h);
    const s = 32;
    for (let y = 0; y < h; y += s) {
      for (let x = 0; x < w; x += s) {
        const v = 176 + Math.random() * 26;
        ctx.fillStyle = `rgb(${v},${v - 6},${v - 20})`;
        ctx.fillRect(x + 1, y + 1, s - 2, s - 2);
      }
    }
  }, [34, 34]);
}

function dashTexture() {
  const t = canvasTexture(64, 8, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.95)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });
  return t;
}

const box = (w, h, d, mat, x, y, z, parent) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  (parent || world).add(m);
  return m;
};
const cyl = (rt, rb, h, seg, mat, x, y, z, parent) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  (parent || world).add(m);
  return m;
};

/* ------------------------------------------------------------------ materials */

const stoneTex = grainTexture('#b0a189', 16);
const bumpTex = grainTexture('#808080', 70);
bumpTex.colorSpace = THREE.NoColorSpace;
const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, bumpMap: bumpTex, bumpScale: 0.09, roughnessMap: bumpTex, color: 0xffffff, roughness: 0.86, metalness: 0.01, envMapIntensity: 0.55 });
const stoneDarkMat = new THREE.MeshStandardMaterial({ color: 0x9b8f7a, roughness: 0.9, metalness: 0.02 });
const slabMat = new THREE.MeshStandardMaterial({ color: 0xb7ab93, bumpMap: bumpTex, bumpScale: 0.05, roughness: 0.72, metalness: 0.03 });
const edgeMat = new THREE.MeshStandardMaterial({ color: 0x7c7466, roughness: 0.68, metalness: 0.06 });
const balconyMat = new THREE.MeshStandardMaterial({ color: 0x55483a, roughness: 0.62, metalness: 0.08, envMapIntensity: 0.55 });
const crownMat = new THREE.MeshStandardMaterial({ color: 0x77664e, roughness: 0.5, metalness: 0.42, envMapIntensity: 1.0 });
const metalMat = new THREE.MeshStandardMaterial({ color: 0xb9c2cb, roughness: 0.34, metalness: 0.82 });
const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x39424b, roughness: 0.45, metalness: 0.7 });
const pvTex = canvasTexture(256, 128, (ctx, w, h) => {
  ctx.fillStyle = '#081c30'; ctx.fillRect(0, 0, w, h);
  const rand = seededRandom(14550);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) {
    const v = rand() * 16;
    const g = ctx.createLinearGradient(x * 32, y * 32, (x + 1) * 32, (y + 1) * 32);
    g.addColorStop(0, `rgb(${14 + v},${48 + v},${88 + v})`);
    g.addColorStop(0.55, `rgb(${10 + v * 0.4},${38 + v * 0.5},${66 + v * 0.6})`);
    g.addColorStop(1, '#071a2c');
    ctx.fillStyle = g; ctx.fillRect(x * 32 + 2, y * 32 + 2, 28, 28);
  }
  ctx.strokeStyle = 'rgba(190,214,228,0.72)'; ctx.lineWidth = 2;
  for (let x = 0; x <= 8; x++) { ctx.beginPath(); ctx.moveTo(x * 32, 0); ctx.lineTo(x * 32, h); ctx.stroke(); }
  for (let y = 0; y <= 4; y++) { ctx.beginPath(); ctx.moveTo(0, y * 32); ctx.lineTo(w, y * 32); ctx.stroke(); }
});
const panelMat = new THREE.MeshPhysicalMaterial({ map: pvTex, color: 0xffffff, roughness: 0.11, metalness: 0.05, clearcoat: 0.9, clearcoatRoughness: 0.08, envMapIntensity: 2.3 });
const brassMat = new THREE.MeshStandardMaterial({ color: 0x9a743e, roughness: 0.38, metalness: 0.92, envMapIntensity: 1.5 });
const greenMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.4, metalness: 0.3, emissive: 0x0d6f4f, emissiveIntensity: 0.5 });
const cyanMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, roughness: 0.4, metalness: 0.3, emissive: 0x0e6b78, emissiveIntensity: 0.4 });
const rippleTex = canvasTexture(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, w, h);
  const rand = seededRandom(90210);
  for (let i = 0; i < 150; i++) {
    ctx.strokeStyle = `rgba(${110 + rand() * 90},${110 + rand() * 90},${110 + rand() * 90},0.5)`;
    ctx.lineWidth = 1 + rand() * 2;
    ctx.beginPath();
    const y = rand() * h;
    ctx.moveTo(-10, y);
    ctx.bezierCurveTo(w * 0.3, y + (rand() - 0.5) * 18, w * 0.7, y + (rand() - 0.5) * 18, w + 10, y);
    ctx.stroke();
  }
}, [5, 5]);
rippleTex.colorSpace = THREE.NoColorSpace;
const waterMat = new THREE.MeshPhysicalMaterial({ color: 0x176b86, roughness: 0.05, metalness: 0, clearcoat: 0.65, clearcoatRoughness: 0.08, bumpMap: rippleTex, bumpScale: 0.16, envMapIntensity: 2.1, transparent: true, opacity: 0.94 });

const facadeDay = facadeTexture(false);
const facadeNight = facadeTexture(true);
facadeDay.anisotropy = 8;
facadeNight.anisotropy = 8;

// v7 mapping: the atlas tile is 16 bays = 48 m wide and 4 floors tall, so a
// per-floor curtain plane samples repeatX = width/48, repeatY = 1/4, with a
// per-floor offsetY = (floorIndex mod 4)/4 plus non-integer-step u offsets
// (alternate floors mirrored via negative repeatX). Those transforms are
// baked into each plane's UV attribute (bakeUV) instead of cloned textures:
// one shared day + night texture pair serves every floor/side, so the 8x
// larger atlas is uploaded to the GPU exactly once per map, day and night
// transforms are identical by construction, and draw calls are unchanged.
function bakeUV(geo, scaleU, offsetU, scaleV, offsetV) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, offsetU + uv.getX(i) * scaleU, offsetV + uv.getY(i) * scaleV);
  }
  uv.needsUpdate = true;
  return geo;
}
function glassMaterial(nightGlow) {
  const m = new THREE.MeshPhysicalMaterial({
    map: facadeDay, emissiveMap: facadeNight, emissive: 0xffffff, emissiveIntensity: 0,
    color: 0xffffff, roughness: 0.08, metalness: 0, clearcoat: 0.45, clearcoatRoughness: 0.08,
    ior: 1.52, specularIntensity: 1.0, envMapIntensity: 0.85
  });
  m.userData.nightGlow = nightGlow;
  return m;
}
const glassCurtain = glassMaterial(1.65);  // tower curtain wall
const glassPodium = glassMaterial(1.1);    // ground floor, drum, diamond, roof cap, pavilion
const allGlass = [glassCurtain, glassPodium];
const GLASS_DAY_COL = new THREE.Color(0xffffff);
const GLASS_NIGHT_COL = new THREE.Color(0x66788a); // unlit glass goes dark blue-grey
const coreMat = new THREE.MeshStandardMaterial({ color: 0x14202a, roughness: 0.92, metalness: 0.05 });
const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x3d2f20, roughness: 0.46, metalness: 0.68, envMapIntensity: 0.9 });
// shaft fins/bands: dark bronze, not bright gold, so the glass reads >90%
const darkBronzeMat = new THREE.MeshStandardMaterial({ color: 0x36291a, roughness: 0.5, metalness: 0.66, envMapIntensity: 0.8 });
const bandDay = bandTexture(false);
const bandNight = bandTexture(true);
bandDay.anisotropy = 8;
bandNight.anisotropy = 8;
const bandGlass = new THREE.MeshPhysicalMaterial({
  map: bandDay, emissiveMap: bandNight, emissive: 0xffffff, emissiveIntensity: 0,
  color: 0xffffff, roughness: 0.08, metalness: 0, clearcoat: 0.45, clearcoatRoughness: 0.1,
  envMapIntensity: 0.9
});


/* ------------------------------------------------------------------ renderer */

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap()));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.9;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, 1, 0.5, 5000);
camera.position.set(88, 10, 124);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 34;
controls.maxDistance = 420;
controls.maxPolarAngle = Math.PI * 0.545; // allow the low heroic angle (looking slightly up)
controls.target.set(2, 40, 2);
controls.autoRotateSpeed = 0.35;

/* ------------------------------------------------------------------ sky + light
   Physical Sky (Preetham) for the visible sky and, regenerated per hour, the PMREM
   image-based light — so glass reflections always match the time of day. */

/* v6 visible sky: deterministic gradient dome. The Preetham Sky fed HDR
   values into ACES and kept desaturating to grey-blue despite gain tweaks;
   this dome outputs authored colours (vivid zenith -> pale horizon, sun
   glow disc) so 13:00 is guaranteed blue and night is deep blue. The
   physical Sky is kept only inside the PMREM env scene for reflections. */
const skyUniforms = {
  top: { value: new THREE.Color(0x256fd6) },
  bottom: { value: new THREE.Color(0xcfe8f7) },
  sunDir: { value: new THREE.Vector3(0.4, 0.6, 0.5) },
  sunColor: { value: new THREE.Color(0xffe3b0) },
  uSunI: { value: 0.9 }
};
const skyDome = new THREE.Mesh(
  new THREE.SphereGeometry(2200, 32, 18),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyUniforms,
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: [
      'varying vec3 vDir;',
      'uniform vec3 top; uniform vec3 bottom; uniform vec3 sunDir; uniform vec3 sunColor; uniform float uSunI;',
      'void main(){',
      '  vec3 d = normalize(vDir);',
      '  float h = clamp(d.y, -0.08, 1.0);',
      '  vec3 c = mix(bottom, top * 1.12, pow(smoothstep(-0.02, 0.55, h), 0.82));',
      '  float s = max(dot(d, normalize(sunDir)), 0.0);',
      '  c += sunColor * (pow(s, 420.0) * 1.6 + pow(s, 24.0) * 0.30 + pow(s, 4.0) * 0.10) * uSunI;',
      '  gl_FragColor = vec4(c, 1.0);',
      '  #include <tonemapping_fragment>',
      '  #include <colorspace_fragment>',
      '}'
    ].join('\n')
  })
);
skyDome.frustumCulled = false;
skyDome.renderOrder = -10;
scene.add(skyDome);

// stars + moon for the night hours (physical sky goes dark, these carry it)
const starGeo = new THREE.BufferGeometry();
{
  const rand = seededRandom(4242);
  const pos = new Float32Array(1100 * 3);
  for (let i = 0; i < 1100; i++) {
    const a = rand() * Math.PI * 2, y = 0.08 + rand() * 0.92;
    const r = Math.sqrt(Math.max(0, 1 - y * y)) * 1500;
    pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = y * 1500; pos[i * 3 + 2] = Math.sin(a) * r;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
}
const starMat = new THREE.PointsMaterial({ color: 0xeaf2ff, size: 2.4, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false });
const stars = new THREE.Points(starGeo, starMat);
stars.frustumCulled = false;
scene.add(stars);

const glowTex = canvasTexture(128, 128, (ctx, w, h) => {
  const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.22, 'rgba(255,244,214,0.72)');
  g.addColorStop(0.58, 'rgba(255,220,160,0.18)');
  g.addColorStop(1, 'rgba(255,220,160,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
});
// sharp cratered disc with a soft terminator and only a whisper of halo,
// so bloom has almost nothing fuzzy to grab (v6 was a huge glow sprite)
const moonTex = canvasTexture(256, 256, (ctx, w, h) => {
  const cx = w / 2, cy = h / 2, r = 92;
  const halo = ctx.createRadialGradient(cx, cy, r * 0.7, cx, cy, w / 2);
  halo.addColorStop(0, 'rgba(205,222,248,0.16)');
  halo.addColorStop(1, 'rgba(205,222,248,0)');
  ctx.fillStyle = halo; ctx.fillRect(0, 0, w, h);
  const disc = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r);
  disc.addColorStop(0, '#f4f7fb'); disc.addColorStop(0.75, '#d9e2ec'); disc.addColorStop(1, '#b9c7d6');
  ctx.fillStyle = disc;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  const rand = seededRandom(19690720);
  for (let i = 0; i < 46; i++) {
    const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * r * 0.88;
    const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d, cr = 3 + rand() * 13;
    ctx.fillStyle = `rgba(140,158,178,${0.10 + rand() * 0.20})`;
    ctx.beginPath(); ctx.arc(x, y, cr, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.20)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(x, y, cr, Math.PI * 0.9, Math.PI * 1.7); ctx.stroke();
  }
  // terminator shading: gibbous shadow eating the right limb
  const term = ctx.createRadialGradient(cx + r * 1.15, cy + r * 0.1, r * 0.25, cx + r * 1.15, cy + r * 0.1, r * 1.55);
  term.addColorStop(0, 'rgba(16,26,42,0.55)');
  term.addColorStop(0.62, 'rgba(16,26,42,0.28)');
  term.addColorStop(1, 'rgba(16,26,42,0)');
  ctx.fillStyle = term; ctx.fillRect(0, 0, w, h);
  ctx.restore();
  ctx.strokeStyle = 'rgba(240,246,252,0.65)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(cx, cy, r - 0.8, Math.PI * 0.72, Math.PI * 1.62); ctx.stroke();
});
const moonMat = new THREE.SpriteMaterial({ map: moonTex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false });
const moon = new THREE.Sprite(moonMat);
moon.position.set(-142, 325, -537); // ~16 deg right of the overview axis, clear of the tower silhouette
moon.scale.set(37, 37, 1); // ~40% of the v6 glow sprite
scene.add(moon);

const cloudTex = canvasTexture(256, 128, (ctx, w, h) => {
  const rand = seededRandom(1357);
  for (let i = 0; i < 26; i++) {
    const cx = w * (0.12 + rand() * 0.76), cy = h * (0.34 + rand() * 0.36);
    const r = 13 + rand() * 32;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, 'rgba(255,255,255,0.46)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }
});
const cloudMat = new THREE.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false, opacity: 0.62, fog: false });
const clouds = [];
for (let i = 0; i < 9; i++) {
  const sp = new THREE.Sprite(cloudMat);
  const a = (i / 9) * Math.PI * 2 + i * 0.37, r = 680 + (i % 4) * 130;
  sp.position.set(Math.cos(a) * r, 230 + (i % 5) * 42, Math.sin(a) * r);
  sp.scale.set(320 + (i % 3) * 90, 112 + (i % 4) * 24, 1);
  sp.userData.speed = 0.55 + (i % 4) * 0.16;
  clouds.push(sp);
  scene.add(sp);
}

const fog = new THREE.FogExp2(0x9fc3e2, 0.00055);
scene.fog = fog;

// PMREM environment regenerated from the physical sky whenever the hour changes.
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
const envSky = new Sky();
envSky.scale.setScalar(120);
envScene.add(envSky);
const envGround = new THREE.Mesh(
  new THREE.CircleGeometry(80, 32),
  new THREE.MeshBasicMaterial({ color: 0x77705f })
);
envGround.rotation.x = -Math.PI / 2;
envGround.position.y = -2;
envScene.add(envGround);
let envRT = null;
function refreshEnvironment(sunDir, night) {
  const eu = envSky.material.uniforms;
  eu.sunPosition.value.copy(sunDir);
  eu.up.value.set(0, 1, 0);
  envGround.material.color.setHex(0x77705f).lerp(new THREE.Color(0x11161d), night);
  const next = pmrem.fromScene(envScene, 0.035);
  scene.environment = next.texture;
  if (envRT) envRT.dispose();
  envRT = next;
}

const sun = new THREE.DirectionalLight(0xffeccd, 3.2);
sun.castShadow = true;
sun.shadow.mapSize.set(qualityTier === 'high' ? 2048 : 1024, qualityTier === 'high' ? 2048 : 1024);
sun.shadow.camera.left = -86; sun.shadow.camera.right = 86;
sun.shadow.camera.top = 118; sun.shadow.camera.bottom = -58;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 620;
sun.shadow.bias = -0.00018;
sun.shadow.normalBias = 0.18;
sun.shadow.radius = 2.2;
sun.shadow.camera.updateProjectionMatrix();
scene.add(sun, sun.target);

const hemi = new THREE.HemisphereLight(0xbcd6ee, 0x6a6558, 0.62);
scene.add(hemi);
const fill = new THREE.DirectionalLight(0xa9c7e8, 0.22);
fill.position.set(-90, 60, -80);
scene.add(fill);

// a few real practical lights at night; hidden by day so they cost nothing
const entranceLight = new THREE.PointLight(0xffc98a, 0, 68, 2);
entranceLight.position.set(0, 7.5, 31);
const poolLight = new THREE.PointLight(0x7fd8e8, 0, 46, 2);
poolLight.position.set(-8, 17, 10);
const yardLight = new THREE.PointLight(0xffd9a0, 0, 58, 2);
yardLight.position.set(51, 9, 0);
[entranceLight, poolLight, yardLight].forEach(l => { l.visible = false; scene.add(l); });

/* Post: HDR composer (MSAA in the target, since canvas MSAA is bypassed),
   subtle bloom that wakes up at night, OutputPass does ACES + sRGB last. */
const composerTarget = new THREE.WebGLRenderTarget(innerWidth, innerHeight, {
  type: THREE.HalfFloatType,
  samples: qualityTier === 'high' ? 4 : 2
});
const composer = new EffectComposer(renderer, composerTarget);
composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap()));
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(innerWidth, innerHeight),
  0.14,   // strength (raised at night in setHour)
  0.55,   // radius
  0.86    // threshold (lowered at night)
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

/* ------------------------------------------------------------------ site */

const world = new THREE.Group();
scene.add(world);

const m4 = new THREE.Matrix4();

// city ground: sandy urban lots (street strips are laid on the block grid below)
const groundTex = canvasTexture(512, 512, (ctx, w, h) => {
  const rand = seededRandom(60613);
  ctx.fillStyle = '#a3947a'; ctx.fillRect(0, 0, w, h);          // sandy city block
  for (let i = 0; i < 90; i++) {                                 // lot variation
    const v = 138 + rand() * 42;
    ctx.fillStyle = `rgba(${v},${v * 0.9 | 0},${v * 0.72 | 0},0.5)`;
    ctx.fillRect(70 + rand() * (w - 150), 70 + rand() * (h - 150), 26 + rand() * 90, 22 + rand() * 70);
  }
  for (let i = 0; i < 2600; i++) {                               // grit
    const v = 110 + rand() * 80;
    ctx.fillStyle = `rgba(${v},${v * 0.92 | 0},${v * 0.76 | 0},0.35)`;
    ctx.fillRect(rand() * w, rand() * h, 2, 2);
  }
  ctx.strokeStyle = 'rgba(96,82,62,0.35)'; ctx.lineWidth = 3;   // lot joints
  for (let i = 0; i <= 4; i++) {
    ctx.beginPath(); ctx.moveTo(i * w / 4, 0); ctx.lineTo(i * w / 4, h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * h / 4); ctx.lineTo(w, i * h / 4); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(84,102,70,0.40)';                        // planted strips
  ctx.fillRect(36, 36, w - 72, 12); ctx.fillRect(36, h - 48, w - 72, 12);
}, [24, 24]);
const groundMat = new THREE.MeshStandardMaterial({ map: groundTex, color: 0xd8cfbc, roughness: 0.97, metalness: 0 });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), groundMat);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
world.add(ground);

// the plot: pale paving, generous apron around the podium
const pavingTex = pavingTexture();
const plazaMat = new THREE.MeshStandardMaterial({ map: pavingTex, bumpMap: bumpTex, bumpScale: 0.12, color: 0xc8c2b2, roughness: 0.88 });
const plaza = box(190, 0.3, 160, plazaMat, 0, 0.15, 6);
world.add(plaza);

// roads: a dual carriageway on the south and one on the east, meeting at a junction
const asphaltTex = canvasTexture(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#4c4f54'; ctx.fillRect(0, 0, w, h);
  const rand = seededRandom(60606);
  for (let i = 0; i < 5200; i++) {
    const v = 58 + rand() * 52;
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 6},${0.24 + rand() * 0.4})`;
    ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 2.4, 1 + rand() * 2);
  }
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = 'rgba(28,30,34,0.16)';
    ctx.beginPath(); ctx.ellipse(rand() * w, rand() * h, 12 + rand() * 38, 5 + rand() * 14, rand() * 3, 0, 7); ctx.fill();
  }
}, [26, 26]);
const roadMat = new THREE.MeshStandardMaterial({ map: asphaltTex, bumpMap: bumpTex, bumpScale: 0.035, color: 0xb9bcc0, roughness: 0.96, metalness: 0 });
const markMat = new THREE.MeshStandardMaterial({ color: 0xe4dfd2, roughness: 0.7 });
const kerbMat = new THREE.MeshStandardMaterial({ color: 0xc9c3b4, roughness: 0.85 });
const vergeMat = new THREE.MeshStandardMaterial({ color: 0x6f7c5c, roughness: 0.95 });

function carriageway(cx, cz, length, width, horizontal) {
  const w = horizontal ? length : width;
  const d = horizontal ? width : length;
  const r = box(w, 0.22, d, roadMat, cx, 0.36, cz);
  r.receiveShadow = true;
  // dashed centre line
  const n = Math.floor(length / 12);
  for (let i = 0; i < n; i++) {
    const off = -length / 2 + 6 + i * 12;
    box(horizontal ? 5 : 0.35, 0.02, horizontal ? 0.35 : 5, markMat,
      horizontal ? cx + off : cx, 0.48, horizontal ? cz : cz + off);
  }
  return r;
}

// south boulevard (two carriageways, planted median) and east boulevard
carriageway(0, 93, 460, 14, true);
carriageway(0, 111, 460, 14, true);
const median = box(460, 0.3, 4, vergeMat, 0, 0.34, 102);
median.receiveShadow = true;
carriageway(101, 0, 460, 14, false);
carriageway(119, 0, 460, 14, false);
const medianE = box(4, 0.3, 460, vergeMat, 110, 0.34, 0);
medianE.receiveShadow = true;

// kerbs along the boulevards
[[0, 85.5, 460, 1.2], [0, 118.5, 460, 1.2], [93.5, 0, 1.2, 460], [126.5, 0, 1.2, 460]].forEach(([x, z, w, d]) => {
  box(w, 0.36, d, kerbMat, x, 0.18, z);
});

// roundabout with a fountain, east of the entrance
const rbMat = roadMat;
const rb = new THREE.Mesh(new THREE.CylinderGeometry(24, 24, 0.24, 48), rbMat);
rb.position.set(62, 0.37, 52);
rb.receiveShadow = true;
world.add(rb);
const island = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 0.6, 40), vergeMat);
island.position.set(62, 0.4, 52);
world.add(island);
const basin = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 7, 1.0, 32), new THREE.MeshStandardMaterial({ color: 0xd8d2c2, roughness: 0.8 }));
basin.position.set(62, 0.8, 52);
basin.castShadow = true; basin.receiveShadow = true;
world.add(basin);
const fountain = new THREE.Mesh(new THREE.CylinderGeometry(6.0, 6.0, 0.35, 32), waterMat);
fountain.position.set(62, 1.28, 52);
world.add(fountain);
cyl(0.5, 0.9, 2.6, 12, new THREE.MeshStandardMaterial({ color: 0xe2dccd, roughness: 0.7 }), 62, 2.4, 52, world);
const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 3.2, 10), new THREE.MeshStandardMaterial({ color: 0xcfe6ee, transparent: true, opacity: 0.55, roughness: 0.1 }));
jet.position.set(62, 4.6, 52);
world.add(jet);

// driveway: a long sweep from the south boulevard round to the entrance, as in the render
const driveMat = new THREE.MeshStandardMaterial({ color: 0x9d988a, roughness: 0.9 });
function driveRibbon(pts, width, segs = 34) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], 0, p[1])));
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs, t1 = (i + 1) / segs;
    const p0 = curve.getPoint(t0), p1 = curve.getPoint(t1);
    const len = p0.distanceTo(p1) * 1.25;
    const seg = box(width, 0.2, len, driveMat, (p0.x + p1.x) / 2, 0.3, (p0.z + p1.z) / 2);
    seg.rotation.y = Math.atan2(p1.x - p0.x, p1.z - p0.z);
  }
}
driveRibbon([[-46, 86], [-30, 74], [-6, 62], [6, 50], [4, 40]], 13);
driveRibbon([[4, 40], [22, 34], [42, 40], [52, 46]], 11);
box(34, 0.2, 13, driveMat, 2, 0.3, 41);
// parking bays on the west of the plot
// parking bays on the west of the plot
box(44, 0.18, 30, roadMat, -52, 0.3, 44);
for (let i = 0; i < 10; i++) {
  box(0.3, 0.02, 9, markMat, -72 + i * 4.2, 0.4, 36);
  box(0.3, 0.02, 9, markMat, -72 + i * 4.2, 0.4, 52);
}

// planting: beds, shrubs and palms
const bedMat = new THREE.MeshStandardMaterial({ color: 0x4a6242, roughness: 0.96 });
const shrubMat = new THREE.MeshStandardMaterial({ color: 0x35603a, roughness: 0.94, flatShading: true });
const shrubMat2 = new THREE.MeshStandardMaterial({ color: 0x4c7440, roughness: 0.94, flatShading: true });

function bed(x, z, w, d) {
  const b = box(w, 0.34, d, bedMat, x, 0.34, z);
  b.castShadow = false;
  return b;
}
[[-34, 30, 26, 16], [34, 26, 24, 18], [-34, -22, 22, 14], [30, -24, 26, 12], [0, 74, 60, 12],
 [-60, 62, 22, 12], [58, 22, 20, 12], [-16, 52, 10, 22], [22, 56, 12, 14]].forEach(([x, z, w, d]) => bed(x, z, w, d));

const shrubGeo = new THREE.IcosahedronGeometry(1, 0);
const shrubMesh = new THREE.InstancedMesh(shrubGeo, shrubMat, 220);
const shrubMesh2 = new THREE.InstancedMesh(shrubGeo, shrubMat2, 160);
let s1 = 0, s2 = 0;
function scatter(mesh, count, cx, cz, rx, rz, sc, idx) {
  for (let i = 0; i < count; i++) {
    const x = cx + (Math.random() - 0.5) * rx;
    const z = cz + (Math.random() - 0.5) * rz;
    const s = sc * (0.6 + Math.random() * 0.7);
    m4.compose(new THREE.Vector3(x, 0.6 + s * 0.4, z), new THREE.Quaternion(), new THREE.Vector3(s, s * 0.8, s));
    mesh.setMatrixAt(idx + i, m4);
  }
  return idx + count;
}
const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x3c5a37, roughness: 0.95 });
const beds = [[-34, 30, 26, 16], [34, 26, 24, 18], [-34, -22, 22, 14], [30, -24, 26, 12], [0, 74, 60, 12],
  [-60, 62, 22, 12], [58, 22, 20, 12], [-16, 52, 10, 22], [22, 56, 12, 14]];
let i1 = 0, i2 = 0;
beds.forEach(([bx, bz, bw, bd]) => {
  box(bw, 0.7, 0.8, hedgeMat, bx, 0.6, bz - bd / 2 + 0.4);
  box(bw, 0.7, 0.8, hedgeMat, bx, 0.6, bz + bd / 2 - 0.4);
  box(0.8, 0.7, bd, hedgeMat, bx - bw / 2 + 0.4, 0.6, bz);
  box(0.8, 0.7, bd, hedgeMat, bx + bw / 2 - 0.4, 0.6, bz);
  i1 = scatter(shrubMesh, 14, bx, bz, bw * 0.86, bd * 0.8, 1.15, i1);
  i2 = scatter(shrubMesh2, 10, bx, bz, bw * 0.9, bd * 0.84, 0.85, i2);
});
shrubMesh.count = i1;
shrubMesh2.count = i2;
[shrubMesh, shrubMesh2].forEach(m => { m.castShadow = true; m.receiveShadow = true; world.add(m); });

function palm(x, z, h) {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6f5c44, roughness: 0.95 });
  cyl(0.16, 0.3, h, 6, trunkMat, 0, h / 2, 0, g);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x335c34, roughness: 0.85, side: THREE.DoubleSide });
  for (let i = 0; i < 9; i++) {
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.7, 3.4, 6), leafMat);
    const a = (i / 9) * Math.PI * 2;
    leaf.scale.set(1, 1, 0.26);
    leaf.rotation.set(Math.PI * 0.56, a, 0);
    leaf.position.set(Math.cos(a) * 1.0, h + 0.1, Math.sin(a) * 1.0);
    leaf.castShadow = true;
    g.add(leaf);
  }
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), leafMat);
  crown.position.y = h;
  g.add(crown);
  g.position.set(x, 0.3, z);
  world.add(g);
}
const palmSpots = [];
for (let i = 0; i < 10; i++) palmSpots.push([-96 + i * 21, 90]);
for (let i = 0; i < 10; i++) palmSpots.push([-96 + i * 21, 114]);
[[-70, 66], [-52, 58], [-40, 44], [40, 52], [52, 62], [64, 70], [-8, 78], [16, 76], [-78, 24], [72, 12]].forEach(p => palmSpots.push(p));
palmSpots.forEach(([x, z], i) => palm(x, z, 9.5 + (i % 3) * 1.6));

// street lights along the boulevards
const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff1cf, emissive: 0xffd79a, emissiveIntensity: 0.15, roughness: 0.5 });
const poleMat = new THREE.MeshStandardMaterial({ color: 0x5a6168, roughness: 0.6, metalness: 0.5 });
const lampHeads = [];
for (let i = 0; i < 12; i++) {
  const x = -140 + i * 26;
  [[x, 95], [x, 113]].forEach(([lx, lz]) => {
    cyl(0.1, 0.14, 9, 5, poleMat, lx, 4.9, lz, world);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), lampMat);
    head.position.set(lx, 9.6, lz);
    world.add(head);
    lampHeads.push(head);
  });
}
for (let i = 0; i < 10; i++) {
  const z = -120 + i * 26;
  [[103, z], [121, z]].forEach(([lx, lz]) => {
    cyl(0.1, 0.14, 9, 5, poleMat, lx, 4.9, lz, world);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), lampMat);
    head.position.set(lx, 9.6, lz);
    world.add(head);
    lampHeads.push(head);
  });
}

// one additive Points cloud for every lamp head: bloom picks these up at night
const lampGlowGeo = new THREE.BufferGeometry();
lampGlowGeo.setAttribute('position', new THREE.BufferAttribute(
  new Float32Array(lampHeads.flatMap(l => [l.position.x, l.position.y, l.position.z])), 3));
const lampGlowMat = new THREE.PointsMaterial({
  map: glowTex, color: 0xffd9a0, size: 5.2, transparent: true, opacity: 0,
  blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true
});
const lampGlow = new THREE.Points(lampGlowGeo, lampGlowMat);
lampGlow.frustumCulled = false;
world.add(lampGlow);

// the city beyond: warm sandstone blocks on a street grid, windows at a real
// floor pitch, fading into atmospheric haze with distance
const CITY_COLS = 9, CITY_ROWS = 22;
const CITY_LAYOUT = (() => {
  const rand = seededRandom(777001);
  const cells = [];
  for (let r = 0; r < CITY_ROWS; r++) for (let c = 0; c < CITY_COLS; c++) {
    cells.push({
      lit: rand() < 0.36, dim: rand() < 0.3, cool: rand() < 0.04, warm: rand(),
      tone: rand(), balcony: rand() < 0.4, ac: rand() < 0.35, shutter: rand() < 0.25
    });
  }
  return cells;
})();
function cityTexture(lit) {
  return canvasTexture(288, 512, (ctx, w, h) => {
    const cw = w / CITY_COLS, ch = h / CITY_ROWS;
    if (lit) { ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, w, h); }
    else {
      const g = ctx.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, '#a98f68'); g.addColorStop(0.55, '#947a56'); g.addColorStop(1, '#7c6444');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(90,72,50,0.35)'; ctx.fillRect(0, 0, w, 10); // parapet shadow
    }
    CITY_LAYOUT.forEach((cell, i) => {
      const cx = (i % CITY_COLS) * cw, cy = Math.floor(i / CITY_COLS) * ch;
      const wx = cx + cw * 0.24, wy = cy + ch * 0.20, ww = cw * 0.52, wh = ch * 0.56;
      if (!lit) {
        ctx.fillStyle = 'rgba(96,78,54,0.28)';
        ctx.fillRect(cx, cy + ch - 2, cw, 2);                    // floor band
        const t = cell.tone;
        ctx.fillStyle = cell.shutter ? '#8a7a5e'
          : `rgb(${52 + t * 58 | 0},${74 + t * 58 | 0},${92 + t * 54 | 0})`;
        ctx.fillRect(wx, wy, ww, wh);
        ctx.fillStyle = 'rgba(240,248,252,0.20)';
        ctx.fillRect(wx, wy, ww, 3);
        ctx.strokeStyle = 'rgba(70,56,38,0.65)'; ctx.lineWidth = 1.6;
        ctx.strokeRect(wx, wy, ww, wh);
        ctx.beginPath(); ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh); ctx.stroke();
        if (cell.balcony) {                                      // balcony slab + rail shadow
          ctx.fillStyle = 'rgba(80,64,44,0.55)';
          ctx.fillRect(cx + cw * 0.12, wy + wh + 1, cw * 0.76, 3);
          ctx.fillStyle = 'rgba(60,48,34,0.35)';
          ctx.fillRect(cx + cw * 0.12, wy + wh - 6, cw * 0.76, 2);
        }
        if (cell.ac) { ctx.fillStyle = '#cfd4d6'; ctx.fillRect(wx + ww - 5, wy + wh - 4, 6, 5); }
      } else if (cell.lit) {
        const dim = cell.dim ? 0.4 : 1;
        const warm = cell.warm;
        ctx.fillStyle = cell.cool
          ? `rgb(${232 * dim | 0},${220 * dim | 0},${192 * dim | 0})`
          : `rgb(${255 * dim | 0},${(148 + warm * 46) * dim | 0},${(70 + warm * 62) * dim | 0})`;
        ctx.fillRect(wx, wy, ww, wh);
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(wx + ww / 2 - 1, wy, 2, wh);
        if (cell.shutter) ctx.fillRect(wx, wy, ww * 0.45, wh);
      }
    });
  });
}
const cityDayTex = cityTexture(false), cityNightTex = cityTexture(true);
// three height classes, each with texture repeat matched to a ~3 m floor pitch
const cityClasses = [
  { maxH: 26, repeat: [1.15, 0.34], items: [] },
  { maxH: 46, repeat: [1.25, 0.58], items: [] },
  { maxH: 999, repeat: [1.35, 0.95], items: [] }
];
const cityRoofs = [];
{
  const rand = seededRandom(31415);
  for (let gx = -12; gx <= 12; gx++) for (let gz = -12; gz <= 12; gz++) {
    const x = gx * 78 + (rand() - 0.5) * 16;
    const z = gz * 78 + (rand() - 0.5) * 16;
    const r = Math.hypot(x, z);
    if (r < 215 || r > 1020) continue;                           // keep the plot + boulevards clear
    if (Math.abs(x) < 190 && Math.abs(z) < 170) continue;
    const n = rand() < 0.35 ? 2 : 1;
    for (let k = 0; k < n; k++) {
      const bx = x + (k ? (rand() - 0.5) * 30 : 0), bz = z + (k ? (rand() - 0.5) * 30 : 0);
      const w = 24 + rand() * 18, d = 22 + rand() * 16;
      const h = Math.min(80, 13 + rand() * 20 + Math.max(0, r - 430) * (0.02 + rand() * 0.055));
      const rot = rand() < 0.5 ? 0 : Math.PI / 2;
      const tint = new THREE.Color().setHSL(0.06 + rand() * 0.055, 0.20 + rand() * 0.20, 0.44 + rand() * 0.20);
      const cls = cityClasses.find(c => h <= c.maxH);
      cls.items.push({ x: bx, z: bz, w, d, h, rot, tint });
      cityRoofs.push({ x: bx, z: bz, w: w + 0.5, d: d + 0.5, h, rot });
    }
  }
}
const cityMats = cityClasses.map(cls => {
  const day = cityDayTex.clone(); day.needsUpdate = true; day.repeat.set(...cls.repeat);
  const night = cityNightTex.clone(); night.needsUpdate = true; night.repeat.set(...cls.repeat);
  return new THREE.MeshStandardMaterial({
    map: day, emissiveMap: night, emissive: 0xffffff, emissiveIntensity: 0,
    color: 0xffffff, roughness: 0.94, metalness: 0.02, envMapIntensity: 0.32
  });
});
cityClasses.forEach((cls, ci) => {
  if (!cls.items.length) return;
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), cityMats[ci], cls.items.length);
  cls.items.forEach((b, i) => {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, b.rot, 0));
    m4.compose(new THREE.Vector3(b.x, b.h / 2 - 0.4, b.z), q, new THREE.Vector3(b.w, b.h, b.d));
    mesh.setMatrixAt(i, m4);
    mesh.setColorAt(i, b.tint);
  });
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = false; mesh.receiveShadow = false;
  world.add(mesh);
});
{ // flat roofs with a parapet lip, so blocks read as buildings from above too
  const roofs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0x77664e, roughness: 0.95 }), cityRoofs.length);
  cityRoofs.forEach((b, i) => {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, b.rot, 0));
    m4.compose(new THREE.Vector3(b.x, b.h - 0.15, b.z), q, new THREE.Vector3(b.w, 0.7, b.d));
    roofs.setMatrixAt(i, m4);
  });
  world.add(roofs);
}
{ // streets between the city blocks, so every block is grounded on asphalt
  const strips = [];
  for (let k = -12; k <= 11; k++) {
    const c = 39 + k * 78;
    // vertical street (constant x), split around the plot
    if (Math.abs(c) < 210) { strips.push([c, -560, 17, 760]); strips.push([c, 560, 17, 760]); }
    else strips.push([c, 0, 17, 1900]);
    // horizontal street (constant z)
    if (Math.abs(c) < 190) { strips.push([-560, c, 760, 17]); strips.push([560, c, 760, 17]); }
    else strips.push([0, c, 1900, 17]);
  }
  const streets = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0x494c51, roughness: 0.97 }), strips.length);
  strips.forEach(([x, z, w, d], i) => {
    m4.compose(new THREE.Vector3(x, 0.07, z), new THREE.Quaternion(), new THREE.Vector3(w, 0.14, d));
    streets.setMatrixAt(i, m4);
  });
  streets.receiveShadow = true;
  world.add(streets);
}

// a low park pavilion and boundary wall, as in the render
box(40, 4.2, 14, stoneMat, -84, 2.1, -18, world);
const pavilion = box(38, 2.4, 12.6, glassPodium, -84, 2.6, -18, world);
bakeUV(pavilion.geometry, 38 / 48, 0.23, 0.25, 0.25); // atlas row 1
box(42, 0.6, 15, new THREE.MeshStandardMaterial({ color: 0x6d675d, roughness: 0.8 }), -84, 4.5, -18, world);
const wallMat = new THREE.MeshStandardMaterial({ color: 0xd3cdbd, roughness: 0.85 });
[[-95, 6, 1.1, 150], [95, 6, 1.1, 150]].forEach(([x, z, w, d]) => {
  box(w, 1.0, d, wallMat, x, 0.65, z, world);
  box(w, 1.3, d, new THREE.MeshStandardMaterial({ color: 0x41603c, roughness: 0.95 }), x, 1.6, z, world);
});

// contact shadow, so the building sits on the ground instead of floating on it
const aoTex = canvasTexture(256, 256, (ctx, w, h) => {
  const g = ctx.createRadialGradient(w / 2, h / 2, 8, w / 2, h / 2, w / 2);
  g.addColorStop(0, 'rgba(0,0,0,0.6)');
  g.addColorStop(0.5, 'rgba(0,0,0,0.3)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
});
aoTex.colorSpace = THREE.NoColorSpace;
const aoPlane = new THREE.Mesh(new THREE.PlaneGeometry(126, 96),
  new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, depthWrite: false, opacity: 0.9 }));
aoPlane.rotation.x = -Math.PI / 2;
aoPlane.position.set(0, 0.47, 3);
world.add(aoPlane);

/* ------------------------------------------------------------------ the building */

const building = new THREE.Group();
world.add(building);

let cursorY = -4.5;
FLOORS.forEach(f => { f.y0 = cursorY; cursorY += f.height; });
const TOP = cursorY;
const firstTower = FLOORS.find(f => f.shape === 'tower');
const PODIUM_TOP = firstTower.y0;

// tower plan: a rounded-rectangle slab, two rows of rooms on a central corridor
const TW = 40;      // tower length (east-west, along the corridor)
const TD = 28;      // tower width  (north-south)
const TR = 3.2;     // corner radius
const TCX = 0;      // tower centre on the podium (x)
const TCZ = -6;     // tower centre on the podium (z)
const P = { W: 58, D: 40 };   // podium block, 58.0 x 40.0

function roundRectShape(w, d, r, grow) {
  const hw = w / 2 + grow, hd = d / 2 + grow;
  const rr = Math.min(r, Math.min(hw, hd) - 0.1);
  const pts = [];
  const corner = (cx, cy, a0) => {
    for (let i = 0; i <= 6; i++) {
      const a = a0 + Math.PI / 2 * (i / 6);
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
  };
  corner(hw - rr, hd - rr, 0);
  corner(-(hw - rr), hd - rr, Math.PI / 2);
  corner(-(hw - rr), -(hd - rr), Math.PI);
  corner(hw - rr, -(hd - rr), Math.PI * 1.5);
  return new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
}

const towerBandGeo = new THREE.ExtrudeGeometry(roundRectShape(TW, TD, TR, 0.34), { depth: 0.3, bevelEnabled: false });
towerBandGeo.rotateX(-Math.PI / 2);
const towerGlassGeo = new THREE.ExtrudeGeometry(roundRectShape(TW - 0.7, TD - 0.7, TR, 0), { depth: 1, bevelEnabled: false });
towerGlassGeo.rotateX(-Math.PI / 2);
const roofSlabGeo = new THREE.ExtrudeGeometry(roundRectShape(TW, TD, TR, 0.9), { depth: 1.5, bevelEnabled: false });
roofSlabGeo.rotateX(-Math.PI / 2);
const roofCapGeo = new THREE.ExtrudeGeometry(roundRectShape(TW - 0.9, TD - 0.9, TR - 0.4, 0), { depth: 1.2, bevelEnabled: false });
roofCapGeo.rotateX(-Math.PI / 2);

// podium plan: irregular outline, chamfered north-east corner, curved east end
const PODIUM_OUTLINE = [
  [-29, -20], [29, -20], [29, 20], [-20, 20], [-29, 11]
];
const podiumShape = new THREE.Shape(PODIUM_OUTLINE.map(([x, z]) => new THREE.Vector2(x, -z)));
const podiumUnitGeo = new THREE.ExtrudeGeometry(podiumShape, { depth: 1, bevelEnabled: false });
podiumUnitGeo.rotateX(-Math.PI / 2);
// extrude side UVs: u = contour metres, v = 1 at the floor, 0 at the ceiling.
// Ground-floor glass samples the atlas (48 m tile, row 1): u/48, v flipped into the row.
const podiumGlassGeo = bakeUV(podiumUnitGeo.clone(), 1 / 48, 0.17, -0.25, 0.5);
// band glazing samples the 12 m lobby tile; three u offsets so podium floors
// do not repeat the same silhouettes in vertical columns
const podiumBandGeos = [0, 0.37, 0.71].map(off => bakeUV(podiumUnitGeo.clone(), 1 / 12, off, -1, 1));

const railMat = new THREE.MeshStandardMaterial({ color: 0xcfe0e6, transparent: true, opacity: 0.26, roughness: 0.05, metalness: 0.5 });
const bandMat = new THREE.MeshStandardMaterial({ color: 0xded5c2, roughness: 0.66, metalness: 0.04 });
const floorGroups = [];
const pickables = [];

FLOORS.forEach((f, fi) => {
  const tower = f.shape === 'tower';
  const g = new THREE.Group();
  g.userData.floorId = f.id;

  if (f.id === 'B') {
    const b = box(P.W - 4, f.height, P.D - 4, stoneDarkMat, 0, f.y0 + f.height / 2, 0, g);
    b.castShadow = false;
  } else if (tower) {
    const h = f.height, y = f.y0;
    // v7 glass curtain wall: four full-height glass planes (>90% of the shaft
    // surface), dark core behind, thin bronze slab edge, slim dark-bronze
    // corner fins and slim balconies. Each plane's UVs are baked to sample
    // one atlas row (repeatY 1/4, offsetY = (fi mod 4)/4) at repeatX =
    // width/48 (3 m bays), with a non-integer-step u offset per floor/side
    // and alternate floors mirrored (negative repeatX, offset corrected by
    // +width/48 so the sampled interval is the same, read backwards).
    box(TW - 1.4, h, TD - 1.4, coreMat, TCX, y + h / 2, TCZ, g);
    const rowV = (fi % 4) / 4;
    const sides = [
      // [width, px, pz, ry, uOffset, mirror]
      [TW, TCX, TCZ + TD / 2, 0, fi * 0.437, fi % 2 === 1],
      [TW, TCX, TCZ - TD / 2, Math.PI, 0.531 - fi * 0.389, fi % 2 === 0],
      [TD, TCX + TW / 2, TCZ, Math.PI / 2, 0.273 + fi * 0.529, fi % 2 === 0],
      [TD, TCX - TW / 2, TCZ, -Math.PI / 2, 0.797 - fi * 0.461, fi % 2 === 1]
    ];
    sides.forEach(([w, px, pz, ry, ou, mirror]) => {
      const rx = w / 48;
      const geo = bakeUV(new THREE.PlaneGeometry(w, h),
        mirror ? -rx : rx, mirror ? ou + rx : ou, 0.25, rowV);
      const pl = new THREE.Mesh(geo, glassCurtain);
      pl.position.set(px, y + h / 2, pz);
      pl.rotation.y = ry;
      pl.receiveShadow = true;
      g.add(pl);
    });
    box(TW + 0.3, 0.18, TD + 0.3, bronzeMat, TCX, y + 0.09, TCZ, g);   // thin slab edge
    [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([sx, sz]) => {
      box(0.4, h, 0.4, darkBronzeMat, TCX + sx * (TW / 2 - 0.2), y + h / 2, TCZ + sz * (TD / 2 - 0.2), g);
    });
    // slim balcony bands on the two long facades (1.15 m deep, was 2.3 m)
    [1, -1].forEach(sz => {
      box(TW - 3, 0.16, 1.15, balconyMat, TCX, y + 0.24, TCZ + sz * (TD / 2 + 0.58), g);
      box(TW - 3, 0.08, 0.08, darkBronzeMat, TCX, y + 0.34, TCZ + sz * (TD / 2 + 1.14), g);
      box(TW - 3, 0.66, 0.06, railMat, TCX, y + 0.66, TCZ + sz * (TD / 2 + 1.10), g);
    });
  } else {
    const h = f.height, y = f.y0;
    const ground = f.id === 'G';
    const tech = f.shape === 'tech' || f.id === 'T';
    if (tech) {
      const techGlass = box(26, h, 20, bandGlass, TCX, y + h / 2, TCZ, g);
      bakeUV(techGlass.geometry, 26 / 12, 0.19, 1, 0); // box UVs 0..1: 12 m lobby tile

      box(9.5, h + 1.4, 8.5, stoneMat, TCX, y + h / 2 + 0.7, TCZ, g);
    } else {
      const pod = new THREE.Mesh(ground ? podiumGlassGeo : podiumBandGeos[fi % podiumBandGeos.length], ground ? glassPodium : bandGlass);
      pod.position.y = y;
      pod.scale.y = h;
      pod.castShadow = true; pod.receiveShadow = true;
      g.add(pod);
      const ring = new THREE.Mesh(podiumUnitGeo, stoneMat);
      ring.position.y = y + h - 0.35;
      ring.scale.set(1.012, 0.35, 1.012);
      ring.castShadow = true;
      g.add(ring);
      box(P.W + 0.8, 0.3, P.D + 0.8, bandMat, 0, y + h - 0.15, 0, g);
    }
  }

  building.add(g);
  floorGroups.push({ f, g });
  g.traverse(o => { if (o.isMesh) { o.userData.floorId = f.id; pickables.push(o); } });
});

// the glazed drum at the south-east corner, two storeys with a roof terrace
const fF1 = FLOORS.find(f => f.id === 'F1') || FLOORS[2];
const fF2 = FLOORS.find(f => f.id === 'F2') || FLOORS[3];
const fF3 = FLOORS.find(f => f.id === 'F3') || FLOORS[4];
const DRUM_X = 30, DRUM_Z = 20.5, DRUM_R = 7.5;
const drumH = PODIUM_TOP - fF1.y0;
const drum = cyl(DRUM_R, DRUM_R, drumH, 40, glassPodium, DRUM_X, fF1.y0 + drumH / 2, DRUM_Z, building);
bakeUV(drum.geometry, (2 * Math.PI * DRUM_R) / 48, 0.41, 0.25, 0.5); // circumference in atlas tiles, row 2
cyl(DRUM_R + 0.9, DRUM_R + 0.9, 0.55, 40, bandMat, DRUM_X, fF1.y0 + drumH + 0.2, DRUM_Z, building);
cyl(DRUM_R + 0.2, DRUM_R + 0.2, 0.9, 40, railMat, DRUM_X, fF1.y0 + drumH + 0.9, DRUM_Z, building);

// the rotated diamond volume over the north-east corner, floors 2 and 3
const diamondH = (fF3.y0 + fF3.height) - fF2.y0;
const diamond = box(15.5, diamondH, 15.5, glassPodium, -17, fF2.y0 + diamondH / 2, 13, building);
bakeUV(diamond.geometry, 15.5 / 48, 0.63, 0.25, 0.75); // box UVs 0..1 per face, atlas row 3
diamond.rotation.y = Math.PI / 4;
box(16.2, 0.5, 16.2, bandMat, -17, fF2.y0 + diamondH + 0.2, 13, building).rotation.y = Math.PI / 4;

// roof: slab, parapet, plant and the PV array
const roofSlab = new THREE.Mesh(roofSlabGeo, crownMat);
roofSlab.position.y = TOP;
roofSlab.castShadow = true; roofSlab.receiveShadow = true;
building.add(roofSlab);
bakeUV(roofCapGeo, 1 / 48, 0.29, -0.25, 0.25); // extrude UVs in metres, atlas row 0
const roofCap = new THREE.Mesh(roofCapGeo, glassPodium);
roofCap.position.y = TOP + 1.5;
building.add(roofCap);
// crown parapet: warm stone upstand with a brass cap rail on all four sides
[1, -1].forEach(sz => {
  box(TW + 1.9, 1.35, 0.5, crownMat, TCX, TOP + 2.05, TCZ + sz * (TD / 2 + 0.68), building);
  box(TW + 2.1, 0.16, 0.66, brassMat, TCX, TOP + 2.80, TCZ + sz * (TD / 2 + 0.68), building);
});
[1, -1].forEach(sx => {
  box(0.5, 1.35, TD + 1.9, crownMat, TCX + sx * (TW / 2 + 0.68), TOP + 2.05, TCZ, building);
  box(0.66, 0.16, TD + 2.1, brassMat, TCX + sx * (TW / 2 + 0.68), TOP + 2.80, TCZ, building);
});
// brass crown line + entrance canopy edge: the warm metal note from the dusk render
[1, -1].forEach(sz => box(TW + 1.7, 0.16, 0.22, brassMat, TCX, TOP + 1.42, TCZ + sz * (TD / 2 + 0.82), building));
[1, -1].forEach(sx => box(0.22, 0.16, TD + 1.7, brassMat, TCX + sx * (TW / 2 + 0.82), TOP + 1.42, TCZ, building));
box(30.4, 0.16, 0.24, brassMat, 0, 6.28, P.D / 2 + 10.42, building);
const drumRim = new THREE.Mesh(new THREE.TorusGeometry(DRUM_R + 0.92, 0.09, 8, 56), brassMat);
drumRim.rotation.x = Math.PI / 2;
drumRim.position.set(DRUM_X, fF1.y0 + drumH + 0.5, DRUM_Z);
building.add(drumRim);

const hvacMat = new THREE.MeshStandardMaterial({ color: 0xc2c8cc, roughness: 0.55, metalness: 0.5 });
[[-16, -3], [-6, -3], [4, -3], [14, -3]].forEach(([x, z]) => {
  box(6.5, 1.8, 3.4, hvacMat, x, TOP + 1.9, z, building);
  for (let i = 0; i < 4; i++) cyl(0.7, 0.7, 0.16, 12, darkMetalMat, x - 2.2 + i * 1.5, TOP + 2.85, z, building);
});
box(4.2, 2.4, 4.2, stoneDarkMat, 20, TOP + 2.2, -5, building);

const pvGeo = new THREE.BoxGeometry(2.25, 0.22, 1.5);
const pvFrameGeo = new THREE.BoxGeometry(2.42, 0.12, 1.66);
const pvInstances = [];
for (let row = 0; row < 3; row++) {
  for (let col = 0; col < 13; col++) {
    pvInstances.push([-15 + col * 2.35, TOP + 3.95 + row * 0.38, 0.2 + row * 1.95]);
  }
}
const pvMesh = new THREE.InstancedMesh(pvGeo, panelMat, pvInstances.length);
const pvFrames = new THREE.InstancedMesh(pvFrameGeo,
  new THREE.MeshStandardMaterial({ color: 0xc7ced4, roughness: 0.32, metalness: 0.85, envMapIntensity: 1.2 }),
  pvInstances.length);
pvInstances.forEach(([x, y, z], i) => {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.42, 0, 0));
  m4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1));
  pvMesh.setMatrixAt(i, m4);
  m4.compose(new THREE.Vector3(x, y - 0.15, z + 0.05), q, new THREE.Vector3(1, 1, 1));
  pvFrames.setMatrixAt(i, m4);
});
pvMesh.castShadow = true; pvMesh.receiveShadow = true;
pvFrames.castShadow = true;
building.add(pvFrames, pvMesh);
[[-16, -0.6], [16, -0.6], [-16, 5.6], [16, 5.6]].forEach(([x, z]) => cyl(0.12, 0.12, 3.9, 6, metalMat, x, TOP + 2.2, z, building));

/* ------------------------------------------------------------------ podium roof: gardens, pool deck, canopy */

const roofBedMat = new THREE.MeshStandardMaterial({ color: 0x4f6d47, roughness: 0.95 });
const terraceMat = new THREE.MeshStandardMaterial({ color: 0xd8d2c1, roughness: 0.86 });
box(P.W + 2, 0.3, P.D + 2, terraceMat, 0, PODIUM_TOP + 0.15, 0, building);
[[-24, 14.5, 12, 7], [22, 14.5, 12, 7], [-24, -12, 12, 10], [22, -12, 12, 10], [0, 15.5, 22, 5]].forEach(([x, z, w, d]) => {
  box(w, 0.7, d, roofBedMat, x, PODIUM_TOP + 0.55, z, building);
});
// pool deck in front of the tower, as in the render
box(21, 0.85, 8.6, new THREE.MeshStandardMaterial({ color: 0xece6d6, roughness: 0.8 }), -8, PODIUM_TOP + 0.4, 9.6, building);
box(19.4, 0.4, 7.0, waterMat, -8, PODIUM_TOP + 0.66, 9.6, building);
[[-8, 5.5], [-8, 13.7]].forEach(([x, z]) => box(20.4, 0.85, 0.1, railMat, x, PODIUM_TOP + 1.0, z, building));
// loungers
for (let i = 0; i < 6; i++) box(0.8, 0.35, 1.9, new THREE.MeshStandardMaterial({ color: 0xe8e2d2, roughness: 0.8 }), -16 + i * 3.2, PODIUM_TOP + 0.9, 5.0, building);
// planted pergola beside the pool
const pergola = new THREE.Group();
box(13, 0.35, 7, slabMat, 16, PODIUM_TOP + 3.4, 10, pergola);
for (let i = 0; i < 6; i++) box(12.6, 0.1, 0.35, metalMat, 16, PODIUM_TOP + 3.75, 7.4 + i * 1.1, pergola);
[[10.5, 7.2], [21.5, 7.2], [10.5, 12.8], [21.5, 12.8]].forEach(([x, z]) => cyl(0.14, 0.14, 3.3, 8, metalMat, x, PODIUM_TOP + 1.7, z, pergola));
building.add(pergola);

// porte-cochere and the glazed lobby front
box(30, 0.8, 11, new THREE.MeshStandardMaterial({ color: 0x6d675d, roughness: 0.7 }), 0, 6.6, P.D / 2 + 5.0, building);
box(29, 0.12, 10, new THREE.MeshStandardMaterial({ color: 0x4a4640, roughness: 0.9 }), 0, 6.15, P.D / 2 + 5.0, building);
[[-11, 1], [11, 1], [-11, 9.2], [11, 9.2]].forEach(([x, dz]) => cyl(0.28, 0.28, 6.2, 10, metalMat, x, 3.1, P.D / 2 + dz, building));
box(38, 0.2, 20, new THREE.MeshStandardMaterial({ color: 0x8e8a7f, roughness: 0.92 }), 0, 0.34, P.D / 2 + 11, building);

/* ------------------------------------------------------------------ trees, cars and crossings */

// broadleaf trees: branched trunks and clustered multi-tone canopies
const trunkGeo = new THREE.CylinderGeometry(0.30, 0.52, 1, 7);
const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5d4a36, roughness: 0.97 });
const branchGeo = new THREE.CylinderGeometry(0.09, 0.20, 1, 5);
const leafGeo = new THREE.IcosahedronGeometry(1, 1);
const leafMatA = new THREE.MeshStandardMaterial({ color: 0x26492a, roughness: 0.94, flatShading: true });
const leafMatB = new THREE.MeshStandardMaterial({ color: 0x385e33, roughness: 0.94, flatShading: true });
const leafMatC = new THREE.MeshStandardMaterial({ color: 0x496e3e, roughness: 0.94, flatShading: true });
const treeSpots = [];
for (let i = 0; i < 9; i++) treeSpots.push([-88 + i * 9, 84 - (i % 2) * 3]);
for (let i = 0; i < 8; i++) treeSpots.push([-86 + i * 8.5, 70]);
for (let i = 0; i < 7; i++) treeSpots.push([-92, -40 + i * 12]);
[[-66, 50], [-58, 40], [-70, 30], [-52, 74], [44, 66], [56, 74], [66, 40], [70, 26], [-30, 78], [-12, 82], [8, 80], [28, 78], [-56, 46], [-48, 42], [54, 40], [62, 44], [-8, 46], [22, 60], [-30, 58], [70, 62], [-36, 36], [40, 32]].forEach(p => treeSpots.push(p));
const treeN = treeSpots.length;
const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeN);
const branchInst = new THREE.InstancedMesh(branchGeo, trunkMat, treeN * 3);
const leafInstA = new THREE.InstancedMesh(leafGeo, leafMatA, treeN * 2);
const leafInstB = new THREE.InstancedMesh(leafGeo, leafMatB, treeN);
const leafInstC = new THREE.InstancedMesh(leafGeo, leafMatC, treeN);
{
  const rand = seededRandom(90277);
  const q = new THREE.Quaternion(), e = new THREE.Euler();
  treeSpots.forEach(([x, z], i) => {
    const h = 4.6 + rand() * 3.2;
    const lean = (rand() - 0.5) * 0.07;
    q.setFromEuler(e.set(lean, rand() * Math.PI * 2, lean));
    m4.compose(new THREE.Vector3(x, 0.3 + h / 2, z), q, new THREE.Vector3(1, h, 1));
    trunkInst.setMatrixAt(i, m4);
    for (let b = 0; b < 3; b++) {
      const a = rand() * Math.PI * 2, tilt = 0.55 + rand() * 0.4, bl = 1.8 + rand() * 1.2;
      q.setFromEuler(e.set(Math.cos(a) * tilt, 0, Math.sin(a) * tilt));
      m4.compose(new THREE.Vector3(x + Math.sin(a) * 0.7, 0.3 + h * 0.82, z + Math.cos(a) * 0.7), q, new THREE.Vector3(1, bl, 1));
      branchInst.setMatrixAt(i * 3 + b, m4);
    }
    const r = 1.8 + rand() * 1.15;
    const blobs = [
      [leafInstA, i * 2, 0, h + r * 0.52, 0, r],
      [leafInstA, i * 2 + 1, 1.05, h + r * 0.16, -0.8, r * 0.76],
      [leafInstB, i, -0.85, h + r * 0.92, 0.65, r * 0.62],
      [leafInstC, i, 0.55, h + r * 1.05, 0.75, r * 0.52]
    ];
    blobs.forEach(([mesh, idx, dx, dy, dz, s]) => {
      q.setFromEuler(e.set(rand() * 0.6, rand() * Math.PI * 2, rand() * 0.6));
      m4.compose(new THREE.Vector3(x + dx, 0.3 + dy, z + dz), q,
        new THREE.Vector3(s * (0.9 + rand() * 0.3), s * (0.78 + rand() * 0.3), s * (0.9 + rand() * 0.3)));
      mesh.setMatrixAt(idx, m4);
    });
  });
}
[trunkInst, branchInst, leafInstA, leafInstB, leafInstC].forEach(m => { m.castShadow = true; m.receiveShadow = true; world.add(m); });
// wind sway on the crowns, patched into both the colour and shadow-depth materials
function addWindSway(mat, key) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = sharedUniforms.uTime;
    sh.uniforms.uWind = sharedUniforms.uWind;
    sh.vertexShader = 'uniform float uTime; uniform float uWind;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       #ifdef USE_INSTANCING
         vec3 swayOrigin = vec3(instanceMatrix[3]);
       #else
         vec3 swayOrigin = vec3(0.0);
       #endif
       float swayPhase = dot(swayOrigin.xz, vec2(0.13, 0.17));
       float swayAmt = smoothstep(-1.0, 1.0, position.y) * uWind;
       transformed.x += sin(uTime * 1.35 + swayPhase) * 0.05 * swayAmt;
       transformed.z += cos(uTime * 1.08 + swayPhase * 1.3) * 0.04 * swayAmt;`);
  };
  mat.customProgramCacheKey = () => key;
}
addWindSway(leafMatA, 'leaf-sway-a');
addWindSway(leafMatB, 'leaf-sway-b');
addWindSway(leafMatC, 'leaf-sway-c');
[leafInstA, leafInstB, leafInstC].forEach((mesh, i) => {
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  addWindSway(depth, 'leaf-sway-depth-' + i);
  mesh.customDepthMaterial = depth;
});

// a few cars, for scale
const carBodyGeo = new THREE.BoxGeometry(1.9, 0.75, 4.4);
const carTopGeo = new THREE.BoxGeometry(1.7, 0.62, 2.3);
const carColours = [0xd9dde0, 0x2e3338, 0x8a9099, 0xb7b2a8, 0x3f5a76, 0x9c3a35];
const cars = [[-66, 44, 0], [-60, 44, 0], [-54, 44, 0], [-48, 44, 0], [6, 41, Math.PI / 2], [40, 42, 0.5], [58, 30, 1.1], [-20, 96, Math.PI / 2], [12, 96, Math.PI / 2], [-40, 114, Math.PI / 2], [104, 40, 0], [116, -30, 0]];
cars.forEach(([x, z, ry], i) => {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: carColours[i % carColours.length], roughness: 0.35, metalness: 0.45 });
  box(1.9, 0.75, 4.4, bodyMat, 0, 0.72, 0, g);
  box(1.7, 0.62, 2.3, new THREE.MeshStandardMaterial({ color: 0x1d2a33, roughness: 0.2, metalness: 0.6 }), 0, 1.35, -0.2, g);
  g.position.set(x, 0.1, z);
  g.rotation.y = ry;
  world.add(g);
});

// moving traffic: a few cars following fixed road paths, no physics
function roadPath(pts) {
  const v = pts.map(([x, z]) => new THREE.Vector2(x, z));
  const segs = [];
  let total = 0;
  for (let i = 0; i < v.length; i++) {
    const a = v[i], b = v[(i + 1) % v.length];
    const len = a.distanceTo(b);
    segs.push({ a, b, len, start: total });
    total += len;
  }
  return {
    len: total,
    at(s) {
      s = ((s % total) + total) % total;
      let seg = segs[0];
      for (let i = 0; i < segs.length; i++) if (s >= segs[i].start) seg = segs[i];
      const t = (s - seg.start) / seg.len;
      return {
        x: seg.a.x + (seg.b.x - seg.a.x) * t,
        z: seg.a.y + (seg.b.y - seg.a.y) * t,
        heading: Math.atan2(seg.b.x - seg.a.x, seg.b.y - seg.a.y)
      };
    }
  };
}

const ringPts = [];
for (let i = 0; i <= 28; i++) {
  const a = (i / 28) * Math.PI * 2;
  ringPts.push([62 + Math.cos(a) * 20, 52 + Math.sin(a) * 20]);
}
const PATH_SOUTH = roadPath([[-200, 111], [200, 111], [208, 102], [200, 93], [-200, 93], [-208, 102]]);
const PATH_EAST = roadPath([[119, -200], [119, 200], [110, 208], [101, 200], [101, -200], [110, -208]]);
const PATH_RING = roadPath(ringPts);

const traffic = new THREE.Group();
world.add(traffic);
const movingCars = [];
const movingGlass = new THREE.MeshStandardMaterial({ color: 0x1d2a33, roughness: 0.2, metalness: 0.6 });

function addMovingCar(path, s0, speed, colour) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.35, metalness: 0.45 });
  box(1.9, 0.75, 4.4, bodyMat, 0, 0.72, 0, g);
  box(1.7, 0.62, 2.3, movingGlass, 0, 1.35, -0.2, g);
  traffic.add(g);
  movingCars.push({ g, path, s: s0, speed });
}

[[0, 13, 0xd9dde0], [PATH_SOUTH.len * 0.36, 11, 0x2e3338], [PATH_SOUTH.len * 0.68, 15, 0x8a9099]].forEach(([s0, sp, col]) => addMovingCar(PATH_SOUTH, s0, sp, col));
[[PATH_EAST.len * 0.2, 12, 0xb7b2a8], [PATH_EAST.len * 0.62, 14, 0x3f5a76]].forEach(([s0, sp, col]) => addMovingCar(PATH_EAST, s0, sp, col));
[[0, 8, 0x9c3a35], [PATH_RING.len * 0.33, 9, 0xe4e0d6], [PATH_RING.len * 0.66, 7.5, 0x4a5a66]].forEach(([s0, sp, col]) => addMovingCar(PATH_RING, s0, sp, col));

function updateTraffic(dt) {
  if (cutState.open) return;
  for (let i = 0; i < movingCars.length; i++) {
    const c = movingCars[i];
    c.s += c.speed * dt;
    const p = c.path.at(c.s);
    c.g.position.set(p.x, 0.1, p.z);
    c.g.rotation.y = p.heading;
  }
}

// pedestrian crossings on the south boulevard
for (let i = 0; i < 7; i++) {
  box(0.9, 0.02, 13, markMat, -18 + i * 1.9, 0.49, 93);
  box(0.9, 0.02, 13, markMat, -18 + i * 1.9, 0.49, 111);
}

/* ------------------------------------------------------------------ energy plant yard */

const yard = new THREE.Group();
yard.position.set(12, 0, 0);
world.add(yard);

const yardPad = box(30, 0.25, 30, new THREE.MeshStandardMaterial({ color: 0xa8a196, roughness: 0.95 }), 39, 0.35, -2, yard);
yardPad.receiveShadow = true;

// transformers
[[-6], [0]].forEach(([dz], i) => {
  const t = box(3.4, 2.6, 2.6, new THREE.MeshStandardMaterial({ color: 0x8d949b, roughness: 0.6, metalness: 0.4 }), 33, 1.75, -9 + dz * 2, yard);
  for (let k = 0; k < 6; k++) box(0.08, 1.8, 2.2, metalMat, 34.8, 1.75, -10.4 + k * 0.42, yard);
  box(1.2, 0.4, 1.0, darkMetalMat, 33, 3.2, -9 + dz * 2, yard);
});
// standby generator
box(5.4, 1.9, 2.2, new THREE.MeshStandardMaterial({ color: 0x5d6b76, roughness: 0.5, metalness: 0.5 }), 33, 1.4, -2.6, yard);
cyl(0.24, 0.24, 3.2, 8, darkMetalMat, 35.4, 3.4, -2.6, yard);
// PEM electrolyzer skid
const elz = new THREE.Group();
box(5.2, 2.2, 2.6, new THREE.MeshStandardMaterial({ color: 0x2f7f8f, roughness: 0.45, metalness: 0.5 }), 0, 1.35, 0, elz);
for (let i = 0; i < 4; i++) cyl(0.34, 0.34, 2.0, 10, metalMat, -1.9 + i * 1.25, 2.9, 0, elz);
box(5.6, 0.18, 3.0, darkMetalMat, 0, 0.28, 0, elz);
elz.position.set(38, 0.3, 3);
yard.add(elz);
// hydrogen buffer storage
const tank = new THREE.Group();
const tankBody = new THREE.Mesh(new THREE.CapsuleGeometry(1.15, 4.2, 8, 16), new THREE.MeshStandardMaterial({ color: 0xcfd8dd, roughness: 0.3, metalness: 0.75 }));
tankBody.rotation.z = Math.PI / 2;
tankBody.position.y = 2.0;
tankBody.castShadow = true;
tank.add(tankBody);
[[-1.6], [1.6]].forEach(([x]) => box(0.4, 1.0, 1.6, darkMetalMat, x, 0.6, 0, tank));
tank.position.set(43.5, 0.3, -1.5);
yard.add(tank);
// fuel cell
box(3.0, 1.9, 2.0, new THREE.MeshStandardMaterial({ color: 0x3f6f8a, roughness: 0.45, metalness: 0.5 }), 38, 1.3, -8.5, yard);
box(0.8, 0.5, 0.8, darkMetalMat, 38, 2.5, -8.5, yard);
// inverters and switchgear
[0, 1].forEach(i => box(1.5, 2.0, 0.9, new THREE.MeshStandardMaterial({ color: 0xd7d2c6, roughness: 0.6 }), 33 + i * 1.8, 1.35, 6.5, yard));
// yard fence
const fenceMat = new THREE.MeshStandardMaterial({ color: 0x6f7a84, roughness: 0.6, metalness: 0.4, transparent: true, opacity: 0.55 });
[[39, 0.3, -17.2, 30, 0], [39, 0.3, 13.2, 30, 0], [24.2, 0.3, -2, 0.2, 30], [53.8, 0.3, -2, 0.2, 30]].forEach(([x, y, z, w, d]) => {
  box(w || 0.2, 2.2, d || 0.2, fenceMat, x, 1.4, z, yard);
});

// 11 kV grid connection
const gridPole = new THREE.Group();
cyl(0.28, 0.34, 14, 8, new THREE.MeshStandardMaterial({ color: 0x8b8f92, roughness: 0.7 }), 0, 7, 0, gridPole);
box(4.4, 0.22, 0.22, darkMetalMat, 0, 12.6, 0, gridPole);
[[-1.9], [1.9]].forEach(([x]) => cyl(0.16, 0.16, 0.7, 6, darkMetalMat, x, 13.0, 0, gridPole));
gridPole.position.set(72, 0.3, 12);
world.add(gridPole);

/* ------------------------------------------------------------------ energy flows */

const flowTex = dashTexture();
const flows = [];
function addFlow(points, color, key) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const len = curve.getLength();
  const tex = flowTex.clone();
  tex.needsUpdate = true;
  tex.repeat.set(Math.max(2, len / 6), 1);
  const mat = new THREE.MeshBasicMaterial({
    map: tex, color, transparent: true, opacity: 0.9,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const radius = Math.min(0.46, Math.max(0.22, 0.17 + len / 240));
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(24, Math.round(len / 4)), radius, 8, false), mat);
  tube.renderOrder = 2;
  world.add(tube);
  // faint permanent path so the route reads even when a flow is idle
  const base = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 32, radius * 0.34, 4, false),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.3, depthWrite: false })
  );
  world.add(base);
  // a travelling pulse so the direction reads even when the dashes are only a pixel wide
  const pulse = new THREE.Mesh(
    new THREE.SphereGeometry(0.85, 10, 10),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  pulse.renderOrder = 3;
  pulse.visible = false;
  world.add(pulse);
  mat.opacity = 0;
  tube.visible = false;
  flows.push({ tube, mat, tex, key, curve, pulse, pulseT: Math.random(), dir: 1, target: 0, rate: 0,
    speed: 0.55 + Math.random() * 0.2 });
}

const BUS = [34, 3.0, 2];
addFlow([[6, TOP + 3.4, 5], [26, TOP - 4, 2], [30, 30, 0], BUS], 0x34d399, 'pv');
addFlow([[20, PODIUM_TOP + 3.2, 8], [27, 12, 5], BUS], 0x34d399, 'pv');
addFlow([BUS, [24, 7, -2], [14, 8, 0]], 0x34d399, 'load');
addFlow([BUS, [40, 5.4, 3], [46, 4.8, 3]], 0x22d3ee, 'elz');
addFlow([[50, 4.8, 3], [53, 4.2, 1], [55.5, 3.8, -1.2]], 0x22d3ee, 'elz');
addFlow([[55.2, 3.8, -1.6], [52, 3.4, -6], [50, 3.9, -8.4]], 0x38bdf8, 'fc');
addFlow([[50, 3.9, -8.4], [42, 4.8, -4], BUS], 0x38bdf8, 'fc');
addFlow([[72, 12.6, 12], [60, 6.4, 8], [48, 5.0, 5], BUS], 0xfbbf24, 'grid');

/* ------------------------------------------------------------------ architectural detail pass
   Instanced fins/mullions/planters/furniture: architectural-model richness at
   a handful of draw calls. All repeated parts share geometry + material. */
{
  const detail = new THREE.Group();
  building.add(detail);
  const dummy = new THREE.Object3D();
  const inst = (geo, mat, mats, parent) => {
    const m = new THREE.InstancedMesh(geo, mat, mats.length);
    mats.forEach((mm, i) => m.setMatrixAt(i, mm));
    m.castShadow = true; m.receiveShadow = true;
    (parent || detail).add(m);
    return m;
  };
  const mat4 = (x, y, z, sx, sy, sz, ry = 0, rx = 0) => {
    dummy.position.set(x, y, z); dummy.rotation.set(rx, ry, 0); dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix(); return dummy.matrix.clone();
  };
  const towerFloors = FLOORS.filter(f => f.shape === 'tower');
  const tBase = towerFloors[0].y0, tTop = TOP;

  // vertical dark-bronze fins on both long facades + short facades (full tower height)
  const finMats = [];
  for (let x = -TW / 2 + 2; x <= TW / 2 - 2; x += 3) {
    finMats.push(mat4(TCX + x, (tBase + tTop) / 2, TCZ + TD / 2 + 0.30, 1, tTop - tBase, 1));
    finMats.push(mat4(TCX + x, (tBase + tTop) / 2, TCZ - TD / 2 - 0.30, 1, tTop - tBase, 1));
  }
  for (let z = -TD / 2 + 2; z <= TD / 2 - 2; z += 3) {
    finMats.push(mat4(TCX + TW / 2 + 0.30, (tBase + tTop) / 2, TCZ + z, 1, tTop - tBase, 1, Math.PI / 2));
    finMats.push(mat4(TCX - TW / 2 - 0.30, (tBase + tTop) / 2, TCZ + z, 1, tTop - tBase, 1, Math.PI / 2));
  }
  inst(new THREE.BoxGeometry(0.14, 1, 0.42), darkBronzeMat, finMats);

  // recessed window-bay mullions: dark verticals between fins, per floor band shadow gap
  const mullMats = [];
  towerFloors.forEach(f => {
    for (let x = -TW / 2 + 4; x < TW / 2 - 2; x += 4) {
      mullMats.push(mat4(TCX + x, f.y0 + f.height / 2, TCZ + TD / 2 + 0.07, 1, f.height - 0.5, 1));
      mullMats.push(mat4(TCX + x, f.y0 + f.height / 2, TCZ - TD / 2 - 0.07, 1, f.height - 0.5, 1));
    }
  });
  inst(new THREE.BoxGeometry(0.12, 1, 0.14), darkMetalMat, mullMats);

  // balcony glass balustrade posts + handrail segments per tower floor
  const postMats = [], railMats = [];
  towerFloors.forEach(f => {
    [1, -1].forEach(sz => {
      railMats.push(mat4(TCX, f.y0 + 1.02, TCZ + sz * (TD / 2 + 1.10), 1, 1, 1));
      for (let x = -TW / 2 + 2; x <= TW / 2 - 2; x += 3.2)
        postMats.push(mat4(TCX + x, f.y0 + 0.66, TCZ + sz * (TD / 2 + 1.10), 1, 1, 1));
    });
  });
  inst(new THREE.BoxGeometry(0.09, 0.72, 0.09), metalMat, postMats);
  inst(new THREE.BoxGeometry(TW - 2.2, 0.09, 0.16), darkBronzeMat, railMats);

  // crown parapet + pergola beams over roof terrace
  const crownMats = [];
  for (let x = -TW / 2; x <= TW / 2; x += 3.4) crownMats.push(mat4(TCX + x, TOP + 2.6, TCZ + TD / 2 + 0.4, 1, 1, 1));
  inst(new THREE.BoxGeometry(0.22, 2.2, 0.22), brassMat, crownMats);
  box(TW + 1, 0.22, 0.3, brassMat, TCX, TOP + 3.75, TCZ + TD / 2 + 0.4, detail);
  const pergMats = [];
  for (let i = 0; i < 9; i++) pergMats.push(mat4(TCX - 14 + i * 3.5, TOP + 3.6, TCZ + 8.5, 1, 1, 1));
  inst(new THREE.BoxGeometry(0.24, 0.18, 9), slabMat, pergMats);

  // solar canopy frame: posts + beams under roof PV field
  const pvPostMats = [], pvBeamMats = [];
  for (let col = 0; col <= 6; col++) for (let row = 0; row < 3; row++)
    pvPostMats.push(mat4(-15 + col * 5, TOP + 2.6, 0.4 + row * 1.75, 1, 1, 1));
  for (let row = 0; row < 3; row++) pvBeamMats.push(mat4(0, TOP + 3.85, 0.4 + row * 1.75, 1, 1, 1));
  inst(new THREE.CylinderGeometry(0.09, 0.09, 2.6, 6), metalMat, pvPostMats);
  inst(new THREE.BoxGeometry(31, 0.14, 0.14), darkMetalMat, pvBeamMats);

  // ground-floor retail glazing mullions + warm interior glow strip (podium south)
  const retailMats = [];
  for (let x = -P.W / 2 + 2; x <= P.W / 2 - 2; x += 3.6)
    retailMats.push(mat4(x, 3.1, P.D / 2 + 0.16, 1, 1, 1));
  inst(new THREE.BoxGeometry(0.18, 5.6, 0.18), darkMetalMat, retailMats);
  const glowStrip = box(P.W - 4, 0.16, 0.1,
    new THREE.MeshStandardMaterial({ color: 0xffe2b0, emissive: 0xffc98a, emissiveIntensity: 1.6 }),
    0, 5.9, P.D / 2 + 0.2, detail);
  glowStrip.castShadow = false;

  // entrance canopy columns (extra pair) + canopy edge light
  [[-16, 9.2], [16, 9.2]].forEach(([x, dz]) => cyl(0.24, 0.24, 6.2, 10, brassMat, x, 3.1, P.D / 2 + dz, detail));

  // landscaped terrace planters with shrubs on podium roof
  const planterMats = [], shrubTopMats = [];
  [[-24, 14.5], [22, 14.5], [-24, -12], [22, -12], [0, 15.5]].forEach(([x, z]) => {
    planterMats.push(mat4(x, PODIUM_TOP + 0.95, z, 1, 1, 1));
    for (let i = -2; i <= 2; i++) shrubTopMats.push(mat4(x + i * 2.1, PODIUM_TOP + 1.75, z, 1, 1, 1));
  });
  inst(new THREE.BoxGeometry(11, 0.55, 2.2), stoneDarkMat, planterMats);
  inst(new THREE.IcosahedronGeometry(0.85, 1), shrubMat2, shrubTopMats);

  // pool umbrellas
  const umbMats = [], umbPoleMats = [];
  for (let i = 0; i < 5; i++) {
    umbMats.push(mat4(-15 + i * 3.4, PODIUM_TOP + 3.1, 5.0, 1, 1, 1));
    umbPoleMats.push(mat4(-15 + i * 3.4, PODIUM_TOP + 1.9, 5.0, 1, 1, 1));
  }
  inst(new THREE.ConeGeometry(1.7, 0.55, 10),
    new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.85, side: THREE.DoubleSide }), umbMats);
  inst(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), metalMat, umbPoleMats);

  // hydrogen skid pipes: electrolyzer -> tank -> fuel cell (yard local coords + offset)
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0x9fb4bc, roughness: 0.32, metalness: 0.85 });
  const pipe = (x1, y1, z1, x2, y2, z2) => {
    const a = new THREE.Vector3(x1, y1, z1), b = new THREE.Vector3(x2, y2, z2);
    const len = a.distanceTo(b);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, len, 8), pipeMat);
    m.position.copy(a).lerp(b, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    m.castShadow = true; world.add(m);
  };
  pipe(50, 3.2, 3, 55.5, 3.2, -1.5);
  pipe(55.5, 2.6, -1.5, 50, 2.6, -8.5);
  pipe(46, 2.2, 6.5, 50, 3.2, 3);
  // second smaller buffer tank
  const tank2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.85, 3.0, 8, 14),
    new THREE.MeshStandardMaterial({ color: 0xb9c8ce, roughness: 0.3, metalness: 0.75 }));
  tank2.rotation.z = Math.PI / 2; tank2.position.set(55.5, 1.7, 3.4); tank2.castShadow = true;
  world.add(tank2);

  // street furniture: benches + bollards along entrance drive
  const benchMats = [], bollardMats = [];
  [[-20, 58], [14, 58], [-34, 70], [30, 66]].forEach(([x, z]) => benchMats.push(mat4(x, 0.75, z, 1, 1, 1)));
  for (let i = 0; i < 8; i++) bollardMats.push(mat4(-14 + i * 4, 0.75, 47.5, 1, 1, 1));
  inst(new THREE.BoxGeometry(2.6, 0.18, 0.8),
    new THREE.MeshStandardMaterial({ color: 0x7a5c3e, roughness: 0.85 }), benchMats, world);
  inst(new THREE.CylinderGeometry(0.14, 0.14, 0.9, 8), brassMat, bollardMats, world);
}


/* ------------------------------------------------------------------ labels */

const labelDefs = [
  { text: 'Rooftop PV · 145 kWp', pos: [6, TOP + 5.2, 5], off: [0, -18], cls: 'green', tag: 'PV roof',
    spec: [['Array', '145 kWp total'], ['Roof', '≈ 30 kWp'], ['Canopy', '≈ 30 kWp'], ['Inverters', 'string, 3-phase']],
    note: 'Mono PERC modules on the roof and the podium canopy. The roof is shared with the HVAC plant, so the canopy carries the rest.' },
  { text: 'PV canopy', pos: [22, PODIUM_TOP + 6.0, 10], off: [-58, -34], cls: 'green', tag: 'PV canopy',
    spec: [['Capacity', '≈ 30 kWp'], ['Structure', 'steel canopy over the deck'], ['Purpose', 'extra PV area']],
    note: 'Steel canopy over the podium deck: the roof alone is too small for the array the brief asks for.' },
  { text: 'PEM electrolyzer', pos: [49, 6.6, 4.6], off: [-82, -56], cls: 'teal', tag: 'Hydrogen',
    spec: [['Rated power', EMS_PARAMS.elzRated + ' kW'], ['Minimum load', EMS_PARAMS.elzMin + ' kW'], ['Consumption', EMS_PARAMS.eElz + ' kWh / kg H₂']],
    note: 'Runs on PV surplus and stops at the low tank limit, so hydrogen is only made from solar energy.' },
  { text: 'H₂ buffer storage', pos: [58, 5.4, -1.5], off: [76, -68], cls: 'teal', tag: 'Hydrogen',
    spec: [['Buffer', EMS_PARAMS.tankKg + ' kg'], ['Working range', EMS_PARAMS.lohMin + '–' + EMS_PARAMS.lohMax + ' % LOH'], ['Start of day', EMS_PARAMS.loh0 + ' %']],
    note: 'Pressurised buffer between the electrolyzer and the fuel cell.' },
  { text: 'Fuel cell', pos: [52, 4.4, -11], off: [92, 4], cls: 'teal', tag: 'Hydrogen',
    spec: [['Rated power', EMS_PARAMS.fcRated + ' kW'], ['Minimum load', EMS_PARAMS.fcMin + ' kW'], ['Output', EMS_PARAMS.eFc + ' kWh / kg H₂']],
    note: 'Covers the evening peak from stored hydrogen instead of importing it from the grid.' },
  { text: '2 × 800 kVA transformers', pos: [43, 6.4, -13], off: [-96, -8], cls: 'amber', tag: 'Power',
    spec: [['Rating', KPIS.trafo + ' kVA'], ['Voltage', '11 / 0.4 kV'], ['Type', 'cast-resin dry type']],
    note: 'Design maximum demand is ' + KPIS.md + ' kVA against a design MD of ' + KPIS.designMd + ' kVA.' },
  { text: 'Standby generator 630 kVA', pos: [41, 5.0, -1.4], off: [-62, 44], cls: 'amber', tag: 'Power',
    spec: [['Rating', KPIS.gen + ' kVA'], ['Transfer', 'ATS, essential loads']],
    note: 'Starts on mains failure and feeds the essential boards.' },
  { text: '11 kV grid connection', pos: [72, 16.5, 12], off: [46, -76], cls: 'amber', tag: 'Power',
    spec: [['Supply', '11 kV, 3-phase'], ['Metering', 'main incomer']],
    note: 'Grid import covers whatever the PV and the fuel cell do not.' }
];
const labelLayer = document.getElementById('labels');
const labels = labelDefs.map(d => {
  const el = document.createElement('div');
  el.className = 'lbl ' + d.cls;
  el.innerHTML = '<i></i>' + d.text;
  el.setAttribute('role', 'button');
  el.tabIndex = 0;
  el.addEventListener('click', () => showSpec(d));
  labelLayer.appendChild(el);
  return { el, pos: new THREE.Vector3(...d.pos), def: d };
});

/* ------------------------------------------------------------------ cutaway + load overlays */

const footOf = f => f.shape === 'tower'
  ? { w: TW - 4, d: TD - 4, cx: TCX, cz: TCZ }
  : { w: P.W - 2, d: P.D - 2, cx: 0, cz: 0 };
const plateMat = new THREE.MeshStandardMaterial({ color: 0x8f8672, roughness: 0.9 });
const plates = [];
floorGroups.forEach(({ f, g }) => {
  if (f.id === 'B') return;
  const ft = footOf(f);
  const p = box(ft.w, 0.12, ft.d, plateMat, ft.cx, f.y0 + 0.6, ft.cz, g);
  p.castShadow = false; p.receiveShadow = true;
  p.visible = false;
  plates.push(p);
});

const loadColour = kw => {
  const t = THREE.MathUtils.clamp((kw - 40) / 320, 0, 1);
  const c1 = new THREE.Color(0x34d399), c2 = new THREE.Color(0xfbbf24), c3 = new THREE.Color(0xf87171);
  return t < 0.5 ? c1.clone().lerp(c2, t * 2) : c2.clone().lerp(c3, (t - 0.5) * 2);
};
const loadOverlays = [];
floorGroups.forEach(({ f, g }) => {
  if (f.id === 'B') return;
  const ft = footOf(f);
  const mat = new THREE.MeshBasicMaterial({ color: loadColour(f.connectedKW), transparent: true, opacity: 0.22, depthWrite: false });
  const m = box(ft.w, f.height - 0.4, ft.d, mat, ft.cx, f.y0 + f.height / 2, ft.cz, g);
  m.castShadow = false; m.receiveShadow = false;
  m.visible = false;
  loadOverlays.push(m);
});

// hover outline
const hoverBox = new THREE.Mesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshBasicMaterial({ color: 0x34d399, wireframe: true, transparent: true, opacity: 0.9 })
);
hoverBox.visible = false;
world.add(hoverBox);

/* ------------------------------------------------------------------ state + HUD */

const state = { hour: 13, mode: 'real', cutaway: false, labels: true, selected: null, hover: null, autoRotate: false };

const clockEl = document.getElementById('clock');
const modeEl = document.getElementById('mode');
const barsEl = document.getElementById('bars');
const sparkEl = document.getElementById('spark');
const timeEl = document.getElementById('time');
const timeOut = document.getElementById('timeOut');
const floorListEl = document.getElementById('floorList');
// caption state: declared before setHour so every hour change can re-render it
let tourIdx = 0, captionMode = 'tour', captionReady = false;
const tourCapEl = document.getElementById('tourCap');
function updateCaption() {
  if (!tourCapEl || !captionReady) return;
  const hh = String(state.hour).padStart(2, '0') + ':00';   // state.hour is the single source
  if (captionMode === 'custom') {
    const t = EMS_SAMPLE[state.hour];
    tourCapEl.innerHTML = `<b>${hh}</b>Custom hour · load ${Math.round(t.load)} kW · PV ${Math.round(t.pv)} kW · grid import ${Math.round(t.grid)} kW`;
  } else {
    const st = TOUR[tourIdx];
    tourCapEl.innerHTML = `<b>${tourIdx + 1}/${TOUR.length}</b>${st.name} · ${hh} · ${st.cap}`;
  }
}
const inspector = document.getElementById('inspector');
document.getElementById('kpiMd').innerHTML = KPIS.md.toFixed(1) + '<i>kVA</i>';
document.getElementById('kpiRooms').textContent = KPIS.rooms;

const BAR_ROWS = [
  ['PV', 'pv', 'var(--green)'],
  ['Load', 'load', '#93a4b5'],
  ['Electrolyzer', 'elz', 'var(--teal)'],
  ['Fuel cell', 'fc', '#38bdf8'],
  ['Grid import', 'grid', 'var(--amber)']
];
barsEl.innerHTML = BAR_ROWS.map(([label, key, colour]) =>
  `<div class="bar" data-key="${key}"><span>${label}</span><span class="track"><span class="fill" style="background:${colour}"></span></span><b>0</b></div>`
).join('');
const barEls = BAR_ROWS.map(([, key]) => barsEl.querySelector(`.bar[data-key="${key}"]`));

// 24-hour sparkline
(function buildSpark() {
  const max = 120, w = 240, h = 66, pad = 2;
  const x = i => (i / 23) * w;
  const y = v => h - pad - (v / max) * (h - 10);
  const pv = EMS_SAMPLE.map((r, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(r.pv).toFixed(1)}`).join(' ');
  const ld = EMS_SAMPLE.map((r, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(r.load).toFixed(1)}`).join(' ');
  sparkEl.innerHTML =
    `<path class="pv" d="${pv} L${w},${h} L0,${h} Z"></path>` +
    `<path class="load" d="${ld}"></path>` +
    `<line class="now" id="sparkNow" x1="0" y1="0" x2="0" y2="${h}"></line>`;
})();
const sparkNow = document.getElementById('sparkNow');

function setHour(h) {
  state.hour = h;
  const t = EMS_SAMPLE[h];
  clockEl.textContent = String(h).padStart(2, '0') + ':00';
  timeOut.textContent = clockEl.textContent;
  timeEl.value = String(h);
  updateCaption();

  // sun and sky: Cairo latitude, equinox declination — sunrise 06:00, sunset 18:00,
  // noon altitude about 60 degrees. The painted sky sun sits a touch lower than the
  // light so facades stay readable at golden hour.
  const lat = THREE.MathUtils.degToRad(30.04);
  const hourAngle = THREE.MathUtils.degToRad((h - 12) * 15);
  const sinAlt = Math.cos(lat) * Math.cos(hourAngle);
  const altitude = Math.asin(THREE.MathUtils.clamp(sinAlt, -1, 1));
  const azimuth = Math.atan2(Math.sin(hourAngle), Math.cos(hourAngle) * Math.sin(lat));
  const up = THREE.MathUtils.clamp(Math.sin(altitude) * 1.55, 0, 1);
  const duskAmt = THREE.MathUtils.clamp(1 - Math.abs(THREE.MathUtils.radToDeg(altitude)) / 14, 0, 1);
  const night = THREE.MathUtils.clamp((-THREE.MathUtils.radToDeg(altitude) + 2) / 13, 0, 1); // gradual 18:00-19:30 dusk
  sharedUniforms.uNight.value = night;

  const sunDir = new THREE.Vector3(
    -Math.cos(altitude) * Math.sin(azimuth),
    Math.sin(altitude),
    Math.cos(altitude) * Math.cos(azimuth)
  ).normalize();
  const lightAlt = Math.max(altitude, THREE.MathUtils.degToRad(4 + night * 30));
  const lightDir = new THREE.Vector3(
    -Math.cos(lightAlt) * Math.sin(azimuth + night * 2.4),
    Math.sin(lightAlt),
    Math.cos(lightAlt) * Math.cos(azimuth + night * 2.4)
  ).normalize();
  sun.position.copy(lightDir).multiplyScalar(300).add(new THREE.Vector3(0, 18, 0));
  sun.target.position.set(0, 18, 0);
  sun.target.updateMatrixWorld();
  const warm = duskAmt;
  if (night > 0.55) {
    sun.color.setHex(0xa9c4e8); // moonlight
    sun.intensity = 0.16;
  } else {
    sun.color.setHex(0xfff3e0).lerp(new THREE.Color(0xff8f45), warm * 0.85);
    sun.intensity = (0.12 + 3.45 * up) * (cutState.open ? 0.55 : 1);
  }
  sun.visible = sun.intensity > 0.01;
  hemi.color.setHex(0xa9cdee).lerp(new THREE.Color(0x24344d), night).lerp(new THREE.Color(0xffc9a0), warm * 0.35);
  hemi.groundColor.setHex(0x716a58).lerp(new THREE.Color(0x0c1016), night);
  hemi.intensity = (0.26 + 0.5 * up) * (cutState.open ? 1.3 : 1);
  fill.intensity = 0.05 + 0.16 * up;
  fill.visible = fill.intensity > 0.01;

  const eu = envSky.material.uniforms;   // physical sky lives on in the PMREM env only
  eu.up.value.set(0, 1, 0);
  eu.turbidity.value = 3.2 + warm * 4.2 + night * 0.6;
  eu.rayleigh.value = 2.1 + warm * 1.5 - night * 1.5;
  eu.mieCoefficient.value = 0.004 + warm * 0.009;
  eu.mieDirectionalG.value = 0.8 + warm * 0.08;
  refreshEnvironment(sunDir, night);
  scene.environmentIntensity = (0.18 + 0.58 * up) * (cutState.open ? 0.75 : 1);

  const nightTop = new THREE.Color(0x06182e), nightBottom = new THREE.Color(0x12304d);
  const dayTop = new THREE.Color(0x256fd6), dayBottom = new THREE.Color(0xcfe8f7);
  const dusk = new THREE.Color(0xe99a63);
  skyUniforms.top.value.copy(nightTop).lerp(dayTop, up);
  skyUniforms.bottom.value.copy(nightBottom).lerp(dayBottom, up);
  skyUniforms.bottom.value.lerp(dusk, warm * 0.55);
  skyUniforms.sunDir.value.copy(sunDir);
  skyUniforms.sunColor.value.setHex(0xffd9a8).lerp(new THREE.Color(0xff8438), warm * 0.9);
  skyUniforms.uSunI.value = Math.min(1, up * 1.4) * (0.75 + warm * 0.85);
  fog.color.copy(skyUniforms.bottom.value);
  fog.density = 0.00055 + warm * 0.00022 - night * 0.00010; // exp2: city fades by ~600 m, tower untouched
  renderer.toneMappingExposure = 0.94 + up * 0.04 + night * 0.14;
  starMat.opacity = Math.min(0.95, Math.max(0, night - 0.2) * 1.4);
  moonMat.opacity = Math.min(0.92, Math.max(0, night - 0.1) * 1.05);
  cloudMat.opacity = 0.10 + up * 0.42;
  cloudMat.color.setHex(0xffffff).lerp(new THREE.Color(0xffb98a), warm * 0.65).lerp(new THREE.Color(0x33415c), night * 0.8);

  allGlass.forEach(m => {
    m.emissiveIntensity = night * m.userData.nightGlow + warm * 0.22;
    m.color.copy(GLASS_DAY_COL).lerp(GLASS_NIGHT_COL, night);
    m.envMapIntensity = 0.85 - night * 0.40 + warm * 0.18;
  });
  bandGlass.emissiveIntensity = night * 0.85 + warm * 0.18;
  bandGlass.color.copy(GLASS_DAY_COL).lerp(GLASS_NIGHT_COL, night);
  bandGlass.envMapIntensity = 0.9 - night * 0.45 + warm * 0.15;
  cityMats.forEach(m => { m.emissiveIntensity = night * 0.95; });
  lampMat.emissiveIntensity = 0.12 + night * 2.6 + warm * 0.5;
  lampGlowMat.opacity = night * 0.72 + warm * 0.18;
  entranceLight.intensity = night * 260 + warm * 60;
  poolLight.intensity = night * 110;
  yardLight.intensity = night * 170;
  [entranceLight, poolLight, yardLight].forEach(l => { l.visible = l.intensity > 1; });
  bloomPass.strength = cutState.open ? 0.06 : 0.05 + warm * 0.14 + night * 0.5;
  bloomPass.threshold = 0.92 - night * 0.16 - warm * 0.05; // selective: only lit windows/lamps bloom
  bloomPass.radius = 0.42 + night * 0.12;
  document.body.style.background = '#' + skyUniforms.bottom.value.getHexString();

  // EMS readout
  BAR_ROWS.forEach(([, key], i) => {
    const v = t[key];
    const el = barEls[i];
    el.querySelector('.fill').style.width = Math.min(100, (v / 120) * 100) + '%';
    el.querySelector('b').textContent = v.toFixed(v < 10 ? 1 : 0);
    el.classList.toggle('zero', v <= 0);
  });
  let mode = 'Grid import covering the load';
  if (t.elz > 0) mode = 'PV surplus → hydrogen production';
  else if (t.fc > 0) mode = 'Hydrogen fuel cell covering the peak';
  else if (t.export > 0) mode = 'Exporting surplus to the grid';
  else if (t.grid <= 0) mode = 'PV covering the load directly';
  modeEl.textContent = mode;
  if (sparkNow) {
    const x = (h / 23) * 240;
    sparkNow.setAttribute('x1', x); sparkNow.setAttribute('x2', x);
  }

  // flows: each leg follows the hour's dispatch, fades in and out, and carries its
  // own speed so a 110 kW PV peak visibly outruns a 12 kW morning trickle
  const intensity = { pv: t.pv / 110, load: t.load / 95, elz: t.elz / 50, fc: t.fc / 30, grid: t.grid / 95 };
  const exporting = (t.export || 0) > 0;
  flows.forEach(fl => {
    const k = Math.min(1, Math.max(0, intensity[fl.key] || 0));
    const on = fl.key === 'load' ? t.load > 0 : k > 0.02;
    fl.target = on ? 0.22 + 0.7 * Math.min(1, k * 1.4) : 0;
    fl.rate = on ? 0.18 + 0.82 * k : 0;
    // the grid leg runs pole to bus on import and reverses when the site exports
    fl.dir = (fl.key === 'grid' && exporting) ? -1 : 1;
    fl.active = on;
    if (reduceMotion) {
      fl.mat.opacity = fl.target;
      fl.tube.visible = fl.target > 0.012;
      fl.pulse.visible = false;
    } else if (fl.target > 0.012) {
      fl.tube.visible = true;
    }
  });
}

/* ------------------------------------------------------------------ floor list + inspector */

const floorMeta = {};
FLOORS.forEach(f => {
  const ft = footOf(f);
  floorMeta[f.id] = { w: ft.w + 3, d: ft.d + 3, cx: ft.cx, cz: ft.cz, y0: f.y0, h: f.height };
});

const shortName = f => f.type === 'rooms' ? 'Guest floor' : (f.name.split('—')[1] || f.name).trim();

floorListEl.innerHTML = FLOORS.slice().reverse().map(f =>
  `<li><button data-id="${f.id}" title="${f.name}"><span class="code">${f.code}</span><span>${shortName(f)}</span><span class="kw">${f.connectedKW}</span></button></li>`
).join('');

const inspCode = document.getElementById('inspCode');
const inspName = document.getElementById('inspName');
const inspGrid = document.getElementById('inspGrid');
const inspNotes = document.getElementById('inspNotes');

const inspRooms = document.getElementById('inspRooms');
function renderCard(code, name, rows, notes, rooms) {
  inspector.hidden = false;
  inspCode.textContent = code;
  inspName.textContent = name;
  inspGrid.innerHTML = rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  inspNotes.textContent = notes || '';
  if (rooms && rooms.length) {
    inspRooms.hidden = false;
    inspRooms.innerHTML = '<dt>Rooms on this floor</dt><dd><ul>' + rooms.map(r => `<li>${r}</li>`).join('') + '</ul></dd>';
  } else {
    inspRooms.hidden = true;
    inspRooms.innerHTML = '';
  }
}
function showSpec(d) {
  state.selected = null;
  floorListEl.querySelectorAll('button').forEach(b => b.classList.remove('on'));
  renderCard(d.tag, d.text, d.spec, d.note);
}

function showFloor(id) {
  const f = FLOORS.find(x => x.id === id);
  if (!f) return;
  state.selected = id;
  inspector.hidden = false;
  const rows = [
    ['Level', String(f.level)],
    ['Connected', f.connectedKW + ' kW'],
    ['Demand factor', f.demandFactor.toFixed(2)],
    ['Lighting', f.lighting + ' kW'],
    ['Sockets', f.sockets + ' kW'],
    ['Designer', f.designer],
    ['Status', f.status === 'done' ? 'Closed' : f.status === 'progress' ? 'In progress' : 'No update'],
    ['Boards', (f.db || []).join(' · ')]
  ];
  const rooms = planFor(f).filter(r => r.kind !== 'corridor').map(r => r.label);
  renderCard(f.code, f.name, rows, f.notes, rooms);
  floorListEl.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.id === id));
  openCutaway(id);
}
floorListEl.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b) showFloor(b.dataset.id);
});
document.getElementById('inspClose').onclick = () => {
  inspector.hidden = true;
  state.selected = null;
  floorListEl.querySelectorAll('button').forEach(b => b.classList.remove('on'));
};
document.getElementById('floorsToggle').onclick = e => {
  const panel = document.getElementById('floorsPanel');
  const collapsed = panel.classList.toggle('collapsed');
  floorListEl.classList.toggle('open', !collapsed);
  e.currentTarget.setAttribute('aria-expanded', String(!collapsed));
};
document.getElementById('emsToggle').onclick = e => {
  const body = document.getElementById('emsBody');
  const open = body.style.display !== 'none';
  body.style.display = open ? 'none' : '';
  e.currentTarget.setAttribute('aria-expanded', String(!open));
};

/* ------------------------------------------------------------------ floor cutaway
   One floor at a time, opened as an isometric cutaway. Rooms, boards, load and designer
   come from the floor record in twin-data.js; only their arrangement on the plate is drawn here. */

const cutRoot = new THREE.Group();
cutRoot.visible = false;
scene.add(cutRoot);

const cutM = {
  slab: new THREE.MeshStandardMaterial({ color: 0xeae4d6, roughness: 0.78 }),
  edge: new THREE.MeshStandardMaterial({ color: 0xbfb6a4, roughness: 0.85 }),
  wall: new THREE.MeshStandardMaterial({ color: 0xf2ede2, roughness: 0.9 }),
  carpet: new THREE.MeshStandardMaterial({ color: 0xb6a893, roughness: 0.96 }),
  corridor: new THREE.MeshStandardMaterial({ color: 0x9d9384, roughness: 0.96 }),
  stone: new THREE.MeshStandardMaterial({ color: 0xdfd9cb, roughness: 0.62 }),
  tile: new THREE.MeshStandardMaterial({ color: 0xd7d4ca, roughness: 0.3 }),
  water: new THREE.MeshStandardMaterial({ color: 0x2fa8c8, roughness: 0.06, metalness: 0.25 }),
  wood: new THREE.MeshStandardMaterial({ color: 0xa9845c, roughness: 0.68 }),
  fabric: new THREE.MeshStandardMaterial({ color: 0xb3aca0, roughness: 0.96 }),
  linen: new THREE.MeshStandardMaterial({ color: 0xf4f1e9, roughness: 0.95 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x4a4e52, roughness: 0.55, metalness: 0.35 }),
  steel: new THREE.MeshStandardMaterial({ color: 0xb6bec4, roughness: 0.32, metalness: 0.72 }),
  green: new THREE.MeshStandardMaterial({ color: 0x5c7a4f, roughness: 0.9 }),
  glass: new THREE.MeshStandardMaterial({ color: 0xbcd6e0, roughness: 0.08, metalness: 0.45, transparent: true, opacity: 0.42 }),
  panel: new THREE.MeshStandardMaterial({ color: 0x0f2b3d, roughness: 0.2, metalness: 0.7 }),
  accent: new THREE.MeshStandardMaterial({ color: 0x2f7f8f, roughness: 0.4, metalness: 0.4 })
};

const CUT_WALL_H = 1.08, CUT_WALL_T = 0.16;
const hy2 = () => CUT_WALL_H / 2 + 0.26;

const cbox = (w, h, d, mat, x, y, z, parent) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m);
  return m;
};
const ccyl = (r, h, mat, x, y, z, parent, seg = 12) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m);
  return m;
};

// rect helper: corners in plate coordinates
const R = (x0, z0, x1, z1, label, kind, extra) =>
  Object.assign({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: Math.abs(x1 - x0), d: Math.abs(z1 - z0), label, kind }, extra || {});

// tower guest floors: nine rooms along the front, corridor behind, core at the west end
function guestFloorPlan(accessible) {
  const rooms = [R(-29, -8, -21, 6, 'Core', 'core')];
  rooms.push(R(-21, -8, 29, -4.4, 'Guest corridor', 'corridor'));
  const bay = 50 / 9;
  for (let i = 0; i < 9; i++) {
    const x0 = -21 + i * bay;
    rooms.push(R(x0 + 0.1, -4.4, x0 + bay - 0.1, 6, 'Guest room ' + (i + 1), 'room',
      { index: i, accessible: accessible && i === 0 }));
  }
  return rooms;
}

const CUT_PLANS = {
  B: [
    R(-31, -19, -12, 2, 'Main substation', 'plant'),
    R(-31, 2, -12, 19, 'Generator + ATS', 'plant'),
    R(-12, -19, 6, 0, 'Laundry', 'laundry'),
    R(-12, 0, 6, 19, 'Cold stores', 'store'),
    R(6, -19, 31, -2, 'Workshops', 'workshop'),
    R(6, -2, 31, 10, 'Staff garage', 'garage'),
    R(6, 10, 31, 19, 'Fire pump room', 'plant')
  ],
  G: [
    R(-14, -6, 14, 19, 'Main lobby & atrium', 'lobby'),
    R(-31, 4, -14, 19, 'Restaurant', 'restaurant'),
    R(14, 4, 31, 19, 'Café lounge', 'cafe'),
    R(-31, -19, -2, -6, 'Administrative offices', 'office'),
    R(-2, -19, 12, -6, 'Core · lifts & stairs', 'core'),
    R(12, -19, 31, -6, 'Back of house', 'store')
  ],
  F1: [
    R(-31, -2, -6, 19, 'Restaurants', 'restaurant'),
    R(2, 2, 31, 19, 'Lounges', 'cafe'),
    R(2, -8, 31, 2, 'Bar', 'bar'),
    R(-31, -19, -6, -2, 'Service & pantry', 'kitchen'),
    R(-6, -19, 2, 19, 'Core · lifts & stairs', 'core')
  ],
  F2: [
    R(-31, 2, -8, 19, 'Business executive centre', 'office'),
    R(-8, 2, 12, 19, 'Conference halls', 'conference'),
    R(12, 2, 31, 19, 'VIP meeting rooms', 'meeting'),
    R(-31, -19, -2, -2, 'Main kitchen', 'kitchen'),
    R(-2, -19, 12, -2, 'Core · lifts & stairs', 'core'),
    R(12, -19, 31, -2, 'Service store', 'store')
  ],
  F3: [
    R(-31, 4, -8, 19, 'Health club & gym', 'gym'),
    R(-8, 0, 14, 19, 'Indoor pool', 'pool'),
    R(14, 8, 24, 19, "Children's pool", 'pool', { small: true }),
    R(14, -6, 31, 6, 'Sky bar', 'bar'),
    R(24, 8, 31, 19, 'Changing suites', 'changing'),
    R(-8, -19, 14, 0, 'Core · lifts & stairs', 'core'),
    R(-31, -19, -8, 4, 'Plant room', 'plant')
  ],
  F4: [
    R(-31, 0, -2, 19, 'HVAC air handling plant', 'plant'),
    R(2, 0, 20, 19, 'Booster pumps station', 'plant'),
    R(20, 0, 31, 19, 'Water treatment', 'plant'),
    R(-31, -19, -10, -2, 'MCC / BMS room', 'mcc'),
    R(-10, -19, 10, -2, 'Service riser', 'core'),
    R(10, -19, 31, -2, 'Store', 'store')
  ],
  R: [
    R(-29, -8, 29, 2, 'Rooftop PV array', 'pv'),
    R(-29, 2, -4, 6, 'Hydrogen production skid', 'h2'),
    R(-4, 2, 12, 6, 'Lift machine rooms', 'mcc'),
    R(12, 2, 29, 6, 'Cooling towers', 'plant')
  ]
};

function planFor(f) {
  if (f.type === 'rooms') return guestFloorPlan(f.id === 'F5');
  return CUT_PLANS[f.id] || CUT_PLANS.G;
}

function disposeTree(o) {
  o.traverse(c => { if (c.isMesh) c.geometry.dispose(); });
}

/* furniture masses, sized to read at a glance */
function furnish(g, r) {
  const { x, z, w, d } = r;
  const put = (ww, hh, dd, mat, ox, oy, oz) => cbox(ww, hh, dd, mat, x + ox, oy, z + oz, g);
  switch (r.kind) {
    case 'room': {
      const bw = 1.85, bl = 2.15;
      put(bw, 0.5, bl, cutM.linen, -w * 0.18, 0.42, d * 0.1);           // bed
      put(bw * 0.72, 0.24, 0.5, cutM.linen, -w * 0.18, 0.78, d * 0.1 - bl * 0.36);
      put(0.5, 0.5, 0.5, cutM.wood, -w * 0.18 - bw * 0.72, 0.4, d * 0.1); // nightstands
      put(0.5, 0.5, 0.5, cutM.wood, -w * 0.18 + bw * 0.72, 0.4, d * 0.1);
      put(1.3, 1.9, 0.6, cutM.wood, w * 0.32, 1.05, -d * 0.3);           // wardrobe
      put(1.7, 0.72, 0.6, cutM.wood, w * 0.28, 0.4, d * 0.34);           // desk
      put(0.55, 0.45, 0.55, cutM.fabric, w * 0.28, 0.34, d * 0.16);      // chair
      put(0.85, 0.62, 0.85, cutM.fabric, -w * 0.34, 0.4, d * 0.36);      // armchair
      // bathroom block at the entry
      const bd = 2.5;
      put(w * 0.52, CUT_WALL_H, CUT_WALL_T, cutM.wall, -w * 0.06, CUT_WALL_H / 2 + 0.14, -d / 2 + bd);
      put(CUT_WALL_T, CUT_WALL_H, bd, cutM.wall, w * 0.2, CUT_WALL_H / 2 + 0.14, -d / 2 + bd / 2);
      put(0.45, 0.42, 0.6, cutM.tile, w * 0.1, 0.36, -d / 2 + 0.5);
      put(0.9, 0.06, 0.9, cutM.tile, -w * 0.22, 0.3, -d / 2 + 0.9);
      put(0.9, 0.28, 0.4, cutM.tile, -w * 0.22, 0.5, -d / 2 + 0.4);
      put(w * 0.46, 0.04, d * 0.26, cutM.fabric, 0, 0.27, d * 0.08);      // rug
      put(1.3, 0.62, 0.08, cutM.dark, 0, 0.82, -d * 0.12);                 // television
      put(0.2, CUT_WALL_H, 0.14, cutM.wall, -w * 0.24, hy2(), -d / 2 + bd + 0.07); // bath door frame
      if (r.accessible) put(1.1, 0.42, 1.5, cutM.linen, -w * 0.02, 0.36, d * 0.28);
      break;
    }
    case 'corridor':
      for (let i = 0; i < 5; i++) put(0.7, 0.06, d * 0.7, cutM.fabric, -w * 0.36 + i * w * 0.18, 0.26, 0);
      break;
    case 'core':
      put(2.2, 2.2, 2.2, cutM.dark, -w * 0.22, 1.24, -d * 0.18);
      put(2.2, 2.2, 2.2, cutM.dark, w * 0.16, 1.24, -d * 0.18);
      for (let i = 0; i < 4; i++) put(w * 0.5, 0.18, 0.34, cutM.stone, 0, 0.3 + i * 0.3, d * 0.24);
      break;
    case 'lobby':
      put(w * 0.42, 1.0, 0.9, cutM.wood, 0, 0.62, -d * 0.28);
      put(w * 0.34, 0.1, d * 0.3, cutM.stone, 0, 0.3, d * 0.12);
      for (let i = 0; i < 3; i++) {
        put(2.0, 0.55, 0.9, cutM.fabric, -w * 0.3 + i * w * 0.3, 0.42, d * 0.3);
        put(0.8, 0.4, 0.8, cutM.fabric, -w * 0.3 + i * w * 0.3 + 1.3, 0.34, d * 0.3);
      }
      put(1.2, 1.4, 1.2, cutM.green, -w * 0.42, 0.84, -d * 0.1);
      put(1.2, 1.4, 1.2, cutM.green, w * 0.42, 0.84, -d * 0.1);
      break;
    case 'restaurant':
      for (let i = 0; i < 4; i++) {
        const ox = -w * 0.3 + (i % 2) * w * 0.28, oz = -d * 0.2 + Math.floor(i / 2) * d * 0.36;
        ccyl(0.72, 0.08, cutM.linen, x + ox, 0.76, z + oz, g, 16);
        ccyl(0.1, 0.5, cutM.dark, x + ox, 0.5, z + oz, g, 8);
        for (let k = 0; k < 3; k++) {
          const a = k * 2.1;
          put(0.44, 0.42, 0.44, cutM.fabric, ox + Math.cos(a) * 1.1, 0.36, oz + Math.sin(a) * 1.1);
        }
      }
      break;
    case 'cafe':
      put(w * 0.6, 0.55, 0.8, cutM.fabric, 0, 0.4, -d * 0.26);
      for (let i = 0; i < 3; i++) {
        ccyl(0.5, 0.07, cutM.wood, x - w * 0.26 + i * w * 0.26, 0.72, z + d * 0.18, g, 14);
        put(0.5, 0.4, 0.5, cutM.fabric, -w * 0.26 + i * w * 0.26, 0.32, z + d * 0.34);
      }
      break;
    case 'office':
      for (let i = 0; i < 4; i++) {
        const ox = -w * 0.3 + (i % 2) * w * 0.32, oz = -d * 0.22 + Math.floor(i / 2) * d * 0.4;
        put(1.6, 0.72, 0.8, cutM.wood, ox, 0.4, oz);
        put(0.5, 0.42, 0.5, cutM.fabric, ox, 0.34, oz + 0.85);
      }
      put(w * 0.8, 1.1, 0.2, cutM.glass, 0, 0.7, -d * 0.4);
      break;
    case 'conference':
      put(w * 0.6, 0.74, d * 0.28, cutM.wood, 0, 0.42, 0);
      for (let i = 0; i < 6; i++) {
        put(0.44, 0.42, 0.44, cutM.fabric, -w * 0.2 + (i % 3) * w * 0.2, 0.34, -d * 0.24);
        put(0.44, 0.42, 0.44, cutM.fabric, -w * 0.2 + (i % 3) * w * 0.2, 0.34, d * 0.24);
      }
      break;
    case 'meeting':
      put(w * 0.5, 0.74, d * 0.26, cutM.wood, 0, 0.42, 0);
      for (let i = 0; i < 4; i++) put(0.44, 0.42, 0.44, cutM.fabric, -w * 0.16 + i * w * 0.11, 0.34, d * 0.2);
      break;
    case 'kitchen':
      for (let i = 0; i < 3; i++) put(w * 0.72, 0.9, 0.9, cutM.steel, 0, 0.5, -d * 0.3 + i * d * 0.28);
      put(w * 0.3, 1.9, 0.7, cutM.steel, -w * 0.32, 1.05, d * 0.3);
      break;
    case 'gym':
      for (let i = 0; i < 4; i++) {
        put(1.1, 0.9, 2.0, cutM.dark, -w * 0.3 + i * w * 0.19, 0.5, -d * 0.05);
        put(0.5, 1.5, 0.5, cutM.steel, -w * 0.3 + i * w * 0.19, 0.8, -d * 0.05 - 1.2);
      }
      put(w * 0.5, 0.06, d * 0.4, cutM.fabric, 0, 0.26, d * 0.3);
      break;
    case 'pool':
      put(w * 0.86, 0.5, d * 0.72, cutM.tile, 0, 0.3, 0);
      put(w * 0.8, 0.1, d * 0.64, cutM.water, 0, 0.52, 0);
      for (let i = 0; i < 3; i++) put(0.7, 0.3, 1.8, cutM.linen, -w * 0.36 + i * 1.5, 0.4, d * 0.44);
      break;
    case 'bar':
      put(w * 0.62, 0.55, 0.9, cutM.wood, 0, 0.72, -d * 0.2);
      for (let i = 0; i < 4; i++) ccyl(0.24, 0.7, cutM.dark, x - w * 0.22 + i * w * 0.15, 0.35, z - d * 0.02, g, 10);
      for (let i = 0; i < 3; i++) put(1.4, 0.42, 0.6, cutM.fabric, -w * 0.26 + i * w * 0.26, 0.36, d * 0.3);
      break;
    case 'changing':
      for (let i = 0; i < 3; i++) put(w * 0.7, 1.7, 0.4, cutM.wood, 0, 0.98, -d * 0.3 + i * d * 0.3);
      break;
    case 'plant':
      for (let i = 0; i < 3; i++) {
        put(w * 0.34, 1.5, d * 0.3, cutM.steel, -w * 0.24 + i * w * 0.24, 0.86, -d * 0.1);
        ccyl(0.28, 0.9, cutM.steel, x - w * 0.24 + i * w * 0.24, 1.7, z - d * 0.1, g, 10);
      }
      put(w * 0.7, 0.5, 0.6, cutM.dark, 0, 0.4, d * 0.32);
      break;
    case 'mcc':
      for (let i = 0; i < 4; i++) put(0.7, 2.0, 0.8, cutM.dark, -w * 0.3 + i * w * 0.2, 1.14, -d * 0.16);
      for (let i = 0; i < 3; i++) put(0.7, 2.0, 0.8, cutM.dark, -w * 0.3 + i * w * 0.2, 1.14, d * 0.24);
      break;
    case 'laundry':
      for (let i = 0; i < 3; i++) put(1.0, 1.0, 1.0, cutM.steel, -w * 0.28 + i * w * 0.16, 0.64, -d * 0.2);
      for (let i = 0; i < 3; i++) put(1.0, 1.0, 1.0, cutM.steel, -w * 0.28 + i * w * 0.16, 0.64, d * 0.16);
      break;
    case 'store':
      for (let i = 0; i < 3; i++) put(w * 0.66, 1.6, 0.5, cutM.steel, 0, 0.94, -d * 0.3 + i * d * 0.28);
      break;
    case 'workshop':
      for (let i = 0; i < 2; i++) put(w * 0.3, 0.85, 0.9, cutM.wood, -w * 0.22 + i * w * 0.44, 0.56, -d * 0.24);
      put(1.2, 1.4, 1.2, cutM.dark, w * 0.34, 0.84, d * 0.28);
      break;
    case 'garage':
      for (let i = 0; i < 4; i++) {
        const ox = -w * 0.32 + i * w * 0.21;
        put(1.9, 0.7, 4.2, cutM.fabric, ox, 0.46, 0);
        put(1.7, 0.6, 2.2, cutM.glass, ox, 1.06, -0.2);
      }
      break;
    case 'pv':
      for (let i = 0; i < 5; i++) {
        const m = put(w * 0.16, 0.08, d * 0.5, cutM.panel, -w * 0.36 + i * w * 0.18, 0.75, 0);
        m.rotation.x = -0.4;
      }
      break;
    case 'h2':
      put(w * 0.3, 1.6, d * 0.5, cutM.accent, -w * 0.22, 0.94, 0);
      ccyl(0.55, 3.2, cutM.steel, x + w * 0.22, 1.7, z, g, 14).rotation.z = Math.PI / 2;
      break;
  }
}

const cutLabels = document.getElementById('cutLabels');
const cutRoomEls = [];

function buildCutaway(f) {
  while (cutRoot.children.length) { const c = cutRoot.children.pop(); disposeTree(c); }
  cutLabels.innerHTML = '';
  cutRoomEls.length = 0;

  const plan = planFor(f);
  const x0 = Math.min(...plan.map(r => r.x - r.w / 2));
  const x1 = Math.max(...plan.map(r => r.x + r.w / 2));
  const z0 = Math.min(...plan.map(r => r.z - r.d / 2));
  const z1 = Math.max(...plan.map(r => r.z + r.d / 2));
  const pw = x1 - x0 + 1.2, pd = z1 - z0 + 1.2;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;

  // the cut slab, with a visible edge band so the floor reads as lifted out of the building
  cbox(pw, 0.3, pd, cutM.slab, cx, -0.02, cz, cutRoot);
  cbox(pw + 0.5, 0.55, pd + 0.5, cutM.edge, cx, -0.55, cz, cutRoot);

  plan.forEach(r => {
    const g = new THREE.Group();
    cutRoot.add(g);
    const floorMat = r.kind === 'pool' ? cutM.tile
      : r.kind === 'corridor' ? cutM.corridor
      : r.kind === 'room' ? cutM.carpet
      : r.kind === 'core' ? cutM.stone
      : r.kind === 'garage' || r.kind === 'workshop' ? cutM.tile
      : r.kind === 'plant' || r.kind === 'mcc' ? cutM.tile
      : cutM.stone;
    cbox(r.w, 0.12, r.d, floorMat, r.x, 0.2, r.z, g);
    // cut walls
    const hy = CUT_WALL_H / 2 + 0.26;
    cbox(r.w, CUT_WALL_H, CUT_WALL_T, cutM.wall, r.x, hy, r.z - r.d / 2 + CUT_WALL_T / 2, g);
    const frontMat = r.kind === 'room' ? cutM.glass : cutM.wall;
    cbox(r.w, CUT_WALL_H, CUT_WALL_T, frontMat, r.x, hy, r.z + r.d / 2 - CUT_WALL_T / 2, g);
    if (r.kind === 'room') cbox(r.w, 0.26, 0.26, cutM.slab, r.x, 0.36, r.z + r.d / 2 - 0.13, g);
    cbox(CUT_WALL_T, CUT_WALL_H, r.d, cutM.wall, r.x - r.w / 2 + CUT_WALL_T / 2, hy, r.z, g);
    cbox(CUT_WALL_T, CUT_WALL_H, r.d, cutM.wall, r.x + r.w / 2 - CUT_WALL_T / 2, hy, r.z, g);
    furnish(g, r);

    const el = document.createElement('div');
    el.className = 'cutlbl' + (r.kind === 'corridor' || r.kind === 'core' ? ' dim' : '');
    el.textContent = r.label;
    cutLabels.appendChild(el);
    cutRoomEls.push({ el, pos: new THREE.Vector3(r.x, f.y0 + 1.5, r.z) });
  });

  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), new THREE.ShadowMaterial({ opacity: 0.22 }));
  catcher.rotation.x = -Math.PI / 2;
  catcher.position.set(cx, -0.9, cz);
  catcher.receiveShadow = true;
  cutRoot.add(catcher);
  cutRoot.position.y = f.y0;
  cutRoot.visible = true;
  cutRoot.userData.box = { w: pw, d: pd, cx, cz };
  cutRoot.userData.floor = f;
}

const cutState = { open: false, id: null };

function fitCutCamera(f) {
  const b = cutRoot.userData.box;
  const vFov = camera.fov * Math.PI / 180;
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
  const radius = Math.hypot(b.w / 2, b.d / 2) + 1.5;
  const portrait = camera.aspect < 0.95;
  const dist = radius / Math.sin(Math.min(vFov, hFov) / 2) * (portrait ? 1.04 : 0.88);
  const dir = new THREE.Vector3(0.66, 1.02, 0.86).normalize();
  const target = new THREE.Vector3(b.cx, f.y0 + 0.8 - (portrait ? radius * 0.34 : 0), b.cz);
  return { pos: target.clone().add(dir.multiplyScalar(dist)), target };
}

function openCutaway(id) {
  const f = FLOORS.find(x => x.id === id);
  if (!f) return;
  if (cutState.id !== id) buildCutaway(f);
  cutState.open = true; cutState.id = id;
  world.visible = false;
  labelLayer.style.display = 'none';
  cutLabels.style.display = 'block';
  document.body.classList.add('cut-mode');
  document.getElementById('btnCut').classList.add('on');
  document.getElementById('btnCut').setAttribute('aria-pressed', 'true');
  const c = fitCutCamera(f);
  flyTo([c.pos.x, c.pos.y, c.pos.z], c.target, 750);
  setHour(state.hour);
  controls.minDistance = 12;
  controls.maxDistance = 900;
  controls.maxPolarAngle = Math.PI * 0.52;
}

function closeCutaway() {
  if (!cutState.open) return;
  cutState.open = false; cutState.id = null;
  cutRoot.visible = false;
  cutLabels.style.display = 'none';
  document.body.classList.remove('cut-mode');
  document.getElementById('btnCut').classList.remove('on');
  document.getElementById('btnCut').setAttribute('aria-pressed', 'false');
  world.visible = true;
  labelLayer.style.display = state.labels ? '' : 'none';
  controls.minDistance = 34;
  controls.maxDistance = 420;
  controls.maxPolarAngle = Math.PI * 0.545;
  setHour(state.hour);
  setView('overview');
}

function updateCutLabels() {
  if (!cutState.open) return;
  const w = window.innerWidth, h = window.innerHeight;
  cutRoomEls.forEach(l => {
    proj.copy(l.pos).project(camera);
    const vis = proj.z < 1 && Math.abs(proj.x) < 1.2 && Math.abs(proj.y) < 1.2;
    if (!vis) { l.el.style.display = 'none'; return; }
    l.el.style.display = '';
    l.el.style.transform = `translate(-50%,-50%) translate(${((proj.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((-proj.y * 0.5 + 0.5) * h).toFixed(1)}px)`;
  });
}

/* ------------------------------------------------------------------ display modes */

function applyDisplay() {
  const see = state.cutaway || state.mode === 'load';
  allGlass.forEach(m => {
    m.transparent = see;
    m.opacity = state.cutaway ? 0.16 : (state.mode === 'load' ? 0.72 : 1);
    m.depthWrite = !see;
    m.needsUpdate = true;
  });
  plates.forEach(p => { p.visible = state.cutaway; });
  loadOverlays.forEach(o => { o.visible = state.mode === 'load'; });
  labelLayer.style.display = state.labels ? '' : 'none';
  document.getElementById('btnLabels').classList.toggle('on', state.labels);
  document.getElementById('btnLabels').setAttribute('aria-pressed', String(state.labels));
  const bl = document.getElementById('btnLoad');
  if (bl) { bl.classList.toggle('on', state.mode === 'load'); bl.setAttribute('aria-pressed', String(state.mode === 'load')); }
}

const btnLoadEl = document.getElementById('btnLoad');
if (btnLoadEl) btnLoadEl.onclick = () => { state.mode = state.mode === 'load' ? 'real' : 'load'; applyDisplay(); };
document.getElementById('btnLabels').onclick = () => { state.labels = !state.labels; applyDisplay(); };
document.getElementById('btnCut').onclick = () => {
  if (cutState.open) closeCutaway();
  else showFloor(state.selected || 'G');
};

/* ------------------------------------------------------------------ camera */

const VIEWS = {
  // low heroic angles: sky and horizon behind the tower, not a plan view of the ground
  overview: { pos: [88, 10, 124], target: [2, 40, 2] },
  facade: { pos: [-70, 10, 114], target: [-8, 38, 0] },
  roof: { pos: [-54, 88, 74], target: [-4, 60, 0] },
  plant: { pos: [92, 16, 36], target: [50, 6, -2] }
};

let tween = null;
function flyTo(pos, target, dur = 850) {
  if (reduceMotion) {
    tween = null;
    if (pos) camera.position.set(...pos);
    controls.target.copy(target);
    controls.update();
    return;
  }
  tween = {
    t0: performance.now(), dur,
    fromPos: camera.position.clone(),
    toPos: pos ? new THREE.Vector3(...pos) : camera.position.clone(),
    fromT: controls.target.clone(),
    toT: target.clone()
  };
}
function setView(name, instant) {
  const base = VIEWS[name];
  if (!base) return;
  // pull back on narrow screens so the whole tower + plant stay in frame
  const pull = name === 'overview' ? (camera.aspect < 0.85 ? 1.55 : camera.aspect < 1.2 ? 1.24 : 1) : 1;
  const v = pull === 1 ? base : {
    target: base.target,
    // horizontal pull-back only: scaling y too would sink the low heroic
    // camera below ground on portrait screens
    pos: [base.target[0] + (base.pos[0] - base.target[0]) * pull, base.pos[1],
          base.target[2] + (base.pos[2] - base.target[2]) * pull]
  };
  document.querySelectorAll('#views button').forEach(b => b.classList.toggle('on', b.dataset.view === name));
  if (instant) {
    camera.position.set(...v.pos);
    controls.target.set(...v.target);
    controls.update();
  } else {
    flyTo(v.pos, new THREE.Vector3(...v.target));
  }
}
/* five-stop guided tour: each stop is a camera view plus the hour that makes it
   tell the truth, and a one-line caption built only from the project figures */
const TOUR = [
  { name: 'Overview', view: 'overview', hour: 13, cap: '17 storeys · 117 rooms · 833.9 kVA maximum demand' },
  { name: 'Facade', view: 'facade', hour: 15, cap: 'Podium and tower · 20 levels' },
  { name: 'Roof & PV', view: 'roof', hour: 12, cap: '145 kWp rooftop array · 110 kW PV output' },
  { name: 'H₂ plant', view: 'plant', hour: 12, cap: 'Electrolyser 44 kW · hydrogen buffer filling' },
  { name: 'Evening', view: 'overview', hour: 19, cap: 'grid import 91 kW of a 92 kW load' }
];
captionReady = true;
const tourDots = document.getElementById('tourDots');
if (tourDots) {
  tourDots.innerHTML = TOUR.map((st, i) => `<button role="tab" aria-label="${st.name}" data-i="${i}"></button>`).join('');
  tourDots.querySelectorAll('button').forEach(b => { b.onclick = () => goTour(Number(b.dataset.i)); });
}
function goTour(i) {
  captionMode = 'tour';
  tourIdx = (i + TOUR.length) % TOUR.length;
  const st = TOUR[tourIdx];
  if (cutState.open) closeCutaway();
  setHour(st.hour);
  setView(st.view);
  if (tourDots) tourDots.querySelectorAll('button').forEach((b, k) => {
    b.classList.toggle('on', k === tourIdx);
    b.setAttribute('aria-selected', String(k === tourIdx));
  });
  updateCaption();
}
const tourPrevEl = document.getElementById('tourPrev');
const tourNextEl = document.getElementById('tourNext');
if (tourPrevEl) tourPrevEl.onclick = () => goTour(tourIdx - 1);
if (tourNextEl) tourNextEl.onclick = () => goTour(tourIdx + 1);
addEventListener('keydown', e => {
  if (e.target && /input|textarea/i.test(e.target.tagName)) return;
  if (e.key === 'ArrowRight') goTour(tourIdx + 1);
  else if (e.key === 'ArrowLeft') goTour(tourIdx - 1);
});
document.getElementById('btnReset').onclick = () => {
  inspector.hidden = true;
  state.selected = null;
  state.mode = 'real';
  state.labels = !(window.innerWidth < 760);
  applyDisplay();
  goTour(0);
  floorListEl.querySelectorAll('button').forEach(b => b.classList.remove('on'));
  if (cutState.open) closeCutaway();
  else setView('overview');
};
document.getElementById('time').addEventListener('input', e => { captionMode = 'custom'; setHour(Number(e.target.value)); });

/* ------------------------------------------------------------------ pointer */

const ray = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let down = null, hoverPending = false;

function floorAt(clientX, clientY) {
  if (cutState.open) return null;
  pointer.x = (clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(clientY / window.innerHeight) * 2 + 1;
  ray.setFromCamera(pointer, camera);
  const hit = ray.intersectObjects(pickables, false)[0];
  return hit ? hit.object.userData.floorId : null;
}

canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
canvas.addEventListener('pointerup', e => {
  if (!down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  const quick = performance.now() - down.t < 800;
  down = null;
  if (moved < 8 && quick) {
    const id = floorAt(e.clientX, e.clientY);
    if (id) showFloor(id);
  }
});
canvas.addEventListener('pointermove', e => {
  if (hoverPending) return;
  hoverPending = true;
  requestAnimationFrame(() => {
    hoverPending = false;
    const id = floorAt(e.clientX, e.clientY);
    state.hover = id;
    if (id) {
      const m = floorMeta[id];
      hoverBox.position.set(m.cx, m.y0 + m.h / 2, m.cz);
      hoverBox.scale.set(m.w, m.h, m.d);
      hoverBox.visible = true;
      canvas.style.cursor = 'pointer';
    } else {
      hoverBox.visible = false;
      canvas.style.cursor = 'grab';
    }
  });
});
canvas.addEventListener('pointerleave', () => { hoverBox.visible = false; });

/* ------------------------------------------------------------------ labels in screen space */

const proj = new THREE.Vector3();

/* leader layer: one line and one anchor dot per label, drawn from the object to the pill */
const leaderLayer = document.getElementById('leaders');
const SVGNS = 'http://www.w3.org/2000/svg';
const leaderLines = labels.map(() => {
  const ln = document.createElementNS(SVGNS, 'line');
  const dot = document.createElementNS(SVGNS, 'circle');
  dot.setAttribute('r', '2');
  leaderLayer.appendChild(ln); leaderLayer.appendChild(dot);
  return { ln, dot };
});

const rectsHit = (a, b) => !(a.x2 < b.x1 || b.x2 < a.x1 || a.y2 < b.y1 || b.y2 < a.y1);

/* the HUD panels are obstacles too: a label must not land on the floor list or the EMS card */
function hudBoxes() {
  const out = [];
  document.querySelectorAll('.hud, .dock').forEach(el => {
    if (!el.offsetParent && el.style.display === 'none') return;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return;
    out.push({ x1: r.left - 5, y1: r.top - 5, x2: r.right + 5, y2: r.bottom + 5 });
  });
  return out;
}

function updateLabels() {
  const ready = document.body.classList.contains('scene-ready');
  if (!state.labels || !ready) {
    labels.forEach(l => { l.el.style.display = 'none'; });
    leaderLines.forEach(o => { o.ln.style.display = 'none'; o.dot.style.display = 'none'; });
    return;
  }
  const w = window.innerWidth, h = window.innerHeight;
  const obstacles = hudBoxes();
  const placed = [];
  const live = [];

  labels.forEach((l, i) => {
    proj.copy(l.pos).project(camera);
    const onScreen = proj.z < 1 && proj.x > -1.15 && proj.x < 1.15 && proj.y > -1.15 && proj.y < 1.15;
    if (!onScreen) {
      l.el.style.display = 'none';
      leaderLines[i].ln.style.display = 'none';
      leaderLines[i].dot.style.display = 'none';
      return;
    }
    l.el.style.display = '';
    const ax = (proj.x * 0.5 + 0.5) * w;
    const ay = (-proj.y * 0.5 + 0.5) * h;
    const lw = l.el.offsetWidth || 120, lh = l.el.offsetHeight || 20;
    live.push({ l, i, ax, ay, lw, lh,
      opacity: THREE.MathUtils.clamp(1.35 - camera.position.distanceTo(l.pos) / 320, 0.25, 1) });
  });

  // Each label has a preferred screen offset (the plant cluster is spread by
  // design); candidates spiral out from there until nothing overlaps, and the
  // least-overlapping candidate wins if the corner is truly full.
  const CANDIDATES = [[0, 0], [0, -32], [0, 32], [-76, 0], [76, 0], [0, -64], [0, 64],
    [-116, -36], [116, -36], [-116, 36], [116, 36], [0, -98], [0, 98],
    [-158, 0], [158, 0], [-158, -64], [158, -64], [-158, 64], [158, 64]];
  const overlapArea = (a, b) => {
    const ox = Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1);
    const oy = Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1);
    return ox > 0 && oy > 0 ? ox * oy : 0;
  };
  live.forEach(it => {
    const off = it.l.def.off || [0, -30];
    const px = it.ax + off[0], py = it.ay + off[1];
    let best = null;
    for (const [dx, dy] of CANDIDATES) {
      const cx = Math.min(Math.max(px + dx, it.lw / 2 + 8), w - it.lw / 2 - 8);
      const cy = Math.min(Math.max(py + dy, it.lh / 2 + 8), h - it.lh / 2 - 8);
      const box = { x1: cx - it.lw / 2, y1: cy - it.lh / 2, x2: cx + it.lw / 2, y2: cy + it.lh / 2 };
      const clash = obstacles.concat(placed).reduce((s, o) => s + overlapArea(box, o), 0);
      if (!best || clash < best.clash) best = { cx, cy, box, clash };
      if (clash === 0) break;
    }
    const { cx, cy, box } = best;
    placed.push(box);
    it.l.el.style.transform = `translate(-50%,-50%) translate(${cx.toFixed(1)}px, ${cy.toFixed(1)}px)`;
    it.l.el.style.opacity = String(it.opacity);

    // leader line from the object to the nearest edge of the pill
    const ex = Math.min(Math.max(it.ax, box.x1), box.x2);
    const ey = Math.min(Math.max(it.ay, box.y1), box.y2);
    const { ln, dot } = leaderLines[it.i];
    if (Math.hypot(ex - it.ax, ey - it.ay) > 7) {
      ln.style.display = '';
      ln.setAttribute('x1', it.ax.toFixed(1)); ln.setAttribute('y1', it.ay.toFixed(1));
      ln.setAttribute('x2', ex.toFixed(1)); ln.setAttribute('y2', ey.toFixed(1));
      ln.style.opacity = String(it.opacity * 0.85);
      dot.style.display = '';
      dot.setAttribute('cx', it.ax.toFixed(1)); dot.setAttribute('cy', it.ay.toFixed(1));
      dot.style.opacity = String(it.opacity * 0.9);
    } else {
      ln.style.display = 'none'; dot.style.display = 'none';
    }
  });
}

/* ------------------------------------------------------------------ resize + loop */

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  // keep the whole tower in frame on tall phone screens
  camera.fov = w / h < 0.85 ? 54 : 36;
  camera.updateProjectionMatrix();
  const pr = Math.min(window.devicePixelRatio || 1, dprCap());
  renderer.setPixelRatio(pr);
  renderer.setSize(w, h, false);
  composer.setPixelRatio(pr);
  composer.setSize(w, h);
  if (cutState.open) {
    const f = FLOORS.find(x => x.id === cutState.id);
    if (f) { const c = fitCutCamera(f); tween = null; camera.position.copy(c.pos); controls.target.copy(c.target); }
  }
}
window.addEventListener('resize', resize);

let last = performance.now();
let framesRendered = 0;
let frameSamples = 0, frameTimeTotal = 0, degraded = false;
renderer.setAnimationLoop(() => {
  const now = performance.now();
  if (paused || document.hidden) { last = now; return; }
  const rawDt = (now - last) / 1000;
  const dt = Math.min(0.05, rawDt);
  last = now;
  if (!reduceMotion) {
    sharedUniforms.uTime.value += dt;
    rippleTex.offset.x = (sharedUniforms.uTime.value * 0.012) % 1;
    rippleTex.offset.y = (sharedUniforms.uTime.value * 0.007) % 1;
    clouds.forEach(c => {
      c.position.x += c.userData.speed * dt;
      if (c.position.x > 1150) c.position.x = -1150;
    });
    jet.scale.y = 1 + Math.sin(sharedUniforms.uTime.value * 2.6) * 0.07;
    jet.material.opacity = 0.46 + Math.sin(sharedUniforms.uTime.value * 3.1) * 0.08;
  }
  // one-way quality drop if frames stay slow: bloom off, DPR down, never oscillates
  if (!degraded && rawDt < 0.25) {
    frameSamples++; frameTimeTotal += rawDt;
    if (frameSamples >= 240) {
      if (frameTimeTotal / frameSamples > 0.03) {
        degraded = true;
        bloomPass.enabled = false;
        const pr = Math.min(window.devicePixelRatio || 1, 1.1);
        renderer.setPixelRatio(pr);
        composer.setPixelRatio(pr);
        resize();
      }
      frameSamples = 0; frameTimeTotal = 0;
    }
  }
  if (tween) {
    const k = Math.min(1, (performance.now() - tween.t0) / tween.dur);
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    camera.position.lerpVectors(tween.fromPos, tween.toPos, e);
    controls.target.lerpVectors(tween.fromT, tween.toT, e);
    if (k >= 1) tween = null;
  }
  controls.update();
  updateTraffic(dt);
  if (!reduceMotion) {
    flows.forEach(fl => {
      fl.mat.opacity += (fl.target - fl.mat.opacity) * Math.min(1, dt * 7);
      if (fl.tube.visible) {
        const v = (0.4 + 1.9 * fl.rate);
        fl.tex.offset.x -= dt * fl.speed * v * fl.dir;
        fl.pulseT = (fl.pulseT + dt * 0.16 * v * fl.dir + 1) % 1;
        fl.pulse.position.copy(fl.curve.getPointAt(fl.pulseT));
        fl.pulse.material.opacity = fl.mat.opacity * 0.85;
        fl.pulse.visible = true;
        if (fl.mat.opacity < 0.012) { fl.tube.visible = false; fl.pulse.visible = false; }
      } else if (fl.pulse.visible) {
        fl.pulse.visible = false;
      }
    });
  }
  updateLabels();
  updateCutLabels();
  composer.render();
  framesRendered++;
  if (framesRendered === 1) {
    // first WebGL frame is on screen: crossfade poster -> scene
    document.body.classList.add('scene-live');
    document.getElementById('loading').classList.add('done');
  }
  // labels + HUD fade in only once the intro camera move has settled, so
  // nothing floats over the poster or chases the fly-in
  if (framesRendered >= 3 && !tween && !document.body.classList.contains('scene-ready')) {
    document.body.classList.add('scene-ready');
  }
});

/* ------------------------------------------------------------------ start */

renderer.compile(scene, camera);
resize();
if (small() || innerHeight < 780) {
  document.getElementById('emsBody').style.display = 'none';
  document.getElementById('emsToggle').setAttribute('aria-expanded', 'false');
}
if (small()) state.labels = false;
document.getElementById('floorsPanel').classList.add('collapsed'); // always: expand on tap
document.getElementById('floorsToggle').setAttribute('aria-expanded', 'false');
setHour(13);
setView('overview', true);
if (!reduceMotion) {
  const ov = VIEWS.overview;
  const ovT = new THREE.Vector3(...ov.target);
  const ovP = new THREE.Vector3(...ov.pos);
  const pull = camera.aspect < 0.85 ? 1.55 : camera.aspect < 1.2 ? 1.24 : 1;
  const ovEnd = new THREE.Vector3(
    ovT.x + (ovP.x - ovT.x) * pull, ovP.y, ovT.z + (ovP.z - ovT.z) * pull);
  camera.position.set(
    ovT.x + (ovEnd.x - ovT.x) * 1.32, 6, ovT.z + (ovEnd.z - ovT.z) * 1.32);
  controls.target.copy(ovT);
  controls.update();
  flyTo([ovEnd.x, ovEnd.y, ovEnd.z], ovT.clone(), 1200);
}
applyDisplay();
controls.update();

/* ------------------------------------------------------------------ hero embed */

const heroMode = new URLSearchParams(location.search).get('hero') === '1';
if (heroMode) {
  // the twin is the landing hero: no panels, no dock, just the building turning slowly
  document.body.classList.add('hero');
  state.labels = false;
  applyDisplay();
  // no orbit controls at all in the hero: wheel and touch belong to the page
  controls.enabled = false;
  controls.enableZoom = false;
  controls.enableRotate = false;
  controls.enablePan = false;
  controls.autoRotate = !reduceMotion;
  controls.autoRotateSpeed = 0.16;
  setHour(11);
} else {
  goTour(0);
}
addEventListener('message', e => {
  const d = e.data;
  if (!d || typeof d !== 'object') return;
  if (d.sgb === 'pause') paused = true;
  else if (d.sgb === 'resume') paused = false;
});
