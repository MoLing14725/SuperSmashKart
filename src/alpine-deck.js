// The mountain line and the high viaduct share one signalling system.
// Only the phase supplied by the race may close a lane.
import * as THREE from 'three';
import { paintedMesh } from './adventure-features.js';
import { PISTE } from './race-rules.js';

const { PI, sin, cos } = Math;
const snow = 0xf7fdff, ice = 0xb8e6ff, slate = 0x506195, ink = 0x222e56;
const red = 0xf3363c, ruby = 0xad2447, gold = 0xffb739, cream = 0xfff4d4;
const box = (w,h,d) => new THREE.BoxGeometry(w,h,d);
const ball = (w,h,d) => new THREE.SphereGeometry(1,9,6).scale(w,h,d);
const disk = (r,d) => new THREE.CylinderGeometry(r,r,d,16).rotateX(PI/2);

function pavement(mat, rail, snowy=false) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const c = canvas.getContext('2d');
  const grad = c.createLinearGradient(0,0,512,0);
  for (const [p,shade] of [[0,'#41466a'],[.18,'#767ca4'],[.5,'#61678f'],[.82,'#767ca4'],[1,'#41466a']]) {
    grad.addColorStop(p,shade);
  }
  c.fillStyle = grad;
  c.fillRect(0,0,512,512);
  const rect = (color,...args) => { c.fillStyle=color; c.fillRect(...args); };
  if (snowy) {
    rect('#bee4ff',0,0,512,512);
    for (let j=0;j<92;j++) {
      c.fillStyle=j%3?'#e0f4ff':'#aedbf8';
      c.beginPath();
      c.ellipse(j*j*11%512,(j*133)%512,2+j%5,3+j%14,.36,0,2*PI);
      c.fill();
    }
    for (const x of [133,207,305,379]) {
      rect('#85c4eb88',x-8,0,16,512); rect('#f4faff',x-8,0,3,512);
    }
  } else if (rail) {
    // Flush track in the road so it remains drivable when the train is away.
    for (let j=0;j<512;j+=64) {
      rect('#4a4159',142,j+9,228,19);
      rect('#896655',142,j+9,228,14);
      for (const x of [152,351]) rect('#ffc268',x,j+13,7,6);
    }
    for (const x of [169,325]) {
      rect('#282745',x,0,18,512);
      rect('#b1c1da',x+3,0,12,512);
      rect('#edf5fe',x+5,0,4,512);
    }
  } else {
    for (const x of [120,360]) rect('#44537e4d',x,0,32,512);
    for (let j=0;j<512;j+=128) rect('#fff6c4',252,j+27,8,70);
    rect('#253155',0,0,512,3);
    rect('#e0faff',0,3,512,2);
  }
  for (const x of [0,487]) {
    rect('#f8fbff',x,0,25,512);
    for (let j=0;j<512;j+=128) rect(rail?'#ffb02e':'#e43743',x,j,25,64);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  map.colorSpace = THREE.SRGBColorSpace;
  return mat(new THREE.MeshLambertMaterial({map,side:THREE.DoubleSide}));
}

// Each beam ends on the sampled deck, even around the bank of the hairpin.
function beam(put,at,side,color,r,a,b) {
  const {position,heading} = at(a[0],side,a[1],a[2]);
  const v = at(b[0],side,b[1],b[2]).position.sub(position);
  v.applyAxisAngle(new THREE.Vector3(0,1,0),-heading);
  const g = box(r,v.length()+.1,r);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.clone().normalize()));
  put(g.translate(v.x/2,v.y/2,v.z/2),color,a[0],side,a[1],a[2]);
}

