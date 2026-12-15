// Model recipes use local +Z as the facade. Every solid in a recipe is
// merged once and placed as one instance at each matching roadside site.
import * as THREE from 'three';
import { ball, rod } from './adventure-scenery.js';

const { sin,cos,PI } = Math;
const ivory = 0xfff4d7, white = 0xfffcff, scarlet = 0xf33a40, gold = 0xffba23;
const indigo = 0x27335e, cedar = 0x904336, copper = 0xc96837, jade = 0x009c7a;
const pink = 0xfc4d86, blue = 0x2588df, mint = 0x56ddbe;
const vector = (x,y,z) => new THREE.Vector3(x,y,z);
const box = (x,y,z) => new THREE.BoxGeometry(x,y,z);
const drum = (a,b,h,n=10) => new THREE.CylinderGeometry(a,b,h,n);
const shadow = { shadow:true };
function tools(part) {
  return {
    block: (c,x,y,z,w,h,d) => part(box(w,h,d),c,x,y,z,.78),
    post: (c,x,y,z,a,b,h,n) => part(drum(a,b,h,n),c,x,y,z,.71),
    orb: (c,x,y,z,a,b=a,d=a,n=8) => part(ball(a,b,d,n),c,x,y,z,.54),
    bar: (c,r,x,y,z,X,Y,Z) => part(rod(r,vector(x,y,z),vector(X,Y,Z)),c,0,0,0,.83),
    cap: (c,x,y,z,r,h) => part(ball(r,h,r,10,true),c,x,y,z,.65),
    arch: (c,x,y,z,r,w) => part(new THREE.TorusGeometry(r,w,5,12,PI),c,x,y,z,.84),
  };
}

// Offsets include the wall. Check the nearest point on the *whole* route to
// protect the other side of a hairpin, then reserve a footprint for the prop.
function roadside(L,outside,heightAt,random) {
  const occupied = [];
  function row(spacing, distance, radius, builder, variation=.14, jitter=3, start=0) {
    const n = Math.round(L.length/spacing);
    for (let k=0;k<n;k++) {
      const i = Math.round(L.N*((k+start)/n)) % L.N;
      for (const side of [-1,1]) {
        const offset = (distance+jitter*(random()-.5)+Math.max(0,L.wallR[i]-13.2))*side;
        const x = L.px[i]+L.rx[i]*offset, z = L.pz[i]+L.rz[i]*offset;
        const scale = 1 + variation*(random()*2-1);
        const r = radius * scale;
        // The dressed girder and its cantilevered trim extend past the rail.
        if (L.viaduct?.upper[i] && Math.abs(offset)<r+16.4) continue;
        if (!outside(x,z,r)) continue;
        if (occupied.some(p => (x-p.x)**2 + (z-p.z)**2 < (r+p.r)**2)) continue;
        const yaw = L.head[i]+side*PI/2;
        const placed = builder(x,heightAt(x,z)-.24,z,yaw,scale,random()*6.28,k,side,i);
        if (placed !== false) occupied.push({x,z,r});
      }
    }
  }
  row.reserve = (x,z,r) => occupied.push({x,z,r});
  return row;
}

function skyline(map,L,model,outside,far,random) {
  const icy = map === 'iceland-lights' || map === 'alpine-rail' || map === 'kyoto-bloom';
  const cliffs = map === 'guilin-river' || map === 'rio-carnival';
  const mesas = map === 'mexico-fiesta' || map === 'outback-rush' || map === 'kenya-safari';
  const town = map === 'paris-glow' || map === 'venice-tide' || map === 'marrakesh-market';
  const ridge = model('horizon-'+map,part => {
    const {block,post,cap} = tools(part);
    const bright = far.clone().multiplyScalar(1.5);
    if (icy) {
      post(far,0,24,0,15,52,72,9);
      post(bright,0,61,0,11,15,6,9);
      post(white,0,72,0,1,12,20,9);
      post(far,27,15,5,9,35,48,8);
      post(white,27,45,5,1,10,16,8);
    } else if (cliffs) {
      for (const [x,y,z,r] of [[0,63,3,23],[-20,39,-9,17],[17,28,-17,20]]) {
        post(far,x,y/2-5,z,r,r*1.46,y+10);
        cap(bright,x,y-2,z,r*1.03,r*1.6);
        cap(far,x-6,y+3,z+6,r*.72,r);
      }
    } else if (mesas) {
      post(far,0,6,0,24,37,36,9);
      post(bright,0,26,0,25,25,4,9);
      post(far,0,34,0,21,23,13,9);
      post(bright,0,41,0,19,22,2,9);
      post(far,24,2,14,8,21,28,8);
      post(bright,24,18,14,9,9,5,8);
    } else if (town) {
      for (let i=-3;i<=3;i++) {
        const h = 12+random()*37, z = random()*22;
        block(i%2 ? bright : far,i*11,h/2-5,z,13,h+10,13);
        post(far,i*11,h+3,z,1,9,6,4);
        if (!i) post(bright,0,h+9,z,1,3,17);
      }
    } else {
      cap(far,0,-3,0,48,34);
      cap(bright,27,-3,13,31,21);
    }
  });
  const n = Math.round(L.length/22);
  for (let j=0;j<n;j++) {
    const i = Math.round(j*L.N/n), dist = 127+random()*214;
    const side = random()<.5 ? 1 : -1;
    const x = L.px[i]+dist*L.rx[i]*side, z = L.pz[i]+dist*L.rz[i]*side;
    const s = .74+1.19*random();
    if (outside(x,z,63*s)) ridge(x,-6,z,random()*6.28,s);
  }
}

export function addLandmarks(L,model,{outside},heightAt,far,random) {
  const map = L.map;
  const row = roadside(L,outside,heightAt,random);
  skyline(map,L,model,outside,far,random);
  districts[map]({model,row,map,random,L,outside});
}
const districts = {};

