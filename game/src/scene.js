// Moonpool scene painting: sky, lake, dock, angler, line and fish.
// Everything is drawn with canvas paths; the game ships no image files.
export const W = 1280;
export const H = 720;
export const HORIZON = 428;
export const ANGLER = { x: 218, y: 512 };

const SKY_KEYS = [
  { at: 0.0, top: '#3b4a7d', mid: '#c96f4a', low: '#f7c873', water: '#2a5d6e', deep: '#17384a', sun: '#ffd98a' },
  { at: 0.34, top: '#4a90c4', mid: '#9fd0e8', low: '#eaf6f2', water: '#2e7d8c', deep: '#1a4e63', sun: '#fff3b0' },
  { at: 0.72, top: '#3a3568', mid: '#b85c5e', low: '#f2a65a', water: '#27566e', deep: '#122c42', sun: '#ffb35c' },
  { at: 1.0, top: '#0b1230', mid: '#1d2a52', low: '#33507a', water: '#16324e', deep: '#081a2e', sun: '#e8eef7' },
];

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function mix(a, b, t) {
  const A = hexRgb(a), B = hexRgb(b);
  return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',') + ')';
}
export function palette(dayT) {
  let i = 0;
  while (i < SKY_KEYS.length - 2 && dayT > SKY_KEYS[i + 1].at) i++;
  const a = SKY_KEYS[i], b = SKY_KEYS[i + 1];
  const t = Math.min(1, Math.max(0, (dayT - a.at) / (b.at - a.at)));
  const out = {};
  for (const k of ['top', 'mid', 'low', 'water', 'deep', 'sun']) out[k] = mix(a[k], b[k], t);
  out.night = Math.min(1, Math.max(0, (dayT - 0.8) / 0.2));
  return out;
}

