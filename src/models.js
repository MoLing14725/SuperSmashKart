// Procedural kart, mascot and item models.
// Everything is built from Three.js primitives + CanvasTextures. Static parts are merged per material
// into cached templates (one template per character). Each wheel submits tire and alloy separately.
import * as THREE from 'three';
import { bikeBank, tireLift } from './bike-motion.js';
import { unpackKit, livery, wheelFit } from './equipment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { CHARACTERS, ITEM_TRAIL_DISTANCE, ITEM_TRAIL_HEIGHT } from './config.js';

const PI = Math.PI;
const TAU = PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);
const reduceMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');

// ---------------------------------------------------------------------------------------------
// Colour helpers
// ---------------------------------------------------------------------------------------------
const _c1 = new THREE.Color();
function hexShift(hex, lightMul = 1, satMul = 1, lightAdd = 0) {
  const hsl = {};
  _c1.setHex(hex).getHSL(hsl);
  _c1.setHSL(hsl.h, clamp(hsl.s * satMul, 0, 1), clamp(hsl.l * lightMul + lightAdd, 0, 1));
  return _c1.getHex();
}
function css(hex) { return '#' + (hex >>> 0).toString(16).padStart(6, '0').slice(-6); }
function cssShift(hex, lightMul, satMul = 1, lightAdd = 0) { return css(hexShift(hex, lightMul, satMul, lightAdd)); }

// ---------------------------------------------------------------------------------------------
// Procedural environment map (so paint clearcoat + chrome read well regardless of scene env)
// ---------------------------------------------------------------------------------------------
let _envTex = null;
function envMap() {
  if (_envTex) return _envTex;
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0.0, '#397fd5');
  grd.addColorStop(0.35, '#b6d4ff');
  grd.addColorStop(0.49, '#ebf8ff');
  grd.addColorStop(0.52, '#ffe3db');
  grd.addColorStop(0.7, '#867ca1');
  grd.addColorStop(1.0, '#453953');
  g.fillStyle = grd;
  g.fillRect(0, 0, 512, 256);
  // soft "studio" highlights / sun for crisp speculars
  const blob = (x, y, rx, ry, a) => {
    const rg = g.createRadialGradient(x, y, 0, x, y, rx);
    rg.addColorStop(0, `rgba(255,255,255,${a})`);
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.save(); g.translate(x, y); g.scale(1, ry / rx); g.translate(-x, -y);
    g.fillStyle = rg; g.beginPath(); g.arc(x, y, rx, 0, TAU); g.fill(); g.restore();
  };
  blob(120, 50, 60, 26, 1);
  blob(330, 70, 90, 20, 0.75);
  blob(450, 40, 40, 30, 0.8);
  blob(256, 124, 260, 10, 0.5);
  _envTex = new THREE.CanvasTexture(c);
  _envTex.mapping = THREE.EquirectangularReflectionMapping;
  _envTex.colorSpace = THREE.SRGBColorSpace;
  return _envTex;
}

// ---------------------------------------------------------------------------------------------
// Shared materials (cached by key / colour)
// ---------------------------------------------------------------------------------------------
const _mats = new Map();
function cached(key, make) {
  let m = _mats.get(key);
  if (!m) { m = make(); m.userData.shared = true; _mats.set(key, m); }
  return m;
}
function stdMat(color, rough = 0.55, metal = 0, extra = null, tag = '') {
  return cached(`std:${color}:${rough}:${metal}:${tag}`, () => new THREE.MeshStandardMaterial({
    color, roughness: rough, metalness: metal, envMap: envMap(), envMapIntensity: 0.8, ...(extra || {}),
  }));
}
function glossMat(color, tag = '') {
  return cached(`gloss:${color}:${tag}`, () => new THREE.MeshPhysicalMaterial({
    color, roughness: 0.3, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.08, envMap: envMap(), envMapIntensity: 0.6,
  }));
}
function basicMat(color) { return cached(`basic:${color}`, () => new THREE.MeshBasicMaterial({ color })); }

const MAT = {
  get chassis() { return stdMat(0x3c3450, 0.43, 0.12); },
  get rubber() { return stdMat(0x201b32, 0.74, 0); },
  get seat() { return stdMat(0x23202a, 0.45, 0.0, { envMapIntensity: 0.5 }, 'seat'); },
  get chrome() { return stdMat(0xf2f4f8, 0.12, 1.0, { envMapIntensity: 1.25 }, 'chrome'); },
  get gunmetal() { return stdMat(0x5b626e, 0.32, 0.85, { envMapIntensity: 1.0 }, 'gun'); },
  get gold() { return stdMat(0xffc630, 0.22, 1.0, { envMapIntensity: 1.3 }, 'gold'); },
  get white() { return stdMat(0xffffff, 0.45, 0); },
  get pupil() { return stdMat(0x0d0d12, 0.15, 0, null, 'pupil'); },
  get shine() { return basicMat(0xffffff); },
  get mouth() { return stdMat(0x7a1f2b, 0.5, 0); },
  get lens() { return stdMat(0xfffbe6, 0.1, 0, { emissive: 0xfff2b0, emissiveIntensity: 0.9 }, 'lens'); },
  get ivory() { return stdMat(0xfff3d6, 0.45, 0); },
  get cream() { return stdMat(0xfff1dc, 0.6, 0); },
};

// ---------------------------------------------------------------------------------------------
// Canvas textures (cached)
// ---------------------------------------------------------------------------------------------
const _tex = new Map();
function cachedTex(key, draw, w = 256, h = 256, opts = {}) {
  let t = _tex.get(key);
  if (t) return t;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  t = new THREE.CanvasTexture(c);
  t.colorSpace = opts.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(opts.repeat[0], opts.repeat[1]); }
  t.userData.shared = true;
  _tex.set(key, t);
  return t;
}

function roundRectPath(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function tireTexture() {
  return cachedTex('tire', (g, w, h) => {
    g.fillStyle = '#8a8a8a';
    g.fillRect(0, 0, w, h);
    // sidewall bands (darker, smoother)
    g.fillStyle = '#6e6e6e';
    g.fillRect(0, 0, w, h * 0.2);
    g.fillRect(0, h * 0.8, w, h * 0.2);
    // chunky chevron tread
    g.strokeStyle = '#424153';
    g.lineWidth = 9;
    g.lineCap = 'round';
    const n = 22;
    for (let i = 0; i < n + 1; i++) {
      const x = (i / n) * w;
      g.beginPath();
      g.moveTo(x - 10, h * 0.24);
      g.lineTo(x + 8, h * 0.5);
      g.lineTo(x - 10, h * 0.76);
      g.stroke();
    }
    g.fillStyle = '#2a2a2a';
    g.fillRect(0, h * 0.47, w, h * 0.06);
  }, 512, 128, { linear: false });
}

function hexTexture() {
  return cachedTex('hex', (g, w, h) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    const r = w / 6;
    const hh = Math.sqrt(3) * r;
    g.strokeStyle = '#9a9a9a';
    g.lineWidth = 7;
    for (let col = -1; col < 8; col++) {
      for (let row = -1; row < 5; row++) {
        const cx = col * 1.5 * r;
        const cy = row * hh + (col % 2 ? hh / 2 : 0);
        g.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * TAU;
          const px = cx + Math.cos(a) * r * 0.92, py = cy + Math.sin(a) * r * 0.92;
          if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
        }
        g.closePath();
        g.stroke();
      }
    }
  }, 256, Math.round(3 * Math.sqrt(3) * 256 / 6), { repeat: [4, 2] });
}

function numberDecalTex(num, color, accent) {
  return cachedTex(`num:${num}:${color}:${accent}`, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 4, 0, TAU);
    g.fillStyle = '#ffffff'; g.fill();
    g.lineWidth = 12; g.strokeStyle = css(accent === 0xffffff ? 0x222831 : accent); g.stroke();
    g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 16, 0, TAU);
    g.lineWidth = 4; g.strokeStyle = css(color); g.stroke();
    g.fillStyle = css(hexShift(color, 0.8));
    g.font = `900 ${Math.round(w * 0.62)}px "Arial Black", "Lilita One", Arial, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(num), w / 2, h / 2 + w * 0.04);
  }, 128, 128);
}

function tailPlate(num) {
  return cachedTex(`tail-plate:${num}`, (g, w, h) => {
    g.fillStyle = '#fff0bd'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#20213c';
    roundRectPath(g, 5, 5, w - 10, h - 10, 12);
    g.fill();
    g.fillStyle = '#ffe388';
    g.font = '900 91px "Lilita One", "Arial Black", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(num).padStart(2, '0'), w / 2, h * 0.55);
    for (const x of [14, w - 44]) {
      for (let i = 0; i < 6; i++) {
        if ((i % 2) === (Math.floor(i / 2) % 2)) g.fillRect(x + (i % 2) * 15, 41 + Math.floor(i / 2) * 15, 15, 15);
      }
    }
  }, 224, 128);
}

function nameDecalTex(name, color, accent) {
  return cachedTex(`name:${name}:${color}:${accent}`, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const txt = String(name || '').toUpperCase();
    g.font = `italic 900 ${Math.round(h * 0.7)}px "Arial Black", "Lilita One", Arial, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 10; g.strokeStyle = 'rgba(15,15,25,0.9)';
    g.strokeText(txt, w / 2, h / 2 + 3);
    const lum = new THREE.Color(accent).getHSL({}).l;
    g.fillStyle = css(accent);
    if (Math.abs(lum - new THREE.Color(color).getHSL({}).l) < 0.12) g.fillStyle = '#ffffff';
    g.fillText(txt, w / 2, h / 2 + 3);
    // speed streaks
    g.fillStyle = 'rgba(255,255,255,0.65)';
    for (let i = 0; i < 3; i++) g.fillRect(6, h * 0.3 + i * h * 0.16, 22 - i * 6, 4);
  }, 256, 64);
}

function decalMat(tex) {
  return cached(`decal:${tex.uuid}`, () => new THREE.MeshStandardMaterial({
    map: tex, alphaTest: 0.5, roughness: 0.3, metalness: 0, envMap: envMap(), envMapIntensity: 0.6,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }));
}

// ---------------------------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------------------------
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Y_UP = V3(0, 1, 0);
const Z_FWD = V3(0, 0, 1);
function M(p = [0, 0, 0], r = [0, 0, 0], s = 1) {
  const sv = typeof s === 'number' ? V3(s, s, s) : V3(s[0], s[1], s[2]);
  return new THREE.Matrix4().compose(V3(p[0], p[1], p[2]), new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2], r[3] || 'XYZ')), sv);
}
function MQ(p, q, s = 1) {
  const sv = typeof s === 'number' ? V3(s, s, s) : V3(s[0], s[1], s[2]);
  return new THREE.Matrix4().compose(p.isVector3 ? p : V3(p[0], p[1], p[2]), q, sv);
}
function qFromTo(a, b) { return new THREE.Quaternion().setFromUnitVectors(a.clone().normalize(), b.clone().normalize()); }
// Oriented so +Z points along dir (for things sitting on a surface facing outward).
function faceDir(dir, extraRollZ = 0) {
  const q = qFromTo(Z_FWD, dir);
  if (extraRollZ) q.multiply(new THREE.Quaternion().setFromAxisAngle(Z_FWD, extraRollZ));
  return q;
}
function dirYP(yaw, pitch) { return V3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)); }

function roundedShape(points, radius) {
  const s = new THREE.Shape();
  const n = points.length;
  const P = points.map((p) => new THREE.Vector2(p[0], p[1]));
  for (let i = 0; i < n; i++) {
    const prev = P[(i - 1 + n) % n], cur = P[i], next = P[(i + 1) % n];
    const r = Array.isArray(radius) ? radius[i] : radius;
    const d1 = prev.clone().sub(cur), d2 = next.clone().sub(cur);
    const rr = Math.min(r, d1.length() * 0.45, d2.length() * 0.45);
    const a = cur.clone().add(d1.normalize().multiplyScalar(rr));
    const b = cur.clone().add(d2.normalize().multiplyScalar(rr));
    if (i === 0) s.moveTo(a.x, a.y); else s.lineTo(a.x, a.y);
    s.quadraticCurveTo(cur.x, cur.y, b.x, b.y);
  }
  s.closePath();
  return s;
}

