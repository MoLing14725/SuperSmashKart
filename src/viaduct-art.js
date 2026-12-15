// Crossings are identified from the actual deck samples. The scenery does
// not need route-specific distances when a bend or climb gets retuned.
import * as THREE from 'three';
import { paintedMesh } from './adventure-features.js';
import { DECK_CLEARANCE } from './overpass.js';
import { deckLift } from './fork.js';
import { forkLimits } from './race-rules.js';

// Girder, fascia, brace, trim and masonry.
const finishes = {
  'dutch-windmills':[0x253953,0x316996,0xf9eee0,0xff9334,0xc8ac88],
  'kyoto-bloom':[0x372638,0xb32629,0xf0522b,0xffbd4a,0x98786d],
  'guilin-river':[0x294553,0x208588,0xd2e4c3,0xfcb745,0x9db2a5],
  'outback-rush':[0x472e3d,0x964032,0xe96431,0xffbb39,0xc88459],
  'iceland-lights':[0x1b2350,0x5862bb,0x34c7eb,0xc6fffc,0x5f80aa],
  'mexico-fiesta':[0x632648,0xbf3d73,0xff8335,0xffdb56,0xbe7a5a],
  'alpine-rail':[0x253144,0x9e3029,0x627796,0xf6f8ff,0x858693],
  'venice-tide':[0x543434,0xc47754,0xf2b47d,0xffedc7,0xd9b08a],
  'kenya-safari':[0x48272c,0xa75231,0x44855d,0xffcc51,0xbe8763],
  'marrakesh-market':[0x403052,0x17808e,0xea884c,0xffca50,0xc47751],
  'giza-sands':[0x55354a,0x13788e,0xd9893e,0xffdc68,0xd9a565],
};

function branchPaths(L) {
  const p=L.branches;
  return p ? [p[-1],p[1],p.extra?.[-1],p.extra?.[1]].filter(Boolean) : [];
}

export function crossingPlan(L) {
  if (!L.overpass || !finishes[L.map]) return;
  const {N,ds,px,py,pz}=L;
  const paths=branchPaths(L);
  const floor=new Float32Array(N).fill(Infinity);
  const clearance=new Float32Array(N).fill(Infinity);
  // Neighbouring 32 m cells cover the combined widths of both road decks.
  const cells=new Map();
  function sample(i,u,v) {
    const x=Math.floor(u/32), z=Math.floor(v/32);
    for (let a=x-1;a<=x+1;a++) for (let b=z-1;b<=z+1;b++) {
      const candidates=cells.get(a+b*65536);
      if (!candidates) continue;
      for (const other of candidates) {
        const j=other.i;
        if (Math.min(i-j,N-i+j)*ds<=100 || Math.abs(py[i]-py[j])<=DECK_CLEARANCE) continue;
        if ((u-other.u)**2+(v-other.v)**2>=32**2) continue;
        const high=py[i]>py[j] ? i : j, low=high===i ? j : i;
        floor[high]=Math.min(floor[high],py[low]);
        clearance[low]=Math.min(clearance[low],py[high]-py[low]-4.9);
      }
    }
    const id=x+z*65536;
    if (!cells.has(id)) cells.set(id,[]);
    cells.get(id).push({i,u,v});
  }
  for (let i=0;i<N;i++) {
    sample(i,px[i],pz[i]);
    for (const p of paths) {
      if (i/N>=p.lo && i/N<=p.hi) sample(i,p.px[i]+p.center*p.rx[i],p.pz[i]+p.center*p.rz[i]);
    }
  }
  // Ground vertices may be closer to the upper road even when their triangle
  // overlaps the lower road. Extend the valley through the approaches.
  const terrain=py.slice(), upper=new Uint8Array(N);
  const reach=Math.ceil(52/ds);
  for (let i=0;i<N;i++) {
    if (!Number.isFinite(floor[i])) continue;
    for (let j=-reach;j<=reach;j++) {
      const k=(i+j+N)%N, d=Math.abs(j)*ds;
      const f=THREE.MathUtils.smoothstep(d,13,52);
      terrain[k]=Math.min(terrain[k],THREE.MathUtils.lerp(floor[i]-.8,py[k],f));
      if (d<=32) upper[k]=1;
    }
  }
  // Keep the lower road clear but stop every upper beam at the actual
  // takeoff lip. Split decks have their own soffits, never a third one.
  function cut([start,end]) {
    upper.fill(0,Math.round(start*N)+1,Math.round(end*N));
  }
  for (const leap of L.leaps ?? []) cut(leap);
  // Stop the rigid viaduct apron where the road turns onto its side.
  if (L.frame) upper.fill(0,L.frame.first+1,L.frame.last);
  for (const p of paths) cut([p.lo,p.hi]);
  const spans=[];
  const first=upper.indexOf(0);
  if (first<0) return;
  for (let j=first+1;j<=first+N;j++) {
    if (!upper[j%N]) continue;
    const a=j;
    while (upper[j%N]) j++;
    if (j-a>1) spans.push([a,j-1]);
  }
  // The river's ordinary pier generator consults this mask. Reserve the
  // launch and landing approaches too, so no lone pier stands in mid-air.
  for (const [a,b] of L.leaps ?? []) upper.fill(1,Math.round(a*N)-2,Math.round(b*N)+3);
  return {spans,terrain,upper,clearance};
}

