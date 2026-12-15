import * as THREE from 'three';
import { paintedMesh } from './adventure-features.js';

const rivers = {
  'dutch-windmills': [0x147eae,0x72eeeb],
  'paris-glow': [0x344778,0xbf8fc3],
};

// Align each transverse valley to the actual launch and landing edges. Keep
// the terrain underneath neighbouring turns, even where the valleys overlap.
export function ravines(L) {
  const {px,py,pz,N,ds,map}=L;
  const {smoothstep}=THREE.MathUtils;
  return (L.leaps ?? []).map(([a,b])=>{
    const first=Math.round(a*N), last=Math.round(b*N);
    const x=(px[first]+px[last])/2, z=(pz[first]+pz[last])/2;
    const dx=px[last]-px[first], dz=pz[last]-pz[first];
    const length=Math.hypot(dx,dz), half=length/2, yaw=Math.atan2(dx,dz);
    const fx=dx/length, fz=dz/length;
    const water=rivers[map], canyon=map==='outback-rush';
    const river=map==='guilin-river', short=length<60;
    const canal=map==='venice-tide';
    // Guilin already has one continuous river under both tiers. Keep the
    // little cuts shallow, with enough rock between successive landings.
    const depth=short ? (water ? 8 : 15) : water ? 11 : canyon ? 29 : 24;
    const level=river || canal ? -1.2 : Math.min(py[first],py[last])-depth;
    const extent=short ? 61 : water ? 254 : river ? 44 : 88;
    const across=(u,v)=>(u-x)*fz-(v-z)*fx;
    // Beyond the masonry quays the river narrows and winds away into the
    // fields. Reuse this boundary when excluding large buildings and trees.
    function bank(u,v,side) {
      if (short) {
        // Follow each end's actual heading. On a bend the outer mouth is
        // wider, and rectangular cuts leave triangles under the launch lip.
        const along=i=>(u-px[i])*L.rz[i]-(v-pz[i])*L.rx[i];
        const edge=Math.max(-along(first),along(last));
        return THREE.MathUtils.lerp(edge,Math.abs((u-x)*fx+(v-z)*fz)-half,smoothstep(Math.abs(side),19,40));
      }
      const bend=water ? half*smoothstep(Math.abs(side),33,118) : 0;
      const s=(u-x)*fx+(v-z)*fz;
      return Math.abs(s-.39*bend*Math.sin(.042*side))+.52*bend-half;
    }
    return {
      x,z,yaw,level,half,first,last,water,extent,short,river,
      clear(u,v,r) {
        const side=across(u,v);
        return Math.abs(side)>extent+r || bank(u,v,side)>15+r*1.35;
      },
      carve(u,v,y,i,distance,ripple) {
        const side=across(u,v);
        if (Math.abs(side)>extent) return y;
        const edge=bank(u,v,side);
        if (edge>15) return y;
        const other=i>=0 && Math.max(first-i,i-last)*ds>20;
        const room=other ? smoothstep(distance,23,46) : 1;
        const slope=(1-smoothstep(edge,-1,short ? 9 : 14))*(1-smoothstep(Math.abs(side)+3*ripple,extent-37,extent-4));
        const floor=level+(water ? -7 : canyon ? 3*ripple : 0);
        return y+Math.min(0,floor-y)*room*slope;
      },
    };
  });
}

// One batch for all short jumps, including the little Paris canal surfaces.
// Full-sized rivers still have a separate animated water material.
export function addBanks(root,keep,L,gaps) {
  if (!gaps.length) return;
  const geo=paintedMesh(part=>{
    for (const gap of gaps) {
      if (gap.river) riverPiers(part,L,gap);
      else if (L.map==='alpine-rail' || L.map==='venice-tide') highJump(part,L,gap);
      else if (L.map==='iceland-lights') glacier(part,L,gap);
      else if (L.map==='kenya-safari') rift(part,L,gap);
      else if (L.map==='marrakesh-market') bazaar(part,L,gap);
      else if (gap.short) shortCrossing(part,L,gap);
      else mainCrossing(part,L,gap);
    }
  });
  const mesh=new THREE.Mesh(keep(geo),keep(new THREE.MeshLambertMaterial({vertexColors:true})));
  mesh.name='jump-valley';
  mesh.receiveShadow=true;
  root.add(mesh);
}