function smoothCurvedPart(geometry) {
  // Three.js groups nearby vertices on a 0.01 unit grid. Use finer precision on small bevels.
  geometry.scale(100, 100, 100);
  const smoothed = toCreasedNormals(geometry, PI / 4);
  if (smoothed !== geometry) geometry.dispose();
  return smoothed.scale(0.01, 0.01, 0.01);
}

class Builder {
  constructor() { this.parts = new Map(); this.stack = [new THREE.Matrix4()]; }
  top() { return this.stack[this.stack.length - 1]; }
  push(m) { this.stack.push(this.top().clone().multiply(m)); return this; }
  pop() { if (this.stack.length > 1) this.stack.pop(); return this; }
  add(geo, material, m = null, tint = null) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    geo.dispose();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (tint !== null) {
      const rgb = new THREE.Color(tint);
      const colors = new THREE.BufferAttribute(new Uint8Array(g.attributes.position.count * 3), 3, true);
      for (let i = 0; i < colors.count; i++) colors.setXYZ(i, rgb.r, rgb.g, rgb.b);
      g.setAttribute('color', colors);
    }
    g.morphAttributes = {};
    g.clearGroups();
    g.applyMatrix4(m ? this.top().clone().multiply(m) : this.top());
    const key = typeof material === 'string' ? 'slot:' + material : material.uuid;
    let e = this.parts.get(key);
    if (!e) { e = { material, geos: [] }; this.parts.set(key, e); }
    e.geos.push(g);
    return this;
  }
  build() {
    const out = [];
    for (const e of this.parts.values()) {
      const merged = mergeGeometries(e.geos, false);
      e.geos.forEach((g) => g.dispose());
      if (merged) { merged.computeBoundingSphere(); merged.userData.shared = true; out.push({ material: e.material, geometry: merged }); }
    }
    this.parts.clear();
    return out;
  }
}

function instantiate(parts, slots, cast = true) {
  const g = new THREE.Group();
  for (const p of parts) {
    const mat = typeof p.material === 'string' ? slots[p.material] : p.material;
    const mesh = new THREE.Mesh(p.geometry, mat);
    mesh.castShadow = cast;
    mesh.receiveShadow = false;
    g.add(mesh);
  }
  return g;
}

const sphere = (r = 1, w = 24, h = 16, ...rest) => new THREE.SphereGeometry(r, w, h, ...rest);

// ---------------------------------------------------------------------------------------------
// Character styles
// ---------------------------------------------------------------------------------------------
function styleFor(ch) {
  return { wide: ch.id==='panda' ? 1.1 : 1, gloves:true };
}
function normChar(character) {
  const c = character || {};
  return {
    id: c.id || 'racer',
    name: c.name || 'Racer',
    color: Number.isFinite(c.color) ? c.color : 0xe53935,
    accent: Number.isFinite(c.accent) ? c.accent : 0xffffff,
    skin: Number.isFinite(c.skin) ? c.skin : 0xffcc99,
  };
}

// ---------------------------------------------------------------------------------------------
// Kart dimensions
// ---------------------------------------------------------------------------------------------
const K = {
  rearX: 0.66, rearZ: -0.7,
  frontX: 0.64, frontZ: 0.74,
  wheelC: V3(0, 0.92, 0.28), wheelTilt: 0.75, wheelRad: 0.17,
  hip: V3(0, 0.5, -0.36),
  neck: V3(0, 0.55, 0.02),
  headR: 0.3,
  exhaustTilt: 0.35,
};
const EXHAUST_AXIS = V3(0, Math.sin(K.exhaustTilt), -Math.cos(K.exhaustTilt));
const EXHAUST_LENGTH = 0.36;
const exhaustMouth = x => V3(x, 0.52, -0.98).addScaledVector(EXHAUST_AXIS, EXHAUST_LENGTH + 0.01);

// ---------------------------------------------------------------------------------------------
// Wheels
// ---------------------------------------------------------------------------------------------
function tireGeometry(R, W) {
  const ri = R * 0.6, c = Math.min(0.085, W * 0.32);
  const pts = [];
  pts.push(new THREE.Vector2(ri, -W * 0.44));
  pts.push(new THREE.Vector2(R - c, -W / 2));
  for (let i = 1; i < 5; i++) { const a = -PI / 2 + (i / 5) * (PI / 2); pts.push(new THREE.Vector2(R - c + c * Math.cos(a), -W / 2 + c + c * Math.sin(a))); }
  for (let i = 0; i <= 4; i++) { const y = -W / 2 + c + (i / 4) * (W - 2 * c); pts.push(new THREE.Vector2(R + Math.sin((i / 4) * PI) * 0.008, y)); }
  for (let i = 1; i < 5; i++) { const a = (i / 5) * (PI / 2); pts.push(new THREE.Vector2(R - c + c * Math.cos(a), W / 2 - c + c * Math.sin(a))); }
  pts.push(new THREE.Vector2(R - c, W / 2));
  pts.push(new THREE.Vector2(ri, W * 0.44));
  const g = new THREE.LatheGeometry(pts, 36);
  g.rotateZ(PI / 2); // axis Y -> X
  return g;
}

function tireMat() {
  return cached('tire', () => {
    const t = tireTexture();
    return new THREE.MeshStandardMaterial({ color: 0x726889, map: t, roughness: 0.54, metalness: 0, envMap: envMap(), envMapIntensity: 0.56 });
  });
}

const _wheelTpl = new Map();
function wheelTemplate(R, W, rimColor, spokeColor, tires, bike) {
  const key = `${R}:${W}:${rimColor}:${spokeColor}:${tires}:${bike}`;
  let t = _wheelTpl.get(key);
  if (t) return t;
  const b = new Builder();
  // The rubber crown, painted bands and lug tips all fit in the rolling radius.
  const bands = tires === 1 || tires === 3;
  const casing = R - (tires === 2 ? .03 : bands ? .012 : .008);
  b.add(tireGeometry(casing, W), tires === 1 ? MAT.rubber : tireMat());
  const ri = R * 0.6;
  if (tires === 2) {
    const lugCenter = Math.sqrt(R*R - (R*.11)**2) - .017;
    for (let i=0; i<16; i++) {
      const a=i*TAU/16;
      b.add(new THREE.BoxGeometry(W*.85,.034,R*.22),tireMat(),M([0,lugCenter*Math.cos(a),lugCenter*Math.sin(a)],[a,0,0]));
    }
  }
  // The recess, spoke and hub turn together. Bake their tints into one
  // lacquered mesh shared by both wheels on the same axle.
  const alloy = cached('wheel-enamel', () => new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.25, metalness: 0.16, envMap: envMap(), envMapIntensity: 0.82,
  }));
  const hub = (geo, color, transform) => b.add(geo, alloy, transform, color);
  if (tires) {
    rimColor = [0,0xffc623,0x505a79,0xff5546,0xfff2c9][tires];
    spokeColor = [0,0x30283d,0xfba222,0xfff0a0,0x51b9bf][tires];
    const face = W*.459;
    hub(new THREE.TorusGeometry(.751*R, (tires === 4 ? .119 : .044)*R,8,30),rimColor,M([face,0,0],[0,PI/2,0]));
    if (bands) {
      for (const side of [-1,1]) hub(new THREE.TorusGeometry(R-.011,.011,6,36),rimColor,M([W*.195*side,0,0],[0,PI/2,0]));
    }
  }
  if (bike) {
    // Both sides of the center wheels are exposed.
    hub(new THREE.TorusGeometry(ri*.86,.023,6,24),rimColor,M([-W*.46,0,0],[0,PI/2,0]));
    hub(sphere(ri*.51,12,8),spokeColor,M([-W*.43,0,0],[0,0,0],[.37,1,1]));
  }
  // rim barrel
  hub(new THREE.CylinderGeometry(ri * 1.01, ri * 1.01, W * 0.86, 28, 1, false), rimColor, M([0, 0, 0], [0, 0, PI / 2]));
  // dark recess ring on outer face
  hub(new THREE.TorusGeometry(ri * 0.82, ri * 0.1, 6, 24), 0x3c3450, M([W * 0.43, 0, 0], [0, PI / 2, 0]));
  const spokes = [5,8,6,3,4][tires];
  const pts = [];
  for (let i = 0; i < spokes*2; i++) { const a = (i / (spokes*2)) * TAU + PI / 2; const r = i % 2 ? ri * 0.36 : ri * 0.86; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
  const spoke = new THREE.ExtrudeGeometry(roundedShape(pts, 0.013), { depth: 0.03, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 4 });
  hub(smoothCurvedPart(spoke), spokeColor, M([W * 0.4, 0, 0], [0, PI / 2, 0]));
  // chrome hub + lug nuts
  hub(sphere(ri * 0.32, 12, 8), 0xe2e9ff, M([W * 0.46, 0, 0], [0, 0, 0], [0.55, 1, 1]));
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * TAU;
    hub(new THREE.CylinderGeometry(0.018, 0.018, 0.03, 6), 0xe2e9ff, M([W * 0.45, Math.cos(a) * ri * 0.52, Math.sin(a) * ri * 0.52], [0, 0, PI / 2]));
  }
  // inner hub face
  hub(new THREE.CircleGeometry(ri, 20), 0x3c3450, M([-W * 0.43, 0, 0], [0, -PI / 2, 0]));
  t = b.build();
  _wheelTpl.set(key, t);
  return t;
}

// ---------------------------------------------------------------------------------------------
// Kart chassis template (per character)
// ---------------------------------------------------------------------------------------------
function addExhausts(b) {
  // Twin exhausts
  const dir = EXHAUST_AXIS;
  for (const x of [-0.22, 0.22]) {
    const start = V3(x, 0.52, -0.98);
    const L = EXHAUST_LENGTH;
    const mid = start.clone().addScaledVector(dir, L / 2);
    const q = qFromTo(Y_UP, dir);
    b.add(new THREE.CylinderGeometry(0.065, 0.065, L, 16, 1, true), MAT.chrome, MQ(mid, q));
    const tip = start.clone().addScaledVector(dir, L);
    b.add(new THREE.CylinderGeometry(0.09, 0.07, 0.08, 16, 1, true), MAT.chrome, MQ(tip.clone().addScaledVector(dir, -0.03), q));
    b.add(new THREE.TorusGeometry(0.08, 0.014, 6, 16), MAT.chrome, MQ(exhaustMouth(x), qFromTo(Z_FWD, dir)));
    b.add(new THREE.CircleGeometry(0.068, 16), MAT.rubber, MQ(tip.clone().addScaledVector(dir, -0.02), qFromTo(Z_FWD, dir)));
  }
}

// New bodies share the same driver attachment points and exhaust geometry.
// Keep the shells independent of paint so all eight drivers reuse one template.
const bodyTemplates = new Map();
function chassisTemplate(type, fit) {
  // Only bodies with wheel covers need a different shape per tire.
  const key = type < 3 ? type + ':' + fit.lift : type;
  if (!bodyTemplates.has(key)) {
    bodyTemplates.set(key, type ? customChassis(type,fit.lift) : buildChassis(fit));
  }
  return bodyTemplates.get(key);
}