// Deterministic scatter so the shore never shimmers between frames.
function seeded(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

function drawSky(ctx, pal, dayT, t) {
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON);
  g.addColorStop(0, pal.top); g.addColorStop(0.62, pal.mid); g.addColorStop(1, pal.low);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, HORIZON + 2);
  if (pal.night > 0.02) {
    ctx.fillStyle = 'rgba(255,255,255,' + 0.85 * pal.night + ')';
    for (let i = 0; i < 130; i++) {
      const x = seeded(i) * W, y = seeded(i + 500) * 300;
      const tw = 0.6 + 0.4 * Math.sin(t * 2 + i);
      ctx.globalAlpha = pal.night * tw;
      ctx.fillRect(x, y, i % 9 === 0 ? 2.4 : 1.4, i % 9 === 0 ? 2.4 : 1.4);
    }
    ctx.globalAlpha = 1;
  }
  // Sun by day, moon by night, riding one arc.
  const ang = Math.PI * (0.08 + dayT * 0.84);
  const sx = W * 0.5 - Math.cos(ang) * W * 0.42;
  const sy = HORIZON - Math.sin(ang) * 330;
  const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 150);
  glow.addColorStop(0, pal.sun); glow.addColorStop(0.25, 'rgba(255,220,150,0.35)');
  glow.addColorStop(1, 'rgba(255,220,150,0)');
  ctx.fillStyle = glow; ctx.fillRect(sx - 160, sy - 160, 320, 320);
  ctx.beginPath(); ctx.arc(sx, sy, dayT > 0.86 ? 30 : 38, 0, Math.PI * 2);
  ctx.fillStyle = pal.sun; ctx.fill();
  if (dayT > 0.86) {
    ctx.beginPath(); ctx.arc(sx + 13, sy - 8, 26, 0, Math.PI * 2);
    ctx.fillStyle = pal.top; ctx.globalAlpha = 0.55; ctx.fill(); ctx.globalAlpha = 1;
  }
  // Slow clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.13)';
  for (let i = 0; i < 6; i++) {
    const cx = ((seeded(i + 90) * W + t * (4 + i)) % (W + 260)) - 130;
    const cy = 52 + seeded(i + 140) * 150;
    for (let p = 0; p < 4; p++) {
      ctx.beginPath();
      ctx.ellipse(cx + p * 42 - 60, cy + Math.sin(p * 2.1) * 7, 52 - p * 7, 15, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return { sx, sy };
}

function pine(ctx, x, y, s, colour) {
  ctx.fillStyle = colour;
  ctx.fillRect(x - 2 * s, y - 14 * s, 4 * s, 14 * s);
  for (let i = 0; i < 3; i++) {
    const wdt = (26 - i * 6) * s, top = y - (58 - i * 16) * s;
    ctx.beginPath();
    ctx.moveTo(x - wdt / 2, top + 30 * s); ctx.lineTo(x, top); ctx.lineTo(x + wdt / 2, top + 30 * s);
    ctx.closePath(); ctx.fill();
  }
}

function drawShore(ctx, pal, dayT) {
  const far = mix('#5a6b8c', '#141f3d', Math.max(pal.night, dayT > 0.6 ? 0.35 : 0));
  ctx.fillStyle = far;
  ctx.beginPath(); ctx.moveTo(0, HORIZON);
  const peaks = [0, 150, 300, 470, 640, 820, 990, 1140, 1280];
  const heights = [300, 205, 285, 180, 265, 195, 290, 225, 310];
  peaks.forEach((x, i) => ctx.lineTo(x, heights[i]));
  ctx.lineTo(W, HORIZON); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  [[470, 180], [820, 195]].forEach(([x, y]) => {
    ctx.beginPath(); ctx.moveTo(x - 26, y + 30); ctx.lineTo(x, y); ctx.lineTo(x + 26, y + 30);
    ctx.lineTo(x + 9, y + 22); ctx.lineTo(x, y + 32); ctx.lineTo(x - 10, y + 21);
    ctx.closePath(); ctx.fill();
  });
  const shore = mix('#2c4a3e', '#0d1c26', pal.night * 0.8);
  ctx.fillStyle = shore;
  ctx.beginPath(); ctx.moveTo(0, HORIZON);
  for (let x = 0; x <= W; x += 64) ctx.lineTo(x, HORIZON - 26 - seeded(x) * 22);
  ctx.lineTo(W, HORIZON); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 46; i++) {
    const x = seeded(i + 700) * W;
    pine(ctx, x, HORIZON - 18 - seeded(i + 760) * 16, 0.55 + seeded(i + 820) * 0.8, shore);
  }
}

function drawWater(ctx, pal, sun, t, spot) {
  const g = ctx.createLinearGradient(0, HORIZON, 0, H);
  g.addColorStop(0, pal.water); g.addColorStop(1, pal.deep);
  ctx.fillStyle = g; ctx.fillRect(0, HORIZON, W, H - HORIZON);
  // Sun glitter path.
  for (let i = 0; i < 90; i++) {
    const y = HORIZON + 8 + seeded(i + 1100) * (H - HORIZON - 30);
    const spread = 26 + (y - HORIZON) * 0.55;
    const x = sun.sx + (seeded(i + 1200) - 0.5) * spread * 2 + Math.sin(t * 1.7 + i) * 6;
    ctx.strokeStyle = 'rgba(255,224,150,' + (0.10 + seeded(i + 1300) * 0.30) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - 12 - seeded(i) * 22, y); ctx.lineTo(x + 12 + seeded(i + 3) * 22, y); ctx.stroke();
  }
  // Drifting wave strokes.
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 70; i++) {
    const y = HORIZON + 14 + seeded(i + 1500) * (H - HORIZON - 40);
    const x = ((seeded(i + 1600) * W + t * (7 + seeded(i) * 9)) % (W + 80)) - 40;
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.05 + seeded(i + 1700) * 0.10) + ')';
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 16, y - 3, x + 34, y); ctx.stroke();
  }
  if (spot === 0) drawReeds(ctx, t);
  if (spot === 1) drawRocks(ctx, t);
  if (spot === 2) drawLanterns(ctx, pal, t);
}

