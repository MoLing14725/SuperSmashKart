// Local +Z follows the race line. The near face of each sign is at negative Z.
// paintedMesh merges the coloured pieces into one draw per moving component.
import * as THREE from 'three';

const ink = 0x202044, ivory = 0xfff6dc, red = 0xee1839, gold = 0xffbb26;
const wood = 0x89412c, jade = 0x05cd95, blue = 0x184594;
const accents = {
  'kyoto-bloom': 0xe33520, 'paris-glow': 0x4651ac, 'giza-sands': 0x05b5bc,
  'marrakesh-market': 0x078885, 'mexico-fiesta': 0xef2780,
  'alpine-rail': 0xd93146, 'venice-tide': 0x0aa3a0, 'guilin-river': 0x00887a,
};

function kit(part) {
  const box = (x,y,z,w,h,d,color,angle=0) =>
    part(new THREE.BoxGeometry(w,h,d).rotateZ(angle).translate(x,y,z),color);
  const disk = (x,y,z,r,d,color,n=12) =>
    part(new THREE.CylinderGeometry(r,r,d,n).rotateX(Math.PI/2).translate(x,y,z),color);
  const gem = (x,y,z,w,h,d,color) =>
    part(new THREE.OctahedronGeometry().scale(w,h,d).translate(x,y,z),color);
  return {box,disk,gem};
}

// Folded paper wedges with alternating depths catch the sun as the gate moves.
function fan(part,x) {
  const point = i => {
    const a = (i-5)*.25;
    return [x+1.67*Math.sin(a),.82+1.67*Math.cos(a),i%2?-.57:-.31];
  };
  for (let i=0; i<10; i++) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(
      [x,.82,-.52,...point(i),...point(i+1)],3));
    g.computeVertexNormals();
    part(g,i%2 ? gold : ivory);
  }
}

export function chicaneArt(part,map) {
  const {box,disk,gem} = kit(part);
  const accent = accents[map] ?? 0x2076e8;
  const fiesta = map==='mexico-fiesta';
  const market = fiesta || map==='marrakesh-market';
  const temple = map==='giza-sands';
  const kyoto = map==='kyoto-bloom';
  const paris = map==='paris-glow';
  const frame = temple ? 0xbe7034 : kyoto || market ? wood : ink;
  box(0,.45,0,11.6,.46,1.15,frame);
  for (const s of [-1,1]) {
    const x = s*5.15;
    box(x,.22,0,market ? .78 : 1.3,.44,1.8,frame);
    box(x,1.58,0,.68,2.38,.82,frame);
    box(x,2.65,0,.85,.24,.95,gold);
    if (temple) {
      box(x,1.46,0,1.2,2.05,1.34,0xf1b75e);
      box(x,2.73,0,1.3,.53,1.45,blue);
      gem(x,2.98,0,.62,.65,.62,gold);
    } else if (!market) {
      box(x,3.03,0,.55,.56,.55,paris ? 0xffda72 : red);
      box(x,3.35,0,.76,.13,.76,ink);
      if (paris) gem(x,3.39,0,.33,.36,.33,gold);
    }
  }

  if (kyoto) {
    box(0,2.54,.07,11.5,.27,.8,accent);
    box(0,2.76,.07,9.85,.2,.9,ink);
    for (const s of [-1,1]) {
      for (let i=0;i<6;i++) box(s*(1.48+i*.58),1.52,.08,.27,1.86,.28,accent);
      fan(part,s*3.09);
      disk(s*3.09,.85,-.54,.26,.15,red);
    }
  } else if (market) {
    // Fiesta pennants and a scalloped souk awning share a wheeled counter.
    const cloth = fiesta ? 0xff9b10 : 0xfad887;
    box(0,1.09,0,10,.98,.97,accent);
    box(0,1.55,0,10.7,.19,1.18,cloth);
    for (let i=-5;i<=5;i++) {
      const color = fiesta && i%3===0 ? 0x02b8bf : i%2 ? cloth : accent;
      box(i,2.81,0,1,.32,1.27,color);
      if (fiesta) box(i,2.66,-.49,.67,.67,.14,color,Math.PI/4);
      else disk(i,2.69,-.56,.5,.18,color,10);
    }
    for (const s of [-1,1]) {
      disk(s*4.18,.57,-.61,.57,.32,ink);
      disk(s*4.18,.57,-.79,.29,.13,gold);
      for (let i=0;i<3;i++) {
        const x = s*(2.28+i*.69);
        box(x,1.1,-.51,.42,.42,.09,ivory,Math.PI/4);
        gem(x,1.76,-.12,.4,.38,.4,i%2 ? 0x8ceb5d : 0xff512d);
      }
    }
  } else if (temple) {
    box(0,1.52,0,9.2,1.96,.96,0xf0ae58);
    box(0,1.55,-.47,9.15,1.39,.1,blue);
    box(0,2.55,0,9.36,.29,1.24,gold);
    for (const s of [-1,1]) {
      for (let i=0;i<3;i++) {
        const x = s*(2.03+i*.94);
        box(x,1.55,-.55,.73,.73,.14,gold,Math.PI/4);
        gem(x,1.55,-.64,.38,.38,.23,accent);
      }
    }
  } else {
    box(0,1.7,0,10.75,1,.83,accent);
    for (const y of [1.25,2.15]) box(0,y,-.44,11.2,.14,.13,paris ? gold : ivory);
    for (const s of [-1,1]) {
      for (let i=0;i<5;i++) box(s*(1.79+i*.62),1.7,-.46,.58,.81,.07,
        i%2 ? ivory : red,s*.38);
      if (paris) {
        for (let i=0;i<6;i++) box(s*(1.65+i*.55),.94,0,.11,.6,.11,gold);
      } else {
        box(s*3.24,.87,0,3.8,.46,.55,ink);
        for (let i=0;i<5;i++) box(s*(1.73+i*.74),.87,-.28,.37,.37,.05,ivory);
      }
    }
  }

  // Identical stop cue on every course, clear of the decoration's front face.
  disk(0,1.94,-.57,1.62,.21,ink,20);
  disk(0,1.94,-.69,1.51,.08,ivory,20);
  disk(0,1.94,-.76,1.36,.09,red,20);
  for (const s of [-1,1]) box(0,1.94,-.814+s*.014,2.12,.48,.09,ivory,s*Math.PI/4);
}

