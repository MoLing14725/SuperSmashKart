import * as THREE from 'three';
import { paintedMesh } from './adventure-features.js';

const tau = 2 * Math.PI;
const navy = 0x192745, ivory = 0xfff3d5, gold = 0xffbc2a;
const box = (w,h,d) => new THREE.BoxGeometry(w,h,d);
const drum = (top,base,h,n=16) => new THREE.CylinderGeometry(top,base,h,n);
const orb = (x,y,z=x) => new THREE.SphereGeometry(1,8,5).scale(x,y,z);
const profile = points => points.map(([x,y]) => new THREE.Vector2(x,y));

function bumper(put,r,stripe,bed) {
  // The outside face is the contact radius. The skirt sinks into the asphalt.
  const skirt = profile([[r-.14,-.42],[r,.06],[r,.24],[r-.14,.32]]);
  put(new THREE.LatheGeometry(skirt,48),navy);
  const kerb = profile([[r-.12,.2],[r,.31],[r,.79],[r-.11,.91],[r-.52,.91],[r-.61,.73]]);
  for (let i=0;i<12;i++) {
    put(new THREE.LatheGeometry(kerb,4,i*tau/12,tau/12),i%2 ? stripe : ivory);
  }
  put(drum(r-.48,r-.36,.5,36).translate(0,.53,0),bed);
}

// Point both pairs outwards, including on the reverse face. Recess the
// boards far enough that their corners cannot overhang either racing line.
function signs(put,r) {
  const z = Math.sqrt(r*r-1.9**2)-.24;
  const face = profile([[-1.84,-.51],[-1.59,-.76],[1.59,-.76],[1.84,-.51],
    [1.84,.51],[1.59,.76],[-1.59,.76],[-1.84,.51]]);
  const arrow = profile([[0,.51],[.39,.51],[.78,0],[.39,-.51],[0,-.51],[.37,0]]);
  for (const angle of [0,Math.PI]) {
    const mount = (g,c,x,y,d) => put(g.translate(x,y,z+d).rotateY(angle),c);
    for (const x of [-1.08,1.08]) mount(box(.19,1.06,.23),navy,x,1.04,0);
    mount(new THREE.ExtrudeGeometry(new THREE.Shape(face),{depth:.24,bevelEnabled:false}),ivory,0,2.12,-.12);
    mount(new THREE.ShapeGeometry(new THREE.Shape(face)).scale(.95,.88,1),navy,0,2.12,.137);
    for (const side of [-1,1]) for (const x of [.13,.83]) {
      const glyph = new THREE.ShapeGeometry(new THREE.Shape(arrow));
      if (side<0) glyph.rotateZ(Math.PI);
      mount(glyph,0xffda3a,side*x,2.12,.16);
    }
  }
}

function garden(put,r) {
  const cedar = 0x6c3740, stone = 0x555375;
  put(drum(r-.58,r-.58,.52,24).translate(0,.39,0),0x459542);
  put(drum(.84,r-.58,.73,24).translate(0,1,0),0x77bf51);
  put(drum(.24,.45,2.95,8).translate(0,2.54,0),cedar);
  for (let i=0;i<5;i++) {
    const a = i*tau/5+.27;
    const place = (g,c,x,y) => put(g.translate(x,y,0).rotateY(a),c);
    const h = 4.46+.33*Math.sin(i*4);
    place(drum(.14,.24,2,7).rotateZ(-.86),cedar,.69,h-.83);
    place(orb(1.49,1.08,1.36),i%2 ? 0xff81ab : 0xf66095,1.46,h);
    place(orb(1.17,.76,1.08),0xffbfce,1.56,h+.57);
  }
  put(orb(1.86,1.24,1.74).translate(0,5.53,0),0xff9abd);
  put(orb(1.44,.82,1.33).translate(-.21,6.16,0),0xffd6dc);
  for (const side of [-1,1]) {
    const lantern = (g,c,y) => put(g.translate((r-1.15)*side,y,0),c);
    lantern(drum(.17,.32,1,6),stone,1.25);
    lantern(drum(.42,.27,.23,6),stone,1.76);
    lantern(drum(.3,.31,.51,6),0xffcc51,2.1);
    lantern(drum(.13,.54,.37,6),stone,2.52);
    lantern(orb(.12,.18),gold,2.77);
  }
}

