import * as THREE from 'three';
import { BRAND } from './flavours.js';

export const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const rnd = (a, b) => a + Math.random() * (b - a);
export const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const FONT = '"Big Shoulders Display", Impact, sans-serif';

// fruit art, shared by the printed label and the 3D pieces
export function paintFruit(g, id, x, y, r, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot);
  const disc = (cx, cy, rad, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(cx, cy, rad, 0, 7); g.fill(); };
  const ball = (cx, cy, rad, a, b, c) => { const gr = g.createRadialGradient(cx - rad * 0.35, cy - rad * 0.4, rad * 0.08, cx, cy, rad); gr.addColorStop(0, a); gr.addColorStop(0.55, b); gr.addColorStop(1, c); disc(cx, cy, rad, gr); };
  if (id === 'lime') {
    disc(0, 0, r, '#5E8F12'); disc(0, 0, r * 0.92, '#EEF7C8'); 
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * 6.283;
      const gr = g.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 0.82); gr.addColorStop(0, '#E4F59A'); gr.addColorStop(1, '#9CCB25');
      g.fillStyle = gr; g.beginPath(); g.moveTo(Math.cos(a + 0.31) * r * 0.12, Math.sin(a + 0.31) * r * 0.12); g.arc(0, 0, r * 0.82, a + 0.04, a + 0.58); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,255,230,.45)'; g.lineWidth = r * 0.012;
      for (let k = 0; k < 14; k++) { const aa = a + rnd(0.1, 0.52), d = rnd(0.25, 0.7) * r; g.beginPath(); g.moveTo(Math.cos(aa) * d, Math.sin(aa) * d); g.lineTo(Math.cos(aa) * (d + r * 0.1), Math.sin(aa) * (d + r * 0.1)); g.stroke(); }
    }
  } else if (id === 'berry') {
    ball(0, 0, r, '#9DB4F0', '#3D55A8', '#141B45');
    g.fillStyle = '#0E1233'; g.beginPath(); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, d = i % 2 ? r * 0.12 : r * 0.28; g.lineTo(Math.cos(a) * d, Math.sin(a) * d - r * 0.38); } g.fill();
  } else if (id === 'mango') {
    ball(0, 0, r, '#FFE27A', '#FF9A1F', '#B23A0A');
  } else if (id === 'grape') {
    for (const [dx, dy] of [[-0.55, -0.45], [0.5, -0.5], [0, -0.1], [-0.45, 0.35], [0.45, 0.3], [0, 0.75]]) ball(dx * r, dy * r, r * 0.45, '#C9A8FF', '#5B2E9E', '#1C0B3A');
  } else {
    g.fillStyle = '#2E7D32'; g.beginPath(); g.arc(0, -r * 0.5, r * 1.25, 0.45, 2.69); g.fill();
    g.fillStyle = '#F4F1D6'; g.beginPath(); g.arc(0, -r * 0.5, r * 1.12, 0.46, 2.68); g.fill();
    g.fillStyle = '#F2394F'; g.beginPath(); g.moveTo(0, -r * 0.5); g.arc(0, -r * 0.5, r * 1.02, 0.47, 2.67); g.fill();
    g.fillStyle = '#1B0B08'; for (const [dx, dy] of [[-0.4, 0], [0, 0.2], [0.4, 0], [-0.18, -0.2], [0.2, -0.18]]) { g.beginPath(); g.ellipse(dx * r, dy * r, r * 0.04, r * 0.08, dx, 0, 7); g.fill(); }
  }
  g.restore();
}