// Shared street furniture. Materials are vertex-tinted, including the
// underside bounce on awnings, foliage and the upper edges of roofs.
const choose = (random,...styles) => (...args) => styles[Math.floor(random()*styles.length)](...args);
function lamps(model,shade) {
  return model('enamel-lanterns',part=>{
    const {post,orb} = tools(part);
    post(indigo,0,2.9,0,.12,.19,5.8);
    post(gold,0,1,0,.25,.31,1.9);
    post(gold,0,5.55,0,.35,.23,.44);
    orb(shade,0,6.14,0,.66,.82,.66);
    post(indigo,0,6.91,0,.22,.82,.55,8);
    orb(gold,0,7.35,0,.2);
  },shadow);
}
function balloon(model,primary,secondary) {
  const inflate = model('silk-balloon',part=>{
    const {post,bar} = tools(part);
    for(let j=0;j<12;j++) {
      part(new THREE.SphereGeometry(1,3,10,j*PI/6,PI/6).scale(6.7,7.9,6.7),j%2?primary:secondary,0,12,0,.56);
    }
    post(primary,0,5,0,4,1.6,3);
    post(gold,0,3.6,0,1.7,1.6,.47);
    for(const x of [-1,1]) for(const z of [-1,1]) bar(indigo,.08,x*1.2,3.5,z*1.2,x,.8,z);
    post(copper,0,0,0,1.5,1.25,1.7);
    post(gold,0,.85,0,1.53,1.5,.27);
  },{animate(o,p,t){o.position.y+=4*sin(p.phase+t*.34);o.rotation.z=sin(t*.65+p.phase)*.095;}});
  return (x,y,z,a,s,phase) => inflate(x,y+39,z,a,s,phase);
}
function palmTree(model) {
  return model('date-palm',part=>{
    const {post,orb} = tools(part);
    post(copper,0,5.3,0,.48,.83,12,9);
    for(let i=0;i<5;i++) post(cedar,0,1.8+i*1.9,0,.77-i*.057,.82-i*.057,.4);
    for(let i=0;i<11;i++) {
      const angle=i*PI*2/11;
      const tilt = i%2 ? .54 : -.16;
      const leaf=ball(1.35,.42,3.58,8).translate(0,0,2.4).rotateX(-tilt).rotateY(angle);
      part(leaf,i%2 ? 0x94df4a : jade,0,11,0,.75);
    }
    for(let j=0;j<4;j++) orb(j%2 ? copper : gold,cos(j*PI/2),10.3,sin(j*PI/2),.76);
  },shadow);
}
function awning(part,shade,x,y,z,w) {
  const {block,orb} = tools(part);
  for(let j=-3;j<=3;j++) {
    const c = j%2?shade:ivory, dx = x+j*w;
    part(box(w+.01,.23,2.92).rotateX(.4),c,dx,y,z);
    block(c,dx,y-.7,z+1.3,w,.45,.23);
    orb(c,dx,y-.87,z+1.3,w*.5,.38,.14,6);
  }
}
function houses(model,style,colors) {
  const venice=style==='venice', paris=style==='paris', holland=style==='dutch';
  return colors.map((color,i)=>model(style+'-houses-'+i,part=>{
    const {block,post,arch} = tools(part);
    const floors = (paris?4:venice?3:2)+(i%2), h=floors*4.1;
    const trim = paris ? indigo : venice ? 0xd3503e : [blue,scarlet,jade,pink][i];
    const window = paris ? 0xffdf87 : venice ? 0x236173 : 0x355378;
    block(color,0,h/2-.7,0,12,h+1.4,9);
    block(ivory,0,.45,0,12.6,1.55,9.6);
    if(venice) {
      block(0xb67a63,0,-2.6,0,13,5,10);
      block(ivory,0,.3,0,13.4,1.1,11);
    }
    for(let f=0;f<floors;f++) {
      const y=2.4+4.1*f;
      for(const x of [-3.67,0,3.67]) {
        const door=!x&&!f;
        block(ivory,x,y,4.56,2.42,2.97,.3);
        block(door?trim:window,x,y,4.7,1.92,2.58,.22);
        if(venice) arch(ivory,x,y+.74,4.76,.93,.22);
        if(door) block(trim,0,1.43,4.7,1.92,2.2,.27);
        else {
          block(ivory,x,y,4.85,.14,2.55,.15);
          if(holland) block(ivory,x,y+.27,4.86,1.96,.17,.12);
        }
      }
      if(f>0 && (paris||venice)) {
        block(ivory,0,y-1.47,4.91,11,.38,1.31);
        block(indigo,0,y-.67,5.4,11,.14,.16);
        for(let j=-4;j<=4;j++) block(indigo,j*1.28,y-1,5.4,.15,.87,.12);
      }
    }
    block(ivory,0,h+.48,0,12.64,.57,10);
    if(paris) {
      part(drum(5.1,8.7,4,4).rotateY(PI/4).scale(1.06,1,.86),indigo,0,h+2.7,0);
      block(cedar,3.4,h+3.8,-1,1.2,4,1.33);
      for(const x of [-3,0,3]) {
        block(ivory,x,h+2.4,4.18,1.5,1.86,1.4);
        block(window,x,h+2.4,4.95,1.2,1.26,.2);
      }
      awning(part,i%2?scarlet:blue,0,4,5.8,1.44);
    } else if(holland) {
      for(let y=0;y<=4;y++) {
        block(color,0,h+.8+y*1.25,0,11-y*1.95,1.4,8.8);
        block(ivory,0,h+1.5+y*1.25,0,11.2-y*1.95,.39,9.2);
      }
      block(indigo,0,h+2.5,4.5,1.91,2.35,.4);
    } else if(venice) {
      part(drum(.15,9.4,3.4,4).rotateY(PI/4).scale(1,1,.8),trim,0,h+2.42,0);
      awning(part,i%2?scarlet:jade,0,4.2,5.73,1.18);
    } else {
      block(trim,0,h+1.12,0,12.6,.4,9.7);
      post(blue,3,h+2.4,-1,1.55,1.4,2.34);
    }
  }));
}