function localParts(part,x,y,z,heading) {
  const place=(geo,u,v,w,color)=>part(geo.translate(u,v,w).rotateY(heading).translate(x,y,z),color);
  const box=(u,v,w,a,b,c,color)=>place(new THREE.BoxGeometry(a,b,c),u,v,w,color);
  return {place,box};
}

function riverPiers(part,L,gap) {
  // The finish straight crosses underneath the flight. Put the jade
  // columns only at the banks and float the bamboo punts near those piers.
  const teal=0x136871, stone=0xc5d8cc, trim=0xffc965;
  for (const i of [gap.first,gap.last]) {
    const sign=i===gap.first ? 1 : -1;
    const {box,place}=localParts(part,L.px[i],gap.level,L.pz[i],L.head[i]);
    const h=L.py[i]-gap.level;
    box(0,h-2.94,-2*sign,29,1.1,5,teal);
    box(0,h-3.6,-2*sign,29.6,.34,5.1,trim);
    for (const s of [-1,1]) {
      const x=10*s;
      box(x,h-4.32,-2*sign,6,1.3,5,teal);
      if(h>6) {
        place(new THREE.CylinderGeometry(1.6,2.1,h-2,10),x,(h-6)/2,-2*sign,stone);
        for (const y of [.2,h-5]) box(x,y,-2*sign,4.9,1,4.9,teal);
      }
      box(x,1,-2*sign,5,.3,5,trim);
    }
    const x=sign*14, z=sign*10;
    for (let j=-2;j<=2;j++) {
      place(new THREE.CylinderGeometry(.41,.46,12.6-.42*Math.abs(j),6).rotateZ(Math.PI/2),x,.22,z+j*.8,0xd2954c);
    }
    for (const dx of [-2.5,2.5]) for (const dz of [-1.5,1.5]) box(x+dx,1.87,z+dz,.22,2.6,.22,0x73332c);
    for (const side of [-1,1]) {
      place(new THREE.BoxGeometry(7.6,.32,2.6).rotateX(side*.31),x,3.25,z+side*1.13,0x225966);
      place(new THREE.SphereGeometry(.49,7,5).scale(1,1.24,1),x+3.3*side,2.65,z+sign*1.75,0xff5129);
    }
  }
}

// Both takeoff decks cross directly above a lower turn. End the truss at
// the lip and carry the load on the viaduct behind it. Only the landing on
// the opposite bank has room for piers reaching down into the valley.
function highJump(part,L,{first,last,level}) {
  const alpine=L.map==='alpine-rail';
  const dark=alpine ? 0x253144 : 0x543434, face=alpine ? 0xab353b : 0xc47754;
  const light=alpine ? 0xf4faff : 0xffe5ad, stone=alpine ? 0x81869a : 0xe0b797;
  for (const i of [first,last]) {
    // The beacon assembly already covers the upper 2.4 m. Keep the
    // horizontal beam below the entire incline, including its back edge.
    const underside=L.py[i]-2.14;
    const {box,place}=localParts(part,L.px[i],underside,L.pz[i],L.head[i]);
    const sign=i===first ? -1 : 1;
    box(0,-1.55,sign*1.9,29,2.6,3.86,face);
    box(0,-.44,sign*1.9,29.2,.46,4,light);
    box(0,-3,sign*1.9,29.2,.54,4,dark);
    for (let j=-4;j<=4;j++) {
      box(j*3.1,-1.72,0,2.72,1.66,.2,dark);
      if (alpine) {
        place(new THREE.BoxGeometry(.36,3.16,.32).rotateZ(j%2 ? 1 : -1),j*3.1,-1.72,0,light);
      } else {
        const arch=new THREE.TorusGeometry(1.15,.19,4,8,Math.PI);
        place(arch,j*3.1,-2.38,0,light);
      }
    }
    if (i===first) continue;
    for (const s of [-1,1]) {
      const x=s*9.4, h=underside-level;
      box(x,-3.75,2.5,6.1,1.05,5.4,dark);
      place(new THREE.CylinderGeometry(1.6,2.38,h,8),x,-h/2-4,2.5,stone);
      for (const y of [-5.2,-h+1]) box(x,y,2.5,5.6,1,5.5,face);
    }
  }
}