function customChassis(type,lift) {
  const b = new Builder();
  const dark = MAT.chassis, alloy = MAT.chrome, gold = MAT.gold;
  const lamp = basicMat(0xfff5cb), red = basicMat(0xff344e);
  const box = (m,w,h,d,x,y,z,round=.035,pitch=0,roll=0) =>
    b.add(new RoundedBoxGeometry(w,h,d,2,round),m,M([x,y,z],[pitch,0,roll]));
  const oval = (m,x,y,z,w,h,d,pitch=0) => b.add(sphere(1,22,12),m,M([x,y,z],[pitch,0,0],[w,h,d]));
  const bar = (m,r,a,c) => {
    const u=V3(...a), v=V3(...c);
    b.add(new THREE.CylinderGeometry(r,r,u.distanceTo(v),10),m,MQ(u.clone().lerp(v,.5),qFromTo(Y_UP,v.sub(u).normalize())));
  };
  const lens = (x,y,z,r,back=false) => {
    const s=back?-1:1;
    oval(alloy,x,y,z,r*1.24,r*1.24,r*.71);
    oval(back?red:lamp,x,y,z+s*r*.45,r,r,r*.55);
  };
  const seat = type === 1 ? .38 : .69;
  box(MAT.seat,seat,.15,.62,0,.48,-.28,.075);
  if(type!==1) {
    box(dark,.78,.14,1.96,0,.268,-.02,.058);
    box(MAT.seat,.64,.48,.17,0,.658,-.614,.08,-.18);
    for(const z of [-.7,.74]) bar(dark,.066,[-.69,.31,z],[.69,.31,z]);
    box('paint',.88,.4,.59,0,.51,-.81,.1);
    for(const s of [-1,1]) lens(s*.332,.59,-1.09,.071,true);
    bar(dark,.046,[0,.63,.45],[0,.92,.28]);
  }
  if(type===1) {
    // Compact sport bike, with a swept windshield and exposed swingarms.
    box(dark,.38,.32,.99,0,.41,-.03,.108);
    oval('paint',0,.66,.08,.288,.228,.482);
    oval('accent',0,.748,.085,.105,.16,.43);
    const tail = .058 + lift;
    box('paint',.39,.16,.78,0,.745+tail,-.795,.079,.235);
    box('accent',.344,.072,.59,0,.819+tail,-.829,.035,.235);
    box(red,.236,.075,.068,0,.856+tail,-1.185);
    const nose = .075 + lift;
    oval('paint',0,.855+nose,.595,.315,.233,.456,.22);
    oval(dark,0,1.016+nose,.528,.231,.136,.256,.42);
    box('accent',.086,.046,.334,0,.986+nose,.821,.02,.48);
    for(const s of [-1,1]) {
      bar(gold,.038,[s*.154,.35,.825],[s*.154,.948,.367]);
      bar(alloy,.048,[s*.154,.356,-.833],[s*.155,.427,-.02]);
      box('paint',.118,.29,.73,s*.212,.46,.054,.057,-.21);
      oval(dark,s*.27,.412,-.088,.056,.127,.127);
      oval(gold,s*.313,.414,-.086,.019,.091,.091);
      box(lamp,.16,.062,.07,s*.124,.844+nose,.998,.025,0,s*.28);
      bar(dark,.038,[s*.152,.935,.372],[0,.931,.28]);
    }
    bar(dark,.052,[-.32,.36,.06],[.32,.36,.06]);
  } else if(type===2) {
    // Trail truck: skid guard, slotted radiator, tubular cage and roof spots.
    box('paint',.955,.465,1.03,0,.576,.63,.103);
    box('accent',.32,.043,.82,0,.81,.687,.019);
    box(dark,.78,.244,.065,0,.559,1.136);
    for(let i=-2;i<=2;i++) box(alloy,.03,.17,.049,i*.079,.56,1.18,.012);
    box(dark,1.23,.162,.22,0,.343,1.204,.048);
    box(alloy,.58,.117,.244,0,.354,1.212);
    bar(dark,.053,[-.45,1.18,-.764],[.45,1.18,-.764]);
    for(const s of [-1,1]) {
      box('paint',.245,.36,.728,s*.427,.458,-.012,.08);
      bar(gold,.041,[s*.56,.35,-.351],[s*.56,.35,.361]);
      bar(dark,.054,[s*.444,.62,-.47],[s*.444,1.18,-.764]);
      bar(dark,.048,[s*.444,1.18,-.764],[s*.444,.639,-1.034]);
      lens(s*.344,.602,1.153,.103);
      lens(s*.359,1.247,-.754,.088);
      for(const z of [-.7,.74]) {
        const arch = lift + (z < 0 ? .012 : -.045);
        box('paint',.499,.124,.723,s*.608,.805+arch,z,.059);
        box(dark,.486,.092,.753,s*.612,.75+arch,z,.042);
      }
    }
  } else if(type===3) {
    // Open-wheel single seater with a narrow nose and stacked aero planes.
    oval('paint',0,.55,.654,.336,.222,.736,.185);
    oval('accent',0,.607,.71,.085,.185,.654,.184);
    box('paint',1.625,.091,.311,0,.251,1.218,.034,.14);
    box('accent',1.516,.065,.145,0,.331,1.174,.031,.28);
    box('paint',1.62,.111,.369,0,1.02,-1.059,.046,.13);
    box('accent',1.55,.068,.198,0,.916,-1.09,.032);
    for(const s of [-1,1]) {
      box('paint',.353,.325,.695,s*.462,.452,-.005,.088);
      box(dark,.217,.148,.112,s*.464,.472,.314);
      box('accent',.078,.294,.396,s*.76,.325,1.209);
      box('accent',.083,.35,.516,s*.776,1,-1.076,.034,0,-s*.128);
      bar(dark,.047,[s*.25,.662,-.837],[s*.25,1,-1.054]);
    }
  } else {
    // Rounded streamliner with recessed grille, white belt and twin tail fins.
    oval('paint',0,.527,.661,.493,.255,.614);
    box('accent',.773,.207,.16,0,.473,1.214,.075);
    box(dark,.536,.124,.095,0,.482,1.279,.043);
    for(let i=-3;i<=3;i++) box(alloy,.016,.103,.042,i*.061,.48,1.32,.008);
    box(alloy,1.363,.1,.13,0,.31,1.229,.048);
    const glass = stdMat(0x87e0fa,.17,.1,{ transparent:true, opacity:.51, depthWrite:false },'sunliner-glass');
    box(glass,.774,.214,.021,0,.809,.416,.01,-.43);
    bar(alloy,.019,[-.386,.904,.372],[.386,.904,.372]);
    for(const s of [-1,1]) {
      oval('paint',s*.557,.612,.763,.253,.205,.432,.03);
      oval('paint',s*.569,.645,-.699,.255,.223,.491,-.04);
      box('paint',.268,.323,1.07,s*.455,.455,.008,.121);
      box('accent',.095,.084,1.609,s*.565,.549,0,.039);
      oval('accent',s*.58,.801,-.848,.073,.185,.365,.434);
      lens(s*.549,.628,1.131,.125);
      lens(s*.558,.715,-1.132,.086,true);
      bar(alloy,.023,[s*.394,.713,.46],[s*.386,.904,.372]);
    }
  }
  addExhausts(b);
  return b.build();
}

function buildChassis(fit) {
  const b = new Builder();
  const ext = (shape, depth, bev) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 4, curveSegments: 10 });

  // Floor pan (top-view outline extruded downward)
  {
    const s = roundedShape([[-0.42, -1.02], [0.42, -1.02], [0.45, -0.2], [0.45, 0.5], [0.34, 1.08], [-0.34, 1.08], [-0.45, 0.5], [-0.45, -0.2]], 0.14);
    const g = ext(s, 0.1, 0.045);
    g.rotateX(PI / 2);
    b.add(smoothCurvedPart(g), 'paint', M([0, 0.38, 0]));
    // skid plate
    const s2 = roundedShape([[-0.36, -0.95], [0.36, -0.95], [0.38, 0.5], [0.28, 1.0], [-0.28, 1.0], [-0.38, 0.5]], 0.1);
    const g2 = ext(s2, 0.05, 0.02);
    g2.rotateX(PI / 2);
    b.add(g2, MAT.chassis, M([0, 0.25, 0]));
  }
  // Nose cowl (side-profile extruded across width)
  {
    const s = roundedShape([[0.18, 0.36], [1.16, 0.36], [1.2, 0.47], [1.02, 0.6], [0.56, 0.74], [0.18, 0.77]], [0.05, 0.08, 0.1, 0.18, 0.2, 0.06]);
    const depth = 0.72;
    const g = ext(s, depth, 0.07);
    g.rotateY(-PI / 2);
    g.translate(depth / 2, 0, 0);
    b.add(smoothCurvedPart(g), 'paint');
    // dashboard cowl lip
    b.add(new RoundedBoxGeometry(0.62, 0.1, 0.22, 2, 0.045), MAT.chassis, M([0, 0.83, 0.3], [0.2, 0, 0]));
    // accent racing stripe along the nose top
    const st = roundedShape([[0.2, 0.0], [1.02, 0.0], [1.02, 0.001], [0.2, 0.001]], 0);
    void st;
  }
  // Accent stripes over the hood (thin raised strips following the profile)
  for (const x of [-0.14, 0.14]) {
    const path = new THREE.CatmullRomCurve3([V3(x, 0.842, 0.2), V3(x, 0.84, 0.45), V3(x, 0.8, 0.66), V3(x, 0.74, 0.86), V3(x, 0.675, 1.02), V3(x, 0.57, 1.18)]);
    b.add(new THREE.TubeGeometry(path, 24, 0.035, 6, false), 'accent', M([0, 0, 0], [0, 0, 0], [1.6, 0.35, 1]));
  }
  // Front bumper (accent), with rubber end caps
  b.add(new THREE.CapsuleGeometry(0.075, 0.9, 6, 14), 'accent', M([0, 0.3, 1.26], [0, 0, PI / 2]));
  for (const x of [-0.46, 0.46]) b.add(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 8), MAT.chassis, M([x * 0.7, 0.3, 1.17], [PI / 2, 0, 0]));
  // Headlights
  for (const x of [-0.24, 0.24]) {
    b.add(new THREE.TorusGeometry(0.075, 0.022, 8, 20), MAT.chrome, M([x, 0.5, 1.235], [0.35, 0, 0]));
    b.add(sphere(0.07, 16, 10), MAT.lens, M([x, 0.5, 1.225], [0.35, 0, 0], [1, 1, 0.55]));
  }
  // Side pods (paint) with accent stripe + air intakes
  for (const sx of [-1, 1]) {
    b.add(new THREE.CapsuleGeometry(0.16, 0.43, 8, 18), 'paint', M([sx * 0.55, 0.43, 0.05], [PI / 2, 0, 0], [1.1, 1, 1]));
    b.add(new THREE.CapsuleGeometry(0.045, 0.5, 4, 10), 'accent', M([sx * 0.6, 0.555, 0.05], [PI / 2, 0, 0]));
    b.add(new RoundedBoxGeometry(0.06, 0.12, 0.08, 2, 0.02), MAT.chassis, M([sx * 0.7, 0.42, 0.44]));
  }
  // Seat (bucket)
  b.add(new RoundedBoxGeometry(0.66, 0.62, 0.15, 3, 0.07), MAT.seat, M([0, 0.76, -0.62], [-0.28, 0, 0]));
  b.add(new RoundedBoxGeometry(0.62, 0.13, 0.52, 3, 0.05), MAT.seat, M([0, 0.47, -0.32]));
  for (const sx of [-1, 1]) b.add(new RoundedBoxGeometry(0.1, 0.4, 0.5, 2, 0.045), MAT.seat, M([sx * 0.33, 0.62, -0.42], [-0.15, 0, 0]));
  // headrest accent piping
  b.add(new THREE.CapsuleGeometry(0.04, 0.5, 4, 10), 'accent', M([0, 1.06, -0.71], [-0.28, 0, PI / 2]));
  // Painted engine cowl with a recessed dark surround behind the twin pipes.
  b.add(new RoundedBoxGeometry(1.018, 0.48, 0.5, 3, 0.168), 'paint', M([0, 0.559, -0.848]));
  b.add(new RoundedBoxGeometry(0.688, 0.244, 0.22, 2, 0.105), MAT.chassis, M([0, 0.533, -0.996]));
  for (const x of [-0.18, 0.18]) {
    b.add(new THREE.CylinderGeometry(0.1, 0.11, 0.12, 16), MAT.chrome, M([x, 0.77, -0.86]));
    b.add(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 16), MAT.chassis, M([x, 0.835, -0.86]));
  }
  b.add(new THREE.TorusGeometry(0.1, 0.03, 8, 20), MAT.chrome, M([0, 0.8, -0.72], [PI / 2 - 0.2, 0, 0]));
  addExhausts(b);
  // Spoiler
  {
    const wing = roundedShape([[-0.18, -0.02], [0.18, -0.03], [0.2, 0.02], [-0.16, 0.05]], 0.02);
    const wg = new THREE.ExtrudeGeometry(wing, { depth: 1.26, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3, curveSegments: 6 });
    wg.translate(0, 0, -0.63);
    wg.rotateY(-PI / 2); // shape x (chord) -> z, depth -> x
    b.add(smoothCurvedPart(wg), 'paint', M([0, 1.02, -1.08], [0.1, 0, 0]));
    for (const sx of [-1, 1]) {
      b.add(new RoundedBoxGeometry(0.08, 0.26, 0.44, 2, 0.035), 'accent', M([sx * 0.66, 1.0, -1.08], [0.06, 0, -sx * 0.23]));
      for (const [offset, width] of [[0.44, 0.063], [0.52, 0.025]]) {
        b.add(new THREE.BoxGeometry(width, 0.083, 0.015), 'accent', M([sx * offset, 1.055, -1.268], [0, 0, -sx * 0.34]));
      }
      b.add(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 8), MAT.chassis, M([sx * 0.26, 0.86, -1.02], [-0.25, 0, 0]));
    }
  }
  // Rear fenders over the rear wheels (paint) + accent trim
  const tailLight = stdMat(0xff305d, 0.23, 0.03, { emissive: 0xff1739, emissiveIntensity: 2.45 }, 'rearLens');
  for (const sx of [-1, 1]) {
    // Roll both lips of the mudguard into the wheel arch.
    const axle = fit.rear.radius - fit.lift;
    const fr = fit.rear.radius + 0.084, half = fit.rear.width / 2;
    const arch = new THREE.LatheGeometry([
      new THREE.Vector2(fr - 0.06, -half - 0.05), new THREE.Vector2(fr - 0.016, -half - 0.032),
      new THREE.Vector2(fr, -half + 0.036), new THREE.Vector2(fr, half - 0.036),
      new THREE.Vector2(fr - 0.016, half + 0.032), new THREE.Vector2(fr - 0.06, half + 0.05),
    ], 18, 0.25, 2.35);
    b.add(arch, 'paint', M([sx * K.rearX, axle, K.rearZ], [0, 0, PI / 2]));
    b.add(new THREE.TorusGeometry(fr - 0.049, 0.018, 5, 20, 2.35), 'accent', M([sx * (K.rearX + half + 0.049), axle, K.rearZ], [0, -PI / 2, 0.25, 'YXZ']));
    // Mount the light cluster on the trailing lip, clear of the rotating tire.
    const pod = sx * K.rearX;
    const y = axle + fr * .50, z = K.rearZ - fr;
    b.add(new RoundedBoxGeometry(.397,.221,.184,3,.076), 'paint', M([pod,y,z]));
    b.add(new RoundedBoxGeometry(.35,.172,.06,2,.029), MAT.chassis, M([pod,y,z-.078]));
    for (const dx of [-.079, .079]) {
      const x = pod + dx;
      b.add(new THREE.TorusGeometry(.069,.009,5,16), MAT.chrome, M([x,y,z-.109]));
      b.add(new THREE.TorusGeometry(.045,.018,6,16), tailLight, M([x,y,z-.117]));
      b.add(new THREE.CircleGeometry(.018,12), MAT.lens, M([x,y,z-.116],[0, PI, 0]));
    }
  }
  // Rear bumper
  b.add(new THREE.CapsuleGeometry(0.068, 0.83, 4, 12), 'accent', M([0, 0.31, -1.13], [0, 0, PI / 2]));
  b.add(new RoundedBoxGeometry(0.54, 0.104, 0.09, 1, 0.04), MAT.chassis, M([0, 0.282, -1.175]));
  for (let i = -2; i <= 2; i++) {
    b.add(new THREE.BoxGeometry(0.021, 0.082, 0.04), MAT.gunmetal, M([i * 0.081, 0.271, -1.216], [0, 0, i * 0.15]));
  }
  // Steering column + wheel base
  {
    const top = K.wheelC, base = V3(0, 0.6, 0.62);
    const d = top.clone().sub(base);
    b.add(new THREE.CylinderGeometry(0.03, 0.035, d.length(), 10), MAT.chassis, MQ(base.clone().add(top).multiplyScalar(0.5), qFromTo(Y_UP, d)));
  }
  return b.build();
}

