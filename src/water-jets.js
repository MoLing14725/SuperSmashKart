import * as THREE from 'three';

// One batch per fountain. The arc ribbons, ballistic spray and pool ripples
// all run off the same clock, without spawning scene objects every frame.
const STREAM = 0, DROP = 1, POOL = 2, FOAM = 3, MIST = 4;
const tau = 2 * Math.PI;
const { sin, cos } = Math;

function waterGeometry(distant, build) {
  const positions = [], path = [], params = [], uv = [], indices = [];
  const vertex = (x,y,z, dx,dy,dz,size, role,seed,rate, u,v,fall=0) => {
    positions.push(x,y,z);
    path.push(dx,dy,dz,size);
    params.push(role,seed,rate,fall);
    uv.push(u,v);
  };
  function quad(x,y,z, dx,dy,dz,size, role,seed,rate,fall=0) {
    const i = positions.length / 3;
    for (const u of [-1,1]) for (const v of [-1,1]) {
      vertex(x,y,z,dx,dy,dz,size,role,seed,rate,u,v,fall);
    }
    indices.push(i,i+1,i+2,i+2,i+1,i+3);
  }
  function pool(x,y,z,radius,foam=false,seed=0) {
    quad(x,y,z,0,0,0,radius,foam?FOAM:POOL,seed,0);
  }
  function spray(x,y,z,count,radius,height,size,rate,seed) {
    for (let i=0;i<count;i++) {
      const a = i*2.4+seed, s = (i*.618+seed)%1;
      const r = radius*(.46+.54*s);
      const delay = (i*.373 + seed*.21)%1;
      quad(x,y,z,r*cos(a),height*(1-.6*s),r*sin(a),size*(.6+s),DROP,delay,rate*(.8+.4*s));
    }
  }
  function mist(count,height,radius) {
    for (let i=0;i<count;i++) {
      const a=i*2.4;
      quad(0,0,0,radius*cos(a),height*(.87+.15*sin(i*7)),radius*sin(a),
        .52+.22*cos(i*11),MIST,i/count,.65+.14*cos(a));
    }
  }
  // A parabola from one ring to the next. The tangent gives the projected
  // width direction. Broken jets become individual drops near the apex.
  function arc(a,r0,y0,r1,y1,height,width,end=1) {
    const steps = distant ? 6 : Math.ceil(end*16);
    const dx = (r1-r0)*cos(a), dz = (r1-r0)*sin(a);
    const x = r0*cos(a), z = r0*sin(a);
    for (let j=0;j<=steps;j++) {
      const t = j/steps*end, i = positions.length/3;
      const y = y0+(y1-y0)*t + height*4*t*(1-t);
      const dy = y1-y0+height*4*(1-2*t);
      const size = width*(end<1 ? 1-.92*(j/steps)**3 : .94+.2*cos(t*tau));
      for (const edge of [-1,1]) {
        vertex(x+dx*t,y,z+dz*t,dx,dy,dz,size,STREAM,a,end,t,edge);
      }
      if (j) indices.push(i-2,i-1,i,i,i-1,i+1);
    }
    const n = distant ? 3 : end<1 ? 9 : 4;
    for (let j=0;j<n;j++) {
      const s = (j*.618+a)%1, b = a+(s-.5)*.35;
      const r = (r1-r0)*(.91+.24*s);
      quad(x,y0,z,r*cos(b),height*(.94+.19*s),r*sin(b),.045+.045*s,DROP,s,.86+.27*s,y1-y0);
    }
  }
  build({arc,spray,pool,mist});
  const g = new THREE.BufferGeometry();
  g.setIndex(indices);
  for (const [name,array,n] of [['position',positions,3],['path',path,4],['params',params,4],['uv',uv,2]]) {
    g.setAttribute(name,new THREE.Float32BufferAttribute(array,n));
  }
  g.computeBoundingSphere();
  g.boundingSphere.radius += 2;
  return g;
}

const vertexShader = /* glsl */`
  uniform float clock, power, warning;
  attribute vec4 path;
  attribute vec4 params;
  varying vec2 vUv;
  varying float role, alpha, phase, pulse;
  void main() {
    float t = clock;
    float lift = power;
    mat4 mv = modelViewMatrix;
    #ifdef USE_INSTANCING
      t += dot(instanceMatrix[3].xz,vec2(.13,.31));
      lift = .015 + .985 * smoothstep(-.16,.92,sin(t*1.31));
      mv *= instanceMatrix;
    #endif
    float scale = length(mv[0].xyz);
    role = params.x;
    float seed = params.y;
    phase = t + seed;
    pulse = warning;
    vUv = uv;
    vec3 p = position;
    alpha = 1.;
    vec2 offset = vec2(0.);
    if (role < .5) {
      float wave = sin(uv.x*24.-t*13.+seed*8.);
      float broken = 1.-step(.99,params.z);
      p.y *= lift*(1.+broken*.14*sin(t*7.+seed*13.)+.018*wave);
      vec3 tangent = mat3(mv)*(path.xyz*vec3(1.,lift,1.));
      vec2 side = vec2(-tangent.y,tangent.x);
      offset = side/max(.001,length(side))*path.w*uv.y*scale*(1.+.18*wave);
      alpha = smoothstep(.015,.28,lift);
    } else if (role < 1.5) {
      float age = fract(t*params.z+seed);
      p.xz += path.xz*age;
      p.y += params.w*age + 4.*path.y*age*(1.-age);
      p.y *= lift;
      alpha = smoothstep(.01,.18,lift)*(1.-smoothstep(.77,1.,age));
      offset = uv*path.w*scale*vec2(.85,1.+abs(age-.5)*1.6);
    } else if (role > 3.5) {
      float age = fract(t*params.z+seed);
      p.xz += path.xz*age*age;
      p.y = path.y*lift*(1.-(1.-age)*(1.-age));
      offset = uv*scale*path.w*(.45+age);
      alpha = smoothstep(.05,.4,lift)*smoothstep(.12,.63,age)*(1.-smoothstep(.68,1.,age));
    } else {
      p.xz += uv*path.w;
    }
    vec4 eye = mv*vec4(p,1.);
    eye.xy += offset;
    gl_Position = projectionMatrix * eye;
  }`;