function shortCrossing(part,L,gap) {
  const {first,last,level,half,water}=gap;
  const rio=L.map==='rio-carnival';
  const colors=[0xfd8b34,0x25c6be,0xfa587f,0xfcca42];
  const dark=0x41345c, ivory=0xffe5ae;
  for (const i of [first,last]) {
    const sign=i===first ? -1 : 1, h=L.py[i]-level;
    const {box}=localParts(part,L.px[i],level,L.pz[i],L.head[i]);
    const color=water ? 0x9d767c : rio ? colors[(first+(sign+1))%4] : 0xbd4823;
    box(0,h*.5-3,3*sign,34,h+1,6,color);
    box(0,h-2.97,3*sign,35,.78,7.4,water||rio ? ivory : 0xffb24b);
    if (water) {
      for (let j=-3;j<=3;j++) box(j*5,h*.5-2,0,1,h-1,1.5,dark);
    } else if (rio) {
      // Continue the shopfronts down to the cross street. A bare plinth
      // fills the whole chase camera on the shortest rooftop jumps.
      box(0,h-7.78,0,34.2,.45,.62,colors[(first+sign+4)%4]);
      for (let j=-4;j<=4;j++) {
        box(j*3.65,h-5.6,0,2.23,2.55,.18,dark);
        box(j*3.65,h-6.9,0,2.65,.23,.73,ivory);
        box(j*3.65,h-11,0,2.72,3.55,.18,dark);
        box(j*3.65,h-9,-sign*.42,3.32,.52,1.5,j%2 ? ivory : colors[(first+sign+6)%4]);
      }
    } else {
      for (let j=0;j<3;j++) box(0,h-5-3*j,.8*sign,35,1.2,2.3,j%2 ? 0xe66732 : 0xfca548);
    }
  }
  const {box,place}=localParts(part,gap.x,level,gap.z,gap.yaw);
  if (water) {
    box(0,-.4,0,2*gap.extent,.8,half*2+14,water[0]);
    for (let j=0;j<36;j++) {
      box((j*13)%69-34,.04,Math.sin(j*4.1)*half*.78,1.2+(j%5),.05,.34,j%4 ? water[1] : 0xf9d9c4);
    }
    for (const s of [-1,1]) {
      const x=14*s;
      place(new THREE.SphereGeometry(1,10,5).scale(4,1.12,1.71),x,.35,0,dark);
      box(x,1.37,0,6,.22,2.8,ivory);
      box(x,1.91,0,3,1.02,2.2,s>0 ? 0xef4260 : 0x48b4c8);
    }
  } else if (rio) {
    box(0,-.2,0,108,.95,half*2+5,0x46436c);
    for (let j=-7;j<=7;j++) box(j*5,.33,0,3,.11,.32,ivory);
    for (const side of [-1,1]) {
      const x=side*(6+first%11), z=3.3*side;
      box(x,.97,z,6.3,1.3,2.5,colors[(first+side+4)%4]);
      box(x,2.1,z,4.4,1.07,2.28,dark);
      box(x,2.73,z,3.89,.23,2.3,ivory);
    }
  } else {
    for (const s of [-1,1]) {
      place(new THREE.CylinderGeometry(3,6,12,7),21*s,3,0,0xcc512a);
      place(new THREE.CylinderGeometry(3.3,3.4,.84,7),21*s,8.85,0,0xffaf47);
    }
  }
}