function gallery({group,at}) {
  const structure=group('alpine-snow-gallery',put=>{
    // The arches are open towards the viaduct. Karts can see the other
    // route through the bays and the train can be seen from the high road.
    const bays = 9;
    for (let i=0;i<=bays;i++) {
      const u=.155+.19*i/bays, r=at(u,-1).width/2+.42;
      for (const s of [-1,1]) {
        put(box(.81,10.9,1.14),slate,u,-1,s*r,4.48);
        put(box(1,1.5,1.48),ink,u,-1,s*r,.69);
        put(box(.93,.54,1.33),gold,u,-1,s*r,1.61);
        put(box(1.12,.73,1.6),red,u,-1,s*r,9.72);
      }
      put(new THREE.TorusGeometry(r,.48,6,20,PI),i===0||i===bays?cream:slate,u,-1,0,9.7);
      put(box(r*2+1,.69,1.24),ruby,u,-1,0,10.38);
      put(box(3.5,.27,1.27),gold,u,-1,0,9.86);
      put(box(3.16,.22,1.04),0xfff6c2,u,-1,0,9.66);
      if (i===bays) break;
      const mid=u+.095/bays;
      put(box(.66,13,11.42),i%2?0x4d6388:0x405579,mid,-1,-r,5.14);
      beam(put,at,-1,ice,.29,[u,-r+.4,3.44],[u+.19/bays,-r+.4,3.44]);
      for(const k of [-1,0,1]) {
        const sign=u+.095/bays+k*.005;
        for (const s of [-1,1]) {
          put(box(.18,1.53,.35).rotateX(-s*.7),gold,sign,-1,-r+.54,5.43+s*.53);
        }
      }
      put(box(2*r+.66,1.4,11.21),ink,mid,-1,0,11.43);
      put(box(2*r+1.34,1.15,11.3),snow,mid,-1,0,12.67);
      // Embedded blue rock and its mantle of snow lead to the tunnel mouth.
      const h=16+9*Math.abs(sin(i*2.4));
      put(new THREE.CylinderGeometry(5,10,h+5,7),0x758bc0,mid,-1,-r-10,h/2-2.5);
      put(new THREE.ConeGeometry(8.5,12,7),snow,mid,-1,-r-10,h+2);
      put(ball(r+1.04,4.4,6.6),i%2?ice:snow,i?mid:mid+.004,-1,0,15.16);
      for (let k=0;k<3;k++) {
        put(new THREE.ConeGeometry(.31,1.65+k*.45,6).rotateZ(PI),ice,
          mid+.005*k,-1,r+.74,11.8);
      }
    }
    // Radial stonework and a winged station clock at the portal.
    const r=at(.155,-1).width/2+.54;
    for (let i=0;i<17;i++) {
      const a=(i+.5)*PI/17;
      put(box(1.38,r*PI/17-.023,1.8).rotateZ(a),i%2?red:cream,.155,-1,cos(a)*r,9.8+sin(a)*r);
    }
    for(const s of [-1,1]) {
      put(box(1.57,10.6,2),red,.155,-1,s*r,4.55);
      put(box(1.73,1.14,2.16),cream,.155,-1,s*r,9.15);
      for(let k=0;k<3;k++) put(box(1.66,.5,2.06),cream,.155,-1,s*r,2+k*2);
    }
    for (let k=0;k<3;k++) {
      put(box(8-k*1.4,.46,.46).translate(0,0,-1.23),gold,.155,-1,0,13.44-.65*k);
    }
    clock(put,.155,0,13,-1.8);
    // Timber station with an overhanging platform canopy.
    for(let j=1;j<5;j++) {
      const u=.417+j*.023;
      put(box(9,18,12.4),0x9a4536,u,-1,-12,3.5);
      put(box(11,1.38,12.5),ruby,u,-1,-11.57,12.28);
      put(box(11.41,.96,12.63),snow,u,-1,-11.57,13.4);
      put(box(1.3,3.8,11.9),cream,u,-1,-7.83,1.64);
      put(box(1.55,.59,11.8),ruby,u,-1,-7.64,4.46);
      put(box(1.71,.36,11.84),snow,u,-1,-7.64,4.86);
      for(const z of [-3.5,0,3.5]) {
        put(box(.51,4.2,2.58).translate(0,0,z),ink,u,-1,-7.42,7.14);
        put(box(.56,3.84,2.14).translate(0,0,z),0xffcd56,u,-1,-7.37,7.14);
        put(box(.6,.3,2.3).translate(0,0,z),ruby,u,-1,-7.3,7.64);
      }
    }
    put(box(8,23,11),cream,.417,-1,-11,9);
    for (const y of [1,5,11.45,19.9]) put(box(8.34,.67,11.32),ruby,.417,-1,-11,y);
    for (const dx of [-2.16,2.16]) {
      put(box(2.13,3.81,.45).translate(0,0,-5.5),ink,.417,-1,-11+dx,8.24);
      put(box(1.74,3.36,.55).translate(0,0,-5.5),gold,.417,-1,-11+dx,8.24);
    }
    put(new THREE.ConeGeometry(8.61,7.5,4).rotateY(PI/4),ruby,.417,-1,-11,23.75);
    put(new THREE.ConeGeometry(7.44,6.3,4).rotateY(PI/4),snow,.417,-1,-11,24.93);
    clock(put,.417,-11,16.1,-5.73);
    clock(put,.417,-6.88,16.1,0,PI/2);
    for(const u of [.104,.382,.872]) {
      const x=-at(u,-1).width/2-.63;
      put(box(.44,8.65,.5),ink,u,-1,x,4.28);
      for (let k=0;k<4;k++) put(box(.5,.54,.56),cream,u,-1,x,1+k*1.21);
      put(box(2.71,1.58,.65),ink,u,-1,x,6.32);
      for(const s of [-1,1]) {
        put(disk(.55,.17).translate(0,0,-.27),0x722441,u,-1,x+s*.64,6.32);
        put(box(4.53,.6,.41).rotateZ(s*.64),cream,u,-1,x,8.7);
        for(const sign of [-1,1]) put(box(.93,.6,.46).rotateZ(s*.64),red,
          u,-1,x+sign*1.38,8.7-s*sign*1.03);
      }
    }
  });
  structure.castShadow=true;
}

