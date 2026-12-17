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
  // Keep the shoulders the same cool asphalt colour as the tyre lanes.
  const lanes = ctx.createLinearGradient(W * .31, 0, W * .69, 0);
  lanes.addColorStop(0, '#565f70');
  lanes.addColorStop(.5, '#646d7f');
  lanes.addColorStop(1, '#565f70');
  ctx.fillStyle = lanes;
  ctx.fillRect(0, 0, W, H);

  speckle(ctx, W, H, 18000, ['#e1ebff11', '#242e4216'], rng(11), .4, 1.35);
  // The centre line and narrow shoulder stripes share the matte road finish.
  ctx.fillStyle = '#fff3db';
  for (let y = 0; y < H; y += 256) ctx.fillRect(W * 0.5 - 1.5, y + 48, 3, 93);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side < 0 ? W : 0, 0);
    ctx.scale(side, 1);
    ctx.fillStyle = '#444e60';
    ctx.fillRect(0, 0, 34, H);
    ctx.fillStyle = '#ffda92';
    ctx.fillRect(34, 0, 3, H);
    ctx.fillStyle = '#fff3db';
    ctx.fillRect(37, 0, 1, H);
    for (let y = 0; y < H; y += 64) ctx.fillRect(30, y, 2, 13);
    ctx.restore();
  }
  return finish(c, { anisotropy: 16 });
}

