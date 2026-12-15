import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COURSE_ZONES as zones, courseMotion, zoneLane } from './race-rules.js';
import { DECK_EDGE } from './adventure-layout.js';
import { createAquaKarts } from './aqua-kart.js';

function tile(draw) {
  const image = document.createElement('canvas');
  image.width = image.height = 512;
  draw(image.getContext('2d'));
  const map = new THREE.CanvasTexture(image);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

// Longitudinal expansion joints, recessed borders and airstrip / shell inlays.
export function deckTexture(sky) {
  return tile(ctx => {
    const gradient = ctx.createLinearGradient(0, 0, 512, 0);
    for (const [x, color] of [[0, sky ? '#864867' : '#34668e'], [.23, sky ? '#796486' : '#528ca7'],
      [.5, sky ? '#907c9b' : '#73adbf'], [.77, sky ? '#796486' : '#528ca7'], [1, sky ? '#864867' : '#34668e']]) {
      gradient.addColorStop(x, color);
    }
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 512, 512);
    ctx.lineWidth = 1.25;
    for (let row = -1; row < 5; row++) {
      const y = row * 128;
      ctx.fillStyle = '#2024491c'; ctx.fillRect(0, y, 512, 2);
      ctx.fillStyle = '#fffee92b'; ctx.fillRect(0, y + 2, 512, 2);
      for (let x = row % 2 ? 128 : 0; x < 512; x += 256) {
        ctx.fillStyle = '#2f336818'; ctx.fillRect(x, y, 2, 128);
      }
      if (!sky) {
        ctx.strokeStyle = '#d3f7ed38';
        for (let x = -64; x <= 576; x += 128) {
          ctx.beginPath(); ctx.arc(x + (row % 2) * 64, y, 64, 0, Math.PI); ctx.stroke();
        }
      }
    }
    for (let i = 0; i < 2; i++) {
      ctx.fillStyle = sky ? '#f9e4af' : '#7ee7e7'; ctx.fillRect(254, 32 + i * 256, 4, 100);
      ctx.save();
      if (i) { ctx.translate(512, 0); ctx.scale(-1, 1); }
      ctx.fillStyle = sky ? '#33395c' : '#145274'; ctx.fillRect(0, 0, 34, 512);
      ctx.fillStyle = sky ? '#ffad38' : '#43e8df'; ctx.fillRect(33, 0, 6, 512);
      ctx.fillStyle = '#fffbde'; ctx.fillRect(39, 0, 2, 512);
      for (let y = 0; y < 512; y += 64) {
        ctx.fillStyle = sky ? '#f07339' : '#27b4c5';
        ctx.fillRect(3, y, 26, 30);
        ctx.fillStyle = '#fffbda'; ctx.fillRect(5, y + 4, 22, 4);
        if (sky) ctx.fillRect(43, y + 5, 10, 5);
      }
      ctx.restore();
    }
  });
}

function flowTexture() {
  return tile(ctx => {
    const gradient = ctx.createLinearGradient(0, 0, 512, 0);
    const light = '#31eeef';
    for (const [x, color] of [[0, '#0097cc00'], [.06, light], [.1, '#068cbdca'], [.5, '#3bcbecda'],
      [.9, '#068cbdca'], [.94, light], [1, '#0097cc00']]) gradient.addColorStop(x, color);
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#fcffe6';
    for (const y of [0, 256]) {
      ctx.beginPath(); ctx.moveTo(95, y + 160); ctx.lineTo(256, y + 23); ctx.lineTo(417, y + 160);
      ctx.lineTo(417, y + 235); ctx.lineTo(256, y + 103); ctx.lineTo(95, y + 235); ctx.fill();
    }
    for (let i = 0; i < 16; i++) ctx.fillRect(i % 2 ? 451 : 59, (i * 73) % 512, 5, 56);
  });
}