function mainCrossing(part,L,gap) {
  const {first,last,level,water,half,yaw}=gap;
  const canyon=L.map==='outback-rush', paris=L.map==='paris-glow';
  const lit=0xffe7ac, dark=0x35416a;
  for (const i of [first,last]) {
    const sign=i===first ? -1 : 1, h=L.py[i]-level;
    function wall(x,y,z,w,height,d,c) {
      const g=new THREE.BoxGeometry(w,height,d).translate(x,y,z*sign).rotateY(L.head[i]);
      part(g.translate(L.px[i],L.py[i],L.pz[i]),c);
    }
    // Set the stonework behind the deck fascia, leaving the racing surface clear.
    const stone=canyon ? 0xad4030 : paris ? 0xa2787f : 0xb77044;
    const rim=canyon ? 0xffb654 : 0xffdfa1;
    wall(0,-h/2-3,4,37,h+1,9,stone);
    wall(0,-2.88,3.5,38,1.1,9,rim);
    for (const s of [-13,-5,5,13]) {
      wall(s,-h/2-3,.36,1.6,h,3,canyon ? 0xd95932 : dark);
      wall(s,-3.73,.24,2.2,1.1,3.5,rim);
    }
    if (water) {
      // Quays continue the retaining walls out along both shorelines.
      for (const side of [-1,1]) {
        const x=side*35;
        wall(x,-h/2-4.9,2,34,h+3,7,stone);
        wall(x,-3.73,2,35,.84,8,rim);
        for (let j=-2;j<=2;j++) {
          wall(x+j*6,-h/2-4,-1,1,h+3,2.2,dark);
          wall(x+j*6,-2.9,-1,1.08,.68,2.3,lit);
        }
      }
    } else if (canyon) {
      for (let j=0;j<4;j++) {
        wall(0,-6-j*6,1.2,40,1.3,4.6,j%2 ? 0xe75d35 : 0xff9c4e);
      }
    }
  }
  // +Z flies from bank to bank. +X follows the river or valley floor.
  const {box,place}=localParts(part,gap.x,level,gap.z,yaw);
  if (water) {
    for (const s of [-1,1]) {
      // Two low boats offset to either side of the flight line.
      const x=s*16, z=s*half*.38;
      const hull=new THREE.SphereGeometry(1,12,6).scale(paris?14:9,1.7,3.3);
      place(hull,x,.22,z,dark);
      box(x,1.48,z,paris?21:13,.65,5.2,lit);
      if (paris) {
        box(x,2.8,z,19,2.5,4.7,0xffc46a);
        box(x,4.25,z,21,.66,5.4,0xffffff);
        for (let j=-4;j<=4;j++) box(x+2*j,2.88,z,.2,2.52,4.8,dark);
      } else {
        box(x,5,z,.22,8,.22,lit);
        const sail=new THREE.ConeGeometry(3.9,6.7,3).scale(1,1,.28);
        place(sail,x,5.4,z,s===1?0xff6645:0xffdd43);
      }
      for (const side of [-1,1]) for (let j=0;j<3;j++) {
        box(x-s*(7+5*j),.08,z+side*(3.3+j),3,.05,.39,0xddfff5);
      }
    }
  } else if (canyon) {
    // Layered sandstone outcrops on the lip of the plateau.
    for (const side of [-1,1]) for (const end of [-1,1]) {
      const height=L.py[end>0 ? last : first]-level-3;
      const x=side*28, z=end*(half+2);
      const ledge=(a,b,y,d,c)=>place(new THREE.CylinderGeometry(a,b,d,9),x,y,z,c);
      ledge(9,14,height/2-3,height+6,0xc04a2f);
      ledge(10,11,height-4,1.6,0xffbc5a);
      ledge(9,9,height,1.8,0xff923a);
    }
    for (const side of [-1,1]) for (let j=0;j<5;j++) {
      const x=side*(32+12*Math.sin(j*4)), z=(j-2)*half*.33;
      const h=11+7*Math.cos(j*2+side), r=7+2*Math.sin(j+side);
      const layer=(a,b,y,d,tint)=>place(new THREE.CylinderGeometry(a,b,d,8),x,y,z,tint);
      layer(r,r+4,h/2-4,h+8,0xb13930);
      layer(r+.3,r+.7,h,1.5,0xffb45c);
      layer(r-2,r-1,h+2.5,4,0xe5582c);
      layer(r-1.8,r-1.9,h+4.7,.7,0xff9e45);
    }
  } else {
    // A perpendicular boulevard below Rio's roofline.
    box(0,-.24,0,124,1,16,0x444069);
    for (let x=-51;x<=51;x+=6) box(x,.32,0,3,.06,.32,lit);
    const colors=[0xff7c33,0x39bacd,0xfa5479,0xfcbd38];
    for (const side of [-1,1]) {
      box(0,.3,side*7.6,114,.04,.26,lit);
      for (let j=-3;j<=3;j++) {
        const h=10+4*Math.sin(j*4+side), x=j*13, z=side*20;
        box(x,h/2-1,z,12,h+2,15,colors[(j+4+side)%4]);
        box(x,h,z,12.6,.68,16,lit);
        box(x+2,h+1,z-2,4,2,3,0xf4b24b);
        for (const off of [-3,0,3]) box(x+off,h-3,z-side*7.5,1.7,2,.13,dark);
      }
    }
  }
}

