// Only the selected country gets a landscape. The track owns its road and
// gameplay, this module owns the atmosphere, terrain and roadside models.
import * as THREE from 'three';
import { makeWorkshop, skyPuffs, sceneryLayout } from './adventure-scenery.js';
import { addLandmarks } from './world-landmarks.js';
import { crossingPlan, addOverpasses } from './viaduct-art.js';
import { ravines, addBanks } from './gap-scenery.js';

// Zenith, haze, valley, ridge, distance, lower bounce, sun.
const palettes = {
  'kyoto-bloom':      [0x408ff2,0xffe7ed,0x72be66,0x43856b,0x80adc3,0xffc5cc,0xfff3de],
  'dutch-windmills':  [0x308bec,0xc5f8fe,0x75cb35,0x429d45,0x4caa83,0xd1f1ab,0xfff6df],
  'giza-sands':       [0x228aeb,0xffe5b9,0xffc871,0xe99546,0xd88553,0xffbc7c,0xffedc9],
  'rio-carnival':     [0x1387ef,0xabf8ff,0x71c549,0x209763,0x308c82,0xffdead,0xfff8ea],
  'iceland-lights':   [0x151345,0x3968b2,0xabddff,0x759dd8,0x4867ab,0x79b6ff,0xbadfff],
  'venice-tide':      [0x4c96f8,0xffe6cf,0x1795b2,0x5be3c9,0x7fb4b6,0xf9cb9b,0xffedd1],
  'mexico-fiesta':    [0x2592df,0xffefba,0xf7b756,0xc77a4d,0xb25c58,0xffac80,0xffedce],
  'paris-glow':       [0x45368c,0xffaca7,0x698473,0x427777,0x6b5b91,0xffad9a,0xffc182],
  'kenya-safari':     [0x518fe9,0xffd099,0xf3b648,0xc67a35,0x955451,0xffb761,0xffe1a1],
  'alpine-rail':      [0x257bea,0xe2f7ff,0xf8ffff,0xb2d6fc,0x7497c9,0xcadfff,0xfff8ed],
  'guilin-river':     [0x25addd,0xe3ffef,0x0a8fa5,0x64dbb2,0x2d8576,0xb6ecd6,0xfff3d8],
  'outback-rush':     [0x7753c5,0xffad74,0xef8945,0xbe4d31,0xb0473a,0xffaa7b,0xffdb9b],
  'marrakesh-market': [0x267edc,0xffdfac,0xeab46d,0xc3754c,0xab625e,0xffcaa3,0xffe3ad],
};

const { PI, sin, cos } = Math;
const { smoothstep } = THREE.MathUtils;
const color = hex => new THREE.Color(hex);

// A camera-centred sky keeps the horizon stable at the edges of long circuits.
function atmosphere(root, keep, L, top, horizon, sun, time) {
  const aurora = L.map === 'iceland-lights';
  const sky = new THREE.Mesh(keep(new THREE.SphereGeometry(1, 32, 20)),keep(new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: { top: { value: top }, horizon: { value: horizon }, sun: { value: sun }, time },
    defines: aurora ? { AURORA: 1 } : {},
    vertexShader: `
      varying vec3 ray;
      void main() {
        ray = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position = p.xyww;
      }`,
    fragmentShader: `
      varying vec3 ray;
      uniform vec3 top, horizon, sun;
      uniform float time;
      void main() {
        vec3 d = normalize(ray);
        float a = 1. - exp(-max(d.y,0.) * 5.);
        vec3 col = mix(horizon,top,a);
        #ifdef AURORA
          vec2 belt = d.xz * vec2(5., 4.);
          float phase = belt.x + .5 * sin(time*.37 + 2.8*belt.y);
          float height = d.y - .175 - .081 * cos(phase) - .056 * sin(belt.y + time*.21);
          float ribbon = smoothstep(-.044, .01, height) * exp(-max(height,0.) * 9.);
          float veil = .76 + .14 * sin(phase*34. + time) + .1 * cos(56.*phase);
          col += mix(vec3(.005,.83,.58),vec3(.33,.18,.8),smoothstep(.0,.17,height))*ribbon*veil;
          vec2 uv = d.xz * 91. / (d.y + 1.12);
          float twinkle = fract(sin(dot(floor(uv),vec2(28.55,73.19))) * 3124.);
          col += step(.975,twinkle)*smoothstep(.08,.36,d.y)*(1.-smoothstep(.014,.15,length(fract(uv)-.5)));
        #else
          float shine = max(dot(d, normalize(vec3(sun.x,.24,sun.z))),0.);
          col += vec3(1.,.84,.59) * (.12*pow(shine,12.) + .28*pow(shine,81.) + 1.3*smoothstep(.9968,.9974,shine));
        #endif
        gl_FragColor = vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  })));
  sky.name = 'world-sky';
  sky.renderOrder = -1000;
  sky.frustumCulled = false;
  root.add(sky);
}

function canal(root,keep,low,high,time,gap) {
  const stylized = { value: 1 };
  const plane = gap ? new THREE.PlaneGeometry(2*gap.extent,2*gap.half+38) : new THREE.PlaneGeometry(2700,2700);
  const water = new THREE.Mesh(keep(plane.rotateX(-PI/2)),
    keep(new THREE.ShaderMaterial({
      fog: true,
      defines: gap ? { RIVER: 1 } : {},
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), low: { value: low }, high: { value: high }, time, stylized },
      vertexShader: `
        varying vec2 uvWorld;
        #ifdef RIVER
        varying vec2 channel;
        #endif
        #include <fog_pars_vertex>
        void main() {
          uvWorld = (modelMatrix * vec4(position,1.)).xz;
          #ifdef RIVER
          channel = position.xz;
          #endif
          vec4 mvPosition = modelViewMatrix * vec4(position,1.);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        varying vec2 uvWorld;
        #ifdef RIVER
        varying vec2 channel;
        #endif
        uniform vec3 low, high;
        uniform float time, stylized;
        #include <fog_pars_fragment>
        void main() {
          #ifdef RIVER
          vec2 p = channel * vec2(.24,.95);
          p += .89*sin(.47*p.yx + time*.43 + cos(.31*p));
          float detail = .76*(1. - smoothstep(75.,215.,length(cameraPosition.xz - uvWorld)));
          #else
          vec2 p = uvWorld * vec2(.71,1.09);
          float detail = 1. - smoothstep(36.,120.,length(cameraPosition.xz - uvWorld));
          #endif
          float bend = sin(.58*p.x + time*.9);
          float wave = .5 + .31*sin(p.y*1.85 + bend + time) + .19*cos(1.61*p.x + .57*p.y - .8*time);
          vec3 sea = mix(low,high,.21 + detail * (.4*smoothstep(.34,.82,wave) + .19*bend - .21));
          sea += detail * stylized * vec3(.48,.48,.4) * smoothstep(.89,.97,wave);
          gl_FragColor = vec4(sea,1.);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    })));
  if (gap) {
    water.position.set(gap.x,gap.level,gap.z);
    water.rotation.y=gap.yaw;
  } else water.position.y = -1.2;
  water.name = 'canal';
  root.add(water);
  return stylized;
}

