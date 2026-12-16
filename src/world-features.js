// The same sector clock drives the road meshes, FX, AI and the room.
import * as THREE from 'three';
import { paintedMesh } from './adventure-features.js';
import { WORLD_EVENTS, SECTORS, WORLD_RAMPS, activeAt, eventCenters, eventState, bridgeRise } from './race-rules.js';
import { createFork } from './fork.js';
import { slalomFlags } from './alpine-deck.js';
import { chicaneArt, passArt, jumpArch } from './chicane-art.js';
import { bankKinds, bankGeometry, bankDetail } from './bank-features.js';
import { crosswind } from './wind-effects.js';
import { geyserWater } from './water-jets.js';
import { createHerd } from './herd.js';
import { bridgeLights, carnivalBeat, landmark, crossingModel, signalHead } from './world-props.js';

export const ROAD_COLORS = {
  'kyoto-bloom': ['#675971', '#e34860'],
  'dutch-windmills': ['#826657', '#ff873d'],
  'giza-sands': ['#be885d', '#197a99'],
  'rio-carnival': ['#58518a', '#29c392'],
  'iceland-lights': ['#5070a3', '#64deed'],
  'venice-tide': ['#98715e', '#16a4b8'],
  'mexico-fiesta': ['#b97350', '#cf3879'],
  'paris-glow': ['#514b78', '#f562ae'],
  'kenya-safari': ['#ae764a', '#45872d'],
  'alpine-rail': ['#59667d', '#e14b40'],
  'guilin-river': ['#627881', '#da5246'],
  'outback-rush': ['#a35e45', '#ffd34b'],
  'marrakesh-market': ['#a66754', '#238db0'],
};

function tile(draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  draw(canvas.getContext('2d'));
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function worldRoad(map) {
  const [base, trim] = ROAD_COLORS[map];
  const dirt = ['kenya-safari','outback-rush','giza-sands'].includes(map);
  const stone = ['guilin-river','venice-tide','kyoto-bloom','marrakesh-market','mexico-fiesta'].includes(map);
  return tile(c => {
    c.fillStyle = base;
    c.fillRect(0,0,512,512);
    if (stone) {
      for (let row = 0; row < 16; row++) {
        for (let j = -1; j < 8; j++) {
          const x = j*64 + (row % 2)*32;
          c.fillStyle = '#22163326';
          c.fillRect(x,row*32,64,1);
          c.fillRect(x,row*32,1,32);
          c.fillStyle = (row*31 + j*23) % 7 < 3 ? '#ffefd80b' : '#100c2208';
          c.fillRect(x+1,row*32+1,63,31);
        }
      }
    } else if (dirt) {
      for (let i=0;i<1200;i++) {
        c.fillStyle = i%2 ? '#793a2326' : '#ffe4ad2b';
        c.fillRect((i*1873+i*i*13)%512,(i*4091)%512,1+i%5,2);
      }
      for (const x of [96,168,321,393]) {
        c.fillStyle = '#6e2a1b26';
        c.fillRect(x,0,22,512);
      }
    } else {
      c.fillStyle = '#faf1ff12';
      for (const x of [86,409]) c.fillRect(x,0,17,512);
    }
    const shade = c.createLinearGradient(0,0,512,0);
    for (const [x,col] of [[0,'#15143372'],[.19,'#1813310e'],[.5,'#fff8f513'],[.81,'#1813310e'],[1,'#15143372']]) shade.addColorStop(x,col);
    c.fillStyle = shade;
    c.fillRect(0,0,512,512);
    for (const side of [0,1]) {
      c.save();
      if (side) { c.translate(512,0); c.scale(-1,1); }
      c.fillStyle = trim;
      c.fillRect(0,0,17,512);
      c.fillStyle = '#fffadd';
      for (let j = 0; j < 4; j++) c.fillRect(0,j*128,17,64);
      c.fillRect(22,0,3,512);
      if (stone) for (let j=0; j<8; j++) {
        c.save(); c.translate(39,j*64+31); c.rotate(Math.PI/4);
        c.fillStyle = '#ffedacbf'; c.fillRect(-5,-5,10,10); c.restore();
      }
      c.restore();
    }
    c.fillStyle = '#fff5bcc9';
    for (let j=0;j<4;j++) c.fillRect(253,j*128+32,6,60);
  });
}

function chevron(c,x,y,w,h,color) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x-w,y+h);
  c.lineTo(x,y);
  c.lineTo(x+w,y+h);
  c.lineTo(x+w,y+h*1.65);
  c.lineTo(x,y+h*.65);
  c.lineTo(x-w,y+h*1.65);
  c.closePath();
  c.fill();
}