// Follow each road lip rather than the chord across a curved jump. The
// side columns are always beyond the guardrail and the apron stops below it.
function ledges(part,L,gap,face,trim,decorate) {
  for (const i of [gap.first,gap.last]) {
    const sign=i===gap.first ? -1 : 1, h=L.py[i]-gap.level;
    const parts=localParts(part,L.px[i],gap.level,L.pz[i],L.head[i]);
    parts.box(0,h/2-3,4*sign,35,h+1,8,face);
    parts.box(0,h-2.85,3.7*sign,36,.93,8.6,trim);
    decorate(parts,h,sign);
  }
}

function glacier(part,L,gap) {
  const ice=0x43c6ec, snow=0xe0fbff, blue=0x355aab;
  ledges(part,L,gap,blue,snow,({place},h,sign)=>{
    for (let j=-4;j<=4;j++) {
      const top=h-3.5+Math.abs(j)*.29;
      place(new THREE.CylinderGeometry(2.3,3,top+5,6),j*4,top/2-2.5,.9*sign,j%2?ice:0x409ddd);
      place(new THREE.ConeGeometry(2.25,3+j%3,6).rotateZ(Math.PI),j*4,top-1.4,-.8*sign,snow);
    }
  });
  // Blue ice at the foot of the crevasse, with a line of crystals running
  // down each side. Use actual station heights on the descending jump.
  const {box}=localParts(part,gap.x,gap.level,gap.z,gap.yaw);
  box(0,-.21,0,88,.78,gap.half*2+5,0x247cc6);
  // A tilted hexagonal prism with an off-centre point and sharp facets.
  function shard(place,x,z,h,r,lean,tint) {
    const sides=new THREE.CylinderGeometry(r*.84,r,h,6,1,true);
    const crown=new THREE.ConeGeometry(r*.84,r*1.8,6,1,true);
    const vertices=crown.attributes.position;
    for (let i=0;i<vertices.count;i++) if (vertices.getY(i)>0) vertices.setX(i,-r*.48);
    for (const [shape,y,color] of [[sides,h/2,tint],[crown,h+r*.9,snow]]) {
      const geometry=shape.toNonIndexed();
      shape.dispose();
      geometry.translate(0,y,0).rotateZ(lean).computeVertexNormals();
      place(geometry,x,-2,z,color);
    }
  }
  // Leave the landing clear where the viaduct crosses the second chasm.
  for (let j=1;j<(gap.first>L.N/2 ? 9 : 10);j++) {
    const i=Math.round(gap.first+(gap.last-gap.first)*j/10);
    const {place,box}=localParts(part,L.px[i],gap.level,L.pz[i],L.head[i]);
    for (const s of [-1,1]) {
      const x=s*(32+5*Math.cos(j*3+s)), h=(L.py[i]-gap.level)*(.91+.35*Math.sin(j*2+s));
      place(new THREE.CylinderGeometry(9,12,2,7),x,.1,0,snow);
      const room=Math.abs(x)-19;
      shard(place,x,0,h,5,s*Math.min(.13,room/h),j%2 ? 0x3987dd : 0x485cbd);
      shard(place,x+s*4,0,h*.78,4,-s*.36,ice);
      shard(place,x,-5,h*.57,3.5,s*Math.min(.34,room/(h*.57)),0x7cdbff);
      for (let k=0;k<3;k++) box(x*.34,.21,j+k*1.37,6-k*2,.045,.53,k===0?0x61d2fe:blue);
    }
  }
}