// Steering wheel (rotating part)
function bikeBars(ch, st) {
  const b = new Builder();
  const glove = st.gloves ? MAT.white : stdMat(ch.skin,.6);
  b.add(new THREE.CylinderGeometry(.033,.033,.596,12), MAT.chrome, M([0,0,0],[0,0,PI/2]));
  for(const s of [-1,1]) {
    b.add(new THREE.CylinderGeometry(.044,.044,.148,10),MAT.rubber,M([s*.256,0,0],[0,0,PI/2]));
    for(let i=-1;i<=1;i++) b.add(sphere(.025,10,6),glove,M([s*.22+i*.034,.033,.033]));
    b.add(sphere(.071,14,10),glove,M([s*.223,.014,-.012]));
    b.add(sphere(.034,10,6),glove,M([s*.184,.062,-.032]));
  }
  return b.build();
}

function buildSteeringWheel(ch, st) {
  const b = new Builder();
  b.add(new THREE.TorusGeometry(K.wheelRad, 0.028, 10, 28), MAT.rubber);
  for (let i = 0; i < 3; i++) {
    const a = PI / 2 + (i / 3) * TAU + PI;
    b.add(new THREE.BoxGeometry(K.wheelRad, 0.035, 0.02), MAT.chassis, M([Math.cos(a) * K.wheelRad * 0.5, Math.sin(a) * K.wheelRad * 0.5, 0], [0, 0, a]));
  }
  b.add(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 16), 'accent', M([0, 0, -0.005], [PI / 2, 0, 0]));
  // gloves / hands
  const handMat = st.gloves ? MAT.white : stdMat(ch.skin, 0.6);
  for (const ph of [0.35, PI - 0.35]) {
    const p = V3(Math.cos(ph) * K.wheelRad, Math.sin(ph) * K.wheelRad, -0.03);
    for (let i=-1;i<=1;i++) b.add(sphere(.025,10,6),handMat,M([p.x*1.22,p.y+i*.032,p.z+.014]));
    b.add(sphere(0.064, 16, 12), handMat, M([p.x, p.y, p.z], [0, 0, 0], [1, 1, 0.85]));
    b.add(sphere(0.03, 10, 8), handMat, M([p.x * 0.8, p.y + 0.045, p.z - 0.035]));
  }
  return b.build();
}

// Driver torso (lean group, pivot at hips)
function buildTorso(ch, st, bike = false) {
  const b = new Builder();
  const wide = st.wide || 1;
  const pants = stdMat(hexShift(ch.color, 0.55, 0.9), 0.65);
  // torso
  b.add(sphere(0.27, 28, 20), 'paint', M([0, 0.3, 0], [0, 0, 0], [1.05 * wide, 1.12, 0.92]));
  // collar
  b.add(new THREE.TorusGeometry(0.12, 0.045, 8, 20), 'accent', M([0, 0.56, 0.0], [PI / 2 - 0.15, 0, 0]));
  b.add(sphere(.175,18,12),'accent',M([0,.33,.119],[0,0,0],[wide,1.13,.76]));
  // Racing harness, collar piping and centre zip.
  b.add(new THREE.TorusGeometry(.166,.024,8,24),'accent',M([0,.516,0],[PI/2,0,0]));
  for (const sx of [-1,1]) {
    b.add(sphere(.098,16,10),'paint',M([sx*.25*wide,.437,.022]));
    b.add(sphere(.105,16,7,0,TAU,0,1.49),'accent',M([sx*.25*wide,.44,.022],[0,0,-sx*.33],[1,.985,1]));
    for (const back of [1,-1]) {
      b.add(detailArc([[.178*sx*wide,.513,back*.078],[.119*sx*wide,.427,back*.199],
        [.078*sx*wide,.323,back*.234],[.071*sx*wide,.225,back*.225]],.025),pants);
      b.add(detailArc([[.175*sx*wide,.513,back*.093],[.115*sx*wide,.427,back*.218],
        [.081*sx*wide,.323,back*.253],[.068*sx*wide,.225,back*.244]],.011),'accent');
    }
  }
  b.add(detailArc([[0,.535,.158],[0,.421,.23],[0,.311,.25]],.009),pants);
  b.add(new RoundedBoxGeometry(.033,.057,.02,1,.008),MAT.gold,M([0,.469,.22]));
  // legs toward pedals
  for (const sx of [-1, 1]) {
    const hipP = V3(sx * 0.13, 0.08, 0.05);
    const knee = bike ? V3(sx*.322,.154,.453) : V3(sx*.16,.2,.45);
    const foot = bike ? V3(sx*.304,-.157,.274) : V3(sx*.14,.02,.8);
    const seg = (a0, a1, r) => { const d = a1.clone().sub(a0); b.add(new THREE.CapsuleGeometry(r, d.length(), 4, 10), pants, MQ(a0.clone().add(a1).multiplyScalar(0.5), qFromTo(Y_UP, d))); };
    seg(hipP, knee, 0.095);
    seg(knee, foot, 0.08);
    b.add(sphere(.099,16,10),'paint',M([foot.x,foot.y+.017,foot.z+.033],[0,0,0],[1,.86,1.51]));
    b.add(sphere(.096,14,8),'accent',M([foot.x,foot.y-.028,foot.z+.038],[0,0,0],[1,.46,1.53]));
    b.add(sphere(.096,14,8),pants,M([foot.x,foot.y-.05,foot.z+.038],[0,0,0],[1,.34,1.47]));
  }
  return b.build();
}

function detailArc(points,r,n=10) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>V3(...p))),n,r,6,false);
}