// Paint patches directly onto sampled strips so they follow tight corners and slopes.
function marking(kind) {
  return tile(c => {
    if (kind === 'bridge') {
      for (let i=0;i<16;i++) {
        c.fillStyle = i%2 ? '#ad6841' : '#c57d4a';
        c.fillRect(0,i*32,512,32);
        c.fillStyle = '#673954'; c.fillRect(0,i*32,512,2);
        c.fillStyle = '#ffeaa4';
        for (const x of [70,442]) c.fillRect(x,i*32+12,5,5);
      }
      for (const x of [32,475]) {
        c.fillStyle = '#fff4ac'; c.fillRect(x,0,6,512);
      }
    } else if (kind === 'geyser') {
      // Broken ice along the edges of the actual impact zone. Leave the
      // middle translucent so the lane markings remain visible.
      const wash=c.createLinearGradient(0,0,512,0);
      for (const [t,col] of [[0,'#adfaff88'],[.15,'#50e5ff32'],[.5,'#45dbff12'],[.85,'#50e5ff32'],[1,'#adfaff88']]) {
        wash.addColorStop(t,col);
      }
      c.fillStyle=wash;
      c.beginPath();
      for (const side of [1,-1]) for (let i=0;i<=64;i++) {
        const u=side===1 ? i/64 : 1-i/64;
        const w=Math.min(1,Math.sqrt(36*u),Math.sqrt(36*(1-u)));
        c.lineTo(256+side*w*(234+10*Math.sin(u*58)+11*Math.sin(u*36+side)),512*u);
      }
      c.closePath();
      c.fill();
      c.lineWidth=4;
      c.strokeStyle='#caffff77';
      c.stroke();
      for (let i=0;i<2;i++) {
        c.translate(512,512); c.rotate(Math.PI);
        c.fillStyle='#ffe193';
        for (let j=0;j<8;j++) {
          c.beginPath();
          c.moveTo(j*64,0); c.lineTo(j*64+56,0); c.lineTo(j*64+28,10); c.fill();
        }
        c.fillStyle='#dffeffb8';
        for (let j=1;j<16;j++) {
          c.beginPath();
          c.ellipse(25+18*Math.cos(j*7),32*j,5,1.5,0,0,Math.PI*2);
          c.fill();
        }
      }
    } else if (kind === 'ice' || kind === 'tide' || kind === 'sand') {
      const sand = kind === 'sand', water = kind === 'tide';
      c.beginPath();
      for (const sign of [1,-1]) for (let i=0;i<=64;i++) {
        const u = sign===1 ? i/64 : 1-i/64;
        const x = 256 + sign * (236 + Math.sin(u*55+sign)*14) * Math.min(1,Math.sqrt(10*u),Math.sqrt(10*(1-u)));
        c.lineTo(x,u*512);
      }
      c.closePath();
      c.fillStyle = sand ? '#f4bf53' : water ? '#18abd2' : '#9ce9ff';
      c.fill();
      c.lineWidth=9;
      c.strokeStyle = sand ? '#ffde90' : '#d3ffff';
      c.stroke(); c.clip();
      for (let i=0;i<23;i++) {
        const x = i*241 % 500, y = i*79 % 500;
        c.strokeStyle = sand ? '#ad592791' : '#f9ffffac';
        c.lineWidth = i%3+2;
        c.beginPath(); c.moveTo(x-85,y+3);
        if (sand || water) c.bezierCurveTo(x,y-20,x+38,y+15,x+85,y-9);
        else { c.lineTo(x+5,y-20); c.lineTo(x+35,y-18); c.lineTo(x+116,y-39); }
        c.stroke();
      }
    } else if (kind==='rail') {
      c.fillStyle='#48384b';
      for (let i=0;i<16;i++) c.fillRect(i*32+4,96,20,320);
      for (const y of [155,338]) {
        c.fillStyle='#453447'; c.fillRect(0,y,512,30);
        c.fillStyle='#cfcdeb'; c.fillRect(0,y+4,512,14);
      }
    } else if (kind==='danger') {
      for (const y of [68,382]) {
        c.fillStyle='#ffb930'; c.fillRect(0,y,512,52);
        c.fillStyle='#472442';
        c.save(); c.translate(0,y); c.transform(1,0,-.55,1,0,0);
        for (let i=0;i<17;i++) c.fillRect(i*32,0,15,52);
        c.restore();
      }
    } else if (kind==='stop') {
      c.fillStyle='#ef414694'; c.fillRect(0,0,512,512);
      c.strokeStyle='#fff3db'; c.lineWidth=34;
      c.beginPath(); c.moveTo(155,134); c.lineTo(357,378);
      c.moveTo(357,134); c.lineTo(155,378); c.stroke();
    } else {
      c.fillStyle = kind==='ski-blue'?'#087cca':kind==='ski-red'?'#e82b50':'#21c9a9';
      c.fillRect(0,0,512,512);
      if (kind==='beat') {
        const colors=['#ff6e71','#ffbd39','#cb6bff','#1acbce'];
        for(let i=0;i<8;i++) for(let j=0;j<8;j++) {
          c.fillStyle=colors[(i+j)%4]; c.fillRect(64*i,64*j,61,61);
        }
      }
      for (const y of [45,260]) chevron(c,256,y,195,114,'#fffad4');
      c.fillStyle='#fff4a8';
      for (const x of [10,490]) c.fillRect(x,0,12,512);
    }
  });
}