function rift(part,L,gap) {
  const rock=0x984934, sand=0xffc353;
  ledges(part,L,gap,rock,sand,({place,box},h,sign)=>{
    for (const s of [-1,1]) {
      const x=s*23;
      place(new THREE.CylinderGeometry(8,13,h+3,7),x,h/2-4,4*sign,0xc16437);
      place(new THREE.CylinderGeometry(8.5,8.9,2,7),x,h-2,4*sign,sand);
    }
    for (let j=0;j<3;j++) box(0,h-6-j*5,0,34,1,1.1,j%2 ? 0xcb6934 : 0xed9948);
  });
  // Flat-topped acacias silhouette the two low mesas between jumps.
  for (let j=1;j<=5;j++) {
    const i=Math.round(gap.first+(gap.last-gap.first)*j/6);
    const {place}=localParts(part,L.px[i],gap.level,L.pz[i],L.head[i]);
    for (const s of [-1,1]) {
      const x=s*(37+9*Math.cos(j*3+s)), h=12+6*Math.sin(j*2+s);
      place(new THREE.CylinderGeometry(9,17,h+6,7),x,h/2-3,0,rock);
      place(new THREE.CylinderGeometry(9,9.6,1.4,7),x,h,0,sand);
      if ((j+s+1)%3) continue;
      place(new THREE.CylinderGeometry(.55,1,10,6),x,h+5,0,0x6e3238);
      for (const d of [-1,1]) {
        place(new THREE.CylinderGeometry(4.5,3.9,2.4,7),x+d*2.8,h+10+d,0,d>0?0x61953d:0x337346);
      }
    }
  }
}

function bazaar(part,L,gap) {
  const cream=0xffe2a9, clay=0xd57a53, tile=0x128e9b, dark=0x4c3353;
  ledges(part,L,gap,clay,cream,({box,place},h,sign)=>{
    box(0,h-3.77,0,35,.88,.45,tile);
    for (let j=-3;j<=3;j++) {
      const x=j*4.8;
      box(x,h-8,0,3.1,5,.32,dark);
      place(new THREE.CylinderGeometry(1.55,1.55,.37,10).rotateX(Math.PI/2),x,h-5.55,0,dark);
      box(x,h-9.83,-sign*.45,3.7,.58,1.2,cream);
    }
    for (const s of [-1,1]) {
      const x=s*20;
      box(x,h/2,sign*6,5.5,h+4,6,clay);
      box(x,h+2,sign*6,6.2,.83,6.7,cream);
      place(new THREE.SphereGeometry(2.66,10,5,0,2*Math.PI,0,Math.PI/2),x,h+2.38,sign*6,tile);
      place(new THREE.ConeGeometry(.39,1.7,5),x,h+5.64,sign*6,0xffc951);
    }
  });
  const {box}=localParts(part,gap.x,gap.level,gap.z,gap.yaw);
  box(0,-.36,0,99,1,2*gap.half,0xd89962);
  for (const s of [-1,1]) for (let j=-4;j<=4;j++) {
    const x=j*9,z=(gap.half-7)*s;
    box(x,2,z,8.3,5,6,0xac513c);
    box(x,4.7,z,9,.57,8,(j+gap.first)%2 ? tile : 0xcf374c);
    box(x,4.65,z-4*s,9,.7,.23,cream);
  }
}
