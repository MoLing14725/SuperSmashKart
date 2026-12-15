// Environment (Agent 1 — World): sky, lights, fog, terrain, water, mountains, clouds,
// vegetation, grandstands + crowd, waving flags, lighthouse, boats.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { waterCellPattern } from './water-cell-pattern.js';
import { addPalmBayScenery } from './palm-bay.js';
import { satin } from './satin.js';
import { makeCrowdTexture } from './track-textures.js';

const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const DAY_SKY = { top: 0x4a9dff, horizon: 0xe1effc, bottom: 0xb7e6ff, sun: 0xfff4e6 };
const DAY_HEMI = { sky: 0xeaf4ff, ground: 0xdcd8d1, intensity: 1.97 };
const DAY_SUN = { color: 0xfff5e9, intensity: 2.37 };
const DAY_DIR = [0.60, 0.84, -0.33];
const DAY_FOG = 0xdeedfa;

function hash(ix, iz) {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iz | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
function fbm(x, z, oct = 4) {
  let s = 0, a = 0.5, f = 1, norm = 0;
  for (let o = 0; o < oct; o++) { s += a * vnoise(x * f + o * 17.3, z * f - o * 9.1); norm += a; f *= 2.03; a *= 0.5; }
  return s / norm;
}
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Paint a whole geometry with one vertex colour (so several parts can be merged).
function paint(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.attributes.position.count;
  const c = new Float32Array(n * 3);
  const col = new THREE.Color(color);
  for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  if (g !== geo) geo.dispose();
  return g;
}
const stripUV = (g) => { g.deleteAttribute('uv'); return g; };

function terrainTiles(geometry, segments, material) {
  const tileSize = 70, stride = segments + 1;
  const indices = geometry.index.array;
  const positions = geometry.attributes.position;
  const vertex = new THREE.Vector3();
  const tiles = [];
  // Retain the original grid's normals and UVs across tile edges.
  for (let row = 0; row < segments; row += tileSize) {
    const endRow = Math.min(row + tileSize, segments);
    for (let col = 0; col < segments; col += tileSize) {
      const endCol = Math.min(col + tileSize, segments);
      const rowIndices = (endCol - col) * 6;
      const tileIndices = new Uint32Array((endRow - row) * rowIndices);
      for (let y = row; y < endRow; y++) {
        const start = (y * segments + col) * 6;
        tileIndices.set(indices.subarray(start, start + rowIndices), (y - row) * rowIndices);
      }
      const bounds = new THREE.Box3();
      for (let y = row; y <= endRow; y++) {
        for (let x = col; x <= endCol; x++) bounds.expandByPoint(vertex.fromBufferAttribute(positions, y * stride + x));
      }
      const tile = new THREE.BufferGeometry();
      for (const [name, attribute] of Object.entries(geometry.attributes)) tile.setAttribute(name, attribute);
      tile.setIndex(new THREE.BufferAttribute(tileIndices, 1));
      tile.boundingBox = bounds;
      tile.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
      const mesh = new THREE.Mesh(tile, material);
      mesh.receiveShadow = true;
      mesh.name = 'terrain';
      tiles.push(mesh);
    }
  }
  return tiles;
}

export function createEnvironment(scene, renderer, root, L) {
  const disposables = [];
  const keep = (x) => { disposables.push(x); return x; };
  const uniforms = { uTime: { value: 0 } };
  const WATER = L.waterLevel;

  const SUN_DIR = new THREE.Vector3(...DAY_DIR).normalize();
  const COL = {
    top: new THREE.Color(DAY_SKY.top),
    horizon: new THREE.Color(DAY_SKY.horizon),
    bottom: new THREE.Color(DAY_SKY.bottom),
    sun: new THREE.Color(DAY_SKY.sun),
  };

  // island centre
  const cx = (L.bounds.minX + L.bounds.maxX) / 2, cz = (L.bounds.minZ + L.bounds.maxZ) / 2;
  const ISLAND_R = 760;

  // ------------------------------------------------------------------ sky dome
  const skyMat = keep(new THREE.ShaderMaterial({
    uniforms: {
      uTop: { value: COL.top }, uHorizon: { value: COL.horizon }, uBottom: { value: COL.bottom },
      uSunDir: { value: SUN_DIR }, uSunColor: { value: COL.sun },
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = vec4(p.xy, p.w * 0.99999, p.w);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uBottom; uniform vec3 uSunDir; uniform vec3 uSunColor;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float skyGradient = 1.0 - exp(-max(d.y, 0.0) * 6.6);
        vec3 col = mix(uHorizon, uTop, skyGradient);
        col.gb += vec2(0.27, 0.47) * (skyGradient * (1.0 - skyGradient));
        col = mix(col, uBottom, smoothstep(0.0, 0.22, -d.y));
        float sd = max(dot(d, uSunDir), 0.0);
        col += uSunColor * (smoothstep(0.9993, 0.9996, sd) * 3.2 + pow(sd, 46.0) * 0.55 + pow(sd, 8.0) * 0.18);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, depthWrite: false, depthTest: false, toneMapped: false, fog: false,
  }));
  const skyGeo = keep(new THREE.SphereGeometry(900, 48, 24));
  const makeSky = () => {
    const m = new THREE.Mesh(skyGeo, skyMat);
    m.frustumCulled = false; m.renderOrder = -1000; m.name = 'sky';
    m.onBeforeRender = (r, s, cam) => { m.position.copy(cam.position); m.updateMatrixWorld(); };
    return m;
  };
  root.add(makeSky());

  // env map from the sky for PBR materials (karts)
  let envRT = null;
  const prevEnv = scene.environment, prevBg = scene.background, prevFog = scene.fog;
  try {
    if (renderer && renderer.isWebGLRenderer) {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envScene = new THREE.Scene();
      envScene.add(makeSky());
      const ground = new THREE.Mesh(new THREE.CircleGeometry(400, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x748b58 }));
      ground.position.y = -20; envScene.add(ground);
      envRT = pmrem.fromScene(envScene, 0.02, 0.1, 2000);
      ground.geometry.dispose(); ground.material.dispose();
      pmrem.dispose();
      scene.environment = envRT.texture;
      if ('environmentIntensity' in scene) scene.environmentIntensity = 0.44;
    }
  } catch (e) { envRT = null; }
  scene.background = COL.horizon.clone();
  scene.fog = new THREE.Fog(DAY_FOG, 33, 447);

  // ------------------------------------------------------------------ lights
  const hemi = new THREE.HemisphereLight(DAY_HEMI.sky, DAY_HEMI.ground, DAY_HEMI.intensity);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(DAY_SUN.color, DAY_SUN.intensity);
  sun.castShadow = true;
  sun.shadow.intensity = 0.83;
  sun.shadow.mapSize.set(1536, 1536);
  const SH = 51;
  Object.assign(sun.shadow.camera, { left: -SH, right: SH, top: SH, bottom: -SH, near: 1, far: 600 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.025;
  scene.add(sun);
  scene.add(sun.target);
  const texel = (SH * 2) / sun.shadow.mapSize.x;
  const shadowBatches = [];
  const shadowCenter = new THREE.Vector3(Infinity, 0, 0);
  function setShadowFocus(v) {
    if (!v || !isFinite(v.x)) return;
    const fx = Math.round(v.x / texel) * texel, fz = Math.round(v.z / texel) * texel;
    sun.target.position.set(fx, v.y || 0, fz);
    sun.position.set(fx, v.y || 0, fz).addScaledVector(SUN_DIR, 250);
    sun.target.updateMatrixWorld();
    if (shadowCenter.distanceToSquared(v) > 20 ** 2) {
      shadowCenter.copy(v);
      for (const update of shadowBatches) update(v);
    }
  }
  setShadowFocus(L.startPositions[0]?.position || new THREE.Vector3());

  // ------------------------------------------------------------------ terrain
  function natural(x, z) {
    const dx = x - cx, dz = z - cz;
    const r = Math.hypot(dx, dz) / ISLAND_R;
    let h = 1.2 + 4.5 * fbm(x * 0.0075, z * 0.0075) + 9 * Math.pow(fbm(x * 0.004 - 20, z * 0.004 + 13, 3), 2.2);
    const ang = Math.atan2(dz, dx);
    const hillMask = smoothstep(0.58, 0.8, r) * (1 - smoothstep(0.86, 0.95, r)) * (0.45 + 0.55 * Math.max(0, Math.sin(ang * 3 + 1.3)));
    h += hillMask * (14 + 34 * fbm(x * 0.012 + 3, z * 0.012 - 7));
    h = lerp(h, -16, smoothstep(0.9, 1.06, r));
    const dl = Math.hypot(x - L.lake.x, z - L.lake.z);
    h = lerp(h, -9 - 3 * fbm(x * 0.03, z * 0.03), 1 - smoothstep(L.lake.r * 0.72, L.lake.r + 14, dl));
    return h;
  }
  const corridor = { w: 0, y: 0, d: 0, wall: 0, i: -1 };
  function corridorAt(x, z) {
    const q = L.nearest(x, z, true);
    corridor.i = q.i;
    if (q.i < 0) { corridor.w = 0; corridor.d = 1e9; return corridor; }
    const i = q.i, d = Math.sqrt(q.d2);
    const lat = (x - L.px[i]) * L.rx[i] + (z - L.pz[i]) * L.rz[i];
    const wall = lat >= 0 ? L.wallR[i] : L.wallL[i];
    corridor.d = d; corridor.wall = wall; corridor.y = L.py[i];
    corridor.w = (1 - smoothstep(wall + 4, wall + 58, d)) * (1 - L.bridge[i]);
    return corridor;
  }
  function heightAt(x, z) {
    const n = natural(x, z);
    const c = corridorAt(x, z);
    return c.w > 0 ? lerp(n, c.y - 0.6, c.w) : n;
  }

  const T_SIZE = 1900, T_SEG = 280;
  const tGeo = new THREE.PlaneGeometry(T_SIZE, T_SIZE, T_SEG, T_SEG).rotateX(-Math.PI / 2);
  tGeo.translate(cx, 0, cz);
  const tPos = tGeo.attributes.position;
  const tCol = new Float32Array(tPos.count * 3);
  const sandMask = new Float32Array(tPos.count);
  const near = new Float32Array(tPos.count);
  const res = T_SEG + 1;
  const depthData = new Uint8Array(res * res * 4);
  for (let k = 0; k < tPos.count; k++) {
    const x = tPos.getX(k), z = tPos.getZ(k);
    const h = heightAt(x, z);
    tPos.setY(k, h);
    near[k] = corridor.w;
  }
  tGeo.computeVertexNormals();
  {
    const c = new THREE.Color();
    const sandWet = new THREE.Color(0xe5bb90), sand = new THREE.Color(0xffdfa8);
    const g1 = new THREE.Color(0x68d69c), g2 = new THREE.Color(0xb0eb80), g3 = new THREE.Color(0x57c7b2);
    const rock = new THREE.Color(0xc9989b), under = new THREE.Color(0x8fae8f);
    const nrm = tGeo.attributes.normal;
    for (let k = 0; k < tPos.count; k++) {
      const x = tPos.getX(k), y = tPos.getY(k), z = tPos.getZ(k);
      const n1 = fbm(x * 0.02, z * 0.02, 3);
      c.copy(g1).lerp(g2, smoothstep(0.35, 0.7, n1));
      c.lerp(g3, smoothstep(14, 30, y) * 0.8);
      c.lerp(g2, near[k] * 0.35);
      const slope = 1 - nrm.getY(k);
      c.lerp(rock, smoothstep(0.22, 0.4, slope));
      const beach = (1 - smoothstep(WATER + 1.6, WATER + 3.2, y)) * (1 - smoothstep(0.02, 0.2, near[k]));
      sandMask[k] = beach;
      c.lerp(sand, beach);
      c.lerp(sandWet, (1 - smoothstep(WATER - 0.5, WATER + 0.6, y)) * (1 - near[k]));
      c.lerp(under, smoothstep(WATER - 1, WATER - 8, y) * 0.5);
      tCol[k * 3] = c.r; tCol[k * 3 + 1] = c.g; tCol[k * 3 + 2] = c.b;
    }
    // depth texture for water shading (PlaneGeometry rows run -z..+z after rotateX)
    for (let k = 0; k < tPos.count; k++) {
      const col = k % res, row = Math.floor(k / res);
      const x = tPos.getX(k), z = tPos.getZ(k);
      const ix = col, iz = Math.round((z - (cz - T_SIZE / 2)) / T_SIZE * T_SEG);
      const depth = Math.min(1, Math.max(0, (WATER - tPos.getY(k)) / 9));
      const o = (iz * res + ix) * 4;
      depthData[o] = depth * 255; depthData[o + 1] = 0; depthData[o + 2] = 0; depthData[o + 3] = 255;
      void row; void x;
    }
  }
  tGeo.setAttribute('color', new THREE.BufferAttribute(tCol, 3));
  tGeo.setAttribute('sandMask', new THREE.BufferAttribute(sandMask, 1));
  const detail = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#e8e8e8'; ctx.fillRect(0, 0, 256, 256);
    const rnd = mulberry(7);
    for (let i = 0; i < 7000; i++) {
      ctx.fillStyle = ['#e0e0e0', '#f0f0f0', '#e3e3e3', '#dbdbdb'][(rnd() * 4) | 0];
      ctx.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 2, 1 + rnd() * 2.5);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace;
    t.repeat.set(T_SIZE / 9, T_SIZE / 9);
    return keep(t);
  })();
  const terrainMat = keep(new THREE.MeshLambertMaterial({ vertexColors: true, map: detail }));
  const terrain = terrainTiles(tGeo, T_SEG, terrainMat);
  for (const tile of terrain) keep(tile.geometry);
  root.add(...terrain);

  let paintedTerrain;
  function setPaintedGround(textures) {
    if (!textures) {
      for (const tile of terrain) tile.material = terrainMat;
      return;
    }
    if (!paintedTerrain) {
      paintedTerrain = keep(terrainMat.clone());
      paintedTerrain.name = 'handpaintedGround';
      paintedTerrain.onBeforeCompile = (shader) => {
        shader.uniforms.paintedGrass = { value: textures.grass };
        shader.uniforms.paintedSand = { value: textures.sand };
        shader.vertexShader = `attribute float sandMask; varying vec3 artworkUV;\n${shader.vertexShader}`
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nartworkUV = vec3(position.xz / 9.0, sandMask);');
        shader.fragmentShader = `uniform sampler2D paintedGrass, paintedSand; varying vec3 artworkUV;\n${shader.fragmentShader}`
          .replace('#include <map_fragment>', /* glsl */`
            #include <map_fragment>
            vec3 grassArt = texture2D(paintedGrass, artworkUV.xy).rgb;
            vec3 sandArt = texture2D(paintedSand, artworkUV.xy * 0.75).rgb;
            float grassTone = dot(grassArt, vec3(0.2126, 0.7152, 0.0722));
            vec3 grassGrade = vec3(clamp(.86 + grassTone * .63, .88, 1.10));
            vec3 sandGrade = clamp(sandArt * .43 + .79, .85, 1.16);
            diffuseColor.rgb *= mix(grassGrade, sandGrade, artworkUV.z);
          `);
      };
    }
    for (const tile of terrain) tile.material = paintedTerrain;
  }

  // ------------------------------------------------------------------ water
  const depthTex = keep(new THREE.DataTexture(depthData, res, res, THREE.RGBAFormat));
  depthTex.magFilter = THREE.LinearFilter; depthTex.minFilter = THREE.LinearFilter;
  depthTex.needsUpdate = true;
  const waterMat = keep(new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: { value: 0 },
      uStylized: { value: false },
      uSunDir: { value: SUN_DIR.clone() },
      uDeep: { value: new THREE.Color(0x158cca) },
      uShallow: { value: new THREE.Color(0x54dfce) },
      uSky: { value: new THREE.Color(0x8bc4e4) },
      uFoam: { value: new THREE.Color(0xffffff) },
      uDepth: { value: null },
      uBounds: { value: new THREE.Vector3(cx - T_SIZE / 2, cz - T_SIZE / 2, T_SIZE) },
    }]),
    vertexShader: /* glsl */`
      varying vec3 vWorld;
      #include <fog_pars_vertex>
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform vec3 uSunDir; uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uSky; uniform vec3 uFoam;
      uniform sampler2D uDepth; uniform vec3 uBounds;
      uniform bool uStylized;
      varying vec3 vWorld;
      #include <fog_pars_fragment>
      float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
      ${waterCellPattern}
      vec2 waveGrad(vec2 p, float t) {
        vec2 g = vec2(0.0);
        vec2 d1 = normalize(vec2(0.7, 0.4)), d2 = normalize(vec2(-0.3, 0.9)), d3 = normalize(vec2(0.9, -0.5)), d4 = normalize(vec2(-0.8, -0.3));
        g += d1 * cos(dot(p, d1) * 0.11 + t * 1.3) * 0.22;
        g += d2 * cos(dot(p, d2) * 0.19 + t * 1.7) * 0.16;
        g += d3 * cos(dot(p, d3) * 0.37 + t * 2.3) * 0.10;
        g += d4 * cos(dot(p, d4) * 0.61 + t * 2.9) * 0.07;
        float e = 0.35;
        vec2 q = p * 0.35 + vec2(t * 0.4, t * 0.25);
        float n0 = vn(q), nx = vn(q + vec2(e, 0.0)), nz = vn(q + vec2(0.0, e));
        g += vec2(nx - n0, nz - n0) / e * 0.18;
        return g;
      }
      void main() {
        vec2 p = vWorld.xz;
        vec2 g = waveGrad(p, uTime);
        vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
        vec3 V = normalize(cameraPosition - vWorld);
        float fres = pow(1.0 - max(dot(n, V), 0.0), 4.0);
        vec2 duv = (p - uBounds.xy) / uBounds.z;
        float depth = 1.0;
        if (duv.x > 0.0 && duv.x < 1.0 && duv.y > 0.0 && duv.y < 1.0) depth = texture2D(uDepth, duv).r;
        vec3 col = mix(uShallow, uDeep, smoothstep(0.02, 0.55, depth));
        col = mix(col, uSky, fres * 0.62);
        vec3 H = normalize(uSunDir + V);
        float glint = max(dot(n, H), 0.0);
        float spec = pow(glint, 130.0) * 1.6 + pow(glint, 26.0) * 0.14;
        float sparkle = smoothstep(0.92, 1.0, vn(p * 0.82 + uTime * 0.4)) * pow(glint, 18.0) * 0.65;
        float foamBand = 1.0 - smoothstep(0.025, 0.16, depth);
        float foamWave = 0.5 + 0.5 * sin(depth * 85.0 - uTime * 2.2 + vn(p * 0.22) * 6.0);
        float foam = max(1.0 - smoothstep(0.008, 0.035, depth), foamBand * smoothstep(0.45, 0.95, foamWave));
        if (uStylized) {
          float distanceFade = 1.0 - smoothstep(170.0, 430.0, length(cameraPosition - vWorld));
          if (distanceFade > 0.0) {
            vec2 uv = p * vec2(0.23, 0.30) + g * 0.75 + uTime * vec2(0.08, -0.04);
            float edge = waterCellEdge(uv, uTime * 0.62);
            float crease = smoothstep(0.025, 0.062, edge) * distanceFade;
            vec3 waveColor = mix(uShallow, uSky, smoothstep(0.05, 0.72, depth));
            col = mix(col, waveColor, crease * 0.60);
            foam = max(foam, crease * (1.0 - smoothstep(0.04, 0.24, depth)) * 0.42);
            spec *= 0.48;
          }
        }
        col = mix(col, uFoam, foam * 0.9);
        col += (spec + sparkle) * vec3(1.0, 0.96, 0.85);
        float alpha = mix(0.62, 0.96, smoothstep(0.0, 0.35, depth));
        alpha = max(alpha, foam);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    transparent: true, fog: true, depthWrite: true,
  }));
  waterMat.uniforms.uDepth.value = depthTex;
  const waterGeo = keep(new THREE.PlaneGeometry(9000, 9000, 1, 1).rotateX(-Math.PI / 2));
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.position.set(cx, WATER, cz);
  water.name = 'water';
  water.renderOrder = 1;
  root.add(water);

  let warmLighting = false;
  function setSunset(enabled) {
    if (warmLighting === enabled) return;
    warmLighting = enabled;
    COL.top.setHex(enabled ? 0x7776b5 : DAY_SKY.top);
    COL.horizon.setHex(enabled ? 0xffba86 : DAY_SKY.horizon);
    COL.bottom.setHex(enabled ? 0xe5a096 : DAY_SKY.bottom);
    COL.sun.setHex(enabled ? 0xffbb70 : DAY_SKY.sun);
    SUN_DIR.set(...(enabled ? [-0.57, 0.25, -0.71] : DAY_DIR)).normalize();
    scene.fog.color.setHex(enabled ? 0xffc8ac : DAY_FOG);
    scene.background.copy(COL.horizon);
    sun.color.setHex(enabled ? 0xffbd78 : DAY_SUN.color);
    sun.intensity = enabled ? 2.85 : DAY_SUN.intensity;
    hemi.color.setHex(enabled ? 0xd5c8fa : DAY_HEMI.sky);
    hemi.groundColor.setHex(enabled ? 0xc29b74 : DAY_HEMI.ground);
    hemi.intensity = enabled ? 1.38 : DAY_HEMI.intensity;
    waterMat.uniforms.uSunDir.value.copy(SUN_DIR);
    waterMat.uniforms.uSky.value.setHex(enabled ? 0xba9ec9 : 0x8bc4e4);
    shadowCenter.x = Infinity;
    setShadowFocus(sun.target.position);
  }

  // ------------------------------------------------------------------ distant island ridges with baked atmospheric color
  {
    const rnd = mulberry(99);
    const geos = [];
    const haze = scene.fog.color.clone();
    const foothill = new THREE.Color(0x8382cf), ridge = new THREE.Color(0x86d0cf);
    const count = 22;
    for (let m = 0; m < count; m++) {
      const ang = (m / count) * Math.PI * 2 + rnd() * 0.2;
      const dist = 1080 + rnd() * 380;
      const rad = 155 + rnd() * 180, hgt = 78 + rnd() * 125;
      const g = new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2);
      const pos = g.attributes.position;
      const seed = rnd() * 100;
      const colors = new Float32Array(pos.count * 3);
      const c = new THREE.Color();
      for (let k = 0; k < pos.count; k++) {
        const x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k);
        const variation = fbm(x * 2.4 + seed, z * 2.4 + y * 2.4, 3) - 0.5;
        const width = rad * (0.76 + variation * 0.11 - y * 0.23);
        pos.setXYZ(k, x * width + y * y * rad * 0.13, y * hgt * (0.92 + variation * 0.15), z * width);
        c.copy(foothill).lerp(ridge, smoothstep(0.27, 0.96, y + variation * 0.58));
        c.multiplyScalar(1 + 0.57 * variation + 0.32 * x);
        c.lerp(haze, 0.16 + 0.4 * (dist - 1080) / 380 + 0.4 * (1 - y));
        c.toArray(colors, k * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      g.deleteAttribute('uv');
      g.computeVertexNormals();
      g.rotateY(ang);
      g.translate(cx + Math.cos(ang) * dist, WATER - 18, cz + Math.sin(ang) * dist);
      geos.push(g);
    }
    const mg = keep(mergeGeometries(geos));
    geos.forEach((g) => g.dispose());
    const ridgeMat = keep(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
    const mm = new THREE.Mesh(mg, ridgeMat);
    mm.name = 'mountains';
    root.add(mm);
  }

  // ------------------------------------------------------------------ clouds
  const cloudGroup = new THREE.Group();
  cloudGroup.position.set(cx, 0, cz);
  root.add(cloudGroup);
  {
    const rnd = mulberry(5);
    const parts = [];
    // High sunlit billows and a low, cool shelf share one instanced mesh.
    const shade = new THREE.Color(0xc1d1f5), light = new THREE.Color(0xfffaf4), c = new THREE.Color();
    for (const [x, y, z, r] of [[-22, 1, 0, 5], [-12, 3, 0, 9], [-4, 7, 0, 13], [8, 6, -1, 10],
      [17, 2, 1, 8], [24, 0, 0, 4], [-6, 2, 7, 8], [5, 1, 7, 9], [12, 0, 8, 5], [34, 2, 0, 2.7]]) {
      const g = stripUV(new THREE.SphereGeometry(1, 10, 7));
      const pos = g.attributes.position, colors = new Float32Array(pos.count * 3);
      for (let j = 0; j < pos.count; j++) {
        const u = pos.getX(j), v = pos.getY(j), h = y + v * r * 0.89;
        pos.setXYZ(j, x + u * r * 1.24, h < 0 ? h * 0.46 : h, z + pos.getZ(j) * r);
        const w = smoothstep(-8, 9, h + 4 * v - u * 3);
        c.copy(shade).lerp(light, 0.1 + 0.9 * w).multiplyScalar(1 + 0.16 * w).toArray(colors, j * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      parts.push(g);
    }
    const cg = keep(mergeGeometries(parts));
    parts.forEach((g) => g.dispose());
    const cm = keep(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
    const COUNT = 24;
    const im = new THREE.InstancedMesh(cg, cm, COUNT);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    for (let k = 0; k < COUNT; k++) {
      const a = (k + rnd() * 0.6) * Math.PI * 2 / COUNT, r = 790 + rnd() * 200;
      const high = k % 3 === 0;
      p.set(Math.cos(a) * r, (high ? 232 : 64) + rnd() * 108, Math.sin(a) * r);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a - Math.PI * 0.5);
      const sc = high ? 1.35 + rnd() * 1.7 : 2.8 + rnd() * 2.7;
      s.set(sc, sc * (0.7 + rnd() * 0.57), sc);
      im.setMatrixAt(k, m4.compose(p, q, s));
    }
    im.frustumCulled = false;
    cloudGroup.add(im);
  }

  // ------------------------------------------------------------------ placement helpers
  const standZones = [];   // {i0, i1, side, depth} along-sample ranges with grandstands
  const inStand = (i, lat, d, wall) => {
    for (const z of standZones) {
      const inRange = z.i0 <= z.i1 ? (i >= z.i0 && i <= z.i1) : (i >= z.i0 || i <= z.i1);
      if (inRange && Math.sign(lat) === z.side && d < wall + z.depth) return true;
    }
    return false;
  };
  function spot(x, z, minClear) {
    const q = L.nearest(x, z, true);
    if (q.i < 0) return { ok: true, d: 1e9, i: -1 };
    const i = q.i, d = Math.sqrt(q.d2);
    const lat = (x - L.px[i]) * L.rx[i] + (z - L.pz[i]) * L.rz[i];
    const wall = lat >= 0 ? L.wallR[i] : L.wallL[i];
    if (d < wall + minClear) return { ok: false };
    if (inStand(i, lat, d, wall)) return { ok: false };
    return { ok: true, d: d - wall, i };
  }

  // ------------------------------------------------------------------ grandstands + crowd
  const shaderHooks = [];
  const withTime = (material, vertexPatch) => {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uniforms.uTime;
      shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vertexPatch);
    };
    shaderHooks.push(material);
    return material;
  };
  {
    const rnd = mulberry(123);
    const nSteps = (m) => Math.round(m / L.ds);
    const defs = [
      { from: -150, to: 70, side: 1, tiers: 8 },
      { from: -70, to: 45, side: -1, tiers: 6 },
    ];
    const standGeos = [];
    const crowd = [];
    const seatCols = [0x355084, 0x426298, 0x366694, 0x476392];
    const SEG_LEN = 10;
    for (const def of defs) {
      const i0 = ((nSteps(def.from) % L.N) + L.N) % L.N, i1 = ((nSteps(def.to) % L.N) + L.N) % L.N;
      const depth = 4 + def.tiers * 1.6 + 4;
      standZones.push({ i0, i1, side: def.side, depth, tiers: def.tiers });
      const segSamples = nSteps(SEG_LEN);
      const total = nSteps(def.to - def.from);
      for (let k = 0; k <= total - segSamples; k += segSamples) {
        const i = (i0 + k + Math.floor(segSamples / 2)) % L.N;
        const wall = def.side > 0 ? L.wallR[i] : L.wallL[i];
        const base = new THREE.Vector3(L.px[i], L.py[i], L.pz[i]);
        const right = new THREE.Vector3(L.rx[i], 0, L.rz[i]).multiplyScalar(def.side); // outward
        const rotY = Math.atan2(right.x, right.z);   // local +Z = outward, local X along track
        const place = (g, lx, ly, lz) => {
          g.rotateY(rotY);
          const off = right.clone().multiplyScalar(wall + 3 + lz);
          const along = new THREE.Vector3(-right.z, 0, right.x).multiplyScalar(lx);
          g.translate(base.x + off.x + along.x, base.y + ly, base.z + off.z + along.z);
          return g;
        };
        // front wall
        standGeos.push(place(paint(stripUV(new THREE.BoxGeometry(SEG_LEN + 0.05, 4.6, 0.5)), 0x29467e), 0, -0.85, 0));
        standGeos.push(place(paint(stripUV(new THREE.BoxGeometry(SEG_LEN + 0.06, 0.22, 0.65)), 0xffbf38), 0, 1.42, 0));
        for (let t = 0; t < def.tiers; t++) {
          const top = 1 + t * 0.85;
          standGeos.push(place(paint(stripUV(new THREE.BoxGeometry(SEG_LEN + 0.05, top + 3, 1.6)), seatCols[(t + (k / segSamples | 0)) % 4]), 0, (top - 3) / 2, 0.5 + t * 1.6 + 0.8));
          // crowd on this tier
          for (let c = 0; c < 6; c++) {
            if (rnd() < 0.12) continue;
            crowd.push(base.clone().addScaledVector(right, wall + 4.3 + t * 1.6 + (rnd() - 0.5) * 0.3)
              .addScaledVector(new THREE.Vector3(-right.z, 0, right.x), (c - 2.5) * (SEG_LEN / 6) + (rnd() - 0.5) * 0.35)
              .setY(base.y + top));
          }
        }
        const backZ = 0.5 + def.tiers * 1.6 + 0.3;
        const roofY = 1 + def.tiers * 0.85 + 4.2;
        standGeos.push(place(paint(stripUV(new THREE.BoxGeometry(SEG_LEN + 0.05, roofY + 3, 0.6)), 0x264172), 0, (roofY - 3) / 2, backZ));
        standGeos.push(place(paint(stripUV(new THREE.BoxGeometry(SEG_LEN + 0.05, 0.48, 0.72)), 0x56c9ee), 0, roofY - 1.6, backZ));
        // roof (sloped canopy) + pillars
        const roof = paint(stripUV(new THREE.BoxGeometry(SEG_LEN + 0.1, 0.4, def.tiers * 1.6 + 3)), (k / segSamples | 0) % 2 ? 0xec5364 : 0xfff6e3);
        roof.rotateX(-0.08);
        standGeos.push(place(roof, 0, roofY, backZ - (def.tiers * 1.6 + 3) / 2 + 0.3));
        const lip = roofY - (def.tiers * 1.6 + 3) * 0.04;
        standGeos.push(place(paint(stripUV(new THREE.BoxGeometry(SEG_LEN + 0.12, 0.41, 0.54)), 0xffbc36), 0, lip - 0.16, -1.82));
        standGeos.push(place(paint(stripUV(new THREE.BoxGeometry(SEG_LEN + 0.12, 0.3, 0.51)), 0x244477), 0, lip - 0.49, -1.82));
        standGeos.push(place(paint(stripUV(new THREE.CylinderGeometry(0.18, 0.18, roofY - 1, 6)), 0x9aa0a8), -SEG_LEN / 2 + 0.3, (roofY - 1) / 2 + 1, 0.5));
      }
    }
    const sg = keep(mergeGeometries(standGeos));
    standGeos.forEach((g) => g.dispose());
    const stands = new THREE.Mesh(sg, keep(new THREE.MeshLambertMaterial({ vertexColors: true })));
    stands.castShadow = true; stands.receiveShadow = true; stands.name = 'grandstands';
    root.add(stands);

    // All supporters share one cutout atlas and one draw, including their cheer.
    const supporter = keep(new THREE.PlaneGeometry(1.98, 1.98).translate(0, 0.9, 0));
    const bounce = `
      #ifdef USE_INSTANCING
        float ph = instanceMatrix[3].x * 1.37 + instanceMatrix[3].z * 0.71;
        float team = floor(fract(ph * 0.772) * 16.);
        vMapUv = (vMapUv + vec2(mod(team, 4.), floor(team * .25))) * .25;
        transformed.xz = vec2(viewMatrix[0][0], viewMatrix[2][0]) * position.x;
        float jumper = step(0.45, fract(ph * 0.173));
        transformed.y += jumper * max(0.0, sin(uTime * (7.0 + fract(ph) * 3.0) + ph)) * 0.38;
      #endif`;
    const crowdMat = keep(withTime(new THREE.MeshBasicMaterial({ map: keep(makeCrowdTexture()), alphaTest: 0.38 }), bounce));
    const fans = new THREE.InstancedMesh(supporter, crowdMat, crowd.length);
    const m4 = new THREE.Matrix4(), shade = new THREE.Color();
    crowd.forEach((p, k) => {
      const scale = 0.73 + rnd() * 0.26;
      fans.setMatrixAt(k, m4.makeScale(scale, scale, scale).setPosition(p));
      fans.setColorAt(k, shade.setHex(0xf1f3ff).multiplyScalar((0.94 - 0.046 * p.y) * (0.76 + rnd() * 0.24)));
    });
    root.add(fans);
  }

  // ------------------------------------------------------------------ waving flags
  const flagSpots = [];
  {
    // along stands + around the course on the outside of corners
    const step = Math.round(55 / L.ds);
    for (let i = 0; i < L.N; i += step) {
      if (L.bridge[i] > 0.2) continue;
      const side = L.kS[i] > 0 ? 1 : -1;  // outside of turn
      const wall = side > 0 ? L.wallR[i] : L.wallL[i];
      const lat = side * (wall + 2.2);
      const x = L.px[i] + L.rx[i] * lat, z = L.pz[i] + L.rz[i] * lat;
      if (!spot(x, z, 1.5).ok) continue;
      flagSpots.push({ x, y: L.py[i] - 0.5, z, rot: L.head[i] + Math.PI / 2 });
    }
    for (const zdef of standZones) {
      const len = ((zdef.i1 - zdef.i0) + L.N) % L.N;
      for (let k = 0; k <= len; k += Math.round(12 / L.ds)) {
        const i = (zdef.i0 + k) % L.N;
        const wall = zdef.side > 0 ? L.wallR[i] : L.wallL[i];
        const lat = zdef.side * (wall + zdef.depth - 4.8);
        flagSpots.push({ x: L.px[i] + L.rx[i] * lat, y: L.py[i] + 1 + zdef.tiers * 0.85 + 4.6, z: L.pz[i] + L.rz[i] * lat, rot: L.head[i] + Math.PI / 2, short: true });
      }
    }
    const poleGeo = keep(new THREE.CylinderGeometry(0.1, 0.13, 8, 6).translate(0, 4, 0));
    const poleMat = keep(new THREE.MeshLambertMaterial({ color: 0xe9ecef }));
    const flagGeo = keep(new THREE.PlaneGeometry(3.2, 1.9, 12, 4).translate(1.6, 7, 0));
    const flagMat = keep(withTime(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), `
      #ifdef USE_INSTANCING
        float fph = instanceMatrix[3].x * 0.31 + instanceMatrix[3].z * 0.23;
        float fw = clamp(position.x / 3.2, 0.0, 1.0);
        transformed.z += sin(uTime * 6.0 - position.x * 1.7 + fph) * 0.42 * fw;
        transformed.y += sin(uTime * 3.7 - position.x * 1.2 + fph) * 0.12 * fw;
      #endif`));
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, flagSpots.length);
    const flags = new THREE.InstancedMesh(flagGeo, flagMat, flagSpots.length);
    const fcols = [0xf84460, 0xffc640, 0x279cfb, 0x15c8b2, 0xff823c, 0xfe6091, 0xfffaf2];
    const m4 = new THREE.Matrix4(), c = new THREE.Color();
    flagSpots.forEach((f, k) => {
      const sc = f.short ? 0.6 : 1;
      m4.makeRotationY(f.rot).scale(new THREE.Vector3(1, sc, 1)).setPosition(f.x, f.y, f.z);
      poles.setMatrixAt(k, m4);
      const m5 = new THREE.Matrix4().makeRotationY(f.rot).setPosition(f.x, f.y - (1 - sc) * 7, f.z);
      flags.setMatrixAt(k, m5);
      flags.setColorAt(k, c.setHex(fcols[k % fcols.length]));
    });
    poles.castShadow = true;
    root.add(poles, flags);
  }

  // ------------------------------------------------------------------ vegetation & rocks
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3();
  const upAxis = new THREE.Vector3(0, 1, 0);
  // Pack the trees inside the light's footprint first. Only the shadow pass
  // uses this shorter prefix. The normal camera still sees the entire grove.
  function limitCasters(mesh) {
    const count = mesh.count, matrix = mesh.instanceMatrix, tint = mesh.instanceColor;
    let casters = count;
    function update(focus) {
      const horizontal = Math.hypot(SUN_DIR.x, SUN_DIR.z);
      const x = SUN_DIR.x / horizontal, z = SUN_DIR.z / horizontal;
      const swap = (data, a, b, stride) => {
        for (let k = 0; k < stride; k++) {
          const i = a * stride + k, j = b * stride + k;
          const v = data[i]; data[i] = data[j]; data[j] = v;
        }
      };
      // Pad for the largest canopy, height of the tree and 20 m between updates.
      let n = 0, changed = false;
      for (let i = 0; i < count; i++) {
        const dx = matrix.array[i * 16 + 12] - focus.x, dy = matrix.array[i * 16 + 13] - focus.y;
        const dz = matrix.array[i * 16 + 14] - focus.z;
        const across = z * dx - x * dz;
        const up = dy * horizontal - (x * dx + z * dz) * SUN_DIR.y;
        if (Math.abs(across) > SH + 33 || up > SH + 33 || up < -SH - 49) continue;
        if (n !== i) {
          swap(matrix.array, i, n, 16);
          if (tint) swap(tint.array, i, n, 3);
          changed = true;
        }
        n++;
      }
      casters = n;
      mesh.castShadow = casters > 0;
      if (changed) {
        matrix.needsUpdate = true;
        if (tint) tint.needsUpdate = true;
      }
    }
    update(shadowCenter);
    shadowBatches.push(update);
    mesh.onBeforeShadow = () => { mesh.count = casters; };
    mesh.onAfterShadow = () => { mesh.count = count; };
  }
  function instanced(geo, material, list, { cast = true, colors = null, tiled = false } = {}) {
    const tileWidth = 360;
    const batches = new Map();
    list.forEach((it, i) => {
      const tile = tiled ? `${Math.floor((it.x - cx) / tileWidth)},${Math.floor((it.z - cz) / tileWidth)}` : '';
      if (!batches.has(tile)) batches.set(tile, []);
      batches.get(tile).push(i);
    });
    // Each tile has independent bounds for the race camera and the sun's shadow camera.
    for (const batch of batches.values()) {
      const im = new THREE.InstancedMesh(geo, material, batch.length);
      batch.forEach((i, k) => {
        const it = list[i];
        tmpQ.setFromAxisAngle(upAxis, it.r);
        if (it.tilt) tmpQ.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(it.tilt, 0, it.tilt2 || 0)));
        tmpS.set(it.s * (it.sx || 1), it.s * (it.sy || 1), it.s * (it.sz || 1));
        im.setMatrixAt(k, tmpM.compose(tmpP.set(it.x, it.y, it.z), tmpQ, tmpS));
        if (colors) im.setColorAt(k, colors(it, i));
      });
      im.castShadow = cast; im.receiveShadow = true;
      im.computeBoundingSphere();
      if (cast) limitCasters(im);
      root.add(im);
    }
  }
  {
    const rnd = mulberry(2024);
    const round = [], pines = [], palms = [], rocks = [], flowers = [], tufts = [], bushes = [];
    const R = ISLAND_R * 0.93;
    let guard = 0;
    while ((round.length < 700 || pines.length < 420 || palms.length < 55) && guard++ < 90000) {
      const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * R;
      const x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr;
      const h = natural(x, z);
      if (h < WATER + 0.3) continue;
      const s = spot(x, z, 6);
      if (!s.ok) continue;
      const y = heightAt(x, z);
      if (y < WATER + 0.3) continue;
      const beach = h < WATER + 3.2;
      const forest = fbm(x * 0.008 + 11, z * 0.008 - 4, 3);
      if (beach) {
        if (palms.length < 55 && rnd() < 0.8) palms.push({ x, y: y - 0.3, z, r: rnd() * 6.28, s: 1.0 + rnd() * 0.45, tilt: (rnd() - 0.5) * 0.3, tilt2: (rnd() - 0.5) * 0.3 });
        continue;
      }
      if (forest < 0.42 && rnd() < 0.85) continue;
      if (y > 12 || (forest > 0.62 && rnd() < 0.6)) {
        if (pines.length < 420) pines.push({ x, y: y - 0.3, z, r: rnd() * 6.28, s: 1.1 + rnd() * 0.9 });
      } else if (round.length < 700) round.push({ x, y: y - 0.3, z, r: rnd() * 6.28, s: 1.0 + rnd() * 0.7, hue: rnd() });
    }
    // Leave the grandstand sightlines open. The beach walk starts after the last stand.
    for (let i = 0; i < L.N; i += Math.round(17 / L.ds)) {
      const nearLake = Math.hypot(L.px[i] - L.lake.x, L.pz[i] - L.lake.z) < L.lake.r + 90;
      const promenade = i * L.ds > 78 && i / L.N < 0.32;
      if (!nearLake && !promenade) continue;
      for (const side of [1, -1]) {
        const lat = side * ((side > 0 ? L.wallR[i] : L.wallL[i]) + 8 + rnd() * 5);
        const x = L.px[i] + L.rx[i] * lat, z = L.pz[i] + L.rz[i] * lat;
        if (!spot(x, z, 5).ok) continue;
        const y = heightAt(x, z);
        if (y < WATER + 0.3) continue;
        palms.push({ x, y: y - 0.3, z, r: rnd() * 6.28, s: 1.16 + rnd() * 0.48, tilt: (rnd() - 0.5) * 0.3, tilt2: (rnd() - 0.5) * 0.3 });
      }
    }
    guard = 0;
    while ((rocks.length < 160 || flowers.length < 1000 || tufts.length < 1100 || bushes.length < 170) && guard++ < 90000) {
      const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * R;
      const x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr;
      const s = spot(x, z, 1.2);
      if (!s.ok) continue;
      const y = heightAt(x, z);
      if (y < WATER - 0.2) continue;
      const closeToTrack = s.d < 70;
      if (rocks.length < 160 && rnd() < 0.05) {
        const sc = 0.8 + rnd() * rnd() * 4;
        rocks.push({ x, y: y - sc * 0.25, z, r: rnd() * 6.28, s: sc, sx: 0.8 + rnd() * 0.6, sy: 0.55 + rnd() * 0.5, sz: 0.8 + rnd() * 0.6, tilt: rnd() * 0.4 });
        continue;
      }
      if (y < WATER + 2.5) continue;
      const meadow = fbm(x * 0.03 - 3, z * 0.03 + 8, 2);
      if (flowers.length < 1000 && meadow > 0.52 && closeToTrack) {
        // small cluster
        for (let k = 0; k < 5; k++) flowers.push({ x: x + (rnd() - 0.5) * 3, y: y + 0.12, z: z + (rnd() - 0.5) * 3, r: rnd() * 6.28, s: 0.7 + rnd() * 0.6, c: (meadow * 37 + k * 0.1) % 1 });
      } else if (tufts.length < 1100 && closeToTrack) {
        tufts.push({ x, y: y - 0.05, z, r: rnd() * 6.28, s: 0.7 + rnd() * 0.8 });
      } else if (bushes.length < 170 && rnd() < 0.3) {
        bushes.push({ x, y: y - 0.2, z, r: rnd() * 6.28, s: 0.8 + rnd() * 0.9, sy: 0.7 });
      }
    }

    // Patches of flowering shrubs follow the outside of the barrier, with
    // breaks for the stands, water, signs and longer views across the island.
    for (let i = 0; i < L.N; i += Math.round(5 / L.ds)) {
      if (L.bridge[i] > 0.01) continue;
      for (const side of [-1, 1]) {
        if (Math.sin(i * 0.097 + side * 2) < -0.42) continue;
        const lat = side * ((side > 0 ? L.wallR[i] : L.wallL[i]) + 5 + rnd() * 2);
        const x = L.px[i] + L.rx[i] * lat, z = L.pz[i] + L.rz[i] * lat;
        const y = heightAt(x, z);
        if (!spot(x, z, 4).ok || y < WATER + 0.3) continue;
        const s = 1.95 + 0.6 * rnd(), sy = 0.8 + rnd() * 0.25;
        bushes.push({ x, y, z, r: L.head[i], s, sy, sz: 1.38 });
        const hue = rnd();
        for (let k = 0; k < 3; k++) {
          const a = rnd() * 6.28;
          flowers.push({ x: x + s * 0.62 * Math.cos(a), y: y + s * sy * 1.16, z: z + s * 0.62 * Math.sin(a),
            r: a, s: 1.2 + rnd() * 0.64, c: hue });
        }
        if (i / L.N > 0.63 && rnd() < 0.36) {
          const px = x + L.rx[i] * side * 12, pz = z + L.rz[i] * side * 12;
          const py = heightAt(px, pz);
          if (spot(px, pz, 7).ok && py > WATER + 1) pines.push({ x: px, y: py - 0.5, z: pz, r: rnd() * 6.28, s: 1.28 + rnd() * 0.8 });
        }
      }
    }

    // The terrain tiles share their colour buffer. Bake soft canopy shade into it once.
    const shade = new Float32Array(res * res);
    const gridScale = T_SEG / T_SIZE;
    for (const tree of [...round, ...pines, ...palms]) {
      const u = (tree.x - cx) * gridScale + T_SEG / 2;
      const v = (tree.z - cz) * gridScale + T_SEG / 2;
      const radius = 6.6 * tree.s * gridScale;
      for (let z = Math.ceil(v - radius); z <= v + radius; z++) {
        for (let x = Math.ceil(u - radius); x <= u + radius; x++) {
          const j = z * res + x;
          const w = 1 - smoothstep(0, radius * radius, (x - u) ** 2 + (z - v) ** 2);
          shade[j] = Math.max(shade[j], w);
        }
      }
    }
    for (let j = 0; j < shade.length; j++) {
      tCol[j * 3] *= 1 - 0.36 * shade[j];
      tCol[j * 3 + 1] *= 1 - 0.27 * shade[j];
      tCol[j * 3 + 2] *= 1 - 0.12 * shade[j];
    }
    const flat = (opts) => keep(new THREE.MeshLambertMaterial({ flatShading: true, ...opts }));
    // round tree
    const trunkGeo = keep(stripUV(new THREE.CylinderGeometry(0.32, 0.5, 3.4, 6).translate(0, 1.7, 0)));
    const bottom = new THREE.Color(0x96bade), top = new THREE.Color(0xfffddc);
    const c = new THREE.Color();
    // Bake the cool lower shadow and warm upper leaf tips into the crowns.
    function crownLobe(width, height, x0, y0, z0, r, h, phase) {
      const geo = stripUV(new THREE.SphereGeometry(1, width, height));
      const crown = geo.attributes.position;
      const leafTint = new Float32Array(crown.count * 3);
      for (let j = 0; j < crown.count; j++) {
        const x = crown.getX(j), y = crown.getY(j), z = crown.getZ(j);
        const lobe = Math.cos(3 * Math.atan2(z, x) + phase) * (1 - y * y);
        const radius = r * (1 + 0.09 * lobe - 0.15 * y);
        crown.setXYZ(j, x0 + x * radius, y0 + y * h + lobe * 0.24, z0 + z * radius);
        const sunlit = smoothstep(-1, 0.85, y + 0.24 * lobe);
        c.copy(bottom).lerp(top, sunlit).multiplyScalar(y0 < 5 ? 0.9 : 1.13).toArray(leafTint, j * 3);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(leafTint, 3));
      return geo;
    }
    const trunkMat = keep(new THREE.MeshLambertMaterial({ color: 0xb47048 }));
    const greens = [0x9ce44e, 0x65e889, 0x27d2a2, 0xc9e958, 0x65e9b5, 0x9be959];
    instanced(trunkGeo, trunkMat, round);
    const shadedLeaves = keep(satin({ vertexColors: true }, .7));
    // Use simpler silhouettes for the trees far from any drivable part of
    // the circuit. The split is fixed at build time, so there is no popping.
    function treeGroups(trees) {
      const near = [], far = [];
      for (const tree of trees) (L.nearest(tree.x, tree.z, true).d2 < 72 ** 2 ? near : far).push(tree);
      return [near, far];
    }
    const [nearTrees, farTrees] = treeGroups(round);
    const leafColor = it => c.setHex(greens[(it.hue * greens.length) | 0]);
    const lobes = [
      crownLobe(12, 6, -0.27, 5.73, -0.29, 2.39, 2.27, 0),
      crownLobe(9, 5, 1.46, 4.15, -0.18, 1.86, 1.72, 1.2),
      crownLobe(9, 5, -0.78, 4.01, 1.21, 2.03, 1.66, 2.1),
      crownLobe(9, 5, -1.07, 4.05, -1.19, 1.94, 1.86, 3.2),
    ];
    const crownGeo = keep(mergeGeometries(lobes));
    lobes.forEach(g => g.dispose());
    instanced(crownGeo, shadedLeaves, nearTrees, { tiled: true, colors: leafColor });
    instanced(keep(crownLobe(8, 4, 0, 4.86, 0, 3.04, 2.78, 0)), shadedLeaves, farTrees, { cast: false, colors: leafColor });
    // pines
    const pineTrunk = keep(stripUV(new THREE.CylinderGeometry(0.25, 0.4, 2.2, 5).translate(0, 1.1, 0)));
    function pineCrown(near) {
      const profile = near ? [[0, 0.02], [0.89, 0], [1, 0.16], [0.79, 0.54], [0.41, 0.87], [0, 1]]
        : [[0.94, 0.04], [0.8, 0.5], [0, 1]];
      const parts = [[2.8, 1.6], [2.25, 3.45], [1.61, 5.26]].map(([r, base], tier) => {
        const height = 3.5 - tier * 0.21;
        const shape = profile.map(([x, y]) => new THREE.Vector2(x * r, y * height));
        const g = stripUV(new THREE.LatheGeometry(shape, near ? 10 : 7));
        const p = g.attributes.position, tint = new Float32Array(p.count * 3);
        for (let k = 0; k < p.count; k++) {
          const h = p.getY(k) / height;
          const scallop = near ? 0.19 * Math.cos(5 * Math.atan2(p.getZ(k), p.getX(k))) : 0;
          p.setY(k, base + p.getY(k) + scallop * (1 - h));
          const light = tier === 2 ? 0.28 + h * 0.72 : 0.1 + tier * 0.13 + 0.56 * (1 - Math.abs(h - 0.35) * 1.5);
          c.copy(bottom).lerp(top, light).toArray(tint, k * 3);
        }
        g.setAttribute('color', new THREE.BufferAttribute(tint, 3));
        return g;
      });
      const geo = keep(mergeGeometries(parts));
      parts.forEach(g => g.dispose());
      return geo;
    }
    const [nearPines, farPines] = treeGroups(pines);
    const pineGreens = [0x1ebda7, 0x7fda86, 0x4cd694, 0x5be8bd];
    const pineColor = (it, k) => c.setHex(pineGreens[k % pineGreens.length]);
    instanced(pineTrunk, trunkMat, pines);
    instanced(pineCrown(true), shadedLeaves, nearPines, { tiled: true, colors: pineColor });
    instanced(pineCrown(false), shadedLeaves, farPines, { cast: false, colors: pineColor });
    // palms: curved trunk + drooping fronds
    const topX = 1.25, topY = 7.6;
    const palmTrunkGeo = stripUV(new THREE.CylinderGeometry(0.28, 0.48, topY, 7, 14, true).translate(0, topY / 2, 0));
    const trunk = palmTrunkGeo.attributes.position;
    const bark = new Float32Array(trunk.count * 3);
    for (let j = 0; j < trunk.count; j++) {
      const t = trunk.getY(j) / topY;
      const band = Math.round(t * 14) % 2;
      const scale = band ? 1.1 : 1;
      trunk.setXYZ(j, trunk.getX(j) * scale + topX * t * t, trunk.getY(j), trunk.getZ(j) * scale);
      c.setHex(band ? 0xf89c60 : 0xda7453).multiplyScalar(1 - t ** 5 * 0.46).toArray(bark, j * 3);
    }
    palmTrunkGeo.setAttribute('color', new THREE.BufferAttribute(bark, 3));
    palmTrunkGeo.computeVertexNormals();
    const palmParts = [palmTrunkGeo];
    for (let i = 0; i < 3; i++) {
      const a = i * 2 * Math.PI / 3;
      const fruit = stripUV(new THREE.SphereGeometry(0.48, 7, 5));
      fruit.translate(topX + Math.cos(a) * 0.53, topY - 0.21, Math.sin(a) * 0.53);
      const colors = new Float32Array(fruit.attributes.position.count * 3);
      c.setHex(i === 1 ? 0xec862c : 0xffbb28);
      for (let k = 0; k < colors.length; k += 3) c.toArray(colors, k);
      fruit.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      palmParts.push(fruit);
    }
    const palmsGeo = keep(mergeGeometries(palmParts));
    palmParts.forEach(g => g.dispose());
    const frondParts = [];
    for (let k = 0; k < 10; k++) {
      const f = stripUV(new THREE.PlaneGeometry(1, 2, 10, 2));
      const p = f.attributes.position;
      const upper = k % 2;
      const shades = new Float32Array(p.count * 3);
      for (let v = 0; v < p.count; v++) {
        const t = p.getX(v) + 0.5, edge = p.getY(v);
        const cleft = (v % 11 === 6 || v % 11 === 8) && edge !== 0;
        const width = Math.sin(t * Math.PI) ** 0.56 * (cleft ? 0.76 : 1);
        p.setXYZ(v, t * (5.65 - upper) + (cleft ? -0.15 : 0),
          (6.2 + 3.3 * upper) * t - 7.8 * t * t - Math.abs(edge) * width * 0.62, -edge * width * 1.12);
        c.copy(bottom).lerp(top, 0.13 + 0.48 * t + 0.16 * upper + 0.23 * (1 - Math.abs(edge))).toArray(shades, v * 3);
      }
      f.setAttribute('color', new THREE.BufferAttribute(shades, 3));
      f.computeVertexNormals();
      f.rotateY((k / 10) * Math.PI * 2);
      f.translate(topX, topY, 0);
      frondParts.push(f);
    }
    const frondGeo = keep(mergeGeometries(frondParts)); frondParts.forEach((g) => g.dispose());
    instanced(palmsGeo, shadedLeaves, palms, { tiled: true });
    instanced(frondGeo, keep(satin({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x115442 }, .5)), palms, { tiled: true, colors: (it, k) => c.setHex([0x54e6ac, 0xb2ef7d, 0x68ed94][k % 3]) });
    // bushes
    const bushGeo = keep(stripUV(new THREE.SphereGeometry(1.3, 9, 5, 0, 2 * Math.PI, 0, Math.PI * 0.67)));
    const shrub = bushGeo.attributes.position, tips = new Float32Array(shrub.count * 3);
    for (let i = 0; i < shrub.count; i++) c.copy(bottom).lerp(top, smoothstep(0, 1.3, shrub.getY(i))).toArray(tips, i * 3);
    bushGeo.setAttribute('color', new THREE.BufferAttribute(tips, 3));
    instanced(bushGeo, shadedLeaves, bushes, { tiled: true, colors: (it, k) => c.setHex(greens[k % greens.length]) });
    // rocks
    const rockGeo = keep(stripUV(new THREE.DodecahedronGeometry(1, 0)));
    instanced(rockGeo, flat({ color: 0xffffff }), rocks, { colors: (it, k) => c.setHex([0x9a968d, 0xb3aea3, 0x85817a, 0xa7a197][k % 4]) });
    // flowers (petal cluster = small octahedron) + tufts
    const flowerGeo = keep(stripUV(new THREE.OctahedronGeometry(0.26, 0).scale(1, 0.6, 1)));
    const petal = [0xff4f6d, 0xffd84a, 0xffffff, 0xff8ad8, 0xb07cff, 0xff9a3c];
    instanced(flowerGeo, flat({ color: 0xffffff }), flowers, { cast: false, colors: (it) => c.setHex(petal[(it.c * petal.length) | 0]) });
    const tuftGeo = keep(stripUV(new THREE.ConeGeometry(0.28, 1.0, 4).translate(0, 0.45, 0)));
    instanced(tuftGeo, flat({ color: 0xffffff }), tufts, { cast: false, colors: (it, k) => c.setHex([0x4f9e33, 0x66b83e, 0x3f8a2b][k % 3]) });
  }

  const updateWheel = addPalmBayScenery(root, keep, L, heightAt, spot);

  // ------------------------------------------------------------------ lighthouse + boats
  const boats = [];
  {
    // Overlook on the far shore of the lagoon, visible from the bridge approach.
    const lx = L.lake.x + 8, lz = L.lake.z - L.lake.r - 16;
    const gy = heightAt(lx, lz);
    const parts = [];
    parts.push(paint(stripUV(new THREE.CylinderGeometry(6, 8, 10, 9).translate(0, gy - 4, 0)), 0x8f8a80));
    for (let k = 0; k < 6; k++) {
      parts.push(paint(stripUV(new THREE.CylinderGeometry(2.6 - k * 0.18, 2.8 - k * 0.18, 3.2, 14).translate(0, gy + 2.6 + k * 3.2, 0)), k % 2 ? 0xffffff : 0xe8322f));
    }
    const topY = gy + 1 + 6 * 3.2;
    parts.push(paint(stripUV(new THREE.CylinderGeometry(2.4, 2.4, 0.5, 14).translate(0, topY + 0.2, 0)), 0x333844));
    parts.push(paint(stripUV(new THREE.CylinderGeometry(1.4, 1.4, 2.4, 10).translate(0, topY + 1.6, 0)), 0xfff3b0));
    parts.push(paint(stripUV(new THREE.ConeGeometry(2, 1.8, 10).translate(0, topY + 3.7, 0)), 0xc81e1e));
    const g = keep(mergeGeometries(parts)); parts.forEach((p) => p.dispose());
    g.scale(1.65, 1.65, 1.65).translate(lx, -0.65 * gy, lz);
    const lh = new THREE.Mesh(g, keep(new THREE.MeshLambertMaterial({ vertexColors: true })));
    lh.castShadow = true; lh.name = 'lighthouse';
    root.add(lh);

    // sailboats on the sea
    const hull = paint(stripUV(new THREE.BoxGeometry(2.4, 1.2, 7, 1, 1, 2)), 0xffffff);
    const hp = hull.attributes.position;
    for (let v = 0; v < hp.count; v++) if (hp.getZ(v) > 3 && hp.getY(v) > -0.1) hp.setX(v, hp.getX(v) * 0.2);
    const mast = paint(stripUV(new THREE.CylinderGeometry(0.1, 0.1, 8, 5).translate(0, 4.5, 0)), 0x6d4c33);
    const sail = paint(stripUV(new THREE.ConeGeometry(2.4, 7, 3).scale(0.08, 1, 1).translate(0, 4.8, -1.2)), 0xffffff);
    const stripe = paint(stripUV(new THREE.BoxGeometry(2.45, 0.3, 6.6).translate(0, 0.3, 0)), 0x1e6fe8);
    const bg = keep(mergeGeometries([hull, mast, sail, stripe]));
    [hull, mast, sail, stripe].forEach((p) => p.dispose());
    bg.computeVertexNormals();
    const bm = keep(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    const rnd = mulberry(77);
    for (let k = 0; k < 6; k++) {
      const a = rnd() * Math.PI * 2, r = ISLAND_R * (1.12 + rnd() * 0.3);
      const b = new THREE.Mesh(bg, bm);
      b.position.set(cx + Math.cos(a) * r, WATER, cz + Math.sin(a) * r);
      b.rotation.y = a + Math.PI / 2;
      b.userData = { a, r, speed: (0.004 + rnd() * 0.004) * (rnd() < 0.5 ? 1 : -1), ph: rnd() * 6 };
      b.scale.setScalar(1.6);
      root.add(b); boats.push(b);
    }
  }

  // ------------------------------------------------------------------ API
  return {
    sunLight: sun,
    hemiLight: hemi,
    heightAt,
    setShadowFocus,
    setStylizedWater(enabled) { waterMat.uniforms.uStylized.value = enabled; },
    setPaintedGround,
    setSunset,
    update(dt, time) {
      uniforms.uTime.value = time;
      waterMat.uniforms.uTime.value = time;
      cloudGroup.rotation.y = time * 0.004;
      updateWheel(time);
      for (const b of boats) {
        const u = b.userData;
        const a = u.a + time * u.speed;
        b.position.x = cx + Math.cos(a) * u.r;
        b.position.z = cz + Math.sin(a) * u.r;
        b.position.y = WATER - 0.2 + Math.sin(time * 1.3 + u.ph) * 0.25;
        b.rotation.y = -a + (u.speed > 0 ? 0 : Math.PI);
        b.rotation.z = Math.sin(time * 1.1 + u.ph) * 0.06;
      }
    },
    dispose() {
      scene.remove(hemi, sun, sun.target);
      if (sun.shadow && sun.shadow.map) sun.shadow.map.dispose();
      root.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
      disposables.forEach((d) => d && d.dispose && d.dispose());
      if (envRT) envRT.dispose();
      if (scene.environment === (envRT && envRT.texture)) scene.environment = prevEnv || null;
      scene.fog = prevFog || null;
      scene.background = prevBg || null;
    },
  };
}