const moving = ['rock','herd','rail','cart'];
const bridgeSpan = eventState('bridge',0,0).span;

export function addWorldFeatures(L, extrude, addMesh, mat, track) {
  const events = WORLD_EVENTS[L.map].map((kind,i)=>[eventCenters(L.map)[i],kind]);
  events.push(...(SECTORS[L.map]?.[1] ?? []));
  const materials = new Map(), jobs = [], bridges = [];
  // Keep alternates allocated. A stage switch only changes visibility and
  // lane transforms, including the static parts of a moving obstacle.
  const assemblies = [];
  let parts;
  const paint = mat(new THREE.MeshLambertMaterial({vertexColors:true, side:THREE.DoubleSide}));
  const lit = mat(new THREE.MeshBasicMaterial({vertexColors:true}));
  const tex = kind => {
    const key = kind==='geyser' ? Symbol() : kind;
    if (!materials.has(key)) materials.set(key,mat(new THREE.MeshBasicMaterial({
      map:marking(kind), transparent:kind!=='bridge', depthWrite:kind==='bridge',
      side:THREE.DoubleSide, forceSinglePass:true,
    })));
    return materials.get(key);
  };
  function range(center,span) {
    return [Math.round((center-span)*L.N),Math.round((center+span)*L.N)];
  }
  function strip(center,span,halfWidth,kind,offset=0,lift=.085) {
    const [a,b] = range(center,span);
    const g = extrude(a,b,()=>[[offset-halfWidth,lift],[offset+halfWidth,lift]],{across:[0,1],alongScale:(b-a)*L.ds});
    const mesh = addMesh(g,tex(kind),{name:'lane-'+kind,receive:false});
    parts.push(mesh);
    mesh.renderOrder=1;
    return mesh;
  }
  // Move a short ribbon sideways or vertically in the local frame at each sample.
  function deform(mesh,center,span,vertical=false) {
    const [a,b] = range(center,span);
    const p = mesh.geometry.attributes.position, base = p.array.slice();
    const columns = p.count/(b-a+1);
    p.setUsage(THREE.DynamicDrawUsage);
    mesh.geometry.computeBoundingSphere();
    mesh.geometry.boundingSphere.radius+=11;
    return value=>{
      for(let i=a,v=0;i<=b;i++) {
        const rise = vertical ? bridgeRise((i/L.N-center)/bridgeSpan,value) : 0;
        for(let j=0;j<columns;j++,v++) {
          if(vertical) p.setY(v,base[v*3+1]+rise);
          else { p.setX(v,base[v*3]+L.rx[i]*value); p.setZ(v,base[v*3+2]+L.rz[i]*value); }
        }
      }
      p.needsUpdate=true;
    };
  }
  function object(center,build,name,emissive=false) {
    const mesh = addMesh(paintedMesh(build),emissive?lit:paint,{
      name, receive:false, cast:!emissive,
    });
    return anchor(center,mesh);
  }
  function anchor(center,mesh) {
    parts.push(mesh);
    const i = Math.round(center*L.N);
    mesh.rotation.y = L.head[i];
    if (L.viaduct && name.endsWith('-arch') && Number.isFinite(L.viaduct.clearance[i])) {
      mesh.geometry.computeBoundingBox();
      mesh.scale.y=Math.min(1,L.viaduct.clearance[i]/mesh.geometry.boundingBox.max.y);
    }
    const place = (x=0,y=0) => mesh.position.set(L.px[i]+x*L.rx[i],L.py[i]+y,L.pz[i]+x*L.rz[i]);
    place();
    return {mesh,place};
  }
  for (const [i,[t,kind]] of events.entries()) {
    parts = [];
    assemblies.push(parts);
    const {span,width}=eventState(kind,i,0);
    const arch = type => object(t, part=>landmark(part,type,L.map),type+'-arch');
    if (kind==='ski') {
      const blue=i%2===0;
      const flags=object(t,part=>slalomFlags(part,blue,width),'ski-flags');
      const marker=strip(t,span,width,blue?'ski-blue':'ski-red');
      const shift=deform(marker,t,span);
      let lane;
      jobs.push(z=>{
        if (lane===z.x) return;
        lane=z.x;
        flags.place(lane);
        shift(lane);
      });
    } else if (kind==='chicane') {
      const wall=object(t,part=>chicaneArt(part,L.map),'slalom-barrier');
      const arrow=object(t,part=>passArt(part,L.map),'slalom-pass',true);
      const go=deform(strip(t,span,width,'go'),t,span);
      const stop=deform(strip(t,span,width,'stop'),t,span);
      let lane;
      jobs.push(z=>{
        if (lane===z.x) return;
        lane=z.x;
        wall.place(-lane);
        arrow.place(lane);
        go(lane);
        stop(-lane);
      });
    } else if (kind==='bridge') {
      bridges.push({i,t});
      const [a,b]=range(t,span);
      const road = strip(t,span,13.35,kind,0,.036);
      const faces = [deform(road,t,span,true)];
      road.material.map.repeat.y = 4;
      if (!materials.has('bridge-rail')) {
        const map = tile(c=>{
          c.fillStyle=ROAD_COLORS[L.map][1];
          c.fillRect(0,0,512,512);
          c.fillStyle='#ffefcb';
          c.fillRect(441,0,7,512);
          c.fillRect(494,0,18,512);
          for (let j=0;j<4;j++) c.fillRect(448,j*128,46,17);
        });
        materials.set('bridge-rail',mat(new THREE.MeshLambertMaterial({map,side:THREE.DoubleSide})));
      }
      for(const side of [-1,1]) {
        const g = extrude(a,b,()=>[[side*13,-5.6],[side*13,1.1],[side*13.45,1.1],[side*13.45,-5.6]],{across:[0,.99,.99,0],alongScale:12});
        const rail = addMesh(g,materials.get('bridge-rail'),{name:'bridge-rail'});
        faces.push(deform(rail,t,span,true));
      }
      const pad=strip(t,.003,width,'go',0,.13);
      const lights=object(t,part=>bridgeLights(part,width),'bridge-lights',true);
      faces.push(deform(pad,t,.003,true));
      jobs.push(z=>{
        for(const move of faces) move(z.wave);
        pad.visible=lights.mesh.visible=z.active;
        lights.place(0,bridgeRise(0,z.wave));
      });
    } else if (kind==='wind') {
      const wind = crosswind(L,t,span,arch(kind).mesh,addMesh,mat);
      parts.push(wind.mesh);
      jobs.push(wind.update);
    } else if (bankKinds[L.map]===kind) {
      if (!materials.has('bank')) materials.set('bank',mat(new THREE.MeshBasicMaterial({
        map:tile(c=>bankDetail(c,kind)),vertexColors:true,transparent:true,
        depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,
      })));
      const [a,b]=range(t,span);
      const bank=addMesh(bankGeometry(L,extrude,a,b,t,span,i,kind),materials.get('bank'),
        {name:'bank-'+kind,receive:false});
      parts.push(bank);
      bank.renderOrder=1;
      jobs.push(z=>{
        if (kind==='tide') bank.material.map.offset.set(.07*z.wave,-z.phase);
      });
    } else if (kind==='ice'||kind==='tide'||kind==='sand') {
      const sway = deform(strip(t,span,width,kind),t,span);
      jobs.push(z=>sway(z.x));
    } else if (kind==='geyser') {
      const zone=strip(t,span,width,kind);
      const move=deform(zone,t,span);
      let lane;
      const water=geyserWater(false,width);
      const mesh=addMesh(water.geometry,mat(water.material),{name:'crossing-geyser',receive:false});
      mesh.renderOrder=2;
      parts.push(mesh);
      const index=Math.round(t*L.N);
      const slope=(L.py[index+1]-L.py[index-1])/(2*L.ds);
      mesh.rotation.set(-Math.atan(slope),L.head[index],0,'YXZ');
      const {clock,power,warning}=water.uniforms;
      jobs.push(z=>{
        if (lane!==z.x) {
          move(lane=z.x);
          mesh.position.set(L.px[index]+lane*L.rx[index],L.py[index],L.pz[index]+lane*L.rz[index]);
        }
        clock.value=(track.elapsedMs ?? 0)/1000;
        const warn=THREE.MathUtils.smoothstep(z.phase,.25,.45);
        warning.value=z.active ? .82 : warn*(.7+.3*Math.sin(clock.value*19));
        zone.material.opacity=z.active ? 1 : .08+.87*warning.value;
        power.value=z.active ? .3+.7*THREE.MathUtils.smoothstep(z.phase,.45,.52)
          *(1-THREE.MathUtils.smoothstep(z.phase,.94,1)) : .025+warn*.14;
      });
    } else if (moving.includes(kind)) {
      strip(t,span,12,kind==='rail'?'rail':'danger');
      if (kind==='herd') {
        const herd = createHerd(addMesh,paint);
        const {place} = anchor(t,herd.mesh);
        jobs.push(z => {
          place(z.x);
          herd.update(z);
        });
        continue;
      }
      if (kind==='rail') arch('crossing');
      const {mesh,place}=object(t,part=>crossingModel(part,kind,L.map),'crossing-'+kind);
      jobs.push(z=>{
        const x=z.x;
        const dir=z.phase<.25||z.phase>.75?1:-1;
        mesh.visible=Math.abs(x)<13.1+width;
        if (kind==='rock') mesh.rotation.z=x/1.6;
        else mesh.rotation.y=L.head[Math.round(t*L.N)]+(dir>0?Math.PI:0);
        place(x,kind==='rock'?1.7:0);
      });
    } else if (kind==='beat' && L.map==='rio-carnival') {
      const marker=object(t,carnivalBeat,'carnival-note',true);
      const move=deform(strip(t,span,width,'beat'),t,span);
      let lane;
      jobs.push(z=>{
        if (lane!==z.x) move(lane=z.x);
        marker.place(lane,.24*Math.sin(z.phase*4*Math.PI));
      });
    } else if (kind==='gate') {
      const move=deform(strip(t,span,width,'go'),t,span);
      const marker=arch(kind);
      jobs.push(z=>{move(z.x);marker.place(z.x);});
    } else {
      arch('lights');
      const lamps = [];
      for(const sign of [-1,1]) {
        const pad=strip(t,span,width,kind==='beat'?'beat':'go',sign*5.8);
        const stop=kind==='signal'?strip(t,span,width,'stop',sign*5.8):null;
        const lamp=object(t,part=>signalHead(part,true),'open',true);
        const red=object(t,part=>signalHead(part,false),'closed',true);
        lamp.place(sign*5.8);red.place(sign*5.8);
        lamps.push(z=>{
          const green=z.x*sign>0;
          lamp.mesh.visible=pad.visible=green;
          red.mesh.visible=!green;
          if(stop)stop.visible=!green;
        });
      }
      jobs.push(z=>{for(const light of lamps)light(z);});
    }
  }
  const arches = (WORLD_RAMPS[L.map] ?? []).map(([t,,,pattern,x=128])=>{
    parts=[];
    return {pattern,mesh:object(t,part=>jumpArch(part,L.map,x-128),'jump-arch').mesh};
  });
  if(bridges.length) {
    track.onBridge=t=>bridges.some(b=>Math.abs(t-b.t)<bridgeSpan);
    track.bridgeHeight=t=>{
      for(const b of bridges) if(Math.abs(t-b.t)<bridgeSpan) {
        return bridgeRise((t-b.t)/bridgeSpan,eventState('bridge',b.i,track.elapsedMs).wave);
      }
      return 0;
    };
  }
  const fork = createFork(L,extrude,addMesh,mat,track);
  let previous;
  const update=(dt=0)=>{
    const stage=track.stage ?? 1;
    for(let i=0;i<events.length;i++) {
      const [,kind,pattern]=events[i];
      const active=activeAt(pattern,stage);
      if(pattern && stage!==previous) for(const mesh of assemblies[i]) mesh.visible=active;
      if (active) jobs[i](eventState(kind,i,track.elapsedMs ?? 0,pattern?.[stage-1]));
    }
    if(previous!==stage) for(const arch of arches) arch.mesh.visible=activeAt(arch.pattern,stage);
    previous=stage;
    fork?.update(dt);
  };
  update();
  // Materials, textures and geometry are registered with the track's resource owner.
  return { update, attachKarts:fork?.attachKarts, dispose() {fork?.dispose();} };
}
