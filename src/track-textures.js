// Procedural CanvasTextures for the track (Agent 1 — World). No external assets.
import * as THREE from 'three';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function finish(c, { repeat = true, anisotropy = 8, srgb = true } = {}) {
  const tex = new THREE.CanvasTexture(c);
  if (repeat) { tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; }
  tex.anisotropy = anisotropy;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function speckle(ctx, w, h, count, colors, rand, minS = 1, maxS = 2.5) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[(rand() * colors.length) | 0];
    const s = minS + rand() * (maxS - minS);
    ctx.fillRect(rand() * w, rand() * h, s, s);
  }
}

// Asphalt: u across road (0 = left edge, 1 = right edge), v along the road.
export function makeAsphaltTexture() {
  const W = 512, H = 512;
  const [c, ctx] = canvas(W, H);
  const rand = rng(11);
  ctx.fillStyle = '#5b5d70';
  ctx.fillRect(0, 0, W, H);
  // Low contrast patches and fine aggregate keep the painted lines easy to read.
  for (let i = 0; i < 42; i++) {
    const x = rand() * W, y = rand() * H, r = 20 + rand() * 60;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const dark = rand() < 0.5;
    g.addColorStop(0, dark ? 'rgba(35,44,56,0.065)' : 'rgba(118,128,145,0.06)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  speckle(ctx, W, H, 13500, ['#4f565f', '#5c646b', '#646d74', '#48515a'], rand, 0.7, 1.6);
  // subtle tire-wear darker lanes along the racing grooves
  for (const cx of [0.3, 0.7]) {
    const g = ctx.createLinearGradient(W * (cx - 0.12), 0, W * (cx + 0.12), 0);
    g.addColorStop(0, 'rgba(30,30,36,0)');
    g.addColorStop(0.5, 'rgba(30,30,36,0.16)');
    g.addColorStop(1, 'rgba(30,30,36,0)');
    ctx.fillStyle = g;
    ctx.fillRect(W * (cx - 0.12), 0, W * 0.24, H);
  }
  // Dust and aggregate build up at the shoulders. Bake it into the road tile.
  const shoulders = ctx.createLinearGradient(0, 0, W, 0);
  for (const [position, alpha] of [[0, 0.48], [0.045, 0.22], [0.14, 0], [0.86, 0], [0.955, 0.22], [1, 0.48]]) {
    shoulders.addColorStop(position, `rgba(143,129,105,${alpha})`);
  }
  ctx.fillStyle = shoulders;
  ctx.fillRect(0, 0, W, H);

  // Keep the painted lanes bright, with small irregularities near their edges.
  for (const start of [0.035, 1 - 0.057]) {
    const x = W * start, width = W * 0.022;
    ctx.fillStyle = '#eeeee9';
    ctx.fillRect(x, 0, width, H);
    ctx.fillStyle = 'rgba(89,91,85,0.55)';
    for (let i = 0; i < 78; i++) {
      const chip = 0.4 + rand() * 1.4;
      ctx.fillRect(rand() < 0.5 ? x : x + width - chip, rand() * H, chip, 0.7 + rand() * 2.3);
    }
  }
  // dashed centre line (yellow)
  ctx.fillStyle = '#ffe699';
  for (let y = 0; y < H; y += 256) ctx.fillRect(W * 0.5 - 5, y + 40, 10, 150);
  // faint lane dashes (white)
  ctx.fillStyle = 'rgba(245,245,240,0.55)';
  for (const lx of [0.27, 0.73]) for (let y = 0; y < H; y += 256) ctx.fillRect(W * lx - 3, y + 170, 6, 70);
  return finish(c, { anisotropy: 16 });
}

// Red/white rumble strip: u across (0..1), v along (one red + one white block per repeat)
export function makeCurbTexture() {
  const [c, ctx] = canvas(64, 128);
  const rand = rng(42);
  ctx.fillStyle = '#f04458'; ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#fff8f4'; ctx.fillRect(0, 64, 64, 64);
  // bevel shading
  const g = ctx.createLinearGradient(0, 0, 64, 0);
  g.addColorStop(0, 'rgba(0,0,0,0.25)');
  g.addColorStop(0.2, 'rgba(0,0,0,0)');
  g.addColorStop(0.8, 'rgba(255,255,255,0.1)');
  g.addColorStop(1, 'rgba(0,0,0,0.2)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 128);
  speckle(ctx, 64, 128, 235, ['#9b816026', '#39343529', '#fff0ca63'], rand, 0.8, 1.7);
  // Shallow casting joints and exposed concrete where tyres brush the edges.
  ctx.fillStyle = 'rgba(76,62,55,0.17)';
  ctx.fillRect(0, 0, 64, 1); ctx.fillRect(0, 64, 64, 1);
  ctx.fillStyle = 'rgba(232,211,179,0.42)';
  for (let i = 0; i < 28; i++) {
    const x = rand() < 0.5 ? 0 : 62;
    ctx.fillRect(x, rand() * 128, 1 + rand() * 2, 1 + rand() * 4);
  }
  return finish(c);
}

// Offroad band grass: tileable noisy grass with mowing stripes along v.
export function makeGrassTexture() {
  const W = 256, H = 256;
  const [c, ctx] = canvas(W, H);
  const rand = rng(23);
  ctx.fillStyle = '#789d52'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(0, 0, W, H / 2);
  speckle(ctx, W, H, 5500, ['#6b914c', '#82a457', '#90aa65', '#67884a'], rand, 1, 2.2);
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = ['#ffe66b', '#ffffff', '#ff8fb1'][(rand() * 3) | 0];
    ctx.fillRect(rand() * W, rand() * H, 2, 2);
  }
  return finish(c);
}

export function makeSandTexture() {
  const W = 256, H = 256;
  const [c, ctx] = canvas(W, H);
  const rand = rng(31);
  ctx.fillStyle = '#e9cf92'; ctx.fillRect(0, 0, W, H);
  speckle(ctx, W, H, 6000, ['#dcc080', '#f3dca6', '#d2b574', '#efd79c'], rand, 1, 2.5);
  return finish(c);
}

export function makeConcreteTexture() {
  const W = 256, H = 256;
  const [c, ctx] = canvas(W, H);
  const rand = rng(41);
  ctx.fillStyle = '#b9bcc2'; ctx.fillRect(0, 0, W, H);
  speckle(ctx, W, H, 4000, ['#a8abb2', '#c7cad0', '#9fa3aa'], rand, 1, 2);
  ctx.strokeStyle = 'rgba(80,80,90,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, 1); ctx.lineTo(W, 1); ctx.stroke();
  return finish(c);
}

// The four course palettes share the same texel budget as the old 1024 × 128 strip.
export const BARRIER_ROWS = 4;
export function makeBarrierTexture() {
  const W = 512, H = 64;
  const [c, ctx] = canvas(W, H * BARRIER_ROWS);
  const themes = [
    { trim: '#f04460', face: '#fff3ec', dark: '#903b54', name: 'PALM COVE' },
    { trim: '#ff9e3e', face: '#fff7da', dark: '#975240', name: 'SUNRIDGE' },
    { trim: '#0cbcd0', face: '#edffff', dark: '#225583', name: 'LAGOON' },
    { trim: '#1cac98', face: '#f4ffe6', dark: '#225d63', name: 'PINE LOOP' },
  ];
  themes.forEach((theme, row) => {
    const y = row * H;
    // The lower half of the wall face is buried. Keep the artwork above the grade line.
    ctx.fillStyle = theme.trim; ctx.fillRect(0, y, W, H);
    ctx.fillStyle = theme.face; ctx.fillRect(0, y + 9, W, 24);
    ctx.fillStyle = theme.dark; ctx.fillRect(0, y + 32, W, H - 32);
    const face = ctx.createLinearGradient(0, y + 9, 0, y + 33);
    face.addColorStop(0, 'rgba(255,246,222,0.20)');
    face.addColorStop(0.65, 'rgba(255,246,222,0)');
    face.addColorStop(1, 'rgba(72,51,39,0.21)');
    ctx.fillStyle = face; ctx.fillRect(0, y + 9, W, 24);
    for (const x of [0, 128, 384]) {
      ctx.fillStyle = 'rgba(28,28,28,0.20)'; ctx.fillRect(x, y + 5, 3, 28);
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x + 3, y + 5, 2, 28);
      ctx.fillStyle = 'rgba(57,46,42,0.33)';
      ctx.fillRect(x + 9, y + 12, 2, 2); ctx.fillRect(x + 9, y + 28, 2, 2);
    }
    ctx.fillStyle = theme.trim;
    for (const x of [23, 57, 91, 407, 441, 475]) {
      ctx.beginPath(); ctx.moveTo(x + 10, y + 11); ctx.lineTo(x + 24, y + 11);
      ctx.lineTo(x + 14, y + 30); ctx.lineTo(x, y + 30); ctx.fill();
    }
    ctx.fillStyle = theme.dark;
    ctx.font = 'bold 21px "Lilita One", "Microsoft YaHei", "PingFang SC", "Arial Black", Impact, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(theme.name, W / 2, y + 22, 224);
  });
  const texture = finish(c);
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

// Bridge parapet: blue & white chevron bands. u along, v up
export function makeRailTexture() {
  const W = 256, H = 64;
  const [c, ctx] = canvas(W, H);
  ctx.fillStyle = '#eaf0ec'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#268cce';
  for (let x = -H; x < W + H; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, H); ctx.lineTo(x + 32, H); ctx.lineTo(x + 32 + H, 0); ctx.lineTo(x + H, 0);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#c9ced6'; ctx.fillRect(0, 0, W, 6); ctx.fillRect(0, H - 6, W, 6);
  return finish(c);
}

// The cylindrical crash barrier reads as three padded rings, including the
// groove and highlight between layers. The end cap samples the very top row.
export function makeTireStackTexture(trim) {
  const [c, ctx] = canvas(8, 192);
  ['#fff8eb', trim, '#383753'].forEach((color, i) => {
    const y = i * 64;
    ctx.fillStyle = color;
    ctx.fillRect(0, y, 8, 64);
    const rim = ctx.createLinearGradient(0, y, 0, y + 64);
    rim.addColorStop(0, 'rgba(24,9,53,0.34)');
    rim.addColorStop(0.14, 'rgba(255,255,245,0.2)');
    rim.addColorStop(0.32, 'rgba(255,255,245,0)');
    rim.addColorStop(0.75, 'rgba(24,9,53,0.05)');
    rim.addColorStop(1, 'rgba(24,9,53,0.64)');
    ctx.fillStyle = rim;
    ctx.fillRect(0, y, 8, 64);
  });
  return finish(c, { repeat: false });
}

// Boost pad: chevrons pointing toward +v (race direction). Scrolled in update().
export function makeBoostTexture() {
  const W = 128, H = 256;
  const [c, ctx] = canvas(W, H);
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, '#ff7a00'); g.addColorStop(0.5, '#ffb300'); g.addColorStop(1, '#ff7a00');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (let k = 0; k < 2; k++) {
    const y0 = k * 128;
    ctx.fillStyle = '#fff6c2';
    ctx.beginPath();
    ctx.moveTo(14, y0 + 96); ctx.lineTo(64, y0 + 30); ctx.lineTo(114, y0 + 96);
    ctx.lineTo(114, y0 + 124); ctx.lineTo(64, y0 + 58); ctx.lineTo(14, y0 + 124);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = '#7a2a00'; ctx.lineWidth = 8; ctx.strokeRect(4, -10, W - 8, H + 20);
  return finish(c);
}

// Soft mask for the light spill around an illuminated boost pad.
export function makeBoostHaloTexture() {
  const [c, ctx] = canvas(64, 128);
  ctx.scale(1, 2);
  const glow = ctx.createRadialGradient(32, 32, 5, 32, 32, 32);
  glow.addColorStop(0, 'rgba(255,255,255,0.9)');
  glow.addColorStop(0.45, 'rgba(255,255,255,0.38)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 64, 64);
  return finish(c, { repeat: false });
}

// Jump ramp top: blue/white stripes with yellow arrow; v along ramp.
export function makeRampTexture() {
  const W = 256, H = 256;
  const [c, ctx] = canvas(W, H);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? '#1e88e5' : '#e3f2fd';
    ctx.fillRect(i * 32, 0, 32, H);
  }
  ctx.fillStyle = '#ffd21f';
  ctx.strokeStyle = '#1a1a2e'; ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(128, 20); ctx.lineTo(210, 120); ctx.lineTo(160, 120); ctx.lineTo(160, 236);
  ctx.lineTo(96, 236); ctx.lineTo(96, 120); ctx.lineTo(46, 120); ctx.closePath();
  ctx.fill(); ctx.stroke();
  return finish(c, { repeat: false });
}

export function makeCheckerTexture(cols = 8, rows = 2) {
  const S = 32;
  const [c, ctx] = canvas(cols * S, rows * S);
  for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) {
    ctx.fillStyle = (x + y) % 2 ? '#111318' : '#fafafa';
    ctx.fillRect(x * S, y * S, S, S);
  }
  const t = finish(c);
  t.magFilter = THREE.NearestFilter;
  return t;
}

export function makeBannerTexture(title) {
  const W = 1024, H = 128;
  const [c, ctx] = canvas(W, H);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#ff7562'); g.addColorStop(1, '#db2759');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // checkered ends
  const S = 16;
  for (const x0 of [0, W - 96]) for (let x = 0; x < 6; x++) for (let y = 0; y < 8; y++) {
    ctx.fillStyle = (x + y) % 2 ? '#111' : '#fff';
    ctx.fillRect(x0 + x * S, y * S, S, S);
  }
  ctx.fillStyle = '#ffd21f';
  ctx.fillRect(96, 0, W - 192, 8); ctx.fillRect(96, H - 8, W - 192, 8);
  ctx.font = 'bold 78px "Lilita One", "Arial Black", Impact, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 10; ctx.strokeStyle = '#7a0d0d';
  ctx.strokeText(title, W / 2, H / 2 + 5);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(title, W / 2, H / 2 + 5);
  return finish(c, { repeat: false });
}

// Stand canopy stripes
export function makeStripeTexture(a = '#ffffff', b = '#e8322f', n = 8) {
  const [c, ctx] = canvas(256, 16);
  for (let i = 0; i < n; i++) { ctx.fillStyle = i % 2 ? b : a; ctx.fillRect(i * 256 / n, 0, 256 / n, 16); }
  return finish(c);
}