// Rounded toy mascots. Fur, face, headset and accents share a single
// vertex-coloured draw, including the details visible in the follow camera.
function buildHead(ch) {
  const b = new Builder();
  const mat = cached('mascot',()=>new THREE.MeshStandardMaterial({
    vertexColors:true,roughness:.59,metalness:0,
  }));
  const { id, skin, color, accent } = ch;
  const cream=0xfff5df, pink=0xff8089, ink=0x261c37, white=0xffffff;
  const frog=id==='frog', panda=id==='panda', bird=id==='penguin', shark=id==='shark';
  const tiger=id==='tiger', fox=id==='fox', bunny=id==='rabbit', bat=id==='bat';
  function ball(tint,x,y,z,w,h,d,roll=0,yaw=0,n=14) {
    b.add(sphere(1,n,Math.ceil(n*.7)),mat,M([x,y,z],[0,yaw,roll],[w,h,d]),tint);
  }
  function line(tint,points,radius) {
    b.add(detailArc(points,radius),mat,null,tint);
  }
  function ear(tint,x,y,z,w,h,d,tilt) {
    const geo=sphere(1,18,14);
    const p=geo.attributes.position;
    for(let j=0;j<p.count;j++) {
      const taper=1-.67*p.getY(j);
      p.setXYZ(j,p.getX(j)*taper,p.getY(j),p.getZ(j)*taper);
    }
    geo.computeVertexNormals();
    b.add(geo,mat,M([x,y,z],[0,0,tilt],[w,h,d]),tint);
  }
  b.push(M([0,.286,0]));
  const width=frog || panda ? .344 : .322;
  ball(skin,0,0,0,width,frog ? .239 : .288,.288,0,0,32);

  // Wide muzzle, feather bib or a little cream chin.
  if(frog || shark) ball(cream,0,-.106,.069,.29,.154,.223,0,0,24);
  else if(!bird) ball(cream,0,-.118,.16,.209,.136,.143,0,0,24);
  for(const s of [-1,1]) {
    if (bat) {
      ear(0x51328e,s*.251,.237,-.025,.124,.218,.084,-s*.66);
      ear(0xff8dcc,s*.258,.245,.029,.082,.148,.044,-s*.66);
      ball(0x51328e,s*.234,.11,-.137,.058,.175,.059,-s*.98);
      ball(cream,s*.097,-.007,.217,.129,.164,.062,-s*.16,s*.37);
    } else if (fox) {
      ear(0x632d32,s*.216,.277,-.022,.111,.209,.092,-s*.29);
      ear(skin,s*.211,.262,.004,.108,.182,.09,-s*.36);
      ear(0xffd9ae,s*.216,.279,.062,.067,.128,.035,-s*.36);
      ball(cream,s*.158,-.088,.157,.149,.094,.084,s*.39,s*.58);
    } else if(panda || tiger) {
      const edge=panda ? ink : 0x69342c;
      ball(edge,s*.229,.211,-.027,.117,.118,.089);
      ball(tiger ? cream : 0x74526a,s*.236,.223,.039,.069,.071,.028);
      if(panda) ball(ink,s*.137,.015,.237,.092,.126,.038,s*.47,s*.42,20);
    } else if(bunny) {
      ball(skin,s*.136,.369,-.038,.09,.218,.078,-s*.22);
      ball(0xf45f93,s*.142,.39,.014,.052,.166,.036,-s*.22);
    } else if(bird) {
      ball(cream,s*.094,-.025,.173,.164,.21,.115,-s*.12,s*.34,24);
      ball(skin,s*.039,.26,-.012,.048,.116,.052,-s*.55);
    } else if(frog) {
      ball(skin,s*.155,.166,.084,.145,.147,.135);
      ball(cream,s*.152,.187,.176,.115,.116,.068);
      ball(0x388649,s*.042,.026,.283,.012,.019,.009);
    }
    if(tiger) {
      for(const y of [.091,.14]) ball(0x562633,s*.245,y,.12,.077,.015,.041,-s*.38,s*.64);
      for(const y of [.099,.166]) ball(0x562633,s*.184,y,-.174,.092,.02,.038,s*.25,-s*.74);
    }
    if(shark) {
      for(let j=0;j<3;j++) ball(0x2070ae,s*(.24+j*.021),-.024,.195-j*.029,.01,.039,.013,-s*.15);
    }

    // Elliptical eyes, iris crescent and twin catchlights.
    const x=s*(frog ? .152 : .119),y=frog ? .188 : .034,z=frog ? .236 : bird ? .281 : panda ? .268 : .264;
    const yaw=frog ? s*.13 : s*.33;
    if(panda) ball(cream,x,y,z,.057,.076,.025,0,yaw);
    ball(ink,x,y,z+.012,.047,.067,.026,0,yaw,20);
    ball(0x684057,x,y-.036,z+.027,.029,.024,.013,0,yaw);
    ball(white,x-.011,y+.025,z+.037,.017,.019,.009);
    ball(white,x+.015,y-.023,z+.036,.007,.008,.006);
    if(!panda && !frog && !bird) {
      ball(fox || tiger ? cream : ink,s*.127,.134,.224,.042,.015,.015,s*(bat ? .31 : -.12),s*.44);
    }
    ball(panda ? 0xff9483 : pink,s*(frog ? .209 : .188),frog ? .01 : -.062,
      frog ? .227 : bird ? .242 : .232,.047,.023,.018,s*.12,s*.66);
  }
  if (tiger) {
    for(const s of [-1,0,1]) {
      const x=s*.079;
      const radius=.28*Math.sqrt(1-(x/.322)**2);
      line(0x562633,Array.from({length:11},(_,j)=>{
        const a=(j-5)*.187;
        return [x,radius*Math.cos(a),radius*Math.sin(a)];
      }),s ? .016 : .022);
    }
  }
  if (shark) {
    b.push(M([0,.286,-.042],[-.57,0,0]));
    ear(0x338bea,0,0,0,.045,.181,.125,0);
    b.pop();
  } else if (frog) {
    line(0x387941,[[0,.213,-.04],[.008,.298,-.03],[.02,.347,-.03]],.018);
    ball(0xffc31b,.09,.383,-.032,.105,.047,.051,.52);
    ball(0xd0f536,-.061,.369,-.034,.102,.042,.05,-.42);
    for(const s of [-1,1]) {
      ball(0x4eaa3c,.128*s,.127,-.198,.048,.048,.025,0,-s*.38);
      ball(0xc1f646,.202*s,.074,-.209,.031,.028,.016,0,-s*.7);
    }
  }
  if (bird) {
    ball(0xe9751b,0,-.083,.292,.069,.03,.054);
    ball(0xffb92a,0,-.052,.30,.084,.034,.065);
  } else if(frog || shark) {
    const h=frog ? -.015 : -.055;
    line(ink,[[-.143,h,.258],[-.073,h-.029,.284],[0,h-.034,.296],[.073,h-.029,.284],[.143,h,.258]],.008);
    if (shark) for(const s of [-1,1]) ear(white,s*.073,h-.045,.289,.016,.022,.012,PI);
  } else {
    for(const s of [-1,1]) {
      ball(cream,s*.047,-.066,.285,.074,.059,.047);
      line(ink,[[0,-.064,.333],[s*.035,-.086,.332],[s*.072,-.072,.329]],.006);
      if (bat) ear(white,s*.058,-.096,.333,.012,.018,.012,PI);
      if (tiger || fox) for(let i=0;i<3;i++) ball(0x9b5e46,s*(.087+i*.007),-.044-i*.014,.325-i*.002,.005,.005,.005);
    }
    ball(bunny ? 0xdc4c73 : ink,0,-.038,.33,.042,.031,.028);
    ball(white,-.011,-.027,.354,.011,.006,.004);
  }
  // Headset strap follows the occiput and stops at the two ear cups.
  const strap = (h,r,tint) => {
    const points=Array.from({length:15},(_,j)=>{
      const a=j*PI/14;
      return [width*.975*Math.cos(a),h+.033*Math.sin(a),-.28*Math.sin(a)];
    });
    b.add(detailArc(points,r,30),mat,null,tint);
  };
  strap(-.066,.035,ink);
  strap(-.068,.036,color);
  strap(-.039,.015,accent);
  for(const s of [-1,1]) {
    ball(ink,s*(width-.017),-.066,0,.051,.109,.107);
    ball(color,s*(width+.011),-.066,0,.049,.097,.095);
    ball(accent,s*(width+.048),-.066,0,.017,.066,.066);
    ball(color,s*(width+.057),-.066,0,.014,.043,.043);
  }
  b.add(new RoundedBoxGeometry(.12,.096,.036,2,.015),mat,M([0,-.035,-.308]),ink);
  for(const x of [-.026,.016]) b.add(new RoundedBoxGeometry(.024,.06,.013,1,.005),mat,M([x,-.035,-.33],[0,0,-.35]),accent);
  b.pop();
  return b.build();
}

const _kartTpl = new Map();
function kartTemplate(ch) {
  const key = `${ch.id}:${ch.color}:${ch.accent}:${ch.skin}`;
  let t = _kartTpl.get(key);
  if (t) return t;
  const st = styleFor(ch);
  t = {
    steer: buildSteeringWheel(ch, st),
    torso: buildTorso(ch, st),
    head: buildHead(ch),
    st,
  };
  _kartTpl.set(key, t);
  return t;
}

// A tapered sleeve bends at the elbow and follows the rotating handle bars.
// Bands, seam, glove cuff and sleeve use one vertex-coloured mesh per arm.
const ARM_LEN = .60;
function sleeve(ch,st) {
  const rings = [[.005,-.306],[.069,-.27],[.083,-.22],[.085,-.198],[.086,-.17],
    [.081,-.151],[.082,-.14],[.076,-.07],[.079,-.021],[.075,.009],[.077,.03],
    [.071,.097],[.075,.14],[.074,.17],[.065,.184],[.076,.192],[.077,.23],[.055,.264],[.003,.283]];
  const geo = new THREE.LatheGeometry(rings.map(([x,y])=>new THREE.Vector2(x,y)),14);
  const p = geo.attributes.position;
  for (let i=0;i<p.count;i++) {
    const t = p.getY(i)/ARM_LEN+.5;
    p.setZ(i,p.getZ(i)+.095*Math.sin(PI*t)**2);
  }
  geo.computeVertexNormals();
  const cloth=geo.toNonIndexed();
  geo.dispose();
  const pos=cloth.attributes.position;
  const attr=new THREE.BufferAttribute(new Uint8Array(pos.count*3),3,true);
  const color=new THREE.Color();
  for (let i=0;i<pos.count;i+=3) {
    const y=(pos.getY(i)+pos.getY(i+1)+pos.getY(i+2))/3;
    const band=(y>-.198 && y<-.17)||(y>-.151 && y<-.14)||(y>.14 && y<.17);
    const shadow=(y>-.021 && y<.03)||(y>.17 && y<.192);
    color.setHex(y>.192 ? (st.gloves ? 0xfff9ed : ch.skin) : band ? ch.accent : ch.color);
    if (shadow) color.multiplyScalar(.38);
    for(let j=0;j<3;j++) attr.setXYZ(i+j,color.r,color.g,color.b);
  }
  cloth.setAttribute('color',attr);
  cloth.userData.shared=true;
  return cloth;
}

function charIndex(ch) {
  const i = CHARACTERS.findIndex((c) => c.id === ch.id);
  return i >= 0 ? i + 1 : 1 + (Math.abs([...String(ch.id)].reduce((a, c) => a * 31 + c.charCodeAt(0), 7)) % 9);
}

// ---------------------------------------------------------------------------------------------
// createKartModel
// ---------------------------------------------------------------------------------------------
const motionStates = new WeakMap();