function clock(put,u,x,y,z,yaw=0) {
  const face=(g,c,d=0)=>put(g.translate(0,0,z-d).rotateY(yaw),c,u,-1,x,y);
  face(disk(2.25,.5),ink);
  face(disk(2.04,.54),gold,.05);
  face(disk(1.8,.62),cream,.1);
  for(let i=0;i<12;i++) face(box(.13,.34,.1).translate(0,1.5,0).rotateZ(i*PI/6),ink,.45);
  face(box(.16,1.24,.12).translate(0,.59,0).rotateZ(.93),ink,.52);
  face(box(.2,.95,.12).translate(0,.44,0).rotateZ(-.82),ink,.52);
  face(disk(.22,.22),red,.57);
}

function viaduct({group,at}) {
  const bridge=group('alpine-viaduct',put=>{
    // Keep the space between the two decks open for the train crossing.
    const bays=12;
    for (let i=0;i<=bays;i++) {
      const u=.635+.2*i/bays, r=at(u,1).width/2+.58;
      const h=2+17*sin(PI*i/bays);
      for (const s of [-1,1]) {
        put(box(.53,h,.54),red,u,1,s*r,h/2);
        if (i<bays) {
          const next=u+.2/bays, end=[next,s*(at(next,1).width/2+.58),2+17*sin(PI*(i+1)/bays)];
          beam(put,at,1,red,1.08,[u,s*r,h],end);
          beam(put,at,1,ruby,.41,[u,s*r,1.2],end);
        }
        put(box(.78,.56,.78),cream,u,1,r*s,1.74);
      }
      if(i>=2 && i<=10 && i%2===0) {
        put(box(2*r+.63,.67,1.01),red,u,1,0,h);
        put(box(2*r+.75,.21,1.12),snow,u,1,0,h+.4);
        put(box(2.75,.32,1.03),gold,u,1,0,h-.46);
      }
    }
    for (let i=0;i<12;i++) {
      const u=.288+i*.029, h=13+9*cos(i*1.57);
      put(new THREE.DodecahedronGeometry(1).scale(9,h,11),0x769ed2,u,1,15.9,-3);
      put(ball(8,h*.57,9),snow,u,1,16,h*.64-3);
    }
  });
  bridge.castShadow=true;
}

