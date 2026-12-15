// The western lane runs through two vaulted galleries separated by a sun court.
// Its walls follow the same samples as the racing surface, even on tight bends.
import * as THREE from 'three';
import { paintedMesh } from './adventure-features.js';
import { forkLimits, GIZA_GATES, tombGate } from './race-rules.js';

const start = .128, end = .819, bays = 18;
const bay = n => start + (end-start)*n/bays;
const gold = 0xffbb32, cream = 0xffe393, ochre = 0xde8038;
const blue = 0x124788, teal = 0x16bdc8, ink = 0x242949, orange = 0xf65d23;

function paint(size, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d'));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

function diamond(c,x,y,r,color) {
  c.save();
  c.translate(x,y); c.rotate(Math.PI/4);
  c.fillStyle=color; c.fillRect(-r,-r,2*r,2*r);
  c.restore();
}

function paving(indoor) {
  return paint(512,c=>{
    c.fillStyle=indoor?'#665278':'#edac56';
    c.fillRect(0,0,512,512);
    if (indoor) {
      for(let i=0;i<8;i++) for(let j=-1;j<7;j++) {
        const x=j*86+(i%2)*43,y=i*64;
        c.fillStyle='#322a47'; c.fillRect(x,y,86,64);
        c.fillStyle=['#625677','#575074','#585878','#665f7a'][(i+13*j+24)%4];
        c.fillRect(x+1,y+2,84,62);
        c.fillStyle='#dbb98156'; c.fillRect(x+1,y+1,84,2);
      }
      for(const y of [128,384]) {
        diamond(c,256,y,18,'#e6cb87');
        diamond(c,256,y,14,'#3f4172');
        diamond(c,256,y,8,'#51e0dd');
      }
    } else {
      for(let i=0;i<52;i++) {
        const x=i*129%512,y=i*73%512;
        c.strokeStyle=i%3?'#ffdf8e72':'#ce763b68';
        c.lineWidth=i%6+1;
        c.beginPath(); c.moveTo(x-53,y);
        c.quadraticCurveTo(x,y+14,x+52,y+7); c.stroke();
      }
      c.fillStyle='#b5743838';
      for(const x of [121,182,318,379]) c.fillRect(x,0,12,512);
    }
    for(let i=0;i<2;i++) {
      const shade=c.createLinearGradient(0,0,133,0);
      shade.addColorStop(0,indoor?'#1b163fd9':'#9d512880');
      shade.addColorStop(1,'#32143700');
      c.fillStyle=shade; c.fillRect(0,0,133,512);
      c.fillStyle=indoor?'#209599':'#176686'; c.fillRect(12,0,21,512);
      c.fillStyle=indoor?'#77ffec':'#fff2ac'; c.fillRect(33,0,4,512);
      for(let j=0;j<16;j++) diamond(c,22,j*32+16,6,'#ffd970');
      c.translate(512,0); c.scale(-1,1);
    }
  });
}

// Four panels in one atlas. Bake torchlight and recessed stone into the
// inner walls so every brazier can glow without a separate light or pass.
function murals() {
  return paint(1024,c=>{
    for(let i=0;i<4;i++) {
      const roof=i===2, dark=i===0||roof;
      c.save(); c.translate(512*(i%2),512*(i>>1));
      c.beginPath(); c.rect(0,0,512,512); c.clip();
      c.fillStyle=dark?'#232044':'#b96433'; c.fillRect(0,0,512,512);
      for(let y=0;y<8;y++) for(let x=-1;x<5;x++){
        const l=x*108+y%2*54;
        c.fillStyle=(dark?['#49416a','#333861','#433960']:['#efa754','#ffbf67','#f4ae56'])[(x+y*11+3)%3];
        c.fillRect(l+2,y*64+2,106,62);
        c.fillStyle='#ffefbc44'; c.fillRect(l+2,y*64+2,106,3);
      }
      for(const y of [48,411]){
        c.fillStyle='#ffc54b'; c.fillRect(0,y,512,53);
        c.fillStyle='#143569'; c.fillRect(0,y+5,512,43);
        for(let x=16;x<512;x+=32) diamond(c,x,y+26,10,x%64===16?'#30c8d1':'#ffbd37');
      }
      if (roof) {
        c.fillStyle='#151b4b'; c.fillRect(0,105,512,302);
        for(let j=0;j<28;j++) diamond(c,j*59%512,118+(j*73)%275,3+j%4,'#ffd883');
      } else {
        // Fan-shaped lotus reliefs with lapis inlays.
        for(const x of [110,402]) {
          c.fillStyle=dark?'#272846':'#d67e38'; c.fillRect(x-83,116,166,276);
          c.fillStyle=dark?'#005970':'#fbc56f'; c.fillRect(x-75,124,150,260);
          c.save(); c.translate(x,289);
          c.fillStyle='#ffd36a'; c.fillRect(-5,0,10,55);
          for(let j=-2;j<=2;j++) {
            c.save(); c.rotate(j*.45);
            c.fillStyle=j===0?'#ffcc44':j%2?'#1e93b1':'#224580';
            c.beginPath(); c.ellipse(0,-45,15,50,0,0,Math.PI*2); c.fill(); c.restore();
          }
          diamond(c,0,0,12,'#ff783f'); c.restore();
        }
      }
      if (i===0) {
        const light=c.createRadialGradient(256,332,2,256,332,219);
        light.addColorStop(0,'#ffed72'); light.addColorStop(.23,'#ff8d2da6');
        light.addColorStop(1,'#ee461300'); c.fillStyle=light; c.fillRect(0,0,512,512);
      }
      c.restore();
    }
  });
}

function galleries({at,mat,addMesh}) {
  const positions=[], uv=[], indices=[];
  // Coordinates in each profile are measured from the nearest edge of the
  // inner lane. The last face is the bright exterior beside the dune route.
  function skin(b, tile, a, z) {
    const base=positions.length/3;
    for(let j=0;j<=10;j++) {
      const u=bay(b+j/10), w=at(u,-1).width/2;
      for(const [edge,y] of [a,z]){
        const {position:p}=at(u,-1,Math.sign(edge)*w+edge,y);
        positions.push(p.x,p.y,p.z);
      }
      const s=(tile%2)*.5+.003+.494*j/10, v=(1-(tile>>1))*.5+.003;
      uv.push(s,v,s,v+.494);
      if (j) {
        const k=base+2*j;
        indices.push(k-2,k-1,k,k,k-1,k+1);
      }
    }
  }
  for(let i=0;i<bays;i++) {
    const court=i>=7&&i<11;
    skin(i,0,[.42,-1],[.42,11.6]);
    skin(i,1,[1.88,-2],[1.88,13.5]);
    skin(i,3,[.42,11.6],[1.88,13.5]);
    if (!court) {
      skin(i,0,[-.42,-1],[-.42,11.6]);
      skin(i,2,[-.42,11.6],[.42,11.6]);
      skin(i,1,[-1.5,-2],[-1.5,13.5]);
      skin(i,3,[-1.5,13.5],[1.88,13.5]);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);
  addMesh(geo,mat(new THREE.MeshBasicMaterial({map:murals(),side:THREE.DoubleSide})),{name:'giza-galleries'});
}

// A winged scarab on a sliding sandstone panel. The relief faces approaching
// karts (-Z). Leave space above the raised panel for the recessed ceiling.
function stoneDoor(part) {
  const box=(x,y,z,w,h,d,c,a=0)=>part(new THREE.BoxGeometry(w,h,d)
    .rotateZ(a).translate(x,y,z),c);
  const disk=(y,z,r,d,c)=>part(new THREE.CylinderGeometry(r,r,d,14)
    .rotateX(Math.PI/2).translate(0,y,z),c);
  box(0,2.48,0,4.42,4.98,1.15,ochre);
  box(0,2.48,-.58,4.06,4.44,.26,gold);
  box(0,2.48,-.71,3.79,4.18,.12,blue);
  for (const y of [.16,4.84]) {
    box(0,y,0,4.5,.33,1.59,ink);
    box(0,y,-.79,4.49,.14,.09,cream);
  }
  for (const s of [-1,1]) {
    box(s*2.03,2.5,-.74,.18,4.4,.15,cream);
    for (let j=0;j<4;j++) {
      // Fanned feathers slope away from the beetle's back.
      box(s*(.73+j*.3),2.24+j*.26,-.85,.26,1.36-j*.17,.22,j%2 ? gold : teal,-s*.35);
    }
    box(s*.44,1.28,-.83,.21,1.08,.17,gold,s*.95);
    box(s*.31,2.11,-1.02,.39,1.23,.19,teal,s*.16);
    for (const y of [.91,3.99]) box(s*1.41,y,-.79,.36,.36,.16,gold,Math.PI/4);
  }
  disk(3.59,-.82,.83,.21,gold);
  disk(3.59,-.94,.64,.13,orange);
  disk(3.59,-1.03,.45,.1,cream);
  disk(2.74,-.95,.37,.19,ink);
  part(new THREE.OctahedronGeometry().scale(.7,1.04,.29).translate(0,2.05,-.92),gold);
  part(new THREE.OctahedronGeometry().scale(.47,.79,.24).translate(0,2.05,-1.07),teal);
}

// Both signs stay in view while the door moves. A single unlit mesh shows
// the two routes, mirrored when the closed half changes on the last lap.
function gateLights(part,state) {
  for (const side of [-1,1]) {
    const stop=state==='shut' && side===1, warning=state==='warning' && side===1;
    const color=stop ? 0xff3041 : warning ? 0xffc02c : 0x48ff98;
    const x=side*2.25;
    const box=(dx,y,z,w,h,d,c,a=0)=>part(new THREE.BoxGeometry(w,h,d)
      .rotateZ(a).translate(x+dx,y,z),c);
    box(0,5.54,-1.55,3.94,1.59,.3,ink);
    for (const s of [-1,1]) {
      box(s*1.65,5.54,-1.74,.23,1.28,.13,color);
      if (stop) box(0,5.54,-1.78+s*.025,1.62,.35,.11,color,s*Math.PI/4);
      else if (warning) box(0,5.37+s*.41,-1.78,.4,s<0?.28:.75,.11,color);
      else box(s*.52,5.54,-1.78,1.37,.38,.14,color,-s*.59);
    }
  }
}

function tombDoors({at,mat,addMesh}) {
  const stone=paintedMesh(stoneDoor);
  const face=mat(new THREE.MeshLambertMaterial({vertexColors:true}));
  const lights=['open','shut','warning'].map(state=>paintedMesh(part=>gateLights(part,state)));
  const glow=mat(new THREE.MeshBasicMaterial({vertexColors:true}));
  const gates=GIZA_GATES.map(u=>{
    const {position,heading,t}=at(u,-1);
    const [lo,hi]=forkLimits('giza-sands',t,-7,1);
    const door=addMesh(stone,face,{name:'giza-scarab-door'});
    door.rotation.y=heading;
    const signs=lights.map(geo=>{
      const sign=addMesh(geo,glow,{name:'giza-door-signs',receive:false});
      sign.rotation.y=heading;
      sign.position.copy(position);
      return sign;
    });
    return {u,center:(lo+hi)/2,base:position.y,door,signs};
  });
  return (seconds,stage)=>{
    for (let i=0;i<gates.length;i++) {
      const gate=gates[i];
      const {x,shut,drop}=tombGate(i,seconds*1000,stage);
      if (x!==gate.x) {
        // Road offsets are positive to the right, mesh +X points to the left.
        gate.x=x;
        gate.door.position.copy(at(gate.u,-1,x-gate.center).position);
        gate.signs[1].scale.x=gate.signs[2].scale.x=x<gate.center ? 1 : -1;
      }
      gate.door.position.y=gate.base+6*(1-drop);
      const warning=!shut && tombGate(i,seconds*1000+850,stage).shut;
      gate.signs[0].visible=!shut && !warning;
      gate.signs[1].visible=shut;
      gate.signs[2].visible=warning;
    }
  };
}

export function gizaDeck(api) {
  const {mat,group,at}=api;
  galleries(api);
  const doors=tombDoors(api);
  doors(0,1);
  const flames=[];
  group('giza-sun-temple',put=>{
    function box(u,side,x,y,z,w,h,d,color,angle=0) {
      put(new THREE.BoxGeometry(w,h,d).rotateZ(angle).translate(0,0,z),color,u,side,x,y);
    }
    function post(u,side,x,y,top,base,h,color) {
      put(new THREE.CylinderGeometry(top,base,h,10),color,u,side,x,y);
    }
    function portal(b,side) {
      const u=bay(b), w=at(u,side).width/2;
      box(u,side,0,11.88,0,2*w+4.35,3.32,2.25,ochre);
      box(u,side,0,11.9,0,2*w+4.8,2.67,2.47,blue);
      box(u,side,0,13.47,0,2*w+5.5,.59,3.35,gold);
      box(u,side,0,10.46,0,2*w+4.7,.35,2.7,cream);
      for(const sign of [-1,1]) {
        // A winged sun disk inset into the lintel.
        for(let j=0;j<6;j++) {
          box(u,side,sign*(1.4+j*.78),11.77+j*.084,0,.61,1.5-j*.12,2.66,j%2?teal:gold,sign*.42);
        }
        const x=sign*(w+1.05);
        box(u,side,x,4.8,0,2.01,11.9,2.09,0xffc265);
        box(u,side,x,5.8,0,1.11,8.81,2.22,blue);
        for(let j=0;j<5;j++) box(u,side,x,2.1+1.74*j,0,.66,.66,2.4,j%2?teal:gold,Math.PI/4);
      }
      for(const [r,d,color] of [[1.76,2.98,ink],[1.55,3.1,gold],[1.21,3.24,orange],[.67,3.38,cream]]) {
        put(new THREE.CylinderGeometry(r,r,d,20).rotateX(Math.PI/2),color,u,side,0,11.98);
      }
    }
    // Project the caps outwards, away from the elevated dune lane. Their
    // stepped foundations descend beside the gallery into the terrain.
    for(const b of [1.32,12.6]) {
      const u=bay(b);
      box(u,-1,-19,0,0,21.6,27,33,ochre);
      for(let j=0;j<7;j++) {
        const y=1.31+j*1.89;
        box(u,-1,-19.2,y,0,22-j*.16,1.84,38-.68*j,j%2?0xffc065:0xefab59);
      }
      box(u,-1,-16,12.36,0,25,2.8,33,0xffc568);
      for(let j=0;j<8;j++) {
        const r=24-2.6*j;
        put(new THREE.CylinderGeometry(r-2.3,r,2.56,4).rotateY(Math.PI/4),
          [0xffcc71,0xf9b44b,0xffdb8d][j%3],u,-1,-13,14.65+j*2.36);
      }
      put(new THREE.ConeGeometry(3.88,4.72,4).rotateY(Math.PI/4),gold,u,-1,-13,34.62);
    }
    for(const b of [0,7,11,18]) portal(b,-1);
    portal(9,1);
    // The returning dune bends away from the gallery here. The whole arc
    // leaves at least 8 m from each column centre to either road edge.
    for (let j=-3;j<=3;j++) {
      const u=.576+j*.031, x=22-j*j*.98, h=[9,15,19,27,7,16,11][j+3];
      box(u,-1,x,-1,0,9,6,9,ochre);
      box(u,-1,x,2.2,0,8,1.2,8,gold);
      post(u,-1,x,2+h*.5,2.5,3.5,h,0xffc96a);
      for(const y of [3.7,h+.8]) post(u,-1,x,y,3.23,3.35,1.16,blue);
      post(u,-1,x,h+2,3.78,2.7,1.82,teal);
      post(u,-1,x,h+3,3.95,3.95,.47,cream);
      if(j===0) {
        for(const [r,color,depth] of [[5,blue,1.3],[4.42,gold,1.58],[3.52,orange,1.77]]) {
          put(new THREE.CylinderGeometry(r,r,depth,24).rotateZ(Math.PI/2),color,u,-1,x,h+8);
        }
      }
    }
    // Recessed drive slots and the two sign hangers are batched with the temple.
    for (const u of GIZA_GATES) {
      const w=at(u,-1).width;
      box(u,-1,0,11.18,0,w+.79,.84,3.96,ink);
      box(u,-1,0,10.77,-1.81,w+.79,.29,.38,gold);
      for (const s of [-1,1]) {
        box(u,-1,s*2.25,7.84,0,.57,6.24,.7,ink);
        for (const dx of [-1,1]) {
          const x=s*2.25+dx*1.36;
          box(u,-1,x,8.49,-1.53,.16,4.6,.16,gold);
          box(u,-1,x,9.76,-1.53,.35,.35,.32,teal,Math.PI/4);
        }
      }
    }
    for(let j=0;j<=bays;j++) {
      const u=bay(j),w=at(u,-1).width/2;
      for(const s of [-1,1]) {
        const x=s*(w+.9);
        post(u,-1,x,5.1,.82,.95,11.5,j>=7&&j<=11?cream:0x976045);
        for(const y of [1.24,8.91]) {
          post(u,-1,x,y,1.05,1.05,.76,blue);
          post(u,-1,x,y+.46,1.09,1.09,.2,gold);
        }
        post(u,-1,x,10.24,1.39,.92,1.72,teal);
        post(u,-1,x,11.15,1.45,1.45,.29,cream);
        if(j===bays||j>=7&&j<11) continue;
        const v=bay(j+.5), edge=s*(at(v,-1).width/2-.09);
        post(v,-1,edge,2.55,.22,.11,1.42,ink);
        post(v,-1,edge,3.17,.5,.19,.47,gold);
        post(v,-1,edge,3.45,.53,.53,.16,blue);
        flames.push([v,edge]);
      }
      if(j%2===0) {
        const x=at(u,1).width/2+1.41;
        post(u,1,x,2.6,.69,1.2,12,0xffc46a);
        for(let k=0;k<4;k++) post(u,1,x,6.4+k*.59,.89,.91,.53,k%2?blue:gold);
        post(u,1,x,9.31,.02,.91,1.94,gold);
      }
    }
  });
  const time={value:0};
  const fire=group('giza-braziers',put=>{
    for (const [u,x] of flames) {
      for(const [radius,h,color] of [[.45,1.67,orange],[.34,.98,cream]]) {
        put(new THREE.ConeGeometry(radius,h,7).rotateZ(.15).translate(0,0,radius<.4?-.22:0),
          color,u,-1,x,3.49+h/2);
      }
      put(new THREE.OctahedronGeometry(.11),gold,u,-1,x,5.43);
    }
  },true);
  // A single uniform animates all of the torches, with no per-frame geometry edits.
  fire.material.onBeforeCompile=shader=>{
    shader.uniforms.flameTime=time;
    shader.vertexShader='uniform float flameTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float flicker = sin(flameTime*11.0 + position.z*1.5 + position.y*3.0);
      transformed.xy += vec2(.099,.12)*flicker;
    `);
  };
  return {
    left:mat(new THREE.MeshBasicMaterial({map:paving(true),side:THREE.DoubleSide})),
    right:mat(new THREE.MeshLambertMaterial({map:paving(false),side:THREE.DoubleSide})),
    update(seconds,stage=1){time.value=seconds; doors(seconds,stage);},
  };
}