export function createKartModel(character, kit = 0, color) {
  const finish = livery(color);
  const [type, tires, wing, dive, float] = unpackKit(kit);
  const bike = type === 1;
  const ch = normChar(character);
  const tpl = kartTemplate(ch);
  const st = tpl.st;

  // per-kart materials (so star mode emissive does not leak to other karts)
  const paint = new THREE.MeshPhysicalMaterial({
    color: finish.color, roughness: 0.31, metalness: 0.014, clearcoat: 0.79, clearcoatRoughness: 0.19,
    envMap: envMap(), envMapIntensity: 0.52, emissive: 0x000000, side: THREE.DoubleSide,
  });
  const accent = new THREE.MeshPhysicalMaterial({
    color: finish.accent, roughness: 0.32, metalness: 0.04, clearcoat: 0.75, clearcoatRoughness: 0.14,
    envMap: envMap(), envMapIntensity: 0.68, emissive: 0x000000,
  });
  // A broad studio highlight and soft fill keep the colour legible against
  // the changing HDR sky. Preserve the physical lighting and star emission.
  paint.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float facing = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
      float key = dot(normal, vec3(-0.46, 0.68, 0.57));
      float wrap = smoothstep(-0.6, 0.8, key);
      vec3 fill = diffuseColor.rgb * mix(vec3(0.75, 0.57, 0.89), vec3(1.48, 1.32, 1.28), wrap);
      outgoingLight = mix(outgoingLight, fill + totalEmissiveRadiance, 0.52);
      // A wide pearlescent softbox above the kart and a narrow edge light.
      vec2 panel = (normal.xy - vec2(-0.46, 0.68)) * vec2(2.75, 6.5);
      float highlight = (1.0 - smoothstep(0.23, 1.0, dot(panel, panel))) * facing;
      float gloss = smoothstep(0.84, 1.0, key);
      outgoingLight += vec3(1.0, 0.83, 0.91) * (0.34 * gloss * gloss + 0.79 * highlight);
      outgoingLight += vec3(0.44, 0.42, 0.64) * (1.0 - smoothstep(0.0, 0.43, facing)) * smoothstep(-0.62, 0.38, normal.y);
      #include <opaque_fragment>`);
  };
  const slots = { paint, accent };
  // Uniforms, headgear and trim belong to the racer. They never use body paint.
  const uniform = {
    paint: stdMat(ch.color, .55, 0, {envMapIntensity:.36}, 'suit'),
    accent: stdMat(ch.accent, .49, 0, null, 'piping'),
  };
  const ownMats = [paint, accent];
  function setPaint(value) {
    Object.assign(finish,livery(value));
    paint.color.setHex(finish.color);
    accent.color.setHex(finish.accent);
  }

  const root = new THREE.Group();
  root.name = `kartModel-${ch.id}`;
  const visual = new THREE.Group();   // shrink scale lives here? (root is scaled by setShrunk)
  root.add(visual);
  const body = new THREE.Group();     // suspended body (bob / roll / pitch)
  visual.add(body);

  const fit = wheelFit(type, tires);
  body.position.y = fit.lift;
  body.add(instantiate(chassisTemplate(type,fit), slots));

  // decals
  const num = charIndex(ch);
  if (!bike) {
    const plate = new THREE.Mesh(cachedGeo('plate', () => new THREE.PlaneGeometry(0.258, 0.148)), decalMat(tailPlate(num)));
    plate.position.set(0, 0.523, -1.11);
    plate.rotation.y = PI;
    body.add(plate);
  }
  if (type === 0) {
    const numMat = decalMat(numberDecalTex(num, 0x202849, 0xffbd28));
    const decalGeo = cachedGeo('decalCircle', () => new THREE.CircleGeometry(0.15, 28));
    const hoodDecal = new THREE.Mesh(decalGeo, numMat);
    hoodDecal.position.set(0, 0.748, 0.8);
    hoodDecal.rotation.set(-PI / 2 + 0.29, 0, PI);
    body.add(hoodDecal);
    for (const sx of [-1, 1]) {
      const d = new THREE.Mesh(decalGeo, numMat);
      d.scale.setScalar(0.9);
      d.position.set(sx * 0.432, 0.56 + Math.max(0,fit.lift), 0.62);
      d.rotation.set(0, sx * PI / 2, 0);
      body.add(d);
    }
    const nameMat = decalMat(nameDecalTex(ch.name, 0x202849, 0xffffff));
    const nameDecal = new THREE.Mesh(cachedGeo('decalName', () => new THREE.PlaneGeometry(1.1, 0.275)), nameMat);
    // wing top: wing centre y=1.02, rotated x=0.1, top surface ~ +0.05
    nameDecal.position.set(0, 1.02 + 0.058, -1.08 + 0.005);
    nameDecal.rotation.set(-PI / 2 + 0.1, 0, PI, 'XYZ');
    body.add(nameDecal);
  }

  // Steering wheel
  const steerBase = new THREE.Group();
  steerBase.position.copy(K.wheelC);
  steerBase.rotation.x = K.wheelTilt;
  const steerSpin = new THREE.Group();
  steerBase.add(steerSpin);
  if (bike) {
    tpl.bars ??= bikeBars(ch,st);
    tpl.saddle ??= buildTorso(ch,st,true);
    steerBase.rotation.x = 0;
  }
  steerSpin.add(instantiate(bike ? tpl.bars : tpl.steer, slots));
  body.add(steerBase);

  // Driver
  const driver = new THREE.Group();
  driver.position.copy(K.hip);
  body.add(driver);
  driver.add(instantiate(bike ? tpl.saddle : tpl.torso, uniform));
  const head = new THREE.Group();
  head.position.copy(K.neck);
  head.scale.setScalar(1.28);
  driver.add(head);
  head.add(instantiate(tpl.head, uniform));
  // Arms (dynamic: shoulder -> hand on the steering wheel)
  const arms = [];
  for (const sx of [1, -1]) {
    tpl.sleeve ??= sleeve(ch,st);
    const mesh = new THREE.Mesh(tpl.sleeve, cached('sleeve',()=>new THREE.MeshStandardMaterial({vertexColors:true,roughness:.54})));
    mesh.name = 'driver-sleeve';
    mesh.castShadow = true;
    body.add(mesh);
    arms.push({ mesh, sx, shoulder: V3(sx * 0.25 * (st.wide || 1), 0.44, 0.02), hand: bike ? V3(sx*.223,.014,-.012) : V3(Math.cos(sx > 0 ? 0.35 : PI - 0.35) * K.wheelRad * 0.95, Math.sin(0.35) * K.wheelRad - 0.02, -0.06) });
  }

  // Wheels
  const wheels = [];
  // Effects consume the same axle locations and tire sizes that build the mesh.
  const footprint = { width: [.93,.59,1.06,.88,.98][type], offset:0, tread:0 };
  const makeWheel = (name, side, front) => {
    const pivot = new THREE.Group();
    const { radius:R, width:W } = front ? fit.front : fit.rear;
    const x = bike ? 0 : side * (front ? K.frontX : K.rearX);
    const z = bike ? (front ? .825 : -.833) : (front ? K.frontZ : K.rearZ);
    pivot.position.set(x, R, z);
    if (x >= 0) footprint[front ? 'front' : 'rear'] = { x, z, radius:R, width:W, pivot };
    const flip = new THREE.Group();
    if (x < 0) flip.rotation.y = PI; // outer face toward -X on the right side
    const spin = new THREE.Group();
    pivot.add(flip); flip.add(spin);
    spin.add(instantiate(wheelTemplate(R, W, 0xffca44, 0x384065, tires, bike), slots));
    visual.add(pivot);
    wheels.push({ pivot, spin, R, front, dirSign: x < 0 ? -1 : 1 });
    const a = new THREE.Object3D();
    a.name = name;
    a.position.set(x, 0, z);
    root.add(a);
    return a;
  };
  const anchors = {
    wheelRL: makeWheel('wheelRL', 1, false),
    wheelRR: bike ? null : makeWheel('wheelRR', -1, false),
    wheelFL: makeWheel('wheelFL', 1, true),
    wheelFR: bike ? null : makeWheel('wheelFR', -1, true),
  };
  if (bike) {
    // One tire print, with the two FX emitters at opposite edges of its contact patch.
    for (const axle of ['F','R']) {
      const left=anchors['wheel'+axle+'L'];
      const right=left.clone();
      right.name='wheel'+axle+'R';
      left.position.x=.055;
      right.position.x=-.055;
      root.add(right);
      anchors[right.name]=right;
    }
  }
  {
    for (const [name, x] of [['exhaustL', 0.22], ['exhaustR', -0.22]]) {
      const o = new THREE.Object3D();
      o.name = name;
      o.position.copy(exhaustMouth(x));
      o.quaternion.copy(qFromTo(Z_FWD, EXHAUST_AXIS));
      body.add(o);
      anchors[name] = o;
    }
    const ih = new THREE.Object3D();
    ih.name = 'itemHold';
    ih.position.set(0, ITEM_TRAIL_HEIGHT, -ITEM_TRAIL_DISTANCE);
    root.add(ih);
    anchors.itemHold = ih;
  }

  // ---- animation state
  const S = {
    steer: 0, bank: 0, heading: undefined, prevSpeed: 0, accel: 0, rev: 0, revPhase: num * 1.7,
    pitch: 0, pitchV: 0, roll: 0, rollV: 0, bob: 0, bobV: 0,
    lean: 0, headYaw: 0, headRoll: 0, wasAir: false, starOn: false,
    lookTimer: 4 + Math.random() * 8, lookPhase: 0, lookSide: 1, dizzy: 0, time: 0,
  };
  const _v = V3(), _h = V3(), _d = V3(), _m = new THREE.Matrix4();
  const starCol = new THREE.Color();

  // Transfer the suspension, steering and wheel phase across a live parts
  // swap. Material state stays with its own mesh. Bikes have only two wheels.
  motionStates.set(root, { state: S, wheels });
  function inheritMotion(model) {
    const previous = motionStates.get(model.root);
    if (!previous) return;
    Object.assign(S, previous.state, { starOn: S.starOn });
    for (const wheel of wheels) {
      const source = previous.wheels.find(w => w.front === wheel.front);
      if (source) wheel.spin.rotation.x = source.spin.rotation.x * source.dirSign * wheel.dirSign;
    }
  }

  function updateArms() {
    driver.updateMatrix();
    steerBase.updateMatrix();
    steerSpin.updateMatrix();
    _m.multiplyMatrices(steerBase.matrix, steerSpin.matrix);
    for (const arm of arms) {
      _v.copy(arm.shoulder).applyMatrix4(driver.matrix);
      _h.copy(arm.hand).applyMatrix4(_m);
      _d.subVectors(_h, _v);
      const len = _d.length();
      if (len < 1e-4) continue;
      arm.mesh.position.addVectors(_v, _h).multiplyScalar(0.5);
      arm.mesh.quaternion.setFromUnitVectors(Y_UP, _d.multiplyScalar(1 / len));
      const s = len / ARM_LEN;
      arm.mesh.scale.set(1, s, 1);
    }
  }
  updateArms();

  function animate(o = {}) {
    try {
      const dt = clamp(fin(o.dt, 1 / 60), 0, 0.1);
      const speed = fin(o.speed, 0);
      const steer = clamp(fin(o.steer, 0), -1, 1);
      const drifting = !!o.drifting;
      const driftDir = fin(o.driftDir, 0) >= 0 ? 1 : -1;
      const airborne = !!o.airborne;
      const spin = clamp(fin(o.spin, 0), 0, 1);
      const launchRev = clamp(fin(o.launchRev, 0), 0, 1);
      const time = fin(o.time, S.time + dt);
      S.time = time;
      const sf = clamp(Math.abs(speed) / 38, 0, 1.6);

      S.steer = damp(S.steer, steer, 14, dt);

      // wheels
      if (S.rev !== launchRev) {
        S.rev = damp(S.rev, launchRev, 22, dt);
        if (Math.abs(S.rev - launchRev) < 0.001) S.rev = launchRev;
      }
      const rearSpeed = drifting ? 0 : launchRev > 0 ? 11 * S.rev : speed;
      const steerAng = -S.steer * 0.42 * (o.gliding ? 0.15 : drifting ? 0.6 : 1);
      for (const w of wheels) {
        const roll = (w.front ? speed : rearSpeed) * dt / w.R;
        w.spin.rotation.x = (w.spin.rotation.x + roll * w.dirSign) % TAU;
        if (w.front) w.pivot.rotation.y = steerAng;
      }

      // longitudinal accel for pitch
      const acc = dt > 0 ? (speed - S.prevSpeed) / dt : 0;
      S.prevSpeed = speed;
      S.accel = damp(S.accel, clamp(acc, -80, 80), 6, dt);

      let tPitch = -clamp(S.accel * 0.0018, -0.05, 0.05);
      if (o.boosting) tPitch -= 0.06;
      if (airborne) tPitch -= 0.04;
      let tRoll = -S.steer * sf * 0.05;
      if (drifting) tRoll = -driftDir * 0.06 * Math.min(1, sf + 0.3);
      // Air attitude is shared with the wing on the outer kart pivot.
      if (o.gliding) tPitch = tRoll = 0;
      if (bike) {
        // Bank the wheels and chassis together. The kart suspension's outward
        // body sway would fight the rider if it were also applied to the bike.
        tRoll = 0;
        // A short drift hop carries the bank into the slide. Ramps use the air pose.
        const banking = (!airborne || o.hopping) && !o.gliding && !o.water && !o.hit;
        // Exclude the rotation of the road itself from the rider's lean.
        const delta = S.heading - o.heading + (o.roadTurn ?? 0);
        const yawRate = Number.isFinite(delta) && dt > 0
          ? Math.atan2(Math.sin(delta),Math.cos(delta)) / dt : steer * 1.58;
        S.heading = o.heading;
        const target = bikeBank(S.steer, yawRate, speed, drifting ? driftDir : 0, banking);
        S.bank = damp(S.bank, target, banking ? 12 : 19, dt);
        const angle = S.bank;
        visual.rotation.z = angle;
        visual.position.y = tireLift(angle,footprint.rear.width);
        footprint.tread = -Math.sin(angle) * footprint.rear.width * .48;
        footprint.offset = -Math.sin(angle) * .54;
        const edge = footprint.rear.width * .23;
        anchors.wheelRL.position.x = footprint.tread + edge;
        anchors.wheelRR.position.x = footprint.tread - edge;
      }

      // springs (slightly underdamped for a bouncy, toy-like feel)
      const k = 140, c = 13;
      S.pitchV += ((tPitch - S.pitch) * k - S.pitchV * c) * dt; S.pitch += S.pitchV * dt;
      S.rollV += ((tRoll - S.roll) * k - S.rollV * c) * dt; S.roll += S.rollV * dt;

      // suspension bob: road buzz + landing compression
      if (S.wasAir && !airborne) S.bobV -= 1.4 + Math.min(1.5, sf);
      S.wasAir = airborne;
      const buzz = airborne ? 0.03 : (Math.sin(time * 23.0) * 0.5 + Math.sin(time * 37.0) * 0.5) * 0.006 * Math.min(1, sf * 1.5);
      S.bobV += ((buzz - S.bob) * 220 - S.bobV * 14) * dt; S.bob += S.bobV * dt;
      S.bob = clamp(S.bob, -0.12, 0.08);

      // Engine vibration is confined to the sprung body. The wheels stay on the road.
      if (S.rev > 0) S.revPhase = (S.revPhase + dt * (45 + 27 * S.rev)) % TAU;
      const revShake = S.rev * 0.6 * (reduceMotion?.matches ? 0.32 : 1);
      const revX = revShake ? Math.sin(S.revPhase) * revShake : 0;
      const revY = revShake ? Math.cos(S.revPhase * 2) * revShake : 0;
      body.position.x = revX * 0.022;
      body.position.y = fit.lift + S.bob + revY * 0.014;
      if (!bike) footprint.offset = -Math.sin(S.roll) * .42;
      body.rotation.set(S.pitch + revY * 0.025, 0, S.roll + revX * 0.021);

      // driver lean + head
      const tLean = bike ? S.bank * .31
        : drifting ? driftDir * 0.22 : S.steer * 0.14 * Math.min(1, sf + 0.35);
      S.lean = damp(S.lean, tLean, 8, dt);

      // dizzy wobble while spun out (the Kart rotates the body group itself)
      S.dizzy = damp(S.dizzy, spin > 0 && spin < 1 ? 1 : 0, spin > 0 ? 12 : 3, dt);
      const dz = S.dizzy;
      driver.rotation.set((bike ? .17 : 0) + Math.sin(time * 9) * 0.06 * dz, Math.sin(time * 7) * 0.15 * dz, S.lean + Math.sin(time * 12) * 0.12 * dz);

      // occasional glance back over the shoulder (charm)
      S.lookTimer -= dt;
      let lookYaw = 0;
      if (S.lookTimer <= 0 && S.lookPhase <= 0) {
        if (Math.abs(steer) < 0.25 && !drifting && sf > 0.3 && !airborne) { S.lookPhase = 1.1; S.lookSide = Math.random() < 0.5 ? -1 : 1; }
        S.lookTimer = 7 + Math.random() * 10;
      }
      if (S.lookPhase > 0) {
        S.lookPhase -= dt;
        const p = 1 - S.lookPhase / 1.1;
        lookYaw = Math.sin(clamp(p, 0, 1) * PI) * 1.5 * S.lookSide;
        if (drifting || Math.abs(steer) > 0.6) S.lookPhase = 0;
      }
      const gaze = bike && drifting ? driftDir : S.steer;
      S.headYaw = damp(S.headYaw, -gaze * .38 + lookYaw + Math.sin(time * 10) * .5 * dz, 10, dt);
      const headBank = bike ? -S.bank * .48 : S.steer * .1 + (drifting ? driftDir * .1 : 0);
      S.headRoll = damp(S.headRoll, headBank, 10, dt);
      head.rotation.set(-0.04 + (airborne ? -0.1 : 0) + (o.boosting ? -0.06 : 0), S.headYaw, S.headRoll, 'YXZ');

      // steering wheel
      if (bike) steerSpin.rotation.y = steerAng;
      else steerSpin.rotation.z = S.steer;
      updateArms();

      // star: rainbow emissive cycling
      const star = !!o.star;
      if (star) {
        const hue = (time * 1.6) % 1;
        starCol.setHSL(hue, 1, 0.5);
        paint.color.copy(starCol);
        paint.emissive.copy(starCol);
        paint.emissiveIntensity = 0.35 + Math.sin(time * 20) * 0.1;
        starCol.setHSL((hue + 0.5) % 1, 1, 0.5);
        accent.color.copy(starCol);
        accent.emissive.copy(starCol);
        accent.emissiveIntensity = 0.35;
        S.starOn = true;
      } else if (S.starOn) {
        paint.emissive.setHex(0); accent.emissive.setHex(0);
        paint.color.setHex(finish.color); accent.color.setHex(finish.accent);
        paint.emissiveIntensity = 1; accent.emissiveIntensity = 1;
        S.starOn = false;
      }
    } catch (err) {
      if (!S.warned) { console.warn('[models] animate failed', err); S.warned = true; }
    }
  }

  function setShrunk(scale) {
    const s = fin(scale, 1);
    root.scale.setScalar(s > 0 ? s : 1);
  }

  function dispose() {
    try { root.parent?.remove(root); } catch { /* ignore */ }
    for (const m of ownMats) m.dispose();
    ownMats.length = 0;
  }

  // Shadow texels are ~7 cm wide. Only submit the silhouette, not the eyes,
  // wheel hardware, small trim, badges or decals in the shadow pass.
  const tire = tires === 1 ? MAT.rubber : tireMat();
  const chassis = MAT.chassis;
  root.traverse((o) => {
    if (!o.isMesh) return;
    const mat = o.material;
    const radius = o.geometry.boundingSphere?.radius ?? 0;
    o.castShadow = mat === tire || (mat === paint && o.parent !== body) ||
      (mat === chassis && radius > 0.7) ||
      (o.parent?.parent === head && !mat.transparent && !mat.alphaTest && radius >= 0.31);
  });

  function setPaintReflection(reflection = null) {
    const map = reflection ?? envMap();
    if (paint.envMap === map) return;
    paint.envMap = accent.envMap = map;
    paint.envMapIntensity = reflection ? 0.46 : 0.52;
    accent.envMapIntensity = reflection ? 0.55 : 0.68;
    paint.needsUpdate = accent.needsUpdate = true;
  }

  return { root, kit, footprint, rideLift: fit.lift, livery: finish, setPaint, equipment: { type, tires, wing, dive, float }, anchors, animate, inheritMotion, setShrunk, setPaintReflection, dispose, character: ch, parts: { body, driver, head, wheels: wheels.map((w) => w.pivot) } };
}