function shuttle({addMesh,mat,at}) {
  const body=paintedMesh(part=>{
    const place=(g,c,x,y,z)=>part(g.translate(x,y,z),c);
    place(box(4.7,3.88,11.64),red,0,3.01,0);
    place(box(4.88,.57,11.76),cream,0,4.97,0);
    place(box(4.81,.33,11.78),snow,0,2.51,0);
    place(box(4.19,.75,11.95),ink,0,1,0);
    place(box(2.2,.62,4.9),slate,0,5.42,0);
    place(box(2.24,.18,4.95),red,0,5.8,0);
    for(const s of [-1,1]) {
      for (const z of [-4,-1.35,1.35,4]) {
        place(box(.3,1.67,2.31),ink,2.32*s,3.68,z);
        place(box(.38,1.37,2.03),0x67d6fb,2.32*s,3.68,z);
      }
      for(const dx of [-1,1]) {
        place(box(1.84,1.85,.21),ink,dx,3.58,5.82*s);
        place(box(1.64,1.59,.26),0x70c9ef,dx,3.58,5.82*s);
        place(disk(.41,.28),gold,dx*1.65,1.79,5.87*s);
        place(disk(.29,.31),cream,dx*1.65,1.79,5.93*s);
        place(disk(.78,3.98).rotateY(PI/2),ink,0,.78,s*(3.53+dx*.79));
      }
      place(box(.92,.92,.2).rotateZ(PI/4),gold,0,2.14,5.96*s);
    }
  });
  const paint=mat(new THREE.MeshLambertMaterial({vertexColors:true}));
  const cars=Array.from({length:5},(_,i)=>addMesh(body,paint,{name:'alpine-express-'+i,cast:true}));
  // Arc-length lookup on the inside track keeps the cars coupled in bends.
  const samples=[at(.13,-1).position], distance=[0];
  for(let i=1;i<=256;i++) {
    samples.push(at(.13+.75*i/256,-1).position);
    distance.push(distance[i-1]+samples[i].distanceTo(samples[i-1]));
  }
  const total=distance.at(-1), ahead=new THREE.Vector3();
  function locate(out,d) {
    let a=0, b=distance.length-1;
    while(b-a>1) {
      const i=(a+b)>>1;
      if(d<distance[i]) b=i;
      else a=i;
    }
    return out.lerpVectors(samples[a],samples[b],(d-distance[a])/(distance[b]-distance[a]));
  }
  return (time,running)=>{
    const center=total/2+(total/2-33)*sin(time*.294);
    for (const [i,car] of cars.entries()) {
      car.visible=running;
      if (!running) continue;
      const d=center+(i-2)*12.6;
      locate(car.position,d);
      car.lookAt(locate(ahead,d+1));
    }
  };
}

function signalLights({group,at}) {
  const lights=group('alpine-crossing-lamps',put=>{
    for(const u of [.104,.382,.872]) {
      for(const s of [-1,1]) put(disk(.49,.4).translate(0,0,-.28),0xff4031,
        u,-1,-at(u,-1).width/2-.63+s*.64,6.32);
    }
  },true);
  // Blink both lamps from the race clock so remote clients see the same signal.
  return (time,running)=>{ lights.visible=running && sin(11*time)>-.45; };
}