function drawReeds(ctx, t) {
  for (let clump = 0; clump < 5; clump++) {
    const baseX = 430 + clump * 185 + seeded(clump + 31) * 60;
    for (let i = 0; i < 9; i++) {
      const x = baseX + (seeded(clump * 20 + i) - 0.5) * 54;
      const h = 78 + seeded(clump * 30 + i) * 66;
      const sway = Math.sin(t * 1.3 + i + clump) * 6;
      ctx.strokeStyle = i % 3 ? '#3f7a4a' : '#5d9a55';
      ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(x, 668);
      ctx.quadraticCurveTo(x + sway * 0.4, 668 - h * 0.6, x + sway, 668 - h); ctx.stroke();
      if (i % 4 === 0) {
        ctx.fillStyle = '#7a4a26';
        ctx.beginPath(); ctx.ellipse(x + sway, 668 - h - 8, 4.5, 13, sway * 0.02, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

function drawRocks(ctx, t) {
  [[560, 640, 90], [760, 676, 130], [1010, 648, 105], [1180, 690, 90]].forEach(([x, y, s], i) => {
    ctx.fillStyle = i % 2 ? '#4c5a68' : '#5d6d7a';
    ctx.beginPath();
    ctx.moveTo(x - s, y); ctx.lineTo(x - s * 0.55, y - s * 0.52); ctx.lineTo(x + s * 0.1, y - s * 0.72);
    ctx.lineTo(x + s * 0.72, y - s * 0.4); ctx.lineTo(x + s, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.moveTo(x - s * 0.55, y - s * 0.52); ctx.lineTo(x + s * 0.1, y - s * 0.72);
    ctx.lineTo(x + s * 0.3, y - s * 0.34); ctx.lineTo(x - s * 0.2, y - s * 0.3); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.25 + 0.15 * Math.sin(t * 2 + i)) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x, y + 4, s * 1.08, 9, 0, 0, Math.PI); ctx.stroke();
  });
}

function drawLanterns(ctx, pal, t) {
  [[520, 560], [900, 600], [1140, 548]].forEach(([x, y], i) => {
    const bob = Math.sin(t * 1.6 + i * 2) * 4;
    const glow = ctx.createRadialGradient(x, y + bob, 2, x, y + bob, 95);
    glow.addColorStop(0, 'rgba(255,190,90,' + (0.5 + pal.night * 0.4) + ')');
    glow.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = glow; ctx.fillRect(x - 100, y + bob - 100, 200, 200);
    ctx.fillStyle = '#3a2c1c'; ctx.fillRect(x - 26, y + bob + 14, 52, 7);
    ctx.fillStyle = '#ffca6a';
    ctx.beginPath(); ctx.ellipse(x, y + bob, 15, 19, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a5a24'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x, y + bob, 15, 19, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 15, y + bob); ctx.lineTo(x + 15, y + bob); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,202,106,0.35)';
    ctx.beginPath(); ctx.ellipse(x, y + bob + 30, 44 + Math.sin(t * 2 + i) * 5, 7, 0, 0, Math.PI * 2); ctx.stroke();
  });
}

export function drawFish(ctx, x, y, len, dir, species, t, alpha = 1, detail = true) {
  const hgt = len * (species.id === 'eel' ? 0.16 : species.id === 'sunfish' ? 0.52 : 0.34);
  const wag = Math.sin(t * 9 + x * 0.02) * len * 0.07;
  ctx.save();
  ctx.translate(x, y); ctx.scale(dir, 1); ctx.globalAlpha = alpha;
  // Tail.
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.42, 0);
  ctx.lineTo(-len * 0.66, -hgt * 0.75 + wag);
  ctx.lineTo(-len * 0.58, wag * 0.6);
  ctx.lineTo(-len * 0.66, hgt * 0.75 + wag);
  ctx.closePath(); ctx.fill();
  // Body.
  const g = ctx.createLinearGradient(0, -hgt / 2, 0, hgt / 2);
  g.addColorStop(0, species.body); g.addColorStop(0.62, species.body); g.addColorStop(1, species.belly);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(len * 0.5, 0);
  ctx.quadraticCurveTo(len * 0.18, -hgt * 0.62, -len * 0.22, -hgt * 0.4);
  ctx.quadraticCurveTo(-len * 0.48, -hgt * 0.16, -len * 0.46, 0);
  ctx.quadraticCurveTo(-len * 0.48, hgt * 0.16, -len * 0.22, hgt * 0.4);
  ctx.quadraticCurveTo(len * 0.18, hgt * 0.62, len * 0.5, 0);
  ctx.fill();
  // Dorsal fin.
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.18, -hgt * 0.42);
  ctx.quadraticCurveTo(len * 0.02, -hgt * 0.85, len * 0.2, -hgt * 0.44);
  ctx.quadraticCurveTo(0, -hgt * 0.3, -len * 0.18, -hgt * 0.42);
  ctx.fill();
  if (detail) {
    // Markings by species character.
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(len * 0.5, 0);
    ctx.quadraticCurveTo(len * 0.18, -hgt * 0.62, -len * 0.22, -hgt * 0.4);
    ctx.quadraticCurveTo(-len * 0.48, 0, -len * 0.22, hgt * 0.4);
    ctx.quadraticCurveTo(len * 0.18, hgt * 0.62, len * 0.5, 0);
    ctx.clip();
    ctx.fillStyle = species.stripe; ctx.strokeStyle = species.stripe;
    if (['perch', 'pike', 'sunfish'].includes(species.id)) {
      ctx.globalAlpha = alpha * 0.55;
      for (let i = 0; i < 5; i++) ctx.fillRect(-len * 0.34 + i * len * 0.16, -hgt / 2, len * 0.055, hgt);
    } else if (species.id === 'trout' || species.id === 'tench') {
      ctx.globalAlpha = alpha * 0.8;
      for (let i = 0; i < 22; i++) {
        ctx.beginPath();
        ctx.arc(-len * 0.4 + seeded(i + len) * len * 0.8, (seeded(i + 40) - 0.5) * hgt * 0.8, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      if (species.id === 'trout') { ctx.globalAlpha = alpha * 0.65; ctx.fillRect(-len * 0.46, -3, len * 0.95, 6); }
    } else if (species.id === 'koi') {
      ctx.globalAlpha = alpha * 0.9;
      [[0.22, -0.12, 0.17], [-0.08, 0.14, 0.13], [-0.32, -0.08, 0.1]].forEach(([px, py, pr]) => {
        ctx.beginPath(); ctx.ellipse(len * px, hgt * py, len * pr, hgt * pr * 1.5, 0.4, 0, Math.PI * 2); ctx.fill();
      });
    } else if (species.id === 'sturgeon') {
      ctx.globalAlpha = alpha * 0.95;
      for (let i = 0; i < 7; i++) {
        ctx.beginPath();
        ctx.moveTo(-len * 0.4 + i * len * 0.13, -hgt * 0.34);
        ctx.lineTo(-len * 0.35 + i * len * 0.13, -hgt * 0.12);
        ctx.lineTo(-len * 0.45 + i * len * 0.13, -hgt * 0.12);
        ctx.closePath(); ctx.fill();
      }
    } else if (species.id === 'eel') {
      ctx.globalAlpha = alpha * 0.7; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-len * 0.46, 0); ctx.lineTo(len * 0.46, 0); ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = alpha;
    // Pectoral fin, gill, eye, mouth.
    ctx.fillStyle = species.fin;
    ctx.beginPath();
    ctx.moveTo(len * 0.16, hgt * 0.16);
    ctx.quadraticCurveTo(len * 0.02, hgt * 0.55, -len * 0.1, hgt * 0.42);
    ctx.quadraticCurveTo(len * 0.04, hgt * 0.2, len * 0.16, hgt * 0.16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(len * 0.24, 0, hgt * 0.34, -1.1, 1.1); ctx.stroke();
    ctx.fillStyle = '#14202b';
    ctx.beginPath(); ctx.arc(len * 0.36, -hgt * 0.13, Math.max(2.4, len * 0.028), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(len * 0.37, -hgt * 0.16, Math.max(1, len * 0.01), 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(20,32,43,0.55)';
    ctx.beginPath(); ctx.arc(len * 0.47, hgt * 0.06, len * 0.045, 0.4, 2.2); ctx.stroke();
    if (species.id === 'catfish') {
      ctx.strokeStyle = species.belly; ctx.lineWidth = 2.4;
      [-1, 1].forEach((s) => {
        ctx.beginPath(); ctx.moveTo(len * 0.46, hgt * 0.1 * s);
        ctx.quadraticCurveTo(len * 0.72, hgt * 0.34 * s, len * 0.86, hgt * 0.18 * s + wag * 0.3);
        ctx.stroke();
      });
    }
  }
  ctx.restore();
}

function drawDockAndAngler(ctx, view, t) {
  // Dock planks reaching from the left bank.
  ctx.fillStyle = '#5d4230';
  ctx.fillRect(0, 540, 330, 16);
  ctx.fillStyle = '#6f5040';
  for (let x = 4; x < 330; x += 42) ctx.fillRect(x, 540, 36, 6);
  ctx.fillStyle = '#46301f';
  [36, 150, 292].forEach((x) => ctx.fillRect(x, 552, 15, 92));
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 2;
  [43, 157, 299].forEach((x, i) => {
    ctx.beginPath(); ctx.ellipse(x, 646, 26 + Math.sin(t * 2 + i) * 4, 6, 0, 0, Math.PI * 2); ctx.stroke();
  });
  // Basket and lantern on the dock.
  ctx.fillStyle = '#a9763f';
  ctx.beginPath(); ctx.moveTo(92, 540); ctx.lineTo(102, 506); ctx.lineTo(146, 506); ctx.lineTo(156, 540); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#7c5527'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(124, 508, 24, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = '#c8d6dd';
  ctx.beginPath(); ctx.ellipse(124, 504, 20, 7, -0.4, 0, Math.PI * 2); ctx.fill();
  const lg = ctx.createRadialGradient(306, 512, 2, 306, 512, 62);
  lg.addColorStop(0, 'rgba(255,196,96,0.75)'); lg.addColorStop(1, 'rgba(255,196,96,0)');
  ctx.fillStyle = lg; ctx.fillRect(240, 446, 132, 132);
  ctx.fillStyle = '#2c2118'; ctx.fillRect(296, 494, 20, 30);
  ctx.fillStyle = '#ffca6a'; ctx.fillRect(300, 499, 12, 19);

  const a = ANGLER;
  const lean = view.lean || 0;
  const hip = { x: a.x, y: a.y + 28 };
  const shoulder = { x: a.x + 14 + lean * 16, y: a.y - 34 };
  // Legs and boots.
  ctx.strokeStyle = '#33415e'; ctx.lineWidth = 15; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(hip.x, hip.y); ctx.lineTo(a.x - 12, a.y + 27); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(hip.x, hip.y); ctx.lineTo(a.x + 26, a.y + 27); ctx.stroke();
  ctx.fillStyle = '#2c2118';
  ctx.fillRect(a.x - 26, a.y + 24, 30, 9); ctx.fillRect(a.x + 16, a.y + 24, 32, 9);
  // Coat.
  ctx.fillStyle = '#b85c38';
  ctx.beginPath();
  ctx.moveTo(hip.x - 22, hip.y + 12);
  ctx.quadraticCurveTo(shoulder.x - 20, shoulder.y + 6, shoulder.x - 8, shoulder.y - 8);
  ctx.lineTo(shoulder.x + 20, shoulder.y - 4);
  ctx.quadraticCurveTo(hip.x + 26, hip.y - 6, hip.x + 20, hip.y + 14);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8c87a'; ctx.fillRect(shoulder.x - 4, shoulder.y - 6, 9, 58);
  // Head, hat, scarf.
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath(); ctx.arc(shoulder.x + 8, shoulder.y - 26, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3f5a46';
  ctx.beginPath(); ctx.ellipse(shoulder.x + 8, shoulder.y - 38, 30, 8, -0.08, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(shoulder.x + 6, shoulder.y - 46, 17, 12, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#ffd76a'; ctx.fillRect(shoulder.x - 12, shoulder.y - 16, 34, 9);
  // Arms to the rod grip.
  const grip = { x: shoulder.x + 44, y: shoulder.y + 16 };
  ctx.strokeStyle = '#a34e2e'; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(shoulder.x + 8, shoulder.y + 4); ctx.lineTo(grip.x, grip.y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(shoulder.x + 2, shoulder.y + 14); ctx.lineTo(grip.x - 22, grip.y + 18); ctx.stroke();
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath(); ctx.arc(grip.x, grip.y, 8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(grip.x - 22, grip.y + 18, 8, 0, Math.PI * 2); ctx.fill();
  return { grip, shoulder };
}

function rodTip(view, grip) {
  const bend = view.rodBend || 0;
  const lift = view.rodLift || 0;
  return {
    x: grip.x + 238 - bend * 58,
    y: grip.y - 148 - lift * 46 + bend * 66,
    ctrlX: grip.x + 128,
    ctrlY: grip.y - 104 - lift * 30 + bend * 18,
  };
}

function drawRodAndLine(ctx, view, grip, t) {
  const tip = rodTip(view, grip);
  ctx.strokeStyle = '#4a3421'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(grip.x - 34, grip.y + 26); ctx.lineTo(grip.x + 16, grip.y - 8); ctx.stroke();
  ctx.strokeStyle = '#7a5a36'; ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(grip.x, grip.y);
  ctx.quadraticCurveTo(tip.ctrlX, tip.ctrlY, tip.x, tip.y); ctx.stroke();
  ctx.strokeStyle = '#a87f4e'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(grip.x + 60, grip.y - 52);
  ctx.quadraticCurveTo(tip.ctrlX + 24, tip.ctrlY - 8, tip.x, tip.y); ctx.stroke();
  // Reel.
  ctx.fillStyle = '#c9a24b';
  ctx.beginPath(); ctx.arc(grip.x + 6, grip.y + 20, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5d4a20';
  ctx.beginPath(); ctx.arc(grip.x + 6, grip.y + 20, 6, 0, Math.PI * 2); ctx.fill();
  const spin = view.reeling ? t * 14 : 0.7;
  ctx.strokeStyle = '#5d4a20'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(grip.x + 6, grip.y + 20);
  ctx.lineTo(grip.x + 6 + Math.cos(spin) * 17, grip.y + 20 + Math.sin(spin) * 17); ctx.stroke();

  if (view.lineTo) {
    const p = view.lineTo;
    const sag = view.lineSag ?? 46;
    ctx.strokeStyle = view.tension > 0.82 ? 'rgba(255,120,90,0.95)' : 'rgba(240,248,255,0.88)';
    ctx.lineWidth = view.tension > 0.82 ? 2.4 : 1.7;
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + p.x) / 2, Math.max(tip.y, p.y) + sag, p.x, p.y);
    ctx.stroke();
  }
  return tip;
}

function drawBobber(ctx, view, t) {
  if (!view.bobber) return;
  const b = view.bobber;
  const dip = view.bobberDip || 0;
  const y = b.y + Math.sin(t * 2.4) * 2.4 + dip * 17;
  ctx.save(); ctx.translate(b.x, y); ctx.rotate(Math.sin(t * 2) * 0.16 + dip * 0.5);
  ctx.fillStyle = '#f4ecd9';
  ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e4572e';
  ctx.beginPath(); ctx.arc(0, -2, 10, Math.PI, 0); ctx.fill();
  ctx.fillRect(-2, -24, 4, 16);
  ctx.beginPath(); ctx.arc(0, -26, 5, 0, Math.PI * 2); ctx.fillStyle = '#ffd76a'; ctx.fill();
  ctx.restore();
  if (view.biteFlash > 0) {
    ctx.strokeStyle = 'rgba(255,215,106,' + view.biteFlash + ')';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(b.x, b.y + 6, 34 + (1 - view.biteFlash) * 46, 12 + (1 - view.biteFlash) * 14, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffd76a';
    ctx.font = '900 54px Avenir Next, Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', b.x, b.y - 44 - (1 - view.biteFlash) * 12);
  }
}

function drawGauges(ctx, view) {
  if (view.charge !== null && view.charge !== undefined) {
    const x = ANGLER.x + 86, y = ANGLER.y - 150;
    ctx.fillStyle = 'rgba(10,16,34,0.66)';
    ctx.beginPath(); ctx.roundRect(x, y, 230, 24, 12); ctx.fill();
    const g = ctx.createLinearGradient(x, 0, x + 230, 0);
    g.addColorStop(0, '#7fd08c'); g.addColorStop(0.7, '#ffd76a'); g.addColorStop(1, '#e4572e');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.roundRect(x + 3, y + 3, 224 * view.charge, 18, 9); ctx.fill();
    ctx.fillStyle = '#fff3d0'; ctx.font = '700 14px Avenir Next, Segoe UI, sans-serif';
    ctx.textAlign = 'left'; ctx.fillText('CAST POWER', x + 4, y - 8);
    if (view.aim) {
      ctx.strokeStyle = 'rgba(255,243,208,0.75)'; ctx.lineWidth = 2; ctx.setLineDash([5, 7]);
      ctx.beginPath(); ctx.arc(view.aim.x, view.aim.y, 17 + Math.sin(view.t * 5) * 3, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  if (view.fight) {
    const f = view.fight;
    const x = W - 92, y = 150, h = 330;
    ctx.fillStyle = 'rgba(10,16,34,0.68)';
    ctx.beginPath(); ctx.roundRect(x - 16, y - 44, 76, h + 96, 18); ctx.fill();
    ctx.fillStyle = '#fff3d0'; ctx.font = '800 14px Avenir Next, Segoe UI, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('TENSION', x + 22, y - 20);
    const grad = ctx.createLinearGradient(0, y + h, 0, y);
    grad.addColorStop(0, '#57b8d6'); grad.addColorStop(0.45, '#7fd08c');
    grad.addColorStop(0.78, '#ffd76a'); grad.addColorStop(1, '#e4572e');
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.roundRect(x, y, 30, h, 15); ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.roundRect(x, y, 30, h, 15); ctx.clip();
    ctx.fillStyle = grad;
    ctx.fillRect(x, y + h * (1 - f.tension), 30, h * f.tension);
    ctx.restore();
    // Safe band marker: the red line gear buys you.
    const redY = y + h * (1 - f.redAt);
    ctx.strokeStyle = '#ff8a70'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x - 7, redY); ctx.lineTo(x + 37, redY); ctx.stroke();
    ctx.fillStyle = f.surging ? '#ff8a70' : '#a9e6b0';
    ctx.font = '800 15px Avenir Next, Segoe UI, sans-serif';
    ctx.fillText(f.surging ? 'IT RUNS!' : 'REEL!', x + 22, y + h + 30);
    // Distance-to-dock bar.
    const bx = 430, bw = 420;
    ctx.fillStyle = 'rgba(10,16,34,0.62)';
    ctx.beginPath(); ctx.roundRect(bx - 14, 92, bw + 28, 52, 16); ctx.fill();
    ctx.fillStyle = '#fff3d0'; ctx.textAlign = 'left'; ctx.font = '700 14px Avenir Next, Segoe UI, sans-serif';
    ctx.fillText('🐟 ' + f.label + '  ·  ' + Math.max(0, f.distance).toFixed(1) + ' m from the dock', bx, 114);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.roundRect(bx, 124, bw, 11, 6); ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath(); ctx.roundRect(bx, 124, bw * Math.min(1, Math.max(0, 1 - f.distance / f.startDistance)), 11, 6); ctx.fill();
  }
}

export function drawScene(ctx, view) {
  const t = view.t;
  const pal = palette(view.dayT);
  const sun = drawSky(ctx, pal, view.dayT, t);
  drawShore(ctx, pal, view.dayT);
  drawWater(ctx, pal, sun, t, view.spot);
  // Ambient fish shadows cruising under the surface.
  for (const s of view.shadows) {
    drawFish(ctx, s.x, s.y, s.len, s.dir, s.species, t + s.phase, 0.27, false);
  }
  // Ripples.
  for (const r of view.ripples) {
    ctx.strokeStyle = 'rgba(255,255,255,' + Math.max(0, 0.5 * (1 - r.age / r.life)) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, 8 + r.age * 52, 3 + r.age * 15, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // The hooked fish, thrashing at the surface.
  if (view.hooked) {
    const hf = view.hooked;
    drawFish(ctx, hf.x, hf.y, hf.len, hf.dir, hf.species, t * 1.7, 1, true);
  }
  const { grip } = drawDockAndAngler(ctx, view, t);
  drawRodAndLine(ctx, view, grip, t);
  drawBobber(ctx, view, t);
  // Splash particles.
  for (const p of view.particles) {
    ctx.fillStyle = 'rgba(230,246,255,' + Math.max(0, 1 - p.age / p.life) + ')';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  // Fireflies after dark.
  if (pal.night > 0.1) {
    for (let i = 0; i < 26; i++) {
      const x = 360 + seeded(i + 2100) * 860 + Math.sin(t * 0.9 + i * 2.4) * 26;
      const y = 430 + seeded(i + 2200) * 210 + Math.cos(t * 1.2 + i) * 14;
      ctx.fillStyle = 'rgba(255,230,140,' + (pal.night * (0.35 + 0.45 * Math.abs(Math.sin(t * 2 + i)))) + ')';
      ctx.beginPath(); ctx.arc(x, y, 2.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  drawGauges(ctx, view);
  // Vignette to seat the interface.
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(4,8,20,0.34)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}