function chevrons(box,x,y,z,color) {
  for (const s of [-1,1]) {
    for (const offset of [-.44,.44]) {
      box(x+s*.65,y+offset,z,1.72,.46,.15,color,-s*.5);
    }
  }
}

export function passArt(part,map) {
  const {box,disk} = kit(part);
  for (const s of [-1,1]) {
    box(s*2.05,5.52,0,1.55,.97,.36,accents[map] ?? blue,s*.22);
    box(s*2.29,5.53,-.19,.96,.19,.07,ivory,s*.22);
  }
  disk(0,5.51,0,2.02,.49,ink,16);
  disk(0,5.51,-.26,1.9,.12,gold,16);
  disk(0,5.51,-.34,1.72,.12,0x06564c,16);
  chevrons(box,0,5.51,-.44,0x50ff99);
}

export function jumpArch(part,map,lateral=0) {
  const {box,disk,gem} = kit(part);
  const accent = accents[map] ?? 0x1e8eea;
  if (lateral) {
    // Local +X points left. A single cantilever marks only the launch lane.
    const side = -Math.sign(lateral);
    const post = side*13.42, x = -lateral;
    box(post,4,0,.65,8,.74,ink);
    box(post,2.78,0,.75,2.3,.86,accent);
    for (const h of [1.62,3.93,7.57]) box(post,h,0,.8,.28,.89,gold);
    box((x+post)/2,7.1,0,Math.abs(x-post),.53,.57,ink);
    box(post-side*1.4,5.94,0,3.55,.38,.47,accent,side*.67);
    box(x,7.1,0,4.84,3.45,.69,gold);
    box(x,7.1,-.23,4.52,3.18,.43,ink);
    chevrons(box,x,7.1,-.54,0x62ffd4);
    for (const s of [-1,1]) box(x+s*1.96,7.1,-.48,.17,2.21,.13,ivory);
    return;
  }
  box(0,10,0,26.8,1.83,1.14,ink);
  for (const s of [-1,1]) {
    const x = s*12.8;
    box(x,5,0,1.08,10,1.08,accent);
    box(x,1.14,0,1.55,2.28,1.55,ink);
    box(x,2.29,0,1.55,.4,1.55,gold);
    box(x,6,-.55,.33,6.83,.16,ivory);
    box(x,10,0,1.52,2.64,1.52,accent);
    gem(x,11.32,0,.74,1.02,.74,gold);
    box(0,10+s*.83,0,24.4,.22,1.24,accent);
    // The rising stripes repeat the ramp's direction across both outer lanes.
    for (let i=0;i<5;i++) box(s*(7.64+i*.88),10,-.59,.48,1.29,.14,
      i%2 ? gold : ivory,s*.42);
    chevrons(box,s*5.17,10,-.6,jade);
    for (let i=0;i<3;i++) {
      box(s*(2.58+i*.38),10,-.6,.19,1.2-i*.26,.14,accent);
    }
  }
  disk(0,10.28,-.54,2.13,.52,gold,16);
  disk(0,10.28,-.85,1.94,.2,ink,16);
  chevrons(box,0,10.28,-1,0x54ff98);
}