function pagoda(model,tiers) {
  return model('layered-tile-roofs',part=>{
    const {post,block,orb} = tools(part);
    post(ivory,0,.5,0,6.3,7,3,8);
    for(let i=0;i<tiers;i++) {
      const y=2+i*5.7, s=1-.09*i;
      block(scarlet,0,y+1.97,0,8*s,4.25,8*s);
      for(let k=0;k<4;k++) {
        const side = k*PI/2;
        const add = (g,c,x,h,z)=>part(g.translate(x*s,h,z*s).rotateY(side),c,0,y,0,.72);
        add(box(6.72*s,2.68,.23),ivory,0,2,4.06);
        for(const x of [-3.47,-1.15,1.15,3.47]) add(box(.31,3.73,.42),cedar,x,2,4.17);
        add(box(10.6*s,.43,.54),gold,0,3.96,4.5);
        add(box(14*s,.48,.64),indigo,0,4.31,6.72);
        for (const side of [-1,1]) add(box(2.89*s,.66,.77).rotateZ(side*.35),indigo,6.74*side,4.68,6.7);
      }
      part(drum(i===tiers-1 ? .15 : 4.52*s,9.71*s,i===tiers-1?4.7:2,4).rotateY(PI/4),
        indigo,0,y+(i===tiers-1?6.63:5.28),0,.63);
      for(const x of [-1,1]) for(const z of [-1,1]) orb(gold,x*6.6*s,y+4,z*6.6*s,.47*s);
    }
    const tip = tiers*5.7+5;
    post(gold,0,tip+1.26,0,.12,.47,3.8);
    orb(gold,0,tip+.5,0,.7);
  });
}
function blossom(model,shade) {
  return model('cherry-'+shade,part=>{
    const {post,bar,cap,orb} = tools(part);
    post(cedar,0,3,0,.45,.84,7.6);
    for(let j=0;j<5;j++) {
      const x=cos(j*2.51)*3.2,z=sin(j*2.51)*3.2,y=6.73+j%3*.65;
      bar(cedar,.3,0,3.12+j*.45,0,x,y,z);
      orb(shade,x,y,z,3.45,2.59,3.35);
      cap(0xffccd9,x*1.1,y+1,z,2.51,1.8);
    }
    orb(0xff9db9,0,9.15,0,4.4,3.02,4.36);
    cap(0xffd2d9,0,10.14,.1,3.7,2.61);
  },shadow);
}
districts['kyoto-bloom']=({model,row,random})=>{
  const temple = pagoda(model,5);
  const torii = model('vermillion-gates',part=>{
    const {block,post} = tools(part);
    for(const x of [-5,5]) {
      post(scarlet,x,6,0,.65,.81,13);
      post(indigo,x,1,0,.86,.94,2.97);
      post(gold,x,11.32,0,.81,.91,.45);
      part(box(4,.85,2.31).rotateZ(Math.sign(x)*.29),indigo,x*1.83,13.89,0);
    }
    block(scarlet,0,9.91,0,15.67,.79,.83);
    block(scarlet,0,12.39,0,18.2,1.37,1.3);
    block(indigo,0,13.26,0,16,.79,2.41);
    block(gold,0,11.42,.67,2.28,2.96,.42);
    block(indigo,0,11.42,.97,1.86,2.47,.24);
  },shadow);
  row(144,54,12,temple,.26,13,.44);
  row(99,30,11.3,torii,.11,2,.17);
  row(15,24,5.73,choose(random,blossom(model,0xff73a4),blossom(model,0xffbacc)),.19,5);
  row(20,16.8,.89,lamps(model,scarlet),.08,0);
  const petals=model('sakura-petals',part=>{
    for(let i=0;i<14;i++) part(ball(.16,.31,.057,6).rotateZ(i),i%3?0xff9cc8:ivory,random()*6-3,random()*6,random()*4-2);
  },{flat:true,animate(o,p,t){
    o.position.y+=2.4+1.7*sin(t*1.9+p.phase);
    o.rotation.y+=t*.63;
  }});
  row(33,19.85,.25,petals);
};

