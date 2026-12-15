// Both roads retain a shared lap coordinate. At a given t the same signed
// lateral value is now measured in the moving frame of the chosen road.
import { FORKS, EXTRA_FORKS, QUAY } from './race-rules.js';

// Each lobe has zero offset and zero slope at both junctions. Leave the
// quayside open so drivers can switch roads at the second decision.
const excursions = {
  'kenya-safari': [null,[0,1,76,.7,.5]],
  'marrakesh-market': [[0,1,155,-.17,1],[0,1,166,.35,-1]],
  'sky-harbor': [[.22,1,92,.67,.75],null],
  'guilin-river': [[0,1,36,0,-1],[0,1,18,0,1]],
  'outback-rush': [null,[0,1,48]],
  'coral-reef': [null,[0,1,38,-1,0]],
  'rio-carnival': [null,[0,1,19]],
  'venice-tide': [[0,QUAY[0],13],[QUAY[1],1,24]],
  'giza-sands': [null,[0,1,39,-1,0]],
  'alpine-rail': [[0,.4,16,-.82,.43],[.4,1,13,0,-1]],
};

const secondaryExcursions = {
  'giza-sands': [null,[0,1,74,1,0]],
  'guilin-river': [null,[0,1,21]],
  'outback-rush': [[0,1,24],null],
  'rio-carnival': [null,[0,1,20]],
};

export function buildBranchPaths(map,curve,n,secondary=false) {
  if (!excursions[map]) return null;
  const [start,end,mid] = (secondary ? EXTRA_FORKS : FORKS)[map];
  function build(side,config) {
    if (!config) return null;
    const [from,to,width,dx,dz] = config;
    const index = u => Math.round((start+(end-start)*u)*n);
    const a=index(from), b=index(to), center=(mid+side*13.2)/2;
    const array = () => new Float64Array(n);
    const px=array(), pz=array(), rx=array(), rz=array(), head=array();
    const x=array(), z=array();
    const point=curve.getPointAt(0), tangent=point.clone();
    for (let i=0;i<n;i++) {
      curve.getPointAt(i/n,point);
      curve.getTangentAt(i/n,tangent);
      const len=Math.hypot(tangent.x,tangent.z);
      px[i]=point.x; pz[i]=point.z;
      rx[i]=-tangent.z/len; rz[i]=tangent.x/len;
      head[i]=Math.atan2(tangent.x,tangent.z);
      if (i<a || i>b) continue;
      const u=(i-a)/(b-a);
      const drift=width*Math.sin(Math.PI*u)**2;
      const offset=center+side*drift;
      x[i]=px[i]+(dx==null?rx[i]*offset:rx[i]*center+dx*drift);
      z[i]=pz[i]+(dz==null?rz[i]*offset:rz[i]*center+dz*drift);
    }
    // Sample the shifted road by its own distance. The inner lane of a
    // tight bend must not squeeze a whole steering sample into a few cm.
    if (width && (dx != null || map==='outback-rush' || map==='rio-carnival')) {
      const distance=[0];
      for(let j=a+1;j<=b;j++) distance.push(distance[j-a-1]+Math.hypot(x[j]-x[j-1],z[j]-z[j-1]));
      const xx=x.slice(a,b+1), zz=z.slice(a,b+1);
      for(let i=a+1,j=0;i<b;i++){
        const s=distance[b-a]*(i-a)/(b-a);
        while(distance[j+1]<s) j++;
        const f=(s-distance[j])/(distance[j+1]-distance[j]);
        x[i]=xx[j]+(xx[j+1]-xx[j])*f;
        z[i]=zz[j]+(zz[j+1]-zz[j])*f;
      }
    }
    // Reorient the full cross section, including the inner wall. Offsetting
    // the original section alone would squeeze the road on steep diagonals.
    for (let i=a+1;i<b;i++) {
      const dx=x[i+1]-x[i-1], dz=z[i+1]-z[i-1];
      const len=Math.hypot(dx,dz);
      rx[i]=-dz/len; rz[i]=dx/len;
      head[i]=Math.atan2(dx,dz);
      px[i]=x[i]-rx[i]*center;
      pz[i]=z[i]-rz[i]*center;
    }
    return {lo:a/n, hi:b/n, center, px,pz,rx,rz,head};
  }
  const [left,right]=(secondary ? secondaryExcursions : excursions)[map];
  const extra = !secondary && EXTRA_FORKS[map] ? buildBranchPaths(map,curve,n,true) : null;
  return {start,end,mid,extra,[-1]:build(-1,left),[1]:build(1,right)};
}

// Find the two cross sections enclosing a point. The nearest main-road
// sample is a good first estimate because the lobes leave along its normal.
// Rotate into the chosen road's local basis before reporting wall distance.
export function projectBranch(path, x, z, i, py, out) {
  const {px,pz,rx,rz,lo,hi}=path, n=px.length;
  const first=Math.round(lo*n), last=Math.round(hi*n);
  const along = j => (x-px[j])*rz[j]-(z-pz[j])*rx[j];
  let a=i, b=i, da=along(i), db=da;
  while (da<0 && a>first) { b=a; db=da; da=along(--a); }
  while (db>=0 && b<last) { a=b; da=db; db=along(++b); }
  if (a===b) return;
  const f=da/(da-db);
  const dx=rx[a]+(rx[b]-rx[a])*f, dz=rz[a]+(rz[b]-rz[a])*f;
  const norm=Math.hypot(dx,dz);
  out.a=a; out.b=b; out.f=f; out.s=a+f;
  out.cx=px[a]+(px[b]-px[a])*f;
  out.cz=pz[a]+(pz[b]-pz[a])*f;
  out.rx=dx/norm; out.rz=dz/norm;
  out.lat=(x-out.cx)*out.rx+(z-out.cz)*out.rz;
  out.y=py[a]+(py[b]-py[a])*f;
  out.step=((px[b]-px[a])*out.rz-(pz[b]-pz[a])*out.rx)
    +out.lat*((rx[b]-rx[a])*out.rz-(rz[b]-rz[a])*out.rx);
}