// Blend the road's elevation into the hills. Stay below the deck even on
// tight bends, where two different edges can share a terrain grid cell.
function landscape(root, keep, L, low, high, gaps) {
  const flat = L.map === 'dutch-windmills' || L.map === 'paris-glow';
  const elevation=L.viaduct?.terrain ?? L.py;
  function sample(x,z) {
    const {i,d2} = L.nearest(x,z,true);
    const dist = Math.sqrt(d2);
    const ripple = sin(x*.068) * cos(z*.059) + .27*cos(x*.17 + z*.12);
    const hill = 4 + 5 * sin(z*.027 + cos(x*.025)) + 3 * sin(x*.045) + ripple;
    const shoulder = (i < 0 ? 0 : elevation[i]) - 1.45 + .36 * ripple * smoothstep(dist,14,36);
    const blend = smoothstep(dist,i<0 ? 26 : Math.max(26,L.wallR[i]+6),78);
    let y=shoulder * (1-blend) + (flat ? .22 : 1) * hill * blend;
    if (L.frame && i>=0) {
      const margin=Math.max(0,L.frame.first-i,i-L.frame.last)*L.ds;
      y=Math.min(y, hill+smoothstep(margin,0,95)*Math.max(0,elevation[i]-hill));
      // Low hills can poke through the downhill rail of a steep bank.
      // Include the apron, plus one terrain cell for interpolated slopes.
      const bank=Math.abs(L.frame.sin[i]);
      if (bank>0 && dist<52) {
        const edge=Math.max(L.wallL[i],L.wallR[i])+6;
        y=Math.min(y,L.py[i]-1.45-edge*bank*(1-smoothstep(dist,20,52)));
      }
    }
    for (const gap of gaps) y=gap.carve(x,z,y,i,dist,ripple);
    return y;
  }
  const { minX, minZ, maxX, maxZ } = L.bounds;
  const width = maxX-minX+380, depth = maxZ-minZ+380;
  const ground = keep(new THREE.PlaneGeometry(width,depth,Math.ceil(width/5.5),Math.ceil(depth/5.5)));
  ground.rotateX(-PI/2).translate((minX+maxX)/2,0,(minZ+maxZ)/2);
  const p = ground.attributes.position, tint = color(0xffffff), colors = new Float32Array(p.count*3);
  for (let i=0;i<p.count;i++) {
    const x = p.getX(i), z = p.getZ(i), y = sample(x,z);
    p.setY(i,y);
    // Extend just the last strip into the fully fogged distance.
    if (x < minX-189 || x > maxX+189) p.setX(i,x+(x<minX?-470:470));
    if (z < minZ-189 || z > maxZ+189) p.setZ(i,z+(z<minZ?-470:470));
    const v = .45 + .26*sin(x*.041+z*.046) + .16*cos(x*.11-z*.093) + .09*sin(z*.43);
    tint.copy(low).lerp(high,v).toArray(colors,3*i);
  }
  ground.setAttribute('color',new THREE.BufferAttribute(colors,3));
  ground.computeVertexNormals();
  const terrain = new THREE.Mesh(ground,keep(new THREE.MeshLambertMaterial({vertexColors:true})));
  terrain.name = 'rolling-fields';
  terrain.receiveShadow = true;
  root.add(terrain);
  return sample;
}