districts['dutch-windmills']=({model,row,random})=>{
  const tower=model('brick-mill',part=>{
    const {post,block,orb} = tools(part);
    post(cedar,0,3,0,5.34,7.5,8.42,12);
    post(ivory,0,12.05,0,4.19,5.39,9.96,12);
    post(indigo,0,17.5,0,2.36,5.51,4.12);
    orb(scarlet,0,19,0,2.72,1.78,2.72);
    post(ivory,0,7,0,7.64,7.5,.7,12);
    post(scarlet,0,2.26,0,6.64,6.82,.57,12);
    block(indigo,0,3.08,6.65,3.2,5.82,1.87);
    for(let j=0;j<12;j++) {
      const a=j*PI/6;
      part(box(1.1,2,.92).rotateY(a),blue,4.92*sin(a),10.2,4.92*cos(a));
    }
  });
  const blades=model('rotating-sails',part=>{
    const {orb} = tools(part);
    orb(gold,0,0,0,1.56);
    for(let i=0;i<4;i++) {
      const blade=(c,x,y,w,h,z=0)=>part(box(w,h,.49).translate(x,y,z).rotateZ(i*PI/2),c);
      blade(cedar,0,7,.61,14);
      blade(ivory,-1.52,8.83,2.75,9.49);
      blade(scarlet,-1.48,12.6,2.93,1.6,.16);
      for(let j=0;j<4;j++) blade(copper,-1.4,4.39+j*2.22,3.44,.22,.25);
    }
  },{animate(o,p,t){o.rotation.z = t*1.06+p.phase;}});
  row(125,38,16.1,(x,y,z,a,s,t)=>{
    tower(x,y,z,a,s);blades(x+6.34*sin(a)*s,y+15.62*s,z+6.34*cos(a)*s,a,s,t);
  },.15,6,.35);
  row(21,52,7.25,choose(random,...houses(model,'dutch',[0xdf583f,0x374277,0x39a785])),.08,3);
  const beds=[scarlet,gold,pink,0x9a6cfc].map(c=>model('tulip-'+c,part=>{
    const {block,post} = tools(part);
    block(0x419e38,0,.69,0,10,2.35,3.38);
    for(let i=0;i<9;i++) for(const z of [-.79,.79]) {
      const x=(i-4)*1.05;
      post(jade,x,2.51,z,.12,.12,1.7,5);
      post(c,x,3.39+random()*.34,z,.56,.35,.88,7);
      part(ball(.16,.74,.27,6).rotateZ(.58),0x98db45,x-.32,2.63,z);
    }
  }));
  row(11,18.3,3.88,(x,y,z,a,s,t,k)=>beds[k%4](x,y,z,a,s),.02,0);
  row(218,73,2.5,balloon(model,scarlet,ivory),.25);
};

function stonePillar(model) {
  return model('sun-obelisk',part=>{
    const {block} = tools(part);
    block(0xc37748,0,1,0,3.91,3.47,3.91);
    part(drum(1.28,2.19,14,4).rotateY(PI/4),0xffdf8f,0,9,0,.73);
    part(drum(.02,1.31,2.4,4).rotateY(PI/4),gold,0,17.2,0);
    for(let i=0;i<3;i++) {
      const y=4.54+i*4;
      part(box(.77,.77,.18).rotateZ(.785),jade,0,y,1.44-.18*i);
      block(copper,0,y+1.4,1.39-.18*i,1.07,.31,.17);
    }
  },shadow);
}

districts['giza-sands']=({model,row})=>{
  const pyramid=model('limestone-pyramid',part=>{
    for(let j=0;j<10;j++) part(drum(44-4*j,48.7-4*j,4.24,4).rotateY(PI/4),
      j%3 ? 0xffcf81 : 0xffbd64,0,j*4,0,.86);
    part(drum(.01,8.45,9,4).rotateY(PI/4),gold,0,42.5,0);
  });
  const guardian=model('sandstone-guardian',part=>{
    const {block,post,orb}=tools(part);
    const sand=0xffb856;
    block(copper,0,.7,0,14,3.8,21);
    orb(sand,0,4,-2,5,4.2,8.4);
    for(const sign of [-1,1]) {
      block(sand,sign*3.1,3.65,6,3.45,2.58,9.6);
      for(let i=0;i<3;i++)orb(sand,sign*3.1+i-1,3.3,10.92,.69,1.19,1.12);
      for(let i=0;i<7;i++)block(i%2 ? gold:blue,sign*4.09,7.9+i*1.09,2.7,3.19-.22*i,1.1,5);
    }
    post(0xffcc74,0,10.39,3.92,4.35,2.73,7.82,10);
    post(gold,0,14.51,3.92,4.46,4.56,1);
    orb(blue,0,15,3.92,4.4,1.5,4.39);
    for(const x of [-1.56,1.56]) block(indigo,x,11.5,7.36,1.89,.56,.51);
    block(sand,0,10.48,7.8,.92,2.1,1.61);
    block(cedar,0,8.9,7.45,1.97,.28,.51);
    block(gold,0,7.11,7,1.18,2.27,1.23);
    orb(gold,0,15.2,8.17,.62,1.36,.65);
  });
  row(126,99,48,pyramid,.38,24);
  row(175,42,13,guardian,.25,3,.1);
  row(48,20,2.76,stonePillar(model),.23,3);
  row(32,27,5.79,palmTree(model),.25,5,.6);
  row(230,72,2.5,balloon(model,jade,gold));
};

function pennants(model) {
  return model('parade-pennants',part=>{
    const {bar,post,orb}=tools(part);
    for(const x of [-7,7]) {
      post(indigo,x,5,0,.14,.25,11);
      orb(gold,x,10.71,0,.43);
    }
    for(let j=0;j<8;j++) {
      const x=j*1.75-7, y=8.6+.03*x*x;
      bar(indigo,.054,x,y,0,x+1.75,8.6+.03*(x+1.75)**2,0);
      part(drum(.92,.01,2.52,4).rotateY(.75).scale(1.21,1,.19),
        [scarlet,gold,jade,pink,blue][j%5],x+.88,y-1.27,0);
    }
  });
}
function carnivalFan(model,pinata) {
  return model('festival-motif',part=>{
    const {post,orb}=tools(part);
    if(!pinata) post(0x9745bf,0,-3.62,0,.36,.54,8.36);
    const colors=[jade,blue,gold,pink,scarlet,mint];
    for(let i=0;i<12;i++) {
      const a=i*PI/6;
      const petal=pinata ? drum(.09,.92,2.9,6) : ball(.67,2.33,.43);
      part(petal.translate(0,3,0).rotateZ(a),colors[i%6],0,0,0,.73);
      orb(gold,2.04*sin(a),2.04*cos(a),.55,.42);
    }
    orb(gold,0,0,0,2.31,2.31,.96);
    orb(pink,0,0,.83,1.5,1.5,.53);
    orb(ivory,0,0,1.33,.86,.86,.37);
  },{animate(o,p,t){o.position.y+=7.25*p.scale; o.rotation[pinata?'z':'y']+=pinata?t*.65:.4*sin(t*1.83+p.phase);}});
}