export function drawLabel(f) {
  const W = 2048, H = 1024;
  const [c, g] = cv(W / 2, H / 2); g.scale(0.5, 0.5);
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0C0E11'); bg.addColorStop(0.68, '#121519'); bg.addColorStop(1, f.color);
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // brushed metal grain
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(255,255,255,${rnd(0.008, 0.035)})`; g.fillRect(rnd(0, W), rnd(0, H), rnd(1, 2), rnd(30, 180)); }
  for (const x of [1024, 0, 2048]) {
    g.save(); g.translate(x, 0);
    // bolt slash
    g.fillStyle = f.color;
    g.beginPath(); [[150, 0], [330, 0], [40, 430], [190, 430], [-250, 1024], [-90, 560], [-230, 560]].forEach(([a, b]) => g.lineTo(a, b)); g.globalAlpha = 0.55; g.fill(); g.globalAlpha = 1;
    paintFruit(g, f.id, -255, 830, 112, -0.3); paintFruit(g, f.id, 265, 885, 90, 0.35); paintFruit(g, f.id, 280, 640, 46, 0.8);
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillStyle = '#F6F4EC'; g.font = `900 250px ${FONT}`; g.fillText(BRAND, 0, 330, 600);
    g.fillStyle = f.color; g.fillRect(-300, 368, 600, 10);
    g.font = `600 40px "Instrument Sans", sans-serif`; g.fillStyle = '#F6F4EC'; g.fillText('E N E R G Y   D R I N K', 0, 438, 600);
    const [a, b] = f.name.toUpperCase().split(' ');
    g.font = `900 176px ${FONT}`; g.fillStyle = '#F6F4EC'; g.fillText(a, 0, 620, 560); g.fillStyle = f.color; g.fillText(b, 0, 775, 560);
    g.fillStyle = '#F6F4EC'; g.font = `600 36px "Instrument Sans", sans-serif`; g.fillText(f.taste.toUpperCase(), 0, 850, 500);
    g.font = `500 28px "JetBrains Mono", monospace`; g.fillText('[YOUR ML]  SERVE COLD', 0, 975, 500);
    g.restore();
  }
  // back panel: facts and barcode (placeholders)
  g.fillStyle = '#F6F4EC'; g.font = '500 24px "JetBrains Mono", monospace'; g.textAlign = 'left';
  ['NUTRITION [YOUR VALUES]', 'CAFFEINE [YOUR MG]', 'INGREDIENTS [YOUR LIST]', '[YOUR WARNING]'].forEach((t, i) => g.fillText(t, 390, 460 + i * 40));
  g.fillStyle = '#F6F4EC'; g.fillRect(400, 660, 220, 130); g.fillStyle = '#0C0E11'; for (let x = 414; x < 606;) { const w = rnd(2, 8); g.fillRect(x, 672, w, 106); x += w + rnd(3, 7); }
  return c;
}

// condensation: a normal map of rounded water beads
export function dropletNormal() {
  const [c, g] = cv(512, 512);
  g.fillStyle = 'rgb(128,128,255)'; g.fillRect(0, 0, 512, 512);
  const bead = (r) => {
    const s = Math.ceil(r * 2), [d, dg] = cv(s, s), img = dg.createImageData(s, s);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const nx = (x - r) / r, ny = (y - r) / r, q = nx * nx + ny * ny, o = (y * s + x) * 4;
      if (q >= 1) continue;
      const nz = Math.sqrt(1 - q);
      img.data.set([128 + nx * 120, 128 - ny * 120, 128 + nz * 127, 255], o);
    }
    dg.putImageData(img, 0, 0); return d;
  };
  const beads = [1.5, 2.5, 4, 6, 9].map(bead);
  [[650, 0], [280, 1], [85, 2], [20, 3], [6, 4]].forEach(([n, k]) => { for (let i = 0; i < n; i++) g.drawImage(beads[k], rnd(0, 512), rnd(0, 512), beads[k].width, beads[k].height * 1.0); });
  return tex(c, false);
}

export function frostCanvas() {
  const [c, g] = cv(1024, 512);
  g.fillStyle = 'rgba(214,232,255,.62)'; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(255,255,255,${rnd(0.1, 0.8)})`; g.beginPath(); g.arc(rnd(0, 1024), rnd(0, 512), rnd(0.4, 2.2), 0, 7); g.fill(); }
  g.lineWidth = 1;
  for (let i = 0; i < 420; i++) {
    const x = rnd(0, 1024), y = rnd(0, 512), r = rnd(6, 26); g.strokeStyle = `rgba(255,255,255,${rnd(0.25, 0.7)})`;
    for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283 + x; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); const mx = x + Math.cos(a) * r * 0.55, my = y + Math.sin(a) * r * 0.55; g.moveTo(mx, my); g.lineTo(mx + Math.cos(a + 0.8) * r * 0.3, my + Math.sin(a + 0.8) * r * 0.3); g.stroke(); }
  }
  return c;
}

export function glowTexture() {
  const [c, g] = cv(64, 64);
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return tex(c);
}

export function speckle(base, dots, n = 1600, size = 3) {
  const [c, g] = cv(256, 256);
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < n; i++) { g.globalAlpha = rnd(0.1, 0.6); g.fillStyle = dots[(Math.random() * dots.length) | 0]; g.beginPath(); g.arc(rnd(0, 256), rnd(0, 256), rnd(0.5, size), 0, 7); g.fill(); }
  return tex(c);
}

// matching data maps for the label: metallic is strictly 0 (ink) or 1 (bare aluminium)
export function labelMaps() {
  const paint = (base, seam, text) => {
    const [c, g] = cv(1024, 512); g.fillStyle = base; g.fillRect(0, 0, 1024, 512);
    g.fillStyle = text; g.textAlign = 'center'; g.font = `900 125px ${FONT}`;
    for (const x of [512, 0, 1024]) { g.fillText(BRAND, x, 165, 300); g.fillRect(x - 150, 184, 300, 5); }
    g.fillStyle = seam; g.fillRect(0, 0, 1024, 9); g.fillRect(0, 503, 1024, 9);
    return c;
  };
  const metal = tex(paint('#000', '#fff', '#000'), false);
  const rough = tex(paint('rgb(120,120,120)', 'rgb(70,70,70)', 'rgb(65,65,65)'), false);
  const [ac, ag] = cv(8, 256); const gr = ag.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#777'); gr.addColorStop(0.07, '#fff'); gr.addColorStop(0.9, '#fff'); gr.addColorStop(1, '#666'); ag.fillStyle = gr; ag.fillRect(0, 0, 8, 256);
  return { metal, rough, ao: tex(ac, false) };
}