const fragmentShader = /* glsl */`
  varying vec2 vUv;
  varying float role, alpha, phase, pulse;
  void main() {
    vec3 cyan = vec3(.025,.62,.97);
    vec3 foam = vec3(.82,1.,1.);
    vec3 col;
    float a = alpha;
    if (role < .5) {
      float u = vUv.x*27.-phase*13.;
      float x = vUv.y;
      float glint = smoothstep(.25,.83,sin(u+2.*x));
      float line = 1.-smoothstep(.03,.34,abs(x+.38+.12*sin(u)));
      float rim = smoothstep(.62,.94,abs(x));
      col = mix(cyan,foam,.16+.15*glint+.67*max(rim,line));
      a *= (.78+.18*glint-.29*abs(x))*(1.-smoothstep(.86,1.,abs(x)));
    } else if (role < 1.5) {
      float r = length(vUv);
      col = mix(foam,cyan,.63*r);
      a *= 1.-smoothstep(.54,1.,r);
    } else if (role > 3.5) {
      col = foam;
      a *= .46*(1.-smoothstep(.0,1.,length(vUv)));
    } else {
      float r = length(vUv);
      float ripple = sin(r*24.-phase*8.+.45*sin(vUv.x*15.+phase*4.));
      if (role < 2.5) {
        float rim = smoothstep(.84,.99,r);
        col = mix(vec3(.015,.27,.68),cyan,.45+.25*ripple);
        col = mix(col,foam,max(.52*smoothstep(.82,1.,ripple),rim));
        col = mix(col,vec3(1.,.39,.04),pulse*rim);
        a *= .88*(1.-smoothstep(.96,1.,r));
      } else {
        float ring = smoothstep(.58,.98,ripple);
        col = foam;
        a *= (1.-smoothstep(.08,1.,r))*(.37+.59*ring);
      }
    }
    gl_FragColor = vec4(col,a);
    #include <colorspace_fragment>
  }`;

function water(geometry) {
  const uniforms = {clock:{value:0},power:{value:1},warning:{value:0}};
  const material = new THREE.ShaderMaterial({
    uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false,
    side:THREE.DoubleSide,forceSinglePass:true,
  });
  return {geometry,material,uniforms};
}

export function fountainWater(radius) {
  return water(waterGeometry(false,({pool,arc,spray})=>{
    pool(0,1.31,0,radius-.82);
    pool(0,3.71,0,1.51);
    for (let i=0;i<8;i++) {
      const a = i*tau/8, b = a+tau/16;
      const r = radius-1.38;
      pool(r*cos(a),1.33,r*sin(a),.54,true,a);
      pool(cos(b),3.73,sin(b),.41,true,b);
      arc(a,1.4,3.68,r,1.27,1.22,.13);
      arc(b,.06,5.12,1.06,3.68,1.38,.10);
      spray(r*cos(a),1.33,r*sin(a),8,.52,.39,.068,2.1,a);
      spray(cos(b),3.74,sin(b),5,.39,.26,.051,2.4,b);
    }
    arc(0,0,5.19,.04,5.19,1.8,.16,.51);
    spray(0,5.25,0,30,.72,2.05,.079,1.2,0);
  }));
}

export function geyserWater(distant=false,radius=3.6) {
  return water(waterGeometry(distant,({pool,arc,spray,mist})=>{
    if (!distant) {
      pool(0,.06,0,radius);
      pool(0,.09,0,2.65,true);
    }
    const n = distant ? 7 : 13;
    for (let i=0;i<n;i++) {
      const tall = i%3===0;
      const h = (tall ? 5.3 : 2.2)+.97*sin(i*11.);
      arc(i*2.4,.13,0,tall?1.7:3.1,0,h,tall?.41:.23,.39+.1*cos(i*4.7));
    }
    if (!distant) {
      mist(36,5.9,1.8);
      mist(22,1.55,2.5);
      spray(0,.1,0,76,3.68,1.38,.13,1.13,.12);
      spray(0,.1,0,62,2.62,7.55,.12,.83,.37);
    }
  }));
}
