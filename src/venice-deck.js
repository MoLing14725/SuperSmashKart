import * as THREE from 'three';

const ivory = 0xffefcb, travertine = 0xe5b585, brick = 0xbc483d, coral = 0xfa7051;
const marine = 0x18476a, teal = 0x0d9c98, gold = 0xffb323, cherry = 0xe43446;
const { PI, cos, sin } = Math;

function paving() {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 512;
  const c = tile.getContext('2d');
  c.fillStyle = '#794e45';
  c.fillRect(0,0,512,512);
  const shades = ['#bf836b','#b87b64','#b77c68','#b7795f','#b97d62'];
  for (let i=0;i<16;i++) for (let j=-1;j<8;j++) {
    const x = 64*j + 32*(i%2), y = 32*i;
    c.fillStyle = shades[(i*3+j*7+i*j+30)%shades.length];
    c.fillRect(x+1,y+1,63,31);
    c.fillStyle = '#ffdfae57';
    c.fillRect(x+2,y+1,61,1);
  }
  const shade = c.createLinearGradient(0,0,512,0);
  for (const [x,col] of [[0,'#41254b88'],[.19,'#422a4417'],[.5,'#ffd59718'],[.81,'#422a4417'],[1,'#41254b88']]) {
    shade.addColorStop(x,col);
  }
  c.fillStyle = shade;
  c.fillRect(0,0,512,512);
  for (const side of [1,-1]) {
    c.save();
    if (side<0) { c.translate(512,0); c.scale(-1,1); }
    c.fillStyle='#155967'; c.fillRect(0,0,33,512);
    c.fillStyle='#ffdf9f'; c.fillRect(30,0,5,512); c.fillRect(40,0,2,512);
    for (let i=0;i<8;i++) {
      c.save(); c.translate(16,32+i*64); c.rotate(PI/4);
      c.fillStyle='#ffe7cc'; c.fillRect(-9,-9,18,18);
      c.fillStyle=i%2?'#2bbbb0':'#fa6455'; c.fillRect(-6,-6,12,12);
      c.restore();
    }
    c.restore();
  }
  const map = new THREE.CanvasTexture(tile);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  return new THREE.MeshLambertMaterial({map,side:THREE.DoubleSide});
}