function obelisk(put) {
  const blue = 0x154686, jade = 0x13c8bd, sand = 0xffd787;
  put(box(3.3,1.16,3.3).translate(0,.78,0),0xc77b43);
  put(box(2.95,.33,2.95).translate(0,1.49,0),blue);
  put(box(3,.16,3).translate(0,1.73,0),gold);
  put(drum(1.03,1.86,5.03,4).rotateY(Math.PI/4).translate(0,4.3,0),sand);
  put(box(1.66,.24,1.66).translate(0,6.84,0),blue);
  put(drum(0,1.23,1.41,4).rotateY(Math.PI/4).translate(0,7.66,0),gold);
  for (let i=0;i<4;i++) {
    const inset = (g,c,y,d) => put(g.translate(0,y,d).rotateX(-.116)
      .translate(0,4.3,1.02).rotateY(i*tau/4),c);
    inset(box(1.01,4.29,.1),blue,0,0);
    for (const y of [-1.59,-.68,.23]) inset(box(.52,.52,.13).rotateZ(Math.PI/4),jade,y,.06);
    inset(drum(.43,.43,.16,16).rotateX(Math.PI/2),gold,1.41,.08);
    inset(drum(.26,.26,.12,16).rotateX(Math.PI/2),0xff681b,1.41,.14);
  }
}

function fountain(put,r) {
  const water = 0x32d7f5, spray = 0xadfbff, stone = 0xd1b7ac;
  const tier = (a,b,h,y,c) => put(drum(a,b,h,24).translate(0,y,0),c);
  tier(r-.75,r-.95,1.04,.65,stone);
  tier(r-.64,r-.64,.16,1.19,gold);
  tier(r-.82,r-.82,.08,1.25,water);
  tier(.39,.81,1.97,2.23,ivory);
  tier(1.62,.43,.58,3.21,stone);
  tier(1.64,1.62,.15,3.57,gold);
  tier(1.52,1.52,.08,3.65,water);
  tier(.18,.49,1.27,4.27,ivory);
  put(orb(.34,.34).translate(0,4.93,0),gold);
  put(orb(.2,.75).translate(0,5.71,0),water);
  put(orb(.16,.25).translate(0,6.68,0),spray);
  for (let i=0;i<6;i++) {
    const a = i*tau/6;
    for (const top of [true,false]) {
      const x = top ? 1.24 : r-1.12, y = top ? 3.67 : 1.26;
      const stream = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(top ? 0 : 1.39,top ? 5.01 : 3.67,0),
        new THREE.Vector3(x,top ? 6.87 : 4.32,0),new THREE.Vector3(x,y,0));
      put(new THREE.TubeGeometry(stream,7,top ? .082 : .115,5).rotateY(a),i%2 ? water : spray);
      put(orb(.28,.2).translate(x,y,0).rotateY(a),spray);
    }
  }
}

const themes = {
  'kyoto-bloom': [0xe4384b,0x357141,garden],
  'giza-sands': [0x116f8c,0xffbd64,obelisk],
  'paris-glow': [0xcf347e,0x745281,fountain],
};

export function createMedianArt(L,addMesh,mat,medians) {
  if (!medians?.length) return;
  const [stripe,bed,landmark] = themes[L.map] ?? themes['kyoto-bloom'];
  const geometry = paintedMesh(part => {
    for (const {t,r} of medians) {
      const s=t*L.N, i=Math.floor(s), next=(i+1)%L.N, prev=(i+L.N-1)%L.N;
      const sample = a => THREE.MathUtils.lerp(a[i],a[next],s-i);
      const yaw = Math.atan2(-sample(L.tx),-sample(L.tz));
      // Local +Z faces approaching traffic. Shear only the curb and signs
      // so the posts stay plumb and a fountain's waterline stays level.
      const run = Math.hypot(L.px[next]-L.px[prev],L.pz[next]-L.pz[prev]);
      const slope = (L.py[next]-L.py[prev])/(run || 1);
      const pose = new THREE.Matrix4().makeRotationY(yaw).setPosition(sample(L.px),sample(L.py),sample(L.pz));
      const ground = pose.clone().multiply(new THREE.Matrix4().makeShear(0,0,0,0,0,-slope));
      const place = transform => (g,c) => part(g.applyMatrix4(transform),c);
      bumper(place(ground),r,stripe,bed);
      signs(place(ground),r);
      landmark(place(pose),r);
    }
  });
  const paint = mat(new THREE.MeshLambertMaterial({vertexColors:true}));
  addMesh(geometry,paint,{name:'median-islands'});
}
