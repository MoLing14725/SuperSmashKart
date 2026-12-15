import * as THREE from 'three';

// The same profile drives tyre contact, projectiles and both edges of a lane.
// Zero slope at either end keeps the merge smooth even on a steep hillside.
const themes = {
  'kenya-safari': {
    rise:[0,4.2], base:'#844933', trim:'#f4b845',
    lanes:[['dust','#c16b41','#ffdd76'],['wood','#925039','#ffe2ad']],
  },
  'giza-sands': {
    rise:[0,6.5], base:'#ab7042', trim:'#284e82',
    lanes:[['sand','#d49a52','#ffd071'],['slate','#946035','#54efd0']],
  },
  'marrakesh-market': {
    rise:[0,5.8], base:'#983d33', trim:'#f4bb54',
    lanes:[['brick','#b76546','#ffca67'],['slate','#357b79','#97f7d7']],
  },
  'guilin-river': {
    rise:[6,0], base:'#743d35', trim:'#bf3438',
    lanes:[['wood','#a36a47','#ffbe48'], ['slate','#397589','#85ffe0']],
  },
  'outback-rush': {
    rise:[0,7.5], base:'#493b3b', trim:'#19849c',
    lanes:[['dust','#cc7945','#ffe6a1'], ['steel','#516475','#ffbd31']],
  },
  'rio-carnival': {
    rise:[0,4.5], base:'#553254', trim:'#26a884',
    lanes:[['wave','#524c85','#66f2e2'], ['brick','#a0436a','#ffd34b']],
  },
  'coral-reef': {
    rise:[-1.2,2.4], base:'#254062', trim:'#1ba6af',
    lanes:[['sand','#348988','#97ffea'], ['scale','#59539b','#ffabcf']],
  },
  'sky-harbor': {
    rise:[6,0], base:'#353866', trim:'#ef583a',
    lanes:[['runway','#546c9c','#78ffff'], ['steel','#975178','#ffca6d']],
  },
};

// Short return spurs swap the lanes and climb more gently than the
// first junction. Preserve the surface/guide colour of each route.
const returnClimbs = {
  'giza-sands': [0,6.5],
  'guilin-river': [0,3.2],
  'outback-rush': [4,0],
  'rio-carnival': [0,2.8],
};
export function routeLift(map,u,right,secondary=false) {
  const rise=secondary ? returnClimbs[map] : themes[map].rise;
  return rise[right?1:0] * (4*u*(1-u))**2;
}

// Each tile spans one road. Coloured margins and different surface patterns
// let a driver recognise the two routes even without seeing the split sign.
function tile(c,[kind,base,stripe]) {
  const fill=(color,x,y,w,h)=>{
    c.fillStyle=color;
    c.fillRect(x,y,w,h);
  };
  fill(base,0,0,256,256);
  const shade='#1511353d', light='#fffbd529';
  if (kind==='wood' || kind==='brick' || kind==='slate') {
    const plank=kind==='wood', w=plank?256:kind==='slate'?64:32;
    for (let j=0;j<16;j++) {
      for (let x=plank?0:-(j%2)*w/2;x<256;x+=w) {
        const y=j*16;
        fill((x*7/w+j*5)%3 ? '#fff3bd0e':'#301b3116',x,y,w,16);
        fill(shade,x,y,w,1.4);
        fill(light,x,y+1.5,w,.8);
        if (!plank) fill(shade,x,y,1,16);
        else for (const k of [36,220]) fill(shade,k,y+7,2.5,2.5);
      }
    }
  } else if (kind==='wave' || kind==='scale' || kind==='sand') {
    const scallop=kind==='scale', beach=kind==='sand';
    for (let j=-1;j<10;j++) {
      c.beginPath();
      const y=j*32;
      c.moveTo(-64,y);
      for (let x=-64;x<256;x+=64) {
        c.quadraticCurveTo(x+32,y+31,x+64,y);
        if (!scallop) {
          c.quadraticCurveTo(x+96,y-31,x+128,y);
          x+=64;
        }
      }
      c.strokeStyle=beach?'#c2fffa21':j%2?shade:light;
      c.lineWidth=scallop?2:beach?3:14;
      c.stroke();
    }
  } else if (kind==='dust') {
    for (let i=0;i<420;i++) fill(i%2?light:shade,i*53%256,i*i*23%251,1+i%4,1);
    for (const x of [60,177]) fill('#8b3e2e42',x,0,19,256);
  } else {
    for(let y=0;y<256;y+=64) {
      fill(shade,0,y,256,3);
      fill(light,0,y+3,256,1);
      for (const x of [32,220]) fill(shade,x,y+7,4,4);
    }
    if (kind==='runway') fill('#ffeab7',125,40,6,142);
    else for (const x of [68,179]) {
      fill(shade,x,0,9,256);
      for(let y=0;y<256;y+=8) fill(light,x,y,9,2);
    }
  }
  for (let side=0;side<2;side++) {
    c.save();
    if (side) {c.translate(256,0);c.scale(-1,1);}
    const edge=c.createLinearGradient(0,0,49,0);
    edge.addColorStop(0,'#09132b9e'); edge.addColorStop(1,'#09132b00');
    fill(edge,0,0,50,256);
    fill(stripe,6,0,5,256);
    fill('#fffcda',13,0,1.6,256);
    for (let y=0;y<256;y+=64) fill('#fff6d7',6,y,5,18);
    c.restore();
  }
}

