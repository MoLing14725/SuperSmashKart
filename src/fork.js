// A split keeps one progress coordinate and two disjoint, independently
// elevated surfaces. Sample the same cross section for scenery and driving.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FORKS, EXTRA_FORKS, FORK_PADS, QUAY, forkLimits, litForkPad } from './race-rules.js';
import { passArt } from './chicane-art.js';
import { paintedMesh } from './adventure-features.js';
import { createAquaKarts } from './aqua-kart.js';
import { veniceDeck } from './venice-deck.js';
import { alpineDeck } from './alpine-deck.js';
import { gizaDeck } from './giza-deck.js';
import { routeDeck, routeLift } from './route-deck.js';

const smooth = THREE.MathUtils.smoothstep;
export function deckLift(map,t,lat,base) {
  const extra=EXTRA_FORKS[map];
  const secondary=extra && t>=extra[0] && t<=extra[1];
  const [a,b,middle] = secondary ? extra : FORKS[map];
  const u = (t-a)/(b-a);
  if (u<=0 || u>=1) return 0;
  const right = lat>middle;
  if (map==='venice-tide') {
    // Two independent climbs descend to exactly the same flat landing.
    const bank = Math.min(u,1-u,Math.max(QUAY[0]-u,u-QUAY[1]));
    return right ? (-.85-base)*smooth(bank,0,.07) : 8*smooth(bank,0,.155);
  }
  if (map==='giza-sands') return right ? 6.5*smooth(u,0,.29)*(1-smooth(u,.66,1)) : 0;
  if (map!=='alpine-rail') return routeLift(map,u,lat>=middle,secondary);
  if (!right) return 0;
  return (8*smooth(u,0,.215)-5.8*smooth(u,.33,.48))*(1-smooth(u,.84,1));
}