// Red/white rumble strip: u across (0..1), v along (one red + one white block per repeat)
export function makeCurbTexture() {
  const [c, ctx] = canvas(64, 128);
  for (const y of [0, 64]) {
    ctx.fillStyle = '#75395b';
    ctx.fillRect(0, y, 64, 64);
    ctx.fillStyle = y === 0 ? '#ff355d' : '#fff5f3';
    ctx.beginPath();
    ctx.roundRect(0, y, 64, 63, 4);
    ctx.fill();
    const bevel = ctx.createLinearGradient(0, 0, 64, 0);
    for (const [u, color] of [[0, '#72244a7a'], [.12, '#ffcde94d'], [.19, '#ffffffb0'],
      [.28, '#ffffff11'], [.72, '#ffffff08'], [.84, '#fff3fb84'], [1, '#5019536e']]) {
      bevel.addColorStop(u, color);
    }
    ctx.fillStyle = bevel;
    ctx.fillRect(0, y, 64, 63);
    ctx.fillStyle = '#590e4030';
    ctx.fillRect(0, y + 61, 64, 2);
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
    { trim: '#ff3953', face: '#fff6ee', dark: '#942549', name: 'PALM COVE' },
    { trim: '#ff7442', face: '#fff7da', dark: '#a5382c', name: 'SUNRIDGE' },
    { trim: '#039fd3', face: '#edffff', dark: '#214877', name: 'LAGOON' },
    { trim: '#12bc9d', face: '#f4ffe6', dark: '#075366', name: 'PINE LOOP' },
  ];
  themes.forEach((theme, row) => {
    const y = row * H;
    // The lower half of the wall face is buried. Keep the artwork above the grade line.
    ctx.fillStyle = theme.dark; ctx.fillRect(0, y, W, H);
    ctx.fillStyle = theme.trim; ctx.fillRect(0, y, W, 27);
    const face = ctx.createLinearGradient(0, y + 5, 0, y + 30);
    face.addColorStop(0, '#ffffff77'); face.addColorStop(0.10, '#ffffff22');
    face.addColorStop(0.44, '#ffffff00'); face.addColorStop(0.9, '#47153828'); face.addColorStop(1, '#2615317a');
    for (let x = 0; x < W; x += 64) {
      if (x === 0 || x === 448 || (x >= 128 && x < 384)) {
        ctx.fillStyle = theme.face;
        ctx.fillRect(x, y, 64, 27);
      }
      ctx.fillStyle = face; ctx.fillRect(x, y + 5, 64, 25);
      if (x > 128 && x < 384) continue;
      ctx.fillStyle = '#38133770'; ctx.fillRect(x, y + 4, 2, 26);
      ctx.fillStyle = '#ffffff80'; ctx.fillRect(x + 2, y + 5, 2, 21);
    }
    for (const x of [74, 394]) {
      ctx.fillStyle = theme.face;
      for (let k = 0; k < 3; k++) {
        const u = x + k * 14;
        ctx.beginPath(); ctx.moveTo(u + 7, y + 9); ctx.lineTo(u + 14, y + 9);
        ctx.lineTo(u + 7, y + 23); ctx.lineTo(u, y + 23); ctx.fill();
      }
    }
    for (const x of [152, 333]) {
      for (let k = 0; k < 10; k++) {
        ctx.fillStyle = k % 2 ? theme.dark : theme.trim;
        ctx.fillRect(x + (k % 5) * 6, y + 10 + Math.floor(k / 5) * 6, 6, 6);
      }
    }
    ctx.fillStyle = theme.dark;
    ctx.font = 'italic 20px "Lilita One", "Arial Black", Impact, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.save(); ctx.translate(W / 2, y + 17); ctx.scale(1.29, 1);
    ctx.fillText(theme.name, 0, 0, 104); ctx.restore();
  });
  const texture = finish(c);
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

// Bridge parapet: alternating padded blocks. u along, v up
export function makeRailTexture(stripe = '#268cce') {
  const W = 256, H = 64;
  const [c, ctx] = canvas(W, H);
  ctx.fillStyle = '#55436f'; ctx.fillRect(0, 0, W, H);
  const lip = ctx.createLinearGradient(0, 0, 0, H);
  for (const [v, color] of [[0, '#5f294c50'], [.14, '#ffffff9c'], [.31, '#ffffff12'],
    [.60, '#ffffff00'], [1, '#35143a7a']]) lip.addColorStop(v, color);
  for (let i = 0; i < 8; i++) {
    const x = i * W / 8;
    ctx.fillStyle = i % 2 === 0 ? stripe : '#fff6f0';
    ctx.beginPath();
    ctx.roundRect(x, 0, W / 8 - 1, H, 2.5);
    ctx.fill();
    ctx.fillStyle = lip;
    ctx.fillRect(x, 0, W / 8 - 1, H);
  }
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
  const W = 512, H = 384;
  const [c, ctx] = canvas(W, H);
  const base = ctx.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, '#21acdf');
  base.addColorStop(.55, '#235dc5');
  base.addColorStop(1, '#162d78');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff6ad';
  ctx.fillRect(0, 0, W, 12);
  for (const x of [0, W-44]) {
    ctx.fillStyle = '#112554';
    ctx.fillRect(x, 0, 44, H);
    ctx.fillStyle = '#ffca22';
    ctx.fillRect(x+4, 0, 36, H);
    ctx.fillStyle = '#fff9db';
    for (let y=0; y<H; y+=48) ctx.fillRect(x+9, y+4, 26, 23);
  }
  ctx.lineJoin = 'round';
  for (let j=0; j<3; j++) {
    const y=36+96*j;
    ctx.beginPath();
    ctx.moveTo(68,y+58); ctx.lineTo(W/2,y); ctx.lineTo(W-68,y+58);
    ctx.lineTo(W-68,y+110); ctx.lineTo(W/2,y+52); ctx.lineTo(68,y+110);
    ctx.closePath();
    ctx.strokeStyle = '#10347c';
    ctx.lineWidth = 13;
    ctx.stroke();
    ctx.fillStyle = ['#ffe545','#ffffff','#77fff2'][j];
    ctx.fill();
  }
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

// Small gull supporters for the grandstands. Each row of the atlas is a team,
// and the four columns vary the expression and raised flippers.
export function makeCrowdTexture() {
  const [c, g] = canvas(768, 768);
  const oval = (x, y, w, h, color, angle = 0) => {
    g.fillStyle = color;
    g.beginPath(); g.ellipse(x, y, w, h, angle, 0, Math.PI * 2); g.fill();
  };
  const ink = '#1a2945';
  for (let i = 0; i < 16; i++) {
    const shirt = ['#fb4448', '#1eacd4', '#ffb727', '#13b190'][i >> 2];
    g.save(); g.translate((i % 4) * 192 + 96, (i >> 2) * 192);
    for (const side of [-1, 1]) {
      const up = i % 4 !== (side > 0 ? 1 : 2);
      oval(56 * side, up ? 99 : 132, 17, 38, '#fff5ea', side * (up ? 0.6 : -0.73));
      oval(26 * side, 174, 24, 9, '#ed8128');
    }
    oval(0, 134, 50, 46, ink);
    oval(0, 129, 51, 40, shirt);
    oval(0, 134, 23, 24, '#ffffeb');
    oval(0, 92, 57, 43, '#c6cde5');
    oval(0, 84, 58, 43, '#fffdf5');
    for (const side of [-1, 1]) {
      oval(side * 38, 99, 10, 6, '#ffa288');
      if (i % 4 === 0) {
        oval(side * 21, 87, 12, 9, ink);
        oval(side * 21, 92, 13, 8, '#fffdf5');
      } else {
        oval(side * 21, 86, 7, 11, ink);
        oval(side * 21 - 2, 82, 2.8, 3.4, 'white');
      }
    }
    oval(0, 103, 17, i % 2 ? 12 : 7, '#c55228');
    oval(0, 98, 20, 8, '#ffb52c');
    oval(0, 51, 53, 32, shirt);
    oval(0, 18, 9, 7, '#fff2ca');
    oval(0, 62, 58, 11, ink);
    oval(0, 58, 58, 10, shirt);
    oval(0, 40, 11, 10, '#fff3e4');
    g.restore();
  }
  return finish(c, { repeat: false, anisotropy: 1 });
}

export function makeBannerTexture(title) {
  const W = 1024, H = 128;
  const [c, ctx] = canvas(W, H);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#fc5846'); g.addColorStop(0.52, '#f72146'); g.addColorStop(1, '#ac1740');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // checkered ends
  const S = 16;
  for (const x0 of [0, W - 96]) for (let x = 0; x < 6; x++) for (let y = 0; y < 8; y++) {
    ctx.fillStyle = (x + y) % 2 ? '#111' : '#fff';
    ctx.fillRect(x0 + x * S, y * S, S, S);
  }
  ctx.fillStyle = '#ffd21f';
  ctx.fillRect(96, 0, W - 192, 8); ctx.fillRect(96, H - 8, W - 192, 8);
  for (const side of [-1, 1]) {
    ctx.save(); ctx.translate(side < 0 ? W : 0, 0); ctx.scale(side, 1);
    for (let j = 0; j < 3; j++) {
      const x = 121 + j * 21;
      ctx.fillStyle = ['#ffbf35','#ffe278','#fffce6'][j];
      ctx.beginPath(); ctx.moveTo(x, 30); ctx.lineTo(x + 14, 30); ctx.lineTo(x + 30, 64);
      ctx.lineTo(x + 14, 98); ctx.lineTo(x, 98); ctx.lineTo(x + 16, 64); ctx.fill();
    }
    ctx.restore();
  }
  ctx.font = '94px "Lilita One", "Arial Black", Impact, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.translate(W / 2, H / 2); ctx.transform(1, 0, -0.18, 1, 0, 0);
  ctx.lineJoin = 'round'; ctx.lineWidth = 13; ctx.strokeStyle = '#18214b';
  ctx.strokeText(title, 0, 12, 607);
  ctx.strokeText(title, 0, 4, 607);
  const fill = ctx.createLinearGradient(0, -18, 0, 35);
  fill.addColorStop(0, '#fffdf2'); fill.addColorStop(0.54, '#fff2b1'); fill.addColorStop(1, '#ffb52e');
  ctx.fillStyle = fill;
  ctx.fillText(title, 0, 4, 607);
  return finish(c, { repeat: false });
}

// Stand canopy stripes
export function makeStripeTexture(a = '#ffffff', b = '#e8322f', n = 8) {
  const [c, ctx] = canvas(256, 16);
  for (let i = 0; i < n; i++) { ctx.fillStyle = i % 2 ? b : a; ctx.fillRect(i * 256 / n, 0, 256 / n, 16); }
  return finish(c);
}