const ivory=0xfff2cd, navy=0x273157, gold=0xffb525, red=0xed463d;
const box=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
const pole=(r,h,n=6)=>new THREE.CylinderGeometry(r,r,h,n);
const bulb=(w,h,d=w)=>new THREE.SphereGeometry(1,7,4).scale(w,h,d);

// The two inner edges move independently. Size any central prop against
// both roads and the rest of the course, including tight return bends.
function islandRoom(L,at) {
  const {N,fork,px,pz,branches}=L;
  const a=at(.5,-1), b=at(.5,1);
  const p=a.position.clone().lerp(b.position,.5);
  let dist=Infinity;
  for (let i=0;i<N;i++) {
    if (i/N<fork[0] || i/N>fork[1]) {
      dist=Math.min(dist,Math.hypot(px[i]-p.x,pz[i]-p.z)-14);
    } else for (const side of [-1,1]) {
      const path=branches[side] ?? L;
      const x=path.px[i]+side*7*path.rx[i], z=path.pz[i]+side*7*path.rz[i];
      dist=Math.min(dist,Math.hypot(x-p.x,z-p.z)-7.5);
    }
  }
  const local=p.sub(a.position).applyAxisAngle(new THREE.Vector3(0,1,0),-a.heading);
  local.y=Math.min(0,b.position.y-a.position.y);
  return {local,dist};
}

function forkMarker(at,put,colors) {
  // Mount the marker in the physical void between the two inside rails.
  // In this frame local +X points left, whereas positive lateral is right.
  const u=.092;
  const inner=s=>at(u,s,-s*at(u,s).width*.5);
  const a=inner(-1), b=inner(1);
  const p=b.position.sub(a.position).multiplyScalar(.5)
    .applyAxisAngle(new THREE.Vector3(0,1,0),-a.heading);
  const sign=(g,c,x,y)=>put(g.translate(x+p.x,p.y+y,p.z),c,u,-1,a.width*.5);
  // The board is attached to the rails, including on elevated airfields.
  const cross=new THREE.Vector3(p.x,0,p.z);
  sign(box(cross.length()*2+.3,.43,.51).rotateY(-Math.atan2(cross.z,cross.x)),navy,0,.57);
  // A narrow median can leave the tips overhanging the driving lanes.
  const h=Math.abs(p.x)<1.7 ? 5.25 : 3.46;
  sign(pole(.21,h-.46),navy,0,h*.5+.23);
  sign(box(3.98,1.92,.35),ivory,0,h);
  sign(box(3.78,1.72,.39),navy,0,h);
  for (const s of [-1,1]) {
    for (const d of [-1,1]) sign(box(1.03,.37,.45).rotateZ(d*s*.79),colors[(s+1)/2][2],-s*.99,h+d*.28);
  }
}