function avalanche({group,addMesh,mat,at}) {
  const drifts=[.164,.34,.57,.795];
  const piles=group('alpine-drifts',put=>{
    for(const u of drifts) {
      for(let j=0;j<11;j++) {
        const x=sin(j*2.35)*4.29, y=1.2+1.4*cos(2*j)+x*.27;
        put(ball(3.24,3.27,4.2),j%3?snow:ice,u+.018*cos(j),1,x,y);
      }
      put(ball(7.65,6.68,10),ice,u,1,2.3,0);
      put(ball(6.17,5.7,8.6),snow,u,1,3.4,4);
    }
  });
  // One draw for all the billboards. The CPU only changes the clock.
  const xyz=[], uv=[], seeds=[];
  for(let j=0;j<512;j++) {
    const p=at(drifts[j%4]+.033*sin(j*1.97),1,5.6*cos(j*4.19)).position;
    for (const [x,y] of [[-1,-1],[3,-1],[-1,3]]) {
      xyz.push(p.x,p.y,p.z); uv.push(x,y); seeds.push((j*.61803399)%1);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('seed',new THREE.Float32BufferAttribute(seeds,1));
  g.computeBoundingSphere();
  g.boundingSphere.radius+=25;
  const clock={value:0};
  const flakes=addMesh(g,mat(new THREE.ShaderMaterial({
    uniforms:{clock},
    transparent:true,depthWrite:false,
    vertexShader:`
      uniform float clock;
      attribute float seed;
      varying vec2 disc;
      varying float alpha;
      void main() {
        vec3 p=position;
        float f=fract(seed-clock*(.21+.14*seed));
        p.y+=f*22.;
        p.x+=sin(60.*seed+clock*1.83);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        eye.xy+=uv*(.07+.22*seed);
        gl_Position=projectionMatrix*eye;
        disc=uv;
        alpha=smoothstep(0.,.26,f)*(1.-smoothstep(.8,1.,f))*(1.-smoothstep(65.,165.,-eye.z));
      }`,
    fragmentShader:`
      varying vec2 disc;
      varying float alpha;
      void main() {
        gl_FragColor=vec4(.94,.99,1.,alpha*(1.-smoothstep(.5,1.,dot(disc,disc))));
        #include <colorspace_fragment>
      }`
  })),{name:'alpine-flurries',receive:false});
  return (seconds,active)=>{
    piles.visible=flakes.visible=active;
    clock.value=seconds;
  };
}

// Two sprung slalom poles flank the scoring strip. The fabric hangs on
// the outside, leaving the line of sight through every gate clear.
export function slalomFlags(part,blue,width) {
  const banner=blue ? 0x0075ce : 0xe51c46;
  for (const side of [-1,1]) {
    const x=side*width;
    const put=(geo,color,off,y,z=0)=>part(geo.translate(x+off*side,y,z),color);
    put(new THREE.CylinderGeometry(.09,.13,5.25,8),banner,0,2.54);
    put(ball(.19,.19,.19),gold,0,5.19);
    put(new THREE.CylinderGeometry(.22,.31,.88,8),ink,0,.41);
    for (const y of [1.25,1.97,2.69]) put(new THREE.CylinderGeometry(.14,.14,.3,8),cream,0,y);
    put(box(1.87,1.9,.11),banner,.96,3.94);
    put(box(.36,1.14,.15),snow,.96,3.94);
    put(box(1.14,.36,.15),snow,.96,3.94);
    put(box(1.87,.11,.15),cream,.96,4.8);
    put(box(1.87,.11,.15),cream,.96,3.09);
  }
}

// Groomed snow, brushed tracks and blue edge dye tie the slalom together.
// The road has no centre line here. The flags set the racing line.
function descent({L,extrude,addMesh,mat}) {
  const [a,b]=PISTE.map(t=>Math.round(t*L.N));
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const c=canvas.getContext('2d');
  const g=c.createLinearGradient(0,0,512,0);
  for (const [x,color] of [[0,'#88badc'],[.14,'#c9e8fb'],[.46,'#ecf9ff'],[.81,'#ceeafa'],[1,'#87b9e4']]) g.addColorStop(x,color);
  c.fillStyle=g; c.fillRect(0,0,512,512);
  for (let i=0;i<512;i+=4) {
    c.fillStyle='#8dc7ee3f'; c.fillRect(i,0,1,512);
    c.fillStyle='#ffffff55'; c.fillRect(i+1,0,1,512);
  }
  for (const x of [35,477]) {
    c.fillStyle='#147ec6';c.fillRect(x-3,0,6,512);
    c.fillStyle='#f7fdff';
    for (let y=0;y<512;y+=64)c.fillRect(x-4,y,8,9);
  }
  for(const x of [95,139,364,408]) {
    c.beginPath();
    for (let i=0;i<=64;i++) c.lineTo(x+14*sin(i*PI/32),i*8);
    c.strokeStyle='#93bfe866';c.lineWidth=7;c.stroke();
    c.strokeStyle='#fff9';c.lineWidth=2;c.stroke();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapT=THREE.RepeatWrapping;
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  const geo=extrude(a,b,()=>[[-12,.027],[12,.027]],{across:[0,1],alongScale:29});
  addMesh(geo,mat(new THREE.MeshLambertMaterial({map,side:THREE.DoubleSide})),{name:'alpine-piste'});
}

export function alpineDeck(api) {
  descent(api);
  gallery(api);
  viaduct(api);
  const train=shuttle(api), signals=signalLights(api), slides=avalanche(api);
  const update=(seconds,lap)=>{
    train(seconds,lap===2);
    signals(seconds,lap===2);
    slides(seconds,lap===3);
  };
  update(0,1);
  return {left:pavement(api.mat,true),snow:pavement(api.mat,true,true),right:pavement(api.mat,false),update};
}