const _geos = new Map();
function cachedGeo(key, make) {
  let g = _geos.get(key);
  if (!g) { g = make(); g.userData.shared = true; _geos.set(key, g); }
  return g;
}

// ---------------------------------------------------------------------------------------------
// Items
// ---------------------------------------------------------------------------------------------
const _itemTpl = new Map();
function itemTemplate(type, make) {
  let t = _itemTpl.get(type);
  if (!t) { t = make(); _itemTpl.set(type, t); }
  return t;
}

function itemBoxFaceTex() {
  return cachedTex('itemboxface', (g, w, h) => {
    g.clearRect(0, 0, w, h);
    // faint inner fill
    g.fillStyle = 'rgba(255,255,255,0.10)';
    g.fillRect(0, 0, w, h);
    // rainbow frame
    const grd = g.createLinearGradient(0, 0, w, h);
    ['#ff1744', '#ff9100', '#ffea00', '#00e676', '#00b0ff', '#d500f9', '#ff1744'].forEach((c, i, a) => grd.addColorStop(i / (a.length - 1), c));
    g.strokeStyle = grd;
    g.lineWidth = 26;
    roundRectPath(g, 13, 13, w - 26, h - 26, 22);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.lineWidth = 4;
    roundRectPath(g, 28, 28, w - 56, h - 56, 14);
    g.stroke();
    // "?" with glow
    g.font = `900 ${Math.round(h * 0.62)}px "Arial Black", "Lilita One", Arial, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = 'rgba(255,255,255,1)';
    g.shadowBlur = 24;
    g.lineWidth = 14; g.lineJoin = 'round';
    const qg = g.createLinearGradient(0, h * 0.2, 0, h * 0.8);
    qg.addColorStop(0, '#ff9100'); qg.addColorStop(1, '#ff1744');
    g.strokeStyle = qg;
    g.strokeText('?', w / 2, h / 2 + h * 0.04);
    g.shadowBlur = 0;
    g.fillStyle = '#ffffff';
    g.fillText('?', w / 2, h / 2 + h * 0.04);
  }, 256, 256);
}

function buildItemBox() {
  const size = 1.5;
  const tex = itemBoxFaceTex();
  const shell = cached('itembox:shell', () => new THREE.MeshPhysicalMaterial({
    color: 0xffffff, map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.22,
    transparent: true, opacity: 1, roughness: 0.08, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.05,
    iridescence: 1, iridescenceIOR: 1.8, iridescenceThicknessRange: [200, 900],
    envMap: envMap(), envMapIntensity: 1.3, side: THREE.DoubleSide, depthWrite: false,
  }));
  const coreMat = cached('itembox:core', () => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  const glassGeo = cachedGeo('itembox:geo', () => new RoundedBoxGeometry(size, size, size, 4, 0.16));
  const coreGeo = cachedGeo('itembox:core', () => new THREE.IcosahedronGeometry(0.42, 1));
  const haloGeo = cachedGeo('itembox:halo', () => new THREE.SphereGeometry(0.62, 20, 14));
  const haloMat = cached('itembox:halo', () => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }));

  const root = new THREE.Group();
  root.name = 'item_box';
  const box = new THREE.Mesh(glassGeo, shell);
  box.renderOrder = 2;
  box.castShadow = false;
  const core = new THREE.Mesh(coreGeo, coreMat);
  const halo = new THREE.Mesh(haloGeo, haloMat);
  root.add(halo, core, box);
  // Animated rainbow hue on shared materials (cheap & idempotent per frame)
  const col = new THREE.Color();
  core.onBeforeRender = () => {
    const t = performance.now() / 1000;
    col.setHSL((t * 0.35) % 1, 1, 0.6);
    coreMat.color.copy(col);
    haloMat.color.setHSL((t * 0.35 + 0.3) % 1, 1, 0.6);
    shell.emissive.setHSL((t * 0.2) % 1, 0.8, 0.6);
    core.rotation.set(t * 1.3, t * 1.7, 0);
    core.updateMatrix();
    core.matrixWorld.multiplyMatrices(root.matrixWorld, core.matrix);
  };
  return root;
}

function buildShellParts(color, spiky) {
  const b = new Builder();
  const R = 0.46;
  const dome = cached(`shell:${color}`, () => new THREE.MeshPhysicalMaterial({
    color, map: hexTexture(), roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05, envMap: envMap(), envMapIntensity: 1.0,
  }));
  const base = 0.17;
  b.add(sphere(R, 36, 18, 0, TAU, 0, PI / 2), dome, M([0, base, 0], [0, 0, 0], [1, 0.78, 1]));
  b.add(new THREE.TorusGeometry(R, 0.075, 12, 40), glossMat(0xffffff, 'shellrim'), M([0, base, 0], [PI / 2, 0, 0]));
  b.add(sphere(R * 0.98, 32, 10, 0, TAU, PI / 2, PI / 2), MAT.cream, M([0, base, 0], [0, 0, 0], [1, 0.32, 1]));
  if (spiky) {
    const spikeMat = glossMat(0xffffff, 'spike');
    const dirs = [[0, 0]];
    for (let i = 0; i < 6; i++) dirs.push([0.85, (i / 6) * TAU]);
    for (const [th, ph] of dirs) {
      const n = V3(Math.sin(th) * Math.cos(ph), Math.cos(th) * 0.78, Math.sin(th) * Math.sin(ph));
      const p = V3(n.x * R, n.y * R + base, n.z * R);
      const nn = V3(n.x / R, n.y / (0.78 * 0.78 * R), n.z / R).normalize();
      b.add(new THREE.ConeGeometry(0.07, 0.2, 12), spikeMat, MQ(p.clone().addScaledVector(nn, 0.06), qFromTo(Y_UP, nn)));
    }
  }
  return b.build();
}

function wingGeometry() {
  return cachedGeo('wing', () => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.quadraticCurveTo(0.2, 0.35, 0.55, 0.42);
    s.quadraticCurveTo(0.5, 0.32, 0.56, 0.28);
    s.quadraticCurveTo(0.45, 0.2, 0.52, 0.14);
    s.quadraticCurveTo(0.38, 0.06, 0.42, 0.0);
    s.quadraticCurveTo(0.2, -0.06, 0, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 8 });
    g.translate(0, 0, -0.015);
    return g;
  });
}

function buildShell(type) {
  const color = type === 'red_shell' ? 0xe0262d : type === 'blue_shell' ? 0x1e6bff : 0x22b33a;
  const parts = itemTemplate(type, () => buildShellParts(color, type === 'blue_shell'));
  const root = instantiate(parts, {});
  root.name = type;
  if (type === 'blue_shell') {
    const wm = glossMat(0xffffff, 'wing');
    const wings = [];
    for (const sx of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(sx * 0.42, 0.32, -0.05);
      const w = new THREE.Mesh(wingGeometry(), wm);
      w.castShadow = true;
      // shape x -> outward, shape y -> up; plane faces z; orient flat-ish
      w.rotation.set(0, sx > 0 ? 0 : PI, 0);
      pivot.add(w);
      root.add(pivot);
      wings.push({ pivot, sx });
    }
    const flap = () => {
      const t = performance.now() / 1000;
      for (const wg of wings) {
        wg.pivot.rotation.set(0.25, 0, wg.sx * (0.35 + Math.sin(t * 16) * 0.45));
        wg.pivot.updateMatrix();
        wg.pivot.matrixWorld.multiplyMatrices(root.matrixWorld, wg.pivot.matrix);
        wg.pivot.children[0].matrixWorld.multiplyMatrices(wg.pivot.matrixWorld, wg.pivot.children[0].matrix);
      }
    };
    wings[0].pivot.children[0].onBeforeRender = flap;
  }
  return root;
}

function buildBananaParts() {
  const b = new Builder();
  const peel = cached('banana:peel', () => new THREE.MeshPhysicalMaterial({ color: 0xffc400, roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.2, envMap: envMap(), envMapIntensity: 0.7, side: THREE.DoubleSide }));
  const brown = stdMat(0x6b4a1e, 0.7);
  const inner = stdMat(0xfff6c8, 0.6);
  const top = V3(0, 0.62, 0);
  // fruit stub (bent capsule)
  const stub = new THREE.CapsuleGeometry(0.12, 0.42, 8, 16);
  const p = stub.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    p.setX(i, p.getX(i) + 0.25 * Math.pow((y + 0.33) / 0.66, 2) * 0.35);
  }
  stub.computeVertexNormals();
  b.add(stub, inner, M([0, 0.42, 0]));
  // stem
  b.add(new THREE.CylinderGeometry(0.035, 0.05, 0.14, 10), brown, M([0.11, 0.76, 0], [0, 0, -0.3]));
  // peel flaps
  const n = 3;
  for (let i = 0; i < n; i++) {
    const phiC = (i / n) * TAU + 0.3;
    const d = V3(-Math.cos(phiC), 0, Math.sin(phiC));
    const axis = V3(-d.z, 0, d.x).normalize();
    const g = new THREE.SphereGeometry(0.3, 12, 14, phiC - 0.62, 1.24, 0, PI * 0.58);
    // taper the flap tips (narrow toward the pole & ends)
    const pa = g.attributes.position;
    for (let k = 0; k < pa.count; k++) {
      const x = pa.getX(k), y = pa.getY(k), z = pa.getZ(k);
      const t = 1 - y / 0.3; // 0 at pole
      const flare = 1 + Math.max(0, t - 0.7) * 1.2;
      pa.setXYZ(k, x * flare, y, z * flare);
    }
    g.computeVertexNormals();
    const mm = new THREE.Matrix4().makeTranslation(top.x, top.y, top.z)
      .multiply(new THREE.Matrix4().makeRotationAxis(axis, 0.38))
      .multiply(M([0, -0.3 * 1.8, 0], [0, 0, 0], [1.05, 1.8, 1.05]));
    b.add(g, peel, mm);
    // brown tip
    const tipDir = d.clone();
    const tipLocal = V3(tipDir.x * 0.3 * Math.sin(PI * 0.58) * 1.05 * 1.25, -0.3 * 1.8 + 0.3 * 1.8 * Math.cos(PI * 0.58), tipDir.z * 0.3 * Math.sin(PI * 0.58) * 1.05 * 1.25);
    const tipP = tipLocal.applyAxisAngle(axis, 0.38).add(top);
    b.add(sphere(0.05, 10, 8), brown, M([tipP.x, Math.max(0.03, tipP.y), tipP.z], [0, 0, 0], [1, 0.6, 1]));
  }
  return b.build();
}

function buildMushroomParts() {
  const b = new Builder();
  const stem = MAT.cream;
  const pts = [];
  for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector2(0.2 + Math.sin(t * PI) * 0.04 - t * 0.03, t * 0.42)); }
  pts.unshift(new THREE.Vector2(0, 0));
  pts.push(new THREE.Vector2(0, 0.42));
  b.add(new THREE.LatheGeometry(pts, 28), stem);
  // eyes on the stem
  for (const sx of [-1, 1]) {
    const d = dirYP(sx * 0.32, 0);
    b.add(sphere(1, 12, 10), MAT.pupil, MQ(V3(d.x * 0.225, 0.2, d.z * 0.225), faceDir(d), [0.035, 0.065, 0.03]));
    b.add(sphere(0.012, 6, 4), MAT.shine, M([d.x * 0.25, 0.225, d.z * 0.25]));
  }
  const capR = 0.42, sy = 0.82, cy = 0.38;
  b.add(sphere(capR, 36, 18, 0, TAU, 0, PI * 0.58), glossMat(0xe8262d, 'mushroomcap'), M([0, cy, 0], [0, 0, 0], [1, sy, 1]));
  b.add(new THREE.CircleGeometry(capR * Math.sin(PI * 0.58), 28), MAT.cream, M([0, cy + capR * sy * Math.cos(PI * 0.58) + 0.003, 0], [PI / 2, 0, 0]));
  const spots = [[0, 0, 0.14], [0.95, 0.5, 0.12], [0.95, 0.5 + TAU / 4, 0.12], [0.95, 0.5 + PI, 0.12], [0.95, 0.5 + 3 * TAU / 4, 0.12]];
  for (const [th, ph, sz] of spots) {
    const x = capR * Math.sin(th) * Math.cos(ph), y = capR * sy * Math.cos(th), z = capR * Math.sin(th) * Math.sin(ph);
    const n = V3(x, y / (sy * sy), z).normalize();
    b.add(sphere(1, 16, 10), glossMat(0xffffff, 'spotw'), MQ(V3(x, y + cy, z), faceDir(n), [sz, sz, 0.03]));
  }
  return b.build();
}

function starShape(outer, inner, rnd) {
  const pts = [];
  for (let i = 0; i < 10; i++) { const a = PI / 2 + (i / 10) * TAU; const r = i % 2 ? inner : outer; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
  return roundedShape(pts, rnd);
}

function buildStarParts() {
  const b = new Builder();
  const mat = cached('star', () => new THREE.MeshPhysicalMaterial({ color: 0xffc107, emissive: 0xff8f00, emissiveIntensity: 0.22, roughness: 0.2, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05, envMap: envMap(), envMapIntensity: 1.1 }));
  const depth = 0.16, bev = 0.1;
  const g = new THREE.ExtrudeGeometry(starShape(0.55, 0.26, 0.06), { depth, bevelEnabled: true, bevelThickness: bev, bevelSize: 0.06, bevelSegments: 5, curveSegments: 6 });
  g.translate(0, 0, -depth / 2);
  b.add(g, mat);
  for (const face of [1, -1]) {
    for (const sx of [-1, 1]) {
      b.add(sphere(1, 14, 10), MAT.pupil, M([sx * 0.09, 0.06, face * (depth / 2 + bev - 0.01)], [0, face > 0 ? 0 : PI, 0], [0.04, 0.09, 0.025]));
      b.add(sphere(0.014, 6, 4), MAT.shine, M([sx * 0.09 + 0.012, 0.1, face * (depth / 2 + bev + 0.012)]));
    }
  }
  return b.build();
}

function buildLightningParts() {
  const b = new Builder();
  const mat = cached('bolt', () => new THREE.MeshPhysicalMaterial({ color: 0xffd000, emissive: 0xffa000, emissiveIntensity: 0.4, roughness: 0.25, clearcoat: 1, envMap: envMap(), envMapIntensity: 0.9 }));
  const s = roundedShape([[-0.05, 0.62], [0.32, 0.62], [0.1, 0.16], [0.32, 0.16], [-0.22, -0.62], [-0.02, -0.06], [-0.24, -0.06]], 0.025);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 4, curveSegments: 4 });
  g.translate(0, 0, -0.05);
  b.add(g, mat);
  const edge = cached('boltEdge', () => new THREE.MeshBasicMaterial({ color: 0xffe082, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide }));
  const g2 = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.08, bevelSegments: 2, curveSegments: 4 });
  g2.translate(0, 0, -0.05);
  b.add(g2, edge);
  return b.build();
}

/** Returns a fresh Object3D for the given item type (geometry/materials shared internally). */
export function createItemModel(type) {
  try {
    switch (type) {
      case 'item_box': return buildItemBox();
      case 'banana': { const r = instantiate(itemTemplate('banana', buildBananaParts), {}); r.name = 'banana'; return r; }
      case 'green_shell':
      case 'red_shell':
      case 'blue_shell': return buildShell(type);
      case 'mushroom':
      case 'triple_mushroom': {
        const parts = itemTemplate('mushroom', buildMushroomParts);
        if (type === 'mushroom') { const r = instantiate(parts, {}); r.name = 'mushroom'; return r; }
        const g = new THREE.Group(); g.name = 'triple_mushroom';
        [[-0.42, 0, 0], [0.42, 0, 0], [0, 0, -0.38]].forEach((p, i) => { const m = instantiate(parts, {}); m.position.set(p[0], 0, p[2]); m.scale.setScalar(i === 2 ? 0.85 : 0.8); g.add(m); });
        return g;
      }
      case 'star': {
        const r = new THREE.Group(); r.name = 'star';
        const inner = instantiate(itemTemplate('star', buildStarParts), {});
        r.add(inner);
        const t0 = Math.random() * 10;
        inner.children[0].onBeforeRender = () => {
          const t = performance.now() / 1000 + t0;
          inner.rotation.set(Math.sin(t * 2) * 0.15, t * 2.2, 0);
          inner.updateMatrix();
          inner.matrixWorld.multiplyMatrices(r.matrixWorld, inner.matrix);
          for (const c of inner.children) c.matrixWorld.multiplyMatrices(inner.matrixWorld, c.matrix);
        };
        return r;
      }
      case 'lightning': { const r = instantiate(itemTemplate('lightning', buildLightningParts), {}); r.name = 'lightning'; r.children.forEach((c, i) => { if (i > 0) c.castShadow = false; }); return r; }
      default: {
        const g = new THREE.Group();
        g.add(new THREE.Mesh(cachedGeo('fallbackItem', () => new THREE.IcosahedronGeometry(0.4, 1)), glossMat(0xff00ff, 'fallback')));
        return g;
      }
    }
  } catch (err) {
    console.warn('[models] createItemModel failed', type, err);
    return new THREE.Group();
  }
}

// ---------------------------------------------------------------------------------------------
// Baked from the same 3D heads as the rolling preview (dev/driver-art.html).
export function createCharacterPortrait(character) {
  const ch = CHARACTERS.find(c=>c.id===character?.id) ?? CHARACTERS[0];
  return new URL('../assets/drivers/'+ch.id+'.webp',import.meta.url).href;
}