// These details are a single static mesh shared by the two paths. Large
// shapes stay on the island. Smaller fixtures follow the actual guardrail.
function scenery({L,at,group},theme) {
  const {map,ds,N,fork,secondary}=L;
  const length=(fork[1]-fork[0])*N*ds;
  const {local,dist}=map==='coral-reef'?islandRoom(L,at):{};
  group('fork-landmarks',put=>{
    const center=(g,c,y)=>put(g.translate(local.x,y+local.y,local.z),c,.5,-1);
    function row(side,spacing,build) {
      const n=Math.max(2,Math.floor(length*.68/spacing));
      for (let i=0;i<n;i++) {
        const u=.16+.68*i/(n-1);
        const edge=at(u,side).width*.5+.21;
        build((g,c,y,s=-side)=>put(g,c,u,side,s*edge,y),i);
      }
    }
    forkMarker(at,put,theme.lanes);
    // Pile caps follow the high deck. The rocky canyon uses its own bridge
    // geometry with clearances for the lower road. The airfield floats.
    if ((secondary || map!=='outback-rush') && map!=='sky-harbor') for (const side of [-1,1]) {
      if (!theme.rise[(side+1)/2] && map!=='guilin-river' && map!=='outback-rush') continue;
      const river=map==='guilin-river';
      const low=river?-3:map==='coral-reef'?-21:-5;
      const n=Math.ceil(length/23);
      for(let k=1;k<n;k++) {
        const u=k/n, h=at(u,side).position.y-low;
        if (h<1.65) continue;
        put(box(11.7,1.02,2.12),theme.base,u,side,0,-1.98);
        for(const s of [-1,1]) put(box(1.32,h-1.5,1.55),river?0x854033:theme.base,u,side,s*4.1,-(h+1.5)*.5);
      }
    }
    if (secondary) {
      // Keep the finish gantry visible. These small rail beacons replace
      // the tall bridge ornaments found at the earlier decision point.
      for (const side of [-1,1]) row(side,17,(place,i)=>{
        const light=theme.lanes[(side+1)/2][2];
        if (map==='outback-rush') {
          place(box(.48,1.68,.57),navy,.95);
          place(box(.52,.37,.61),light,1.51);
        } else if (map==='guilin-river') {
          place(pole(.19,1.73),0x743b2a,.87);
          place(bulb(.41,.46),side<0?light:red,1.94);
          place(pole(.34,.11),gold,2.38);
        } else {
          place(pole(.24,1.56),navy,.78);
          place(new THREE.OctahedronGeometry(.56),i%2?light:0xff4f82,1.98);
        }
      });
    } else if (map==='guilin-river') {
      // Vermilion lanterns above the wooden trestle, short bamboo pilings
      // and cool jade markers on the low bank.
      row(-1,18,(place,i)=>{
        for(const s of [-1,1]) {
          place(pole(.19,3.7),0x6e2c24,1.9,s);
          place(bulb(.59,.78),(i%3)?red:0xf88929,4.22,s);
          for (const h of [3.53,4.9]) place(pole(.33,.16),gold,h,s);
          place(pole(.15,.26),navy,5.09,s);
        }
      });
      row(1,15,place=>{
        place(pole(.29,2.2),0x855028,1.13);
        place(pole(.31,.34),0x21e5bd,1.94);
        place(pole(.36,.11),ivory,2.34);
      });
    } else if (map==='kenya-safari') {
      // Painted trail posts along the dirt bend, striped rails on the trestle.
      for (const side of [-1,1]) row(side,19,(place,i)=>{
        place(pole(.23,2.45,7),0x633a29,1.22);
        for (let j=0;j<4;j++) place(pole(.26,.23,7),j%2?ivory:side<0?0xe27529:0x352635,1.65+j*.23);
        if (i%2===0) place(new THREE.OctahedronGeometry(.49).scale(1,1.42,1),gold,3.12);
      });
    } else if (map==='outback-rush') {
      row(1,16,place=>{
        for (const s of [-1,1]) {
          place(box(.64,2.85,.63),0x264560,1.38,s);
          for(const y of [1.42,1.94]) place(box(.69,.26,.68),gold,y,s);
          place(box(.73,.21,.72),ivory,2.85,s);
        }
      });
      row(-1,12,(place,i)=>{
        place(pole(.12,2.55),0x634236,1.57);
        place(box(.16,1.1,1.2),i%2?0xfa6524:gold,2.45);
        place(box(.19,.21,1.22),ivory,2.45);
      });
    } else if (map==='coral-reef') {
      if (dist>3.6) {
        const size=Math.min(1,dist/7.5);
        // Anchor the reef all the way down to the sea floor. Three fans
        // overlap as the kart enters the chasm, then separate in parallax.
        center(new THREE.CylinderGeometry(3.8*size,6.4*size,22,9),0x414382,-8.5);
        center(bulb(5.2*size,2.14,5.6*size),0x6257ae,2.3);
        for(const j of [-1,0,1]) {
          const color=[0xff7659,0xffb455,0xf24893][j+1], x=j*3.23*size;
          const height=j===0?5.4:3.6;
          center(pole(.45,height).translate(x,0,0),color,3.1+height/2);
          for(const s of [-1,1]) {
            center(pole(.34,1.8).rotateZ(-s*.85).translate(x+s*.64,0,0),color,2.1+height);
            center(pole(.34,1.52).translate(x+s*1.28,0,0),color,3.44+height);
            center(bulb(.39,.44).translate(x+s*1.28,0,0),ivory,4.2+height);
          }
        }
      }
      for(const side of [-1,1]) row(side,16,(place,i)=>{
        const c=[0xf26263,0xff9956,0xed66aa][i%3];
        place(bulb(.47,.66,1.36),0x444a89,1.19);
        for(const j of [-1,0,1]) {
          const h=j===0?2.36:1.61;
          place(pole(.17,h,6).rotateX(.38*j).translate(0,0,j*.82),c,1.52+h*.5);
          place(new THREE.IcosahedronGeometry(.24).translate(0,0,j*1.12),0xffcd99,1.5+h);
        }
        if (i%2) place(bulb(.26,.26),0x9ffffd,4.25);
      });
    } else if (map==='rio-carnival') {
      row(1,19,(place,i)=>{
        for(const s of [-1,1]) place(pole(.14,8.5),0x293551,4.25,s);
        place(box(12.7,.1,.13),navy,8.28,0);
        for (let j=-4;j<=4;j++) {
          place(new THREE.ConeGeometry(.63,1.52,4).rotateY(Math.PI*.25).rotateZ(Math.PI).translate(j*1.26,0,0),
            [gold,0x1bd0c8,0xfe4f87,0xb851ed][(j+4+i)%4],7.53,0);
        }
      });
      row(-1,10,(place,i)=>{
        place(pole(.31,1.85),navy,1);
        place(bulb(.45,.47),i%2?0x68ffeb:gold,2.03);
      });
    } else if (map==='sky-harbor') {
      row(-1,25,place=>{
        place(pole(.14,4.9),navy,2.47);
        for(let j=0;j<5;j++) {
          const r=.52-j*.06;
          place(new THREE.CylinderGeometry(r-.06,r,.68,9).rotateX(1.76).translate(0,0,.32+j*.66),j%2?ivory:red,4.8-.125*j);
        }
      });
      row(1,17,(place,i)=>{
        for (const s of [-1,1]) {
          place(pole(.22,1.78),navy,.89,s);
          place(pole(.38,.21),ivory,1.82,s);
          place(bulb(.31,.33),i%2?gold:0x84ffff,2.08,s);
        }
      });
    }
  });
}

export function routeDeck(api) {
  const {map,secondary}=api.L;
  const main=themes[map];
  const theme=secondary ? {...main,rise:returnClimbs[map],lanes:main.lanes.slice().reverse()} : main;
  const {mat,paintedTile}=api;
  const surface=lane=>mat(new THREE.MeshLambertMaterial({map:paintedTile(c=>tile(c,lane))}));
  scenery(api,theme);
  return {left:surface(theme.lanes[0]),right:surface(theme.lanes[1]),trim:theme.trim,base:theme.base};
}
