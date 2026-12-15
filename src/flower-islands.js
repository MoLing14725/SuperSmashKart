import * as THREE from 'three';
import { paintedMesh } from './adventure-features.js';

const tau = 2 * Math.PI;
const ivory = 0xfff4d8, navy = 0x263653, brick = 0xad4933, brass = 0xffb522;
const gardens = [
  { roof:0xed393b, petals:[0xf42c47,0xff9965] },
  { roof:0x168a9a, petals:[0xffbe15,0xff6427] },
  { roof:0x5a54b5, petals:[0xf93692,0xac72ff] },
];

// The scalloped cup has three raised petals. Sink the tip of the stem
// into the green mound to keep the flowers readable from a low camera.
function tulip() {
  const bloom = new THREE.CylinderGeometry(.47,.29,.68,6);
  const p = bloom.attributes.position;
  for (let i=0;i<p.count;i++) {
    if (p.getY(i)<=0) continue;
    const x=p.getX(i), z=p.getZ(i);
    const dip = x*x+z*z<.01 ? .23 : .09*Math.cos(3*Math.atan2(x,z));
    p.setY(i,p.getY(i)-dip);
  }
  bloom.computeVertexNormals();
  return bloom;
}

function bed(put,r,colors,bloom) {
  // Round the top of the striped bumper but keep the outside face on
  // the collision radius. The dark skirting continues under the asphalt.
  const profile = [[r-.15,-.35],[r,.08],[r,.21],[r-.06,.26],[r-.52,.26]]
    .map(([x,y])=>new THREE.Vector2(x,y));
  put(new THREE.LatheGeometry(profile,64),navy);
  const curb = [[r-.11,.21],[r,.31],[r,.82],[r-.13,.95],[r-.62,.95],[r-.72,.77]]
    .map(([x,y])=>new THREE.Vector2(x,y));
  for(let i=0;i<16;i++) {
    put(new THREE.LatheGeometry(curb,4,i*tau/16,tau/16),i%2?ivory:0xed3633);
  }
  put(new THREE.CylinderGeometry(r-.78,r-.6,.28,48).translate(0,.77,0),0x225f47);
  put(new THREE.CylinderGeometry(2.1,r-.8,.48,40).translate(0,1.11,0),0x71bf40);

  for(let row=0;row<2;row++) {
    const distance = r-1.44-row*1.16;
    const count = Math.floor(tau*distance/1.18);
    for (let i=0;i<count;i++) {
      const angle = (i+row*.5)*tau/count;
      const x=distance*Math.sin(angle), z=distance*Math.cos(angle);
      const y=1.58+.41*row+.09*Math.sin(i*4.2);
      const leaf = new THREE.OctahedronGeometry(1).scale(.32,.64,.24)
        .rotateZ(.45).rotateY(angle).translate(x,y-.64,z);
      put(leaf,i%2 ? 0x2d9847 : 0x4bac42);
      put(bloom.clone().rotateY(angle).translate(x,y,z),colors.petals[row]);
    }
  }
}

function mill(put,roof) {
  const drum = (top,bottom,h,y,c) =>
    put(new THREE.CylinderGeometry(top,bottom,h,12).translate(0,y,0),c);
  drum(1.88,2.14,1.12,1.78,brick);
  drum(1.99,2,.16,2.32,navy);
  drum(1.23,1.76,2.82,3.78,ivory);
  drum(1.65,1.66,.23,5.17,navy);
  drum(.34,1.68,1.39,5.98,roof);
  drum(.13,.34,.35,6.82,brass);
  for(let i=0;i<6;i++) {
    const angle = (i+.5)*tau/6;
    put(new THREE.BoxGeometry(.47,.78,.28).translate(0,3.42,1.54).rotateY(angle),navy);
    put(new THREE.BoxGeometry(.32,.49,.19).translate(0,3.47,1.6).rotateY(angle),0x4abddc);
  }
}

const axleHeight=4.74, axleDepth=2.12;
function sails(roof) {
  return paintedMesh(put=>{
    for(let i=0;i<4;i++) {
      const blade=(w,h,x,y,z,color)=>put(new THREE.BoxGeometry(w,h,.12)
        .translate(x,y,z).rotateZ(i*tau/4),color);
      blade(.16,2.92,0,1.46,0,navy);
      blade(.61,1.91,-.32,1.94,0,ivory);
      blade(.65,.33,-.32,2.68,.03,roof);
      for (const y of [1.09,1.75,2.42]) blade(.71,.065,-.32,y,.065,brick);
    }
    put(new THREE.CylinderGeometry(.44,.44,.52,12).rotateX(Math.PI/2),navy);
    put(new THREE.SphereGeometry(.35,10,6).translate(0,0,.22),brass);
  });
}

// Bake all three beds and towers into one batch. Only the rotors move.
export function addFlowerIslands(L, addMesh, mat, islands) {
  if (!islands?.length) return;
  const paint = mat(new THREE.MeshLambertMaterial({vertexColors:true}));
  const rotors=[], bloom=tulip();
  const fixed=paintedMesh(part=>{
    islands.forEach(({t,r},index)=>{
      const s=t*L.N, i=Math.floor(s), j=(i+1)%L.N;
      const sample=values=>THREE.MathUtils.lerp(values[i],values[j],s-i);
      // Local +Z faces approaching traffic. Shear in Y only to preserve
      // a circular footprint on the road's horizontal simulation plane.
      const yaw=Math.atan2(-sample(L.tx),-sample(L.tz));
      const slope=(L.py[(i+1)%L.N]-L.py[(i+L.N-1)%L.N])/(2*L.ds);
      const pose=new THREE.Matrix4().makeRotationY(yaw)
        .multiply(new THREE.Matrix4().makeShear(0,0,0,0,0,-slope))
        .setPosition(sample(L.px),sample(L.py),sample(L.pz));
      const put=(geometry,color)=>part(geometry.applyMatrix4(pose),color);
      const colors=gardens[index%gardens.length];
      bed(put,r,colors,bloom);
      mill(put,colors.roof);
      const rotor=addMesh(sails(colors.roof),paint,{name:'flower-mill-sails'});
      rotor.position.set(0,axleHeight,axleDepth).applyMatrix4(pose);
      rotor.rotation.set(0,yaw,.63+index*.52,'YXZ');
      rotors.push(rotor);
    });
  });
  bloom.dispose();
  addMesh(fixed,paint,{name:'flower-islands'});
  return {
    update(dt) {
      for(let i=0;i<rotors.length;i++) rotors[i].rotation.z += dt*(.79+.07*i);
    },
  };
}