// Check each foot separately. On a skew crossing one side may already be
// clear while the other would plant a column in the lower racing line.
function safeFoot(L,i,x,z) {
  const paths=branchPaths(L);
  for (let j=0;j<L.N;j++) {
    const delta=Math.abs(i-j);
    if (Math.min(delta,L.N-delta)*L.ds<=100) continue;
    if ((x-L.px[j])**2+(z-L.pz[j])**2<20**2) return false;
    for (const p of paths) {
      if (j/L.N<p.lo || j/L.N>p.hi) continue;
      if ((x-p.px[j]-p.center*p.rx[j])**2+(z-p.pz[j]-p.center*p.rz[j])**2<13**2) return false;
    }
  }
  return true;
}

function spanArt(part,L,heightAt,a,b) {
  const {N,px,py,pz,rx,rz,head,ds,map}=L;
  const [dark,face,brace,trim,stone]=finishes[map];
  const kyoto=map==='kyoto-bloom', river=map==='guilin-river', dutch=map==='dutch-windmills';
  const point=(i,x,y)=>new THREE.Vector3(px[i]+x*rx[i],py[i]+y,pz[i]+x*rz[i]);
  const place=(g,c,i,x,y)=>part(g.rotateY(head[i]).translate(
    px[i]+x*rx[i],py[i]+y,pz[i]+x*rz[i]),c);
  const box=(i,x,y,w,h,d,c)=>place(new THREE.BoxGeometry(w,h,d),c,i,x,y);
  const tie=(p,q,r,c)=>{
    const v=q.clone().sub(p);
    const g=new THREE.BoxGeometry(r,v.length()+.08,r);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize()));
    const m=p.clone().lerp(q,.5);
    part(g.translate(m.x,m.y,m.z),c);
  };
  // Continuous fascia and soffit follow the exact bend and grade, including
  // where the upper and lower road meet at an oblique angle.
  function strip(x0,y0,x1,y1,c) {
    const p=[],idx=[];
    for (let j=a;;j=Math.min(j+2,b)) {
      const i=j%N,k=p.length/3;
      p.push(px[i]+rx[i]*x0,py[i]+y0,pz[i]+rz[i]*x0,
        px[i]+rx[i]*x1,py[i]+y1,pz[i]+rz[i]*x1);
      if (j>a) idx.push(k-2,k-1,k,k-1,k+1,k);
      if (j===b) break;
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.setIndex(idx);
    g.computeVertexNormals();
    part(g,c);
  }
  strip(-14.22,-2.5,14.22,-2.5,dark);
  for (const s of [-1,1]) {
    strip(s*14.22,-2.48,s*14.22,-2.03,brace);
    strip(s*14.22,-2.03,s*14.22,-.52,face);
    strip(s*14.22,-.52,s*14.22,-.2,trim);
    strip(s*14.22,-.2,s*13.87,.03,dark);
  }
  const n=Math.max(2,Math.round((b-a)*ds/9.6));
  const sample=j=>Math.round(THREE.MathUtils.lerp(a,b,j/n))%N;
  for (let j=0;j<=n;j++) {
    const i=sample(j), next=sample(j+1);
    box(i,0,-2.74,28.96,.64,1.04,face);
    box(i,0,-3.09,28.5,.16,1.18,brace);
    for (const s of [-1,1]) {
      box(i,s*5.46,-3.19,4.31,.14,.79,trim);
      box(i,s*5.46,-3.28,3.76,.08,.47,0xffefba);
      const x=14.37*s;
      box(i,x,-1.35,.56,2.59,.67,dark);
      box(i,x,-.26,.75,.41,1.22,trim);
      box(i,x,-2.42,.77,.39,1.24,trim);
      if (j<n) {
        const mid=sample(j+.5);
        if (!river && !dutch && !kyoto) {
          for (const y of [-.61,-2.12]) tie(point(i,x,y),point(next,x,-2.73-y),.29,brace);
          tie(point(i,-s*8.4,-2.66),point(next,s*8.4,-2.66),.35,face);
        } else {
          const peak=point(mid,x,river ? -.64 : -2.08);
          for (const end of [i,next]) tie(point(end,x,river ? -2.12 : -.61),peak,.28,brace);
        }
        tie(point(i,s*9.1,-2.61),point(next,s*9.1,-2.61),.47,stone);
      }
      if (kyoto && j%2) {
        // Lacquered timber brackets and suspended festival lanterns.
        box(i,x,-3.01,.91,.34,1.81,dark);
        place(new THREE.CylinderGeometry(.57,.58,1.29,8),0xff6c33,i,x,-3.83);
        place(new THREE.CylinderGeometry(.59,.59,.28,8),0xffd271,i,x,-3.89);
        box(i,x,-4.56,.78,.23,.78,dark);
      } else if ((dutch || river) && j%2) {
        const hub=new THREE.CylinderGeometry(.52,.52,.21,8).rotateZ(Math.PI/2);
        place(hub,trim,i,14.68*s,-1.36);
        if (dutch) {
          for (const d of [-1,1]) place(new THREE.BoxGeometry(.19,1.72,.22)
            .rotateX(d*.78),brace,i,14.83*s,-1.36);
        } else place(new THREE.OctahedronGeometry(.4),face,i,14.8*s,-1.36);
      } else {
        place(new THREE.BoxGeometry(.26,.8,.8).rotateX(Math.PI/4),trim,i,14.65*s,-1.33);
      }
      if (j%3!==1) continue;
      const col=s*9.1, p=point(i,col,-3.1);
      const ground=heightAt(p.x,p.z);
      if (p.y-ground<2 || !safeFoot(L,i,p.x,p.z)) continue;
      // Sink the plinth below the downhill corner, not just its midpoint.
      let base=ground-1.6;
      for (const x of [-2.3,2.3]) for (const z of [-2.12,2.12]) {
        base=Math.min(base,heightAt(p.x+rx[i]*x+rz[i]*z,p.z+rz[i]*x-rx[i]*z)-.65);
      }
      const h=p.y-base, foot=ground-base+1.23;
      box(i,col,-3.55,5.28,1.03,3.34,dark);
      box(i,col,-4.04,4.48,.47,3.02,trim);
      place(new THREE.CylinderGeometry(1.51,1.98,h,river ? 10 : 6),kyoto ? face : stone,i,col,-3.1-h*.5);
      box(i,col,-3.1-h+foot*.5,4.62,foot,4.24,kyoto ? dark : face);
      box(i,col,-3.1-h+foot,4.93,.37,4.49,trim);
      for (const d of [-1,1]) tie(point(i,col,-Math.min(8.2,h+2)),
        point(i,col+d*3.52,-3.17),.79,brace);
    }
  }
}

