// Local coordinates on a crossing: +X to the driver's left, +Z down the road.
// Each articulated group is merged once, including the trim and small details.
import * as THREE from 'three';

const ink=0x252449, cream=0xfff3cf, red=0xf53840, amber=0xffba19, jade=0x078477;
function kit(part) {
  const put=(g,color,x,y,z=0,angle=0)=>part(g.rotateZ(angle).translate(x,y,z),color);
  const box=(x,y,z,w,h,d,c,a)=>put(new THREE.BoxGeometry(w,h,d),c,x,y,z,a);
  const ball=(x,y,z,w,h,d,c)=>put(new THREE.SphereGeometry(1,12,8).scale(w,h,d),c,x,y,z);
  const post=(x,y,z,r,h,c)=>put(new THREE.CylinderGeometry(r,r,h,10),c,x,y,z);
  const disk=(x,y,z,r,c)=>put(new THREE.CylinderGeometry(r,r,.23,16).rotateX(Math.PI/2),c,x,y,z);
  return {put,box,ball,post,disk};
}

export function signalHead(part, green) {
  const {box,disk}=kit(part);
  box(0,5.6,0,3.6,2.1,.55,ink);
  const tint=green?0x38ffc0:0xff4347;
  for(const s of [-1,1]) {
    if(green) box(s*.53,5.6,-.38,1.48,.33,.14,tint,s*.68);
    else box(0,5.6,-.38,2.15,.32,.15,tint,s*.68);
    disk(s*1.47,5.6,-.29,.12,cream);
  }
}

// A floating pair of notes and a short equalizer over the live dance lane.
export function carnivalBeat(part) {
  const {box,disk,ball}=kit(part);
  disk(0,5.3,0,2.22,ink);
  disk(0,5.3,-.13,2.05,amber);
  disk(0,5.3,-.26,1.86,0x7224ad);
  for (const s of [-1,1]) {
    const x=s*.72, y=5.3-s*.19;
    ball(x+.13,y-.78,-.43,.51,.4,.16,cream);
    box(x-.18,y+.17,-.43,.28,1.93,.16,cream);
    for (const [i,h] of [1.3,2,.9,1.4,.68].entries()) {
      box(s*(2.55+i*.43),5.3,0,.3,h,.25,[0xff6092,0xffb12e,0x42ffea][i%3]);
    }
  }
  box(-.18,6.27,-.43,1.76,.41,.21,cream,-.26);
}

// At the foot of a rising bridge the crest hides its boost pad. The two
// light boards show the edges of the active lane from either approach.
export function bridgeLights(part, width) {
  const {box} = kit(part);
  for (const side of [-1,1]) {
    const x = side*width;
    box(x,2.65,0,2.18,2.56,.3,ink);
    for (const s of [-1,1]) {
      box(x,s*1.26+2.65,0,2.18,.1,.33,amber);
      for (const y of [2.2,3.04]) box(x+s*.41,y,0,1.22,.32,.38,0x5bffbf,-s*.68);
    }
  }
}

export function landmark(part,kind,map) {
  const {box,ball,post,disk}=kit(part);
  const japan=map==='kyoto-bloom';
  const color=japan?0xeb3226:map==='paris-glow'?0x59428a:map==='guilin-river'?jade:0xde3c76;
  if(kind==='gate') {
    // The hanging lanterns mark the lane, with open space underneath for karts.
    for(const s of [-1,1]) {
      const x=s*3.45;
      post(x,4.76,0,.093,1.6,ink);
      for(const sign of [-1,1]) box(x,3.72+.79*sign,0,.89,.25,.89,amber);
      ball(x,3.72,0,.61,.86,.61,color);
      post(x,3.72,0,.626,.26,cream);
      post(x,2.67,0,.09,.55,amber);
      box(s*3.8,5.92,0,2.2,.37,.83,ink,s*.25);
    }
    box(0,5.12,0,8,.32,.55,color);
    box(0,5.77,0,8.7,.38,.91,color);
    box(0,5.97,0,6.5,.27,1,ink);
    disk(0,5.46,-.57,.98,amber);
    disk(0,5.46,-.73,.77,jade);
    for (const s of [-1,1]) box(s*.265,5.46,-.9,.85,.24,.09,cream,s*.65);
    return;
  }
  for(const s of [-1,1]) {
    const x=s*12.7;
    post(x,3.25,0,.26,6.5,ink);
    for(let j=0;j<5;j++) post(x,j+.8,0,.29,.53,j%2?amber:cream);
    if (kind==='crossing') {
      for(const sign of [-1,1]) {
        box(x,5.8,0,4,.52,.29,cream,.7*sign);
        for (const d of [-1,1]) box(x+1.15*d,5.8+.96*d*sign,-.2,.92,.54,.18,red,.7*sign);
        disk(x+.58*sign,3.73,-.26,.63,ink);
        disk(x+.58*sign,3.73,-.42,.45,red);
      }
    } else if (kind==='wind') {
      for(let j=0;j<4;j++) {
        const a=j*Math.PI*.5;
        box(x+Math.cos(a),5.88+Math.sin(a),-.56,2.19,.7,.15,j%2?cream:0xfd543b,a+.23);
      }
      disk(x,5.88,-.68,.44,amber);
    } else {
      if (s===1) {
        box(0,6.73,.06,26.4,.65,.49,color);
        box(0,7.18,.06,26.7,.22,.8,amber);
      }
      // Checkers at the outside of each signal.
      for (let n=0;n<7;n++) box(s*(9+n*.5),6.73,-.23,.49,.55,.12,n%2?ink:cream);
    }
  }
}