// Static coloured parts are batched once. One mesh per flight, no draw per hoop.
export function paintedMesh(build) {
  const parts = [];
  function part(raw, color) {
    const g = raw.index ? raw.toNonIndexed() : raw;
    if (raw !== g) raw.dispose();
    g.deleteAttribute('uv');
    const rgb = new Float32Array(g.attributes.position.count * 3);
    const tint = new THREE.Color(color);
    for (let k = 0; k < rgb.length; k += 3) tint.toArray(rgb, k);
    g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    parts.push(g);
  }
  build(part);
  const geo = mergeGeometries(parts);
  parts.forEach(p => p.dispose());
  return geo;
}

function join(parts) {
  const result = mergeGeometries(parts);
  parts.forEach(g => g.dispose());
  return result;
}

function wingGeometry() {
  // Tapered, cambered wings, winglets and two high-visibility stripes.
  return paintedMesh(part => {
    const bands = [[.37, .65, .44, -.51], [1.35, .86, .20, -.79], [1.61, .91, .10, -.86],
      [1.85, .94, .01, -.92], [2.10, 1.01, -.09, -.98], [2.62, 1.14, -.39, -1.13], [2.78, 1.57, -.59, -1.08]];
    const colors = [0xee3b42, 0xfff3d4, 0xffb31a, 0xfff7dc, 0xe83440, 0x144281];
    for (const side of [-1, 1]) {
      const profile = ([x, y, front, back]) => [[x*side,y,front],[x*side,y+.12,front*.6+back*.4],[x*side,y,back],[x*side,y-.048,front]];
      for (let j = 0; j < bands.length - 1; j++) {
        const a = profile(bands[j]), b = profile(bands[j+1]);
        const points = [];
        for (let n = 0; n < 3; n++) points.push(...a[n],...b[n],...a[n+1],...b[n],...b[n+1],...a[n+1]);
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
        g.computeVertexNormals();
        part(g, colors[j]);
      }
      part(new THREE.CapsuleGeometry(.075, 1.14, 3, 8).rotateX(Math.PI/2).translate(side*1.21,.91,-.27), 0x215c90);
      part(new THREE.SphereGeometry(.092, 8, 6).translate(side*1.21,.91,-.85), 0x86ffff);
    }
  });
}