// The two Outback spans cross the lower track at different stations and
// heights. Close each deck on its own frame, leaving daylight between them.
function canyonSpans(part,L,heightAt) {
  const {map,N,fork,branches,py,ds}=L;
  const a=Math.round(fork[0]*N), b=Math.round(fork[1]*N);
  const [dark,face,brace,trim,stone]=finishes[map];
  const spacing=Math.round(13/ds);
  for (const side of [-1,1]) {
    const path=branches[side] ?? L;
    const strips=[face,trim,dark,trim,face].map(color=>({color,vertices:[],indices:[]}));
    for (let i=a;i<=b;i++) {
      const t=THREE.MathUtils.clamp(i/N,fork[0],fork[1]);
      const [lo,hi]=forkLimits(map,t,7*side,1);
      const top=py[i]+deckLift(map,t,7*side,py[i]);
      const {px,pz,rx,rz,head}=path;
      const section=[[lo-.24,1.48],[lo-.24,2.29],[lo,2.53],[hi,2.53],[hi+.24,2.29],[hi+.24,1.48]];
      for (let j=0;j<section.length-1;j++) {
        const {vertices,indices}=strips[j];
        const k=vertices.length/3;
        for (const [x,y] of [section[j],section[j+1]]) {
          vertices.push(px[i]+rx[i]*x,top-y,pz[i]+rz[i]*x);
        }
        if (i>a) indices.push(k-2,k-1,k,k-1,k+1,k);
      }
      if ((i-a)%spacing) continue;
      const mid=(lo+hi)/2, x=px[i]+rx[i]*mid, z=pz[i]+rz[i]*mid;
      const box=(w,h,d,y,c)=>part(new THREE.BoxGeometry(w,h,d).rotateY(head[i]).translate(x,y,z),c);
      box(hi-lo+.8,.52,.9,top-2.7,brace);
      if ((i-a)%(3*spacing)!==spacing || !safeFoot(L,i,x,z)) continue;
      const base=heightAt(x,z)-1.8, h=top-3.1-base;
      if (h<4) continue;
      box(8,1,2,top-3.44,dark);
      box(7.2,.42,2.2,top-4,trim);
      part(new THREE.CylinderGeometry(1.55,2.3,h,7).translate(x,base+h/2,z),stone);
    }
    for (const {vertices,indices,color} of strips) {
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      part(geo,color);
    }
  }
}

export function addOverpasses(root,keep,L,heightAt) {
  const material=keep(new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
  function add(build) {
    const geo=keep(paintedMesh(build));
    const mesh=new THREE.Mesh(geo,material);
    mesh.name='crossing-viaduct';
    mesh.castShadow=mesh.receiveShadow=true;
    root.add(mesh);
  }
  for (const [a,b] of L.viaduct.spans) add(part=>spanArt(part,L,heightAt,a,b));
  if (L.map==='outback-rush' && L.fork) add(part=>canyonSpans(part,L,heightAt));
}