districts['rio-carnival']=({model,row,random})=>{
  const blocks=houses(model,'rio',[0xf4487b,0xffb447,0x57cce6,0xff6a42]);
  row(15.8,52,7.8,(x,y,z,a,s,t,k)=>{
    const count=2+k%3;
    for(let j=0;j<count;j++) {
      const index=(j+k)%4;
      blocks[index](x,y,z,a,s);
      y+=((2+index%2)*4.1+1.62)*s;
    }
  },.08,4);
  row(29,28,6.1,palmTree(model),.33,4);
  row(38,19.78,4.1,carnivalFan(model,false));
  row(30,23,6.3,pennants(model),.08,0,.52);
  row(119,81,3,choose(random,balloon(model,scarlet,gold),balloon(model,jade,ivory)));
};

districts['iceland-lights']=({model,row,random})=>{
  const basalt=model('basalt-pipes',part=>{
    const {post}=tools(part);
    for(let k=0;k<9;k++) {
      const x=k%3*4.5-4.5, z=Math.floor(k/3)*3.9-4;
      const h=10+random()*17;
      post(0x374070,x,h*.5-1,z,2.68,2.68,h+2,6);
      post(0xccefff,x,h+.42,z,2.75,2.8,.84,6);
    }
  });
  const ice=model('icy-spires',part=>{
    for(let j=-1;j<=1;j++) {
      const h=j?5:8, a=-j*.4;
      part(drum(1.1,1.65,h,5).translate(0,h/2,0).rotateZ(a),j?0x34e5fd:0x629fff,j,0,0,.36);
      part(drum(0,1.1,2,5).translate(0,h+1,0).rotateZ(a),0xb8ffff,j,0,0);
    }
  },shadow);
  const fountain=model('thermal-geysers',part=>{
    const {post,orb}=tools(part);
    post(0x86eaff,0,7,0,1.21,1.43,14);
    for(let i=0;i<13;i++) {
      const a=i*2.399;
      orb(i%2?0x6ad4ff:ivory,cos(a)*2.24,7+i*.67,sin(a)*2.24,1.04,2.19,1.1);
    }
    orb(white,0,15,0,2.1,2.6,2.1);
  },{flat:true,animate(o,p,t){o.scale.y*=.02+.96*Math.max(0,sin(t*1.31+p.phase))**2;}});
  row(25,37,8.1,basalt,.34,7);
  row(70,25,4.1,fountain,.24,3);
  row(16,20,4.35,ice,.18,2);
};

function bellTower(model,dome) {
  return model(dome?'minaret':'campanile',part=>{
    const {post,block,orb,arch} = tools(part);
    block(dome?0xffc080:0xe47546,0,13,0,8,29,8);
    for(const x of [-3.98,3.98]) for(const z of [-3.98,3.98]) block(ivory,x,14,z,.49,27,.49);
    for(let j=0;j<4;j++) {
      block(indigo,0,5.69+j*5.13,4.15,1.19,2.9,.37);
      if(dome) arch(ivory,0,7+j*5.13,4.21,.96,.23);
    }
    block(ivory,0,27.4,0,9.87,1.26,9.87);
    block(indigo,0,30.28,0,6,5,6);
    for(const x of [-3.75,0,3.75]) for(const z of [-3.75,0,3.75]) block(ivory,x,30.2,z,.82,5.42,.82);
    block(ivory,0,33.14,0,9.33,1.24,9.33);
    if(dome) orb(jade,0,33.4,0,4.7,5.4,4.7);
    else part(drum(.14,6.67,13,4).rotateY(.785),0x1d9a89,0,40,0,.75);
    const h=dome?38.5:46.5;
    post(gold,0,h+1.21,0,.11,.21,4.12);
    orb(gold,0,h+1,0,.86);
  });
}
function boat(model,bamboo) {
  return model('river-craft',part=>{
    const {post,bar,orb,block}=tools(part);
    if(bamboo) {
      for(let i=-3;i<=3;i++)part(drum(.31,.31,11,7).rotateZ(PI/2),0xd3983a,0,.4,i*.56);
      block(copper,1.4,1.11,0,2.32,1.43,2.41);
      part(drum(.16,2.25,.97,10),scarlet,1.41,3.73,0);
      post(cedar,1.41,2.27,0,.12,.12,3.33);
    } else {
      orb(indigo,0,.38,0,6.9,1.17,1.44);
      orb(scarlet,0,1,0,4.2,.84,1.32);
      for(const s of [-1,1]) {
        bar(indigo,.38,s*4,1,0,s*6.83,2.3,0);
        orb(gold,s*6.82,2.35,0,.41);
      }
    }
    post(bamboo?jade:ivory,-2.66,2.5,.12,.6,.46,2.32);
    orb(0xe7985e,-2.66,3.91,.12,.59);
    post(gold,-2.66,4.4,.12,bamboo ? .01 : .71,1.04,.55);
    bar(cedar,.113,-1.29,4.38,.81,-4.25,-.23,1.97);
  },{animate(o,p,t){o.position.y+=.27+.24*sin(t*1.3+p.phase);o.rotation.z=.091*sin(1.65*t+p.phase);}});
}
function piers(model,L) {
  const pier=model('bridge-supports',part=>{
    const {post}=tools(part);
    for(const x of [-9,9]) post(0xceae8e,x,-12,0,1.56,2.14,22);
  });
  for(let i=0;i<L.N;i+=Math.round(27/L.ds)) {
    if (L.fork && i/L.N>=L.fork[0] && i/L.N<=L.fork[1]) continue;
    const extra = L.branches?.extra;
    if (extra && i/L.N >= extra.start && i/L.N <= extra.end) continue;
    if (L.viaduct?.upper[i]) continue;
    pier(L.px[i],L.py[i],L.pz[i],L.head[i]);
  }
}