// The UV follows the canal bends. Animate the light on the water without
// displacing the surface away from the floats or adding a reflection pass.
function canal(clock,fast=false) {
  const material = new THREE.MeshLambertMaterial({side:THREE.DoubleSide});
  if (fast) material.defines={OUTGOING_TIDE:1};
  material.onBeforeCompile = shader => {
    shader.uniforms.canalTime=clock;
    shader.vertexShader = 'varying vec2 channel;\n' + shader.vertexShader.replace(
      '#include <uv_vertex>', '#include <uv_vertex>\nchannel=uv;'
    );
    shader.fragmentShader = 'varying vec2 channel;\nuniform float canalTime;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `
        vec2 p = channel * 12.;
        float t = canalTime;
        float bank = min(channel.x,1. - channel.x);
        float nearField = 1. - smoothstep(30.,100.,length(vViewPosition));
        #ifdef OUTGOING_TIDE
          p.y = .56*p.y - 2.9*t;
        #endif
        float bend = sin(1.34*p.x + .47*p.y + t);
        float chop = sin(3.6*p.x - 1.79*p.y + .62*t);
        float swell = sin(p.y*2.6 - t*2.3 + bend + .41*chop);
        float ripples = cos(p.y*5.7 + 1.86*p.x + t*1.5 + 1.75*bend - .72*chop);
        float edge = bank + .016*swell + .01*ripples;
        vec3 lagoon = mix(vec3(.007,.27,.52),vec3(.036,.71,.65),
          .33 + .21*nearField*(swell + .49*ripples) + .35*(1. - smoothstep(.04,.31,bank)));
        float foam = (1. - smoothstep(.022,.036,edge))
          + (1. - smoothstep(.002,.007, abs(edge-.057))) * smoothstep(-.8,.55,ripples);
        float glint = smoothstep(1.66,1.94,ripples+swell+.18*chop);
        diffuseColor.rgb = mix(lagoon,vec3(.71,1.,.98),min(1.,nearField*(foam+.62*glint)));
      `);
  };
  return material;
}

function slab(outline, depth) {
  const shape = new THREE.Shape(outline.map(([x,y])=>new THREE.Vector2(x,y)));
  return new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false}).translate(0,0,-depth/2);
}

// Work in the local cross section of each branch. Faces at negative Z look
// back down the track towards a kart entering the arcade.
function station(at,put,u,side,offset=0) {
  const radius = at(u,side).width/2;
  const place=(g,color,x,y,z=0)=>put(g.translate(x,y,z),color,u,side,offset);
  const block=(color,x,y,z,w,h,d,angle=0)=>place(new THREE.BoxGeometry(w,h,d).rotateZ(angle),color,x,y,z);
  const disk=(color,x,y,z,r)=>place(new THREE.CylinderGeometry(r,r,.19,24).rotateX(PI/2),color,x,y,z);
  const post=(color,x,y,z,r,h)=>place(new THREE.CylinderGeometry(r,r,h,8),color,x,y,z);
  const ball=(color,x,y,z,r)=>place(new THREE.SphereGeometry(r,8,6),color,x,y,z);
  return {radius,place,block,disk,post,ball};
}

function routeSign(s,wet) {
  const {radius,block,post,ball,disk,place} = s;
  const dark = wet ? marine : 0x8a302e;
  for(const sign of [-1,1]) {
    const x=sign*(radius+.42);
    post(dark,x,5,0,.27,10.5);
    for(let j=0;j<8;j++) post(ivory,x,1.4+j*1.1,0,.28,.45);
    post(gold,x,9.86,0,.42,.34);
    ball(gold,x,10.6,0,.44);
    block(dark,sign*radius*.5,9.21,0,radius+.84,.53,.56,sign*.086);
    block(gold,sign*radius*.5,9.47,0,radius+.84,.13,.63,sign*.086);
  }
  disk(dark,0,9.74,-.42,2.15);
  disk(ivory,0,9.74,-.54,2.02);
  disk(wet?0x087fba:0xe34830,0,9.74,-.66,1.82);
  if (wet) {
    for(const y of [9.04,9.65,10.26]) {
      for(let j=0;j<4;j++) {
        block(ivory,(j-1.5)*.61,y,-.81,.78,.24,.12,j%2?.45:-.45);
      }
    }
  } else {
    place(new THREE.TorusGeometry(1.02,.26,6,14,PI),ivory,0,9.26,-.81);
    for(const i of [-1,1]) block(ivory,i*1.02,9.12,-.81,.54,.56,.24);
    block(ivory,0,10.51,-.81,2.56,.23,.2);
  }
}

function arch(s, color, covered) {
  const {radius,block,place,post,ball} = s;
  const r=radius+.4, depth=covered?7.4:3.2, face=-depth*.5;
  const curve=(i,h)=>[r*cos(i*PI/18),7.9+h+2.73*sin(i*PI/18)];
  const arc=Array.from({length:19},(_,i)=>curve(i,0));
  place(slab([...arc,[ -r,12 ],[ r,12 ]],depth),color,0,0);
  for(let i=0;i<18;i++) {
    const edge=[arc[i],arc[i+1],curve(i+1,.83),curve(i,.83)];
    place(slab(edge,.36),i%2?ivory:travertine,0,0,face-.06);
  }
  for(const sign of [-1,1]) {
    const x=sign*r;
    block(travertine,x,4,0,.68,8.4,depth);
    block(ivory,x,7.79,0,.99,.43,depth+.36);
    block(color,x,8.73,0,.72,1.44,depth+.04);
    block(ivory,x,1.08,0,.89,1.04,depth+.25);
    for(const z of [face+.34,-face-.34]) {
      post(ivory,x,4.59,z,.36,5.97);
      post(gold,x,7.35,z,.39,.24);
    }
    block(ivory,sign*(r-1.4),10.93,face-.16,.89,.89,.24,PI/4);
    block(teal,sign*(r-1.4),10.93,face-.32,.55,.55,.22,PI/4);
  }
  block(ivory,0,11.93,0,r*2+1.2,.45,depth+.78);
  block(gold,0,11.41,face-.3,.93,.93,.32,PI/4);
  block(brick,0,11.41,face-.51,.54,.54,.18,PI/4);
  for(let j=-6;j<=6;j++) post(ivory,j*r/6,12.74,face,.16,1.3);
  block(color,0,13.37,face,r*2+1,.28,.62);
  if (covered) {
    for (let j=-2;j<=2;j++) {
      const x=j*r*.46;
      block(ivory,x,14.35,face,.48,4.54,.58);
      block(gold,x,16.05,face,.74,.32,.77);
    }
    const w=r+.65;
    place(slab([[-w,16.3],[0,18.95],[w,16.3]],depth+1),ivory,0,0);
    const angle=Math.atan2(2.65,w);
    for(const d of [-1,1]) {
      block(brick,d*w*.5,17.8,0,Math.hypot(w,2.65)+.54,.47,depth+1.7,-d*angle);
    }
    ball(gold,0,19.36,0,.45);
  } else {
    for(const sign of [-1,1]) {
      post(marine,sign*r,13.94,face,.13,3.8);
      ball(gold,sign*r,16.05,face,.34);
      block(cherry,sign*r+1.11,15.01,face,2.2,1.21,.15);
      block(gold,sign*r+1.11,14.57,face-.09,2.2,.16,.08);
    }
  }
}

function bunting({radius,block,post,ball,place},tone) {
  const r=radius+.45;
  for(const sign of [-1,1]) {
    post(marine,r*sign,5.35,0,.16,11.1);
    ball(gold,r*sign,10.99,0,.28);
  }
  for(let i=-5;i<=5;i++) {
    const x=i*r/5.5, y=9.28+.05*i*i;
    block(marine,x,y,0,2*r/11+.08,.079,.09,Math.atan(.55*i/r));
    place(slab([[-.43,0],[.43,0],[0,-1.29]],.06),[tone,ivory,teal,gold][(i+5)%4],x,y,0);
  }
}

// A single span over the crossover. Keep the springing line 8.8 m above
// the common deck and both abutments beyond the outside guardrails.
function piazzaBridge({place,block,post,disk}) {
  const marble=0xfff7e6, shade=0xeed5b5, roof=0xe34e36;
  const span=15, face=-2.5;
  const curve=i=>[span*cos(i*PI/24),8.8+4.1*sin(i*PI/24)];
  const arc=Array.from({length:25},(_,i)=>curve(i));
  const top=[[ -17,12 ],[ -3.8,14.9 ],[ 3.8,14.9 ],[ 17,12 ]];
  place(slab([...arc,[-17,8.8],...top,[17,8.8]],5),ivory,0,0);
  for(let i=0;i<24;i++) {
    const [a,b]=[arc[i],arc[i+1]];
    place(slab([a,b,[b[0],b[1]+.94],[a[0],a[1]+.94]],.24),i%2?marble:shade,0,0,face-.06);
  }

  // Two stepped galleries rise to a lantern with an open arch and a tiled pediment.
  function arcade(x,y,r,slope) {
    const edge=Array.from({length:11},(_,i)=>{
      const dx=r*cos(i*PI/10);
      return [dx,slope*dx+r*.72*sin(i*PI/10)];
    });
    place(slab([...edge,[-r,r-slope*r],[r,r+slope*r]],.65),marble,x,y,face);
  }
  for(const s of [-1,1]) {
    const x=16*s, slope=-s*2.9/13.2, angle=Math.atan(slope);
    block(shade,x,3,0,2.2,12,5);
    block(marble,x,8.65,0,2.84,.62,5.85);
    block(travertine,x,.45,0,2.8,2.2,5.8);
    block(marble,x,1.65,0,2.84,.3,5.85);
    block(marble,s*10.4,13.45,0,13.7,.44,5.8,angle);
    block(brick,s*10.4,17.53,0,14.2,.46,6.15,angle);
    block(roof,s*10.4,17.78,0,14.1,.22,6.25,angle);
    for(let j=0;j<=4;j++) {
      const u=s*(3.8+j*3.3), h=14.9-j*.725;
      post(marble,u,h+1.91,face,.31,3.95);
      block(shade,u,h+2.37,face,.84,.28,.91);
      if(j<4) arcade(u+s*1.65,h+2.03,1.65,slope);
    }
    // Red geraniums and trailing leaves on the low stone balconies.
    block(brick,x,3.66,-2.93,2.78,.75,1.05);
    block(coral,x,4,-2.93,2.94,.22,1.18);
    for(let j=-2;j<=2;j++) {
      const dx=x+j*.53;
      place(new THREE.IcosahedronGeometry(.6).scale(1,.93,1.2),j%2?0x157965:0x56ad50,dx,4.19,-3.22);
      place(new THREE.IcosahedronGeometry(.37),j%2?0xfb2253:0xff806b,dx,4.55+.23*cos(j*2),-3.55);
    }
    block(marble,s*3.49,17.45,face,.82,5.5,1.04);
    block(roof,s*2.08,21.34,0,4.98,.47,6.3,-s*.49);
  }
  block(marble,0,14.9,0,7.65,.44,5.8);
  arcade(0,16.85,3.35,0);
  place(slab([[-4.1,20],[0,22.2],[4.1,20]],5.65),marble,0,0);
  block(shade,0,20,0,8.42,.33,5.95);
  disk(gold,0,20.88,-2.87,.73);
  disk(teal,0,20.88,-2.99,.52);
  block(gold,0,13.97,-2.73,1.75,1.75,.31,PI/4);
  block(marine,0,13.97,-2.94,1.47,1.47,.18,PI/4);
  place(slab([[-.5,0],[-.04,.66],[-.04,0]],.08),marble,0,13.89,-3.09);
  place(slab([[.04,0],[.04,.45],[.44,0]],.08),coral,0,13.89,-3.09);
  place(slab([[-.51,0],[.51,0],[.26,-.22],[-.26,-.22]],.08),gold,0,13.78,-3.09);
}

// Striped mooring poles outline the square from the two outer banks only.
function mooring({radius,post,place,ball},side) {
  // Looking along +Z, local +X points left, opposite to a track offset.
  const x=-side*(radius+1.52);
  post(0x0b67b5,x,1.75,0,.43,8.5);
  for(const y of [.38,1.93,3.48,5.03]) {
    const stripe=new THREE.CylinderGeometry(.453,.453,.78,8,1,true);
    const p=stripe.attributes.position;
    for(let i=0;i<p.count;i++) p.setY(i,p.getY(i)+side*.85*p.getX(i));
    place(stripe,ivory,x,y);
  }
  post(gold,x,5.92,0,.57,.29);
  place(new THREE.ConeGeometry(.56,.86,10),marine,x,6.45);
  ball(gold,x,6.99,0,.22);
}

// A little campanile on its own stone quay between the bridge and canal.
// The colonnade, roof and finial are part of the same static arcade batch.
function campanile({block,place,ball}) {
  block(travertine,0,-.45,0,14,2,16);
  block(ivory,0,.61,0,14.5,.36,16.5);
  block(brick,0,11,0,8,21,8);
  for(const x of [-3.7,3.7]) for(const z of [-3.7,3.7]) {
    block(coral,x,11,z,.85,21,.85);
    block(ivory,x,25,z,1.23,7,1.23);
  }
  for(const y of [2,19.8,21.5,28.1]) block(ivory,0,y,0,9.7,.84,9.7);
  for(const sign of [-1,1]) for(const k of [-1,1]) {
    block(marine,sign*4,14,k*1.46,.1,6,.76);
    block(marine,k*1.46,14,sign*4,.76,6,.1);
  }
  block(travertine,0,28.6,0,10.4,.65,10.4);
  place(new THREE.CylinderGeometry(1.04,2.29,3.66,12),gold,0,25.9);
  ball(gold,0,23.86,0,.63);
  place(new THREE.ConeGeometry(7.28,12,4).rotateY(PI/4),teal,0,34.64);
  ball(gold,0,40.87,0,.78);
}

export function veniceDeck({mat,at,group}) {
  const clock={value:0};
  const left=mat(paving()), right=mat(canal(clock));
  group('venice-branch-signs',put=>{
    for(const side of [-1,1]) routeSign(station(at,put,.025,side),side===1);
  },true);
  const bridges=group('venice-arcades',put=>{
    const canal=u=>station(at,put,u,1);
    const viaduct=u=>station(at,put,u,-1);
    // Fit the quay between the two inner rails at the split's widest
    // point. Measure in the horizontal plane because the bridge is raised.
    const u=.209, base=at(u,1), top=at(u,-1);
    const gap=top.position.sub(base.position);
    const width=Math.hypot(gap.x,gap.z)-(top.width+base.width)/2;
    const size=Math.min(1,Math.max(0,(width-2)/16));
    const tower=(g,...args)=>put(g.scale(size,size,size),...args);
    if (size>.35) campanile(station(at,tower,u,1,-(base.width+width)/2));
    arch(canal(.178),coral,false);
    arch(canal(.292),teal,true);
    arch(canal(.671),brick,false);
    arch(canal(.804),coral,false);
    arch(viaduct(.309),brick,true);
    arch(viaduct(.742),teal,false);
    for(const u of [.135,.229,.841]) bunting(viaduct(u),cherry);
    for(const u of [.274,.71,.896]) bunting(canal(u),coral);
    const middle=.484;
    const offset=at(middle,1).position.distanceTo(at(middle,-1).position)*.5;
    piazzaBridge(station(at,put,middle,1,-offset));
    for(const u of [.425,.455,.516,.548]) {
      for(const side of [-1,1]) mooring(station(at,put,u,side),side);
    }
  });
  bridges.castShadow=true;
  return {left,right,current:mat(canal(clock,true)),update(seconds) { clock.value=seconds; }};
}