export function createWorldEnvironment(scene,renderer,root,L) {
  const resources = [];
  const keep = o => { resources.push(o); return o; };
  const { map } = L;
  let seed = 97;
  for (const ch of map) seed = (Math.imul(seed,31) + ch.charCodeAt(0)) >>> 0;
  const random = () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
  const [top,haze,low,high,far,bounce,key] = palettes[map].map(color);
  const night = map === 'iceland-lights', twilight = map === 'paris-glow' || map === 'outback-rush';
  const time = { value: 0 }, upper = top.clone(), horizon = haze.clone();
  const direction = new THREE.Vector3(.47,.82,.33).normalize();
  atmosphere(root,keep,L,upper,horizon,direction,time);
  const wet = map === 'venice-tide' || map === 'guilin-river';
  const waves = wet ? [canal(root,keep,low,high,time)] : [];
  if (L.overpass) L.viaduct=crossingPlan(L);
  const gaps = ravines(L);
  const heightAt = wet ? () => -1.2 : landscape(root,keep,L,low,high,gaps);
  if (L.viaduct) addOverpasses(root,keep,L,heightAt);
  for (const gap of gaps) {
    if (gap.water && !gap.short) waves.push(canal(root,keep,color(gap.water[0]),color(gap.water[1]),time,gap));
  }
  addBanks(root,keep,L,gaps);
  const workshop = makeWorkshop(root,keep);
  if (!night && !twilight) skyPuffs(workshop.model,L,random,false);
  const sites=sceneryLayout(L);
  if (gaps.length) {
    const outside=sites.outside;
    sites.outside=(x,z,r)=>outside(x,z,r) && gaps.every(gap=>gap.clear(x,z,r));
  }
  addLandmarks(L,workshop.model,sites,heightAt,far,random);
  const animate = workshop.finish();

  const oldFog = scene.fog, oldBg = scene.background, hook = scene.onBeforeRender;
  const fog = new THREE.Fog(haze,35,map === 'guilin-river' ? 403 : 517);
  scene.background = fog.color;
  scene.fog = fog;
  const skyLight = color(night ? 0x9dbfff : twilight ? 0xd3cfff : 0xf0f5ff);
  const hemi = new THREE.HemisphereLight(skyLight,bounce,night ? 1.67 : 1.95);
  const sun = new THREE.DirectionalLight(key,night ? 1.95 : 2.45);
  sun.castShadow = true;
  const span = 54;
  sun.shadow.mapSize.set(1536,1536);
  Object.assign(sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:1,far:550});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -.0004;
  sun.shadow.normalBias = .028;
  sun.shadow.intensity = .74;
  scene.add(hemi,sun,sun.target);
  const texel = 2 * span / sun.shadow.mapSize.x;
  function setShadowFocus(v) {
    if (!Number.isFinite(v?.x)) return;
    sun.target.position.set(Math.round(v.x/texel)*texel,v.y,Math.round(v.z/texel)*texel);
    sun.position.copy(sun.target.position).addScaledVector(direction,238);
    sun.target.updateMatrixWorld();
  }
  function setSunset(enabled) {
    const blend = enabled && !night ? .68 : 0;
    upper.copy(top).lerp(color(0x6b63bf),blend);
    horizon.copy(haze).lerp(color(0xffad83),blend);
    fog.color.copy(horizon);
    sun.color.copy(key).lerp(color(0xffb877),blend);
    hemi.color.copy(skyLight).lerp(color(0xc9caff),blend);
    direction.set(.47,.82-.4*blend,.33).normalize();
    setShadowFocus(sun.target.position);
  }
  setShadowFocus(L.startPositions[0].position);
  function prepare(renderer,scene,camera,target) {
    hook.call(this,renderer,scene,camera,target);
    animate(time.value,camera);
  }
  scene.onBeforeRender = prepare;
  return {
    sunLight:sun, hemiLight:hemi, setShadowFocus, setSunset, heightAt,
    setStylizedWater(on) { for (const wave of waves) wave.value = on ? 1 : .42; },
    setPaintedGround() {},
    update(dt,seconds) { time.value = seconds; },
    dispose() {
      if (scene.onBeforeRender === prepare) scene.onBeforeRender = hook;
      scene.remove(hemi,sun,sun.target);
      sun.shadow.dispose();
      for (const item of resources) item.dispose();
      scene.fog = oldFog;
      scene.background = oldBg;
    },
  };
}