districts['venice-tide']=({model,row,random,L})=>{
  piers(model,L);
  row(170,62,11,bellTower(model,false),.23,9);
  row(15,40,7.11,choose(random,...houses(model,'venice',[0xff987a,0xffbe66,0xff8695,0xe4c3a2])),.07,1);
  row(37,24,6.48,boat(model,false),.21);
  const mooring=model('striped-mooring',part=>{
    const {post,orb}=tools(part);
    for(let j=0;j<6;j++) post(j%2?ivory:scarlet,0,j*1.43,0,.58,.58,1.47);
    orb(gold,0,7.94,0,.75);
  });
  row(14,16.55,1,mooring,.021,0);
};

districts['mexico-fiesta']=({model,row,random})=>{
  const cactus=model('saguaro',part=>{
    const {post,orb}=tools(part);
    for(const j of [-1,0,1]) {
      const y=j===1?6.5:j?5.24:8.15;
      post(0x33a66a,j*1.94,j?y-1.54:3.85,0,.45,.66,j?3.25:8.44,8);
      orb(0x33a66a,j*1.94,y,0,.49);
      if(j) part(drum(.54,.53,1.99,8).rotateZ(PI/2),0x33a66a,j,y-2.9,0);
      orb(pink,j*1.94+.23,y+.32,0,.46,.59,.51);
    }
  },shadow);
  row(23,40,7.6,choose(random,...houses(model,'puebla',[0xfd7846,0xffb936,0xd74981,0x39ada9])));
  row(39,25,7.33,pennants(model));
  row(57,21,4.44,carnivalFan(model,true),.23,3,.54);
  row(13,18.83,2.78,cactus,.36,2);
};

function latticeTower(part) {
  const {block,bar,orb,post} = tools(part);
  for (let j=0;j<4;j++) {
    part(new THREE.TorusGeometry(10.45,.81,6,16,PI).rotateX(-.3).translate(0,3,11.23).rotateY(j*PI/2),copper);
  }
  const levels=[[0,12],[15,7.11],[28,4],[48,2],[62,1.34]];
  for(let j=1;j<levels.length;j++) {
    const [a,s]=levels[j-1], [b,r]=levels[j];
    for(const dx of [-1,1]) for(const dz of [-1,1]) {
      bar(indigo,1.45/j,dx*s,a-1,dz*s,dx*r,b,dz*r);
      if (j===1) continue;
      bar(copper,.64/j,dx*s,a,dz*s,-dx*r,b,dz*r);
      bar(copper,.64/j,dx*s,a,dz*s,dx*r,b,-dz*r);
    }
    for(let i=0;i<4;i++) {
      const t=i/4, x=(1-t)*s+t*r, y=a+(b-a)*t;
      for(const dx of [-1,1])for(const dz of [-1,1]) orb(gold,dx*x,y,dz*x,.66);
    }
    if(j!==3) {
      block(indigo,0,b,0,r*2+4,1.97,r*2+4);
      block(gold,0,b+.95,0,r*2+4.3,.61,r*2+4.3);
    }
  }
  post(indigo,0,65,0,.36,2.45,7);
  orb(gold,0,69.58,0,.92);
}
districts['paris-glow']=({model,row,random,L})=>{
  // Keep a view of the tower open from the starting boulevard.
  const tower=model('lattice-tower',latticeTower);
  row(L.length,61,27,(x,y,z,a,s,phase,k,side)=>{
    if (side===1) return false;
    tower(x,y-2,z,a,1.04);
  },0,0,.097);
  for (let i=84;i<190;i+=21) row.reserve(32,i,17);
  row(21,38,7.26,choose(random,...houses(model,'paris',[0xffcb9a,0xffe4ca,0xffaa8f])),.14,3);
  row(17,17.38,1.32,lamps(model,0xffda65),.06,1);
  row(184,61,5,balloon(model,scarlet,ivory));
  const elm=model('boulevard-elms',part=>{
    const {post,orb}=tools(part);
    post(cedar,0,3,0,.31,.47,7);
    orb(0x209b79,0,8,0,3.19,5,3.19);
    orb(0x74ce63,1,9.6,0,2.3,3.2,2.3);
  },shadow);
  row(14,23,3.6,elm,.21,2);
};

function brushTrees(model,savanna) {
  return model(savanna?'acacia':'gum-tree',part=>{
    const {bar,orb,post}=tools(part);
    const bark=savanna?0x72322a:0xebbb83, leaf=savanna?0x7a9f1c:0x3b8864;
    post(bark,0,2.62,0,.43,.89,6.9);
    for(let i=0;i<5;i++) {
      const x=cos(i*2.42)*4.27,z=sin(i*2.42)*4.27,y=7.5+i*(savanna ? .43 : 1.59);
      bar(bark,.34,0,i*.62+3,0,x,y,z);
      orb(leaf,x,y,z,4.28,savanna?1.25:2.68,4.1);
      orb(savanna?0xb5c93a:0x71bf77,x,y+1,z,3.1,1.2,3.16);
    }
  },shadow);
}
function grass(model,tint) {
  return model('grass-plumes',part=>{
    for(let i=-2;i<=2;i++) {
      const w= i%2 ? .47 : .72;
      part(drum(.06,w,3.5,5).translate(0,1.71,0).rotateZ(i*.47),tint,0,-.31,0,.46);
    }
  });
}