function paintedTile(draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  draw(canvas.getContext('2d'));
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const designs = {'venice-tide':veniceDeck,'alpine-rail':alpineDeck,'giza-sands':gizaDeck};
export function createFork(L,extrude,addMesh,mat,track) {
  if (!L.fork) return;
  const {N,ds,map,py,branches} = L;
  const [start,end] = L.fork;
  const span = end-start;
  const index = u => Math.round((start+u*span)*N);
  const a = index(0), b = index(1);
  const city = map==='venice-tide';
  const q0 = index(QUAY[0]), q1 = index(QUAY[1]);
  function section(i,side) {
    const t = i/N;
    let [lo,hi] = forkLimits(map,THREE.MathUtils.clamp(t,start,end),side*7,1);
    if (city && i>=q0 && i<=q1) {
      if (side<0) hi=0;
      else lo=0;
    }
    return {lo,hi,x:(lo+hi)/2,y:deckLift(map,t,side*7,py[i])};
  }
  function at(u,side,offset=0,y=0) {
    // Interpolate even short ornaments on the same rings as the road mesh.
    const t = start + u*span, i = Math.floor(t*N), f=t*N-i;
    const p=section(i,side), q=section(i+1,side);
    const {px,pz,rx,rz,head}=branches[side] ?? L;
    const point = (j,s) => new THREE.Vector3(px[j]+rx[j]*(s.x+offset),py[j]+s.y+y,pz[j]+rz[j]*(s.x+offset));
    const angle = head[i+1]-head[i];
    return { position:point(i,p).lerp(point(i+1,q),f), heading:head[i]+f*Math.atan2(Math.sin(angle),Math.cos(angle)),
      width:THREE.MathUtils.lerp(p.hi-p.lo,q.hi-q.lo,f),t };
  }
  function group(name,build,unlit=false) {
    const geometry=paintedMesh(part=>build((geo,color,u,side,offset=0,y=0)=>{
      const {position:p,heading}=at(u,side,offset,y);
      part(geo.rotateY(heading).translate(p.x,p.y,p.z),color);
    }));
    const Paint = unlit ? THREE.MeshBasicMaterial : THREE.MeshLambertMaterial;
    return addMesh(geometry,mat(new Paint({vertexColors:true,side:THREE.DoubleSide})),{name,receive:!unlit});
  }
  const api = {L,at,group,addMesh,mat,extrude,paintedTile};
  const design = (L.secondary ? routeDeck : designs[map] ?? routeDeck)(api);
  const rails = [];
  let leftDeck;
  for (const side of [-1,1]) {
    const path = branches[side];
    const ranges = city ? [[a,q0],[q1,b]] : [[a,b]];
    for (const [from,to] of ranges) {
      const deck = extrude(from,to,i=>{
        const {lo,hi,y}=section(i,side);
        return [[lo,y],[hi,y]];
      },{path,across:[0,1],alongScale:12});
      const surface=side<0 ? design.left : (from===q1 && design.current ? design.current : design.right);
      const mesh = addMesh(deck,surface,{name:side<0?'fork-left':'fork-right'});
      if (side<0) leftDeck=mesh;
      if (design.trim && (map!=='outback-rush' || L.secondary)) {
        rails.push(extrude(from,to,i=>{
          const {lo,hi,y}=section(i,side);
          return [[hi,y-1.54],[lo,y-1.54]];
        },{path,across:[.08,.54],alongScale:8}));
      }
    }
    for(const s of [-1,1]) {
      const inside = s!==side;
      for(const [from,to] of inside ? ranges : [[a,b]]) rails.push(extrude(from,to,i=>{
        const {lo,hi,y}=section(i,side);
        const x=s<0?lo:hi;
        const taper=inside?smooth(Math.min(i-from,to-i)*ds,0,8):1;
        const top=y+1.04*taper;
        const bottom=city ? -py[i]-1.5 : design.trim ? y-1.55 : -2;
        return [[x,bottom],[x,y],[x,top],[x+s*.42*taper,top],[x+s*.42*taper,bottom]];
      },{path,across:[0,.55,.94,.98,0],alongScale:8}));
    }
  }
  const trim = design.trim ?? (map==='venice-tide'?'#0e8f90':map==='giza-sands'?'#284e82':'#d12b42');
  const railTex=paintedTile(c=>{
    c.fillStyle=design.base ?? (map==='giza-sands'?'#a86739':'#92533a'); c.fillRect(0,0,256,256);
    for(let i=0;i<5;i++) {
      c.fillStyle='#ffffff31'; c.fillRect(i*28,0,2,256);
      c.fillRect(i*28,(i%2)*64,28,2);
    }
    c.fillStyle=trim;c.fillRect(140,0,116,256);
    c.fillStyle='#ffefb9';c.fillRect(154,0,8,256);c.fillRect(228,0,28,256);
    for(let y=0;y<256;y+=128) c.fillRect(140,y,94,19);
  });
  addMesh(mergeGeometries(rails),mat(new THREE.MeshLambertMaterial({map:railTex,side:THREE.DoubleSide})),{name:'fork-rails'});
  rails.forEach(g=>g.dispose());

  const strips=L.secondary ? [] : FORK_PADS[map] ?? [];
  if (!strips.length && design.trim) return;
  const arrows=paintedTile(c=>{
    c.fillStyle=map==='giza-sands'?'#e87515':'#0789be';c.fillRect(0,0,256,256);
    c.fillStyle='#fffce2'; c.fillRect(6,0,5,256);c.fillRect(245,0,5,256);
    for (let y=5;y<256;y+=84) {
      c.beginPath();c.moveTo(26,y+39);c.lineTo(128,y);c.lineTo(230,y+39);
      c.lineTo(230,y+77);c.lineTo(128,y+38);c.lineTo(26,y+77);c.fill();
    }
  });
  const boostMat=mat(new THREE.MeshBasicMaterial({map:arrows,side:THREE.DoubleSide}));
  // Extended boosts use two diverging sets of wing tips, with the road
  // showing through the gaps. The ordinary lap bonuses keep their stripes.
  const wings=paintedTile(c=>{
    const base=map==='giza-sands'?'#13396e':city?'#09518f':'#8b1539';
    const rim=map==='giza-sands'?'#35ebda':city?'#57f9fe':'#ff563b';
    c.lineJoin='round';
    for (const y of [12,91,170]) {
      c.beginPath(); c.moveTo(12,y+56); c.lineTo(128,y+13); c.lineTo(244,y+56);
      for (const [color,w] of [[base,42],[rim,32],['#fff8cc',16]]) {
        c.strokeStyle=color; c.lineWidth=w; c.stroke();
      }
    }
  });
  const wingMat=mat(new THREE.MeshBasicMaterial({map:wings,alphaTest:.5,side:THREE.DoubleSide}));
  const pads=strips.map(([u,x,flow])=>{
    const i0=index(u-.012), i1=index(u+.012);
    const surface=extrude(i0,i1,i=>{
      const h = section(i,Math.sign(x)).y+.063;
      return [[x-2.45,h],[x+2.45,h]];
    },{path:branches[Math.sign(x)],across:[0,1],alongScale:(i1-i0)*ds});
    return {mesh:addMesh(surface,flow?wingMat:boostMat,{name:'fork-boost',receive:false}),side:Math.sign(x),u,flow};
  });

  // From lap two the double chevron marks the branch with live boosts.
  // Both roads remain drivable. Alpine has separate train closure boards.
  const signals = [];
  if (map !== 'alpine-rail' && !design.trim) for (const side of [-1,1]) {
    for (const u of city ? [-.06,.56] : [-.06]) {
      signals.push({side,u,mesh:group('fork-bonus',put=>passArt((g,c)=>put(g,c,u,side),map),true)});
    }
  }
  if (city) {
    const stone = extrude(q0,q1,()=>[[-13.2,0],[13.2,0]],{across:[0,2],alongScale:12});
    addMesh(stone,design.left,{name:'venice-plaza'});
    // A diagonal dotted trail points across the plaza at the next live
    // current or bridge. It is a route suggestion, not a physical barrier.
    const guidance=paintedTile(c=>{
      c.lineCap='round';c.lineJoin='round';
      c.beginPath();c.moveTo(38,139);c.lineTo(128,55);c.lineTo(218,139);
      c.strokeStyle='#57382ca8';c.lineWidth=34;c.stroke();
      c.strokeStyle='#ffec98';c.lineWidth=21;c.stroke();
      c.fillStyle='#fff4b9';c.beginPath();c.arc(128,202,14,0,Math.PI*2);c.fill();
    });
    const trailMat=mat(new THREE.MeshBasicMaterial({map:guidance,alphaTest:.37,side:THREE.DoubleSide}));
    for (const side of [-1,1]) {
      const trail=extrude(q0+2,q1-2,i=>{
        const x = side*6.6*(2*smooth(i,q0+2,q1-2)-1);
        return [[x-1.9,.06],[x+1.9,.06]];
      },{across:[0,1],alongScale:8});
      signals.push({side,u:1,mesh:addMesh(trail,trailMat,{name:'venice-switch',receive:false})});
    }
  }
  const gates = [];
  if (map==='alpine-rail') {
    const barrier=paintedTile(c=>{
      c.fillStyle='#fff5df'; c.fillRect(0,0,256,256);
      c.fillStyle='#e7343c'; c.transform(1,-.42,0,1,0,0);
      for(let y=0;y<384;y+=128)c.fillRect(0,y,256,64);
    });
    const barrierMat=mat(new THREE.MeshBasicMaterial({map:barrier,side:THREE.DoubleSide}));
    for(const closed of [-1,1]) {
      const stage=closed<0?2:3;
      // Guide into the open corridor over the full approach, including in reverse.
      const walls=[a,b].map((edge,j)=>extrude(j?edge:edge-.02*N,j?edge+.02*N:edge,i=>{
        const x=forkLimits(map,i/N,0,stage)?.[closed<0?0:1] ?? closed*13.2;
        return [[x,0],[x,1.15]];
      },{across:[0,1],alongScale:6}));
      const rail=addMesh(mergeGeometries(walls),barrierMat,{name:'fork-closure'});
      walls.forEach(g=>g.dispose());
      const board=group('fork-signal',put=>{
        for(const u of [-.05,1.05]) for (const side of [-1,1]) {
          const post = side*6.85;
          put(new THREE.BoxGeometry(.48,7.45,.48),0x253754,u,side,post,3.56);
          put(new THREE.BoxGeometry(13.7,.48,.6),0x253754,u,side,0,7.04);
          put(new THREE.BoxGeometry(13.7,.14,.62),0xffca4a,u,side,0,7.31);
          for (let j=0;j<5;j++) put(new THREE.BoxGeometry(.55,.44,.55),j%2?0xf94a3c:0xffefde,u,side,post,1.3+j*.44);
          put(new THREE.BoxGeometry(5.6,2.9,.5),0x212548,u,side,0,5.45);
          put(new THREE.BoxGeometry(5.6,.12,.54),0xffcb60,u,side,0,4.04);
          for(const s of [-1,1]) {
            const stop=side===closed;
            const x=stop?0:s*.68;
            put(new THREE.BoxGeometry(stop?3:2,.42,.58).rotateZ((stop ? .78 : -.65)*s),
              stop?0xff4439:0x52ffb7,u,side,x,5.45);
          }
        }
      },true);
      gates.push({stage,rail,board});
    }
  }
  let aqua;
  return {
    attachKarts(karts) {
      if(map==='venice-tide') aqua=createAquaKarts(karts,
        mat(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.44,side:THREE.DoubleSide})),paintedMesh);
    },
    update(dt) {
      const stage=track.stage??1, seconds=(track.elapsedMs??0)*.001;
      design.update?.(seconds,stage);
      if (design.snow) leftDeck.material = stage===3 ? design.snow : design.left;
      aqua?.update(dt,seconds);
      for (const g of gates) g.rail.visible=g.board.visible=g.stage===stage;
      for (const p of pads) p.mesh.visible=!!p.flow || litForkPad(map,p.side,stage,p.u);
      for (const p of signals) p.mesh.visible=stage>1 && litForkPad(map,p.side,stage,p.u);
    },
    dispose(){ aqua?.dispose(); }
  };
}