export function crossingModel(part,kind,map) {
  const {put,box,ball,post,disk}=kit(part);
  if(kind==='rock') {
    const g=new THREE.DodecahedronGeometry(1.76);
    g.computeVertexNormals();
    put(g,map==='outback-rush'?0xb84124:0xb16830,0,0);
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3;
      put(new THREE.DodecahedronGeometry(.46),i%2?0xfbb35c:0x923626,1.25*Math.cos(a),1.25*Math.sin(a),-.81);
    }
  } else if(kind==='geyser') {
    for(let n=0;n<7;n++) {
      const a=n*Math.PI*2/7, h=2.2+(n*3)%4;
      const x=1.42*Math.cos(a), z=1.42*Math.sin(a);
      put(new THREE.CylinderGeometry(.56,.35,h,8),n%2?0x3dd9fa:0x3aaceb,x,h*.5,z,-x*.14);
      ball(x*1.26,h,z,.69,.6,.69,0xc3ffff);
      ball(x*1.6,h+.87,z,.2,.33,.2,cream);
    }
    post(0,2.78,0,.86,5.56,0x5ffaff);
    ball(0,5.45,0,1.32,1,1.32,0xe4ffff);
  } else if(kind==='herd') {
    for(const s of [-1,1]) {
      const x=1.72*s, z=s*.81;
      const hide=s>0?0xdf8742:0xaa5026;
      ball(x,1.2,z,1.05,.52,.5,hide);
      ball(x-.42,1.14,z,.62,.38,.53,cream);
      box(x+.79,1.62,z,.48,1.12,.54,hide,-.5);
      ball(x+1.16,2.04,z,.51,.36,.36,hide);
      ball(x+1.51,1.97,z,.21,.18,.25,ink);
      for(const d of [-1,1]) {
        box(x+.97,2.49,z+.2*d,.12,.83,.1,ink,.48);
        ball(x+1.21,2.12,z+.33*d,.077,.082,.073,ink);
        for(const k of [-1,1]) {
          box(x+.66*k,.62,z+.25*d,.17,1.1,.17,hide,d*.45);
          box(x+.66*k+.23*d,.13,z+.25*d,.18,.19,.19,ink);
        }
      }
    }
  } else if(kind==='rail') {
    box(0,1.95,0,10.2,2.95,3,red);
    box(0,3.56,0,10.55,.4,3.25,cream);
    box(0,.65,0,10.55,.37,3.1,ink);
    box(0,1.38,0,10.32,.42,3.07,cream);
    for(const s of [-1,1]) {
      const z=s*1.54;
      for(let i=-3;i<=3;i++) {
        box(i*1.34,2.61,z,1.09,1.17,.1,ink);
        box(i*1.34,2.66,z*1.04,.89,.84,.11,0x7ac7eb);
      }
      for(const i of [-4,-2.7,2.7,4]) {
        disk(i,.56,z,.52,ink);
        disk(i,.56,z*1.12,.24,0xd7cfdd);
      }
      box(s*5.11,2.48,0,.15,1.22,2.38,ink);
      for(const d of [-1,1]) ball(s*5.13,1.4,d,.17,.23,.23,amber);
    }
  } else {
    const shade=map==='mexico-fiesta'?0xe63475:jade;
    box(0,1.11,0,3.1,1.15,2.3,0xa84428);
    box(0,1.62,0,3.3,.15,2.42,amber);
    for (const s of [-1,1]) {
      for(const d of [-1,1]){
        post(s*1.39,2.44,d,.083,2.9,0x6f3028);
        disk(s,.66,d*1.2,.64,ink);
        disk(s,.66,d*1.37,.43,amber);
      }
    }
    for(let i=-3;i<=3;i++) {
      const x=i*.53, c=i%2?cream:shade;
      box(x,3.46,0,.53,.39,2.95,c);
      for(const d of [-1,1]) ball(x,3.22,d*1.44,.27,.3,.12,c);
      for(let j=-1;j<=1;j++) ball(x*.76,1.89,j*.6,.39,.43,.4,[red,amber,0x8ace31][(i+j+6)%3]);
    }
  }
}