districts['kenya-safari']=({model,row})=>{
  const giraffe=model('giraffe-herd',part=>{
    const {orb,bar,post}=tools(part);
    const yellow=0xffb135, dark=0x8d412a;
    for(const x of [-1,1]) for(const z of [-1,1]) {
      bar(yellow,.33,x*1.35,4.89,z*.55,x*1.8,0,z*.71);
      post(dark,x*1.8,.39,z*.71,.38,.41,1.17,6);
    }
    orb(yellow,0,4.81,0,2.71,1.48,1.31,10);
    bar(yellow,.79,1.65,5.35,0,3.32,11.23,0);
    for(const side of [-1,1]) {
      for(let i=0;i<4;i++) orb(dark,1.79+.41*i,6.39+i*1.31,side*.66,.47,.48,.24,6);
      for(let i=0;i<3;i++) orb(dark,1.38*i-1.39,4.86+(i%2-.5)*.71,side*(i===1?1.12:.93),.68,.62,.38);
      bar(dark,.15,3.13,11.62,side*.52,3.04,12.74,side*.71);
      orb(dark,3.04,12.74,side*.71,.24);
      orb(yellow,2.95,11.97,side*.91,.41,.27,.82);
    }
    orb(yellow,3.49,11.49,0,1.42,.99,1.04,10);
    orb(0xffd397,4.6,11,0,1.15,.65,.91);
    for(const side of [-1,1]) {
      orb(indigo,3.8,11.76,side*.95,.16,.23,.16);
      orb(dark,5.19,11.13,side*.64,.16);
    }
    bar(dark,.089,-1.9,5,0,-3.16,3.24,0);
    orb(dark,-3.16,3.17,0,.3,.68,.31);
  },shadow);
  row(43,44,7.99,brushTrees(model,true),.45,8);
  row(83,25,6.12,giraffe,.28,3);
  row(96,32,4.2,(x,y,z,a,s)=>giraffe(x,y,z,a+.17,s*.71),.17,4,.19);
  row(10,17.73,2.69,grass(model,0xffd559),.33,1);
  row(180,76,4.6,balloon(model,gold,scarlet));
};

function alpineRailway(model,L,outside,row) {
  // Free-standing viaducts stay parallel to the best clear stretches of
  // mountainside. The funicular shuttles between two snow-covered cabins.
  const span=model('mountain-railway',part=>{
    const {block,arch,post}=tools(part);
    for(let j=-4;j<=4;j++) {
      const x=j*16;
      block(0xaa6454,x,1,0,4.5,24,6.2);
      if(j<4) arch(0xe49069,x+8,6,0,7.9,2.47);
      for(const z of [-2.8,2.8]) post(indigo,x,14.33,z,.21,.21,3.61);
    }
    block(0x9a504a,0,12,0,134,3.5,6.4);
    block(white,0,14,0,134,.61,6.58);
    for(const z of [-2.8,2.8]) block(copper,0,16,z,133,.27,.32);
    for(const x of [-56,56]) {
      block(cedar,x,18.1,0,16,8,6);
      block(white,x,22.1,0,18,1.55,8);
      block(indigo,x,18.3,3,10,4,1);
    }
  });
  const train=model('red-mountain-express',part=>{
    const {block}=tools(part);
    for(const x of [-13,0,13]) {
      block(scarlet,x,17.36,0,12.45,4.61,4.32);
      block(ivory,x,19.77,0,12.6,.57,4.69);
      block(white,x,16.5,0,12.67,.57,4.46);
      for(const dx of [-4,0,4]) block(0x1d436e,x+dx,18.13,0,3.1,1.84,4.63);
      for(const dx of [-3.65,3.65]) part(drum(1.02,1.02,4,8).rotateX(PI/2),indigo,x+dx,15,0);
    }
  },{animate(o,p,t){o.translateX(27.8*sin(t*.62+p.phase));}});
  const stations = [];
  for(let k=0;k<11;k++) {
    const i = Math.round(k*L.N/11);
    for(const side of [-1,1]) {
      const x=L.px[i]+58*side*L.rx[i],z=L.pz[i]+58*side*L.rz[i],a=L.head[i]+PI/2*side;
      if (stations.some(p=>(p.x-x)**2+(p.z-z)**2<141**2)) continue;
      let clear=true;
      for(let j=-68;j<=68;j+=4) {
        if(!outside(x+j*cos(a),z-j*sin(a),9)) clear=false;
      }
      if(clear) {
        stations.push({x,z});
        for(let j=-64;j<=64;j+=8) row.reserve(x+j*cos(a),z-j*sin(a),6);
        span(x,4,z,a);train(x,4,z,a,1,k);break;
      }
    }
  }
}

districts['alpine-rail']=({model,row,L,outside})=>{
  alpineRailway(model,L,outside,row);
  const spruce=model('snow-firs',part=>{
    const {post}=tools(part);
    post(cedar,0,2,0,.43,.62,6);
    for(let j=0;j<3;j++) {
      const r=3.86-j*.74;
      post(0x125c6c,0,4.7+j*2.66,0,.08,r,5.4,9);
      post(white,0,5.64+j*2.66,0,.07,r*.88,5.6,9);
    }
  },shadow);
  const cabin=model('chalets',part=>{
    const {block}=tools(part);
    block(cedar,0,3.5,0,12,9,9);
    block(ivory,0,2.1,0,12.5,5.18,9.4);
    for(const sign of [-1,1]) {
      part(box(8.7,1.7,11.12).rotateZ(-sign*.38),0xc04c33,3.7*sign,8.34,0);
      part(box(8.9,.98,11.41).rotateZ(-sign*.38),white,3.7*sign,9.2,0);
      for(const y of [2.53,6.05]) {
        block(0xffc752,sign*3.3,y,4.72,2.25,1.87,.28);
        block(copper,sign*3.3,y,4.93,.22,2.11,.17);
      }
    }
    block(cedar,0,2.11,4.7,2.21,4.3,.42);
    block(cedar,2.4,9.7,1.1,1.91,5.63,2.2);
  });
  row(56,31,9.2,cabin,.26,3);
  row(13,21,3.8,spruce,.35,3);
  row(16,39,4.2,spruce,.54,5,.5);
};