export function addAdventureFeatures(L, extrude, addMesh, mat, track) {
  const { N, ds, px, py, pz, rx, rz, head, map } = L;
  const sky = map === 'sky-harbor';
  const enamel = mat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .44, side: THREE.DoubleSide }));
  // Fade the ring at the chase camera so its rim never hides the kart on a near miss.
  const ring = sky && mat(new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .4, transparent: true, depthWrite: false,
  }));
  if (ring) ring.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',
      'diffuseColor.a *= smoothstep(3.0, 10.0, vViewPosition.z);\n#include <opaque_fragment>');
  };
  const flow = !sky && mat(new THREE.MeshBasicMaterial({ map: flowTexture(), transparent: true, depthWrite: false }));
  const variants = [];
  // Keep a single merged draw per stream or set of rings. Stage transitions
  // swap the visible mesh without rebuilding geometries during a race.
  function variant(mesh, stage) {
    mesh.visible = stage === 1;
    variants.push({mesh,stage});
  }
  if (!sky) for (let stage=1; stage<=3; stage++) {
    const streams = zones.currents.map(([a,b,offset]) => {
      const width = 3, x = zoneLane(a,offset,stage);
      return extrude(Math.round(a*N),Math.round(b*N), () => [[x-width,.085],[x+width,.085]],
        { across:[0,1], alongScale:13 });
    });
    const mesh = addMesh(join(streams), flow, { name:'current', receive:false });
    variant(mesh,stage);
  }

  const edgeLines = [], posts = [];
  for (const [a,b] of sky ? zones.glides : [...zones.water,...zones.channels]) {
    const from = Math.round(a*N), to = Math.round(b*N);
    const height = i => (courseMotion(map, i/N)?.height ?? 0);
    for (const side of [-1,1]) {
      const lat = side * DECK_EDGE;
      edgeLines.push(extrude(from,to,i => {
        const y = height(i) + (sky ? -.39 : .016);
        return [[lat-.24,y],[lat,y+.12],[lat+.24,y]];
      },{across:[0,.5,1],alongScale:6}));
      for (let i = from; i < to; i += Math.round((sky ? 16 : 9) / ds)) {
        posts.push({i, lat, h:height(i)});
      }
    }
    if (sky) for (let stage=1; stage<=(a===zones.glides[1][0] ? 3 : 1); stage++) {
      const gates = paintedMesh(part => {
        for (const [fraction, lane] of zones.rings) {
          const offset=zoneLane(a,lane,stage);
          const i = Math.round((a + fraction * (b - a)) * N);
          const x = px[i] + rx[i]*offset, y = py[i] + height(i) + .98, z = pz[i] + rz[i]*offset;
          const place = (geo, color) => part(geo.rotateY(head[i]).translate(x,y,z), color);
          place(new THREE.TorusGeometry(4.32,.43,10,56),0xff9a17);
          place(new THREE.TorusGeometry(3.91,.085,7,56),0xfff1a0);
          place(new THREE.TorusGeometry(4.79,.105,7,56),0x1ebccf);
          for (let j = 0; j < 12; j++) {
            const r = j*Math.PI/6;
            place(new THREE.TorusGeometry(4.32,.45,10,4,.12).rotateZ(r-.06),0xfff9dd);
            if (j%3 === 0) place(new THREE.OctahedronGeometry(.66).scale(.9,1.3,.6).translate(4.83,0,0).rotateZ(r),0x21dbf2);
          }
        }
      });
      const mesh = addMesh(gates, ring, { name: 'flight-hoops', receive: false });
      if (a===zones.glides[1][0]) variant(mesh,stage);
    }
  }
  const edge = mat(new THREE.MeshBasicMaterial({color:sky ? 0xb6f9ff : 0xdfffee, transparent:true,
    opacity:sky ? .67 : .85, depthWrite:false, side:THREE.DoubleSide}));
  addMesh(join(edgeLines),edge,{name:'navigation-lines',receive:false});
  const markers = paintedMesh(part => {
    for (const {i,lat,h} of posts) {
      const place = (geo,color) => part(geo.translate(px[i]+lat*rx[i],py[i]+h,pz[i]+lat*rz[i]),color);
      if (sky || py[i]<-2) {
        place(new THREE.OctahedronGeometry(.73).scale(.83,1.65,.83),sky ? 0xffbb29 : 0x23e4e9);
        if (!sky) for (let j=1;j<=3;j++) {
          place(new THREE.IcosahedronGeometry(.28-.044*j).translate(.35*Math.sin(i+j),1+j*.58,0),0xbbfff5);
        }
        place(new THREE.TorusGeometry(.76,.084,5,12).rotateX(Math.PI/2),0xfff3d1);
      } else {
        place(new THREE.CylinderGeometry(.42,.88,1.24,12).translate(0,.42,0),0xff502d);
        place(new THREE.CylinderGeometry(.52,.65,.26,12).translate(0,.7,0),0xfffee8);
        place(new THREE.SphereGeometry(.33,10,6).translate(0,1.19,0),0xffca24);
      }
    }
  });
  addMesh(markers, enamel, {name:'navigation-posts'});

  const gliders = [];
  let aqua;
  function attachKarts(karts) {
    if (!sky) {
      aqua = createAquaKarts(karts, enamel, paintedMesh);
      return;
    }
    const wing = wingGeometry();
    for (const kart of karts) {
      const model = new THREE.Mesh(wing,enamel);
      model.name = 'glider';
      model.visible = false;
      (kart.model?.root ?? kart.bodyGroup).add(model);
      gliders.push({kart,model});
    }
  }
  function update(dt,time) {
    for (const v of variants) v.mesh.visible = v.stage === track.stage;
    if (flow) flow.map.offset.y = -(time * .67 % 1);
    aqua?.update(dt, time);
    for (const {kart,model} of gliders) {
      const lift = kart.motion?.height ?? 0;
      model.visible = lift > .02;
      if (model.visible) model.scale.x = .18 + .82 * THREE.MathUtils.smoothstep(lift,0,1.85);
    }
  }
  return { attachKarts, update, dispose() {
    gliders[0]?.model.geometry.dispose();
    aqua?.dispose();
  } };
}