districts['guilin-river']=({model,row,L})=>{
  piers(model,L);
  const pagoda3=pagoda(model,3);
  const cliff=model('karst-islets',part=>{
    const {post,cap}=tools(part);
    post(0x488883,0,14,0,9.5,13.1,36);
    cap(0x3d9958,0,31,0,10,13);
    for(let i=0;i<6;i++) cap(i%2?0x93ca47:0x2eae77,8*cos(i*PI/3),23+i*1.69,8*sin(i*PI/3),4,6);
    cap(0x53868b,8,-1,1,13,24);
  });
  row(53,54,19.91,cliff,.35,12);
  row(90,32,12.89,(x,y,z,a,s)=>pagoda3(x,y,z,a,s*.86),.1,3);
  row(39,24,5.84,boat(model,true),.27,3);
  const reeds=model('bamboo-groves',part=>{
    const {post}=tools(part);
    for(let j=-2;j<3;j++) {
      const h=8+sin(j*2.56)*2;
      post(0x50af49,j,h*.5,0,.11,.24,h+1,6);
      for(let i=0;i<4;i++) {
        const sign=i%2?1:-1;
        part(ball(.3,1.21,.24,6).rotateZ(sign*.92),0x9dda46,j-.79*sign,h-i*.65,0);
      }
    }
  },shadow);
  row(29,18,3.45,reeds,.13,1);
};

districts['outback-rush']=({model,row})=>{
  const monolith=model('striped-sandstone',part=>{
    const {post}=tools(part);
    for(let j=0;j<4;j++) {
      post(j%2?0xb34636:0xdb5e35,0,j*6,0,16-j*2,18-j*2,6.2,9);
      post(0xff935a,0,j*6+2.84,0,16-j*2,16.55-j*2,.93,9);
    }
    post(0xff8649,0,21,0,7,11,2.17,9);
  });
  const kangaroo=model('hopping-roos',part=>{
    const {orb,bar}=tools(part);
    const tan=0xdd8141;
    orb(tan,0,2.72,0,1.16,1.66,1.11);
    bar(tan,.69,0,3.3,0,1.23,5.21,0);
    orb(tan,1.48,5.45,0,1.15,.86,.81);
    orb(indigo,2.49,5.31,0,.3);
    bar(tan,.36,-.36,2.21,0,-4.58,.74,0);
    for(const j of [-1,1]) {
      orb(tan,.62,6.57,j*.48,.39,1.12,.26);
      orb(indigo,1.91,5.66,j*.72,.14);
      orb(tan,.54,2.16,j*.73,1.12,.97,.49);
      bar(tan,.29,.83,1.94,j*.81,-.73,.48,j*.81);
      orb(tan,.41,.37,j*.82,1.34,.28,.29);
      bar(tan,.2,.74,4.18,j*.51,2.12,3.61,j*.43);
    }
    orb(ivory,.86,2.77,.11,.53,.82,.88);
  },{shadow:true,animate(o,p,t){
    const v=Math.max(0,sin(2.2*t+p.phase));
    o.position.y+=v*2.32; o.rotation.z+=v*.12;
  }});
  row(72,62,18.6,monolith,.39,9);
  row(38,32,8.1,brushTrees(model,false),.36,5);
  row(55,22,5.05,kangaroo,.23,2);
  row(11,18.3,2.74,grass(model,0xebd352),.26,1);
};

districts['marrakesh-market']=({model,row,random})=>{
  const palace=model('mosaic-palace',part=>{
    const {orb,post,arch,block}=tools(part);
    block(0xf5935e,0,7.41,0,29,17.5,17);
    block(ivory,0,16.11,0,30,1.5,18.3);
    for(const x of [-10,0,10]) {
      const h=x?3.3:7, base=x?17:18;
      post(gold,x,base,0,h*1.01,h*1.05,3);
      orb(x?jade:0x26b0c2,x,base+1.3,0,h,h*1.28,h,14);
      post(gold,x,base+h*1.28+1.9,0,.09,.22,3.1);
      orb(gold,x,base+h*1.28+2.62,0,.61);
    }
    for(let j=-2;j<=2;j++) {
      const x=j*5.54;
      block(indigo,x,4.8,8.63,4.44,10.2,.5);
      arch(ivory,x,9.84,8.63,2.12,.61);
      for(const dx of [-2.4,2.4]) block(ivory,x+dx,4.8,8.91,.53,10,.52);
    }
    block(jade,0,14.47,8.79,28.8,1.24,.39);
    for(let i=-9;i<=9;i++) part(box(.7,.7,.28).rotateZ(.785),gold,i*1.45,14.42,9);
  });
  const stalls=[jade,scarlet,0xc8498c,blue].map(c=>model('market-'+c,part=>{
    const {block,post,orb}=tools(part);
    block(0xd46d43,0,3.08,0,9.7,7.7,6.28);
    block(cedar,0,3.31,3.2,8.12,4.99,.45);
    block(ivory,0,6.84,0,10.06,.62,6.98);
    awning(part,c,0,6.12,4.37,1.38);
    block(c,0,1.38,4.47,8.1,3.3,2.65);
    for(const x of [-3.56,3.56])post(gold,x,3.77,5.37,.16,.16,4.66);
    for(let j=-2;j<=2;j++) orb([gold,pink,0xabcc43,scarlet,0xf37321][j+2],j*1.18,3.23,4.69,.74,.86,.78);
  },shadow));
  row(174,64,11,bellTower(model,true),.29,12);
  row(55,46,17.29,palace,.2,3);
  row(13,23.7,6.1,choose(random,...stalls),.09,2);
  row(42,33,6.36,palmTree(model),.3,3);
  row(19,16.4,1.21,lamps(model,gold),.1,1);
  row(205,80,4,balloon(model,gold,jade),.23,10);
};
