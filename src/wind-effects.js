// One transparent batch per sector. Travel is the integral of the same
// sinusoid used by the room, so slowing, stopping and reversing agree even
// if a client joins mid-race. The race clock is the only animation input.
import * as THREE from 'three';

const tau = Math.PI*2;
const vertexShader = /* glsl */`
  uniform vec3 flow; // signed force, integrated travel, phase in radians
  attribute vec4 road; // local right, left and right distances to rails
  attribute vec4 shape; // local x, y, ribbon edge coordinate, flutter seed
  attribute vec2 drift; // initial position, travel rate
  attribute vec4 tint;
  varying vec4 ink;
  varying float edge;
  void main() {
    float force = abs(flow.x);
    float width = road.z + road.w;
    float progress = fract(drift.x + flow.y * drift.y);
    float lane = mix(-road.z - 6., road.w + 6., progress);
    float flutter = shape.w + 3. * flow.z;
    vec2 xy = shape.xy;
    if (shape.z != 0.) {
      // The curl leads. The tail shortens as the gust dies down.
      xy.x *= sign(flow.x) * (.55 + .45 * force);
      xy.y += .17 * sin(flutter + .69 * xy.x);
    } else {
      // Petals roll, pitch and tumble while crossing the same bank.
      float a = flutter + 9. * flow.z;
      xy.y *= .58 + .42 * cos(a * 2.);
      xy = mat2(cos(a),sin(a),-sin(a),cos(a)) * xy;
      xy.y += .43 * sin(flutter + 2. * flow.z);
    }
    lane += xy.x;
    vec3 p = position + vec3(road.x * lane, xy.y, road.y * lane);
    vec4 view = modelViewMatrix * vec4(p, 1.);
    float dist = -view.z;
    float visibility = smoothstep(4.4,10.,dist) * (1. - smoothstep(34.,84.,dist));
    visibility *= smoothstep(0.,.13 * width,min(lane + road.z,road.w - lane));
    ink = vec4(tint.rgb, tint.a * visibility * smoothstep(.045,.82,force));
    edge = shape.z;
    gl_Position = projectionMatrix * view;
  }
`;

const fragmentShader = /* glsl */`
  varying vec4 ink;
  varying float edge;
  void main() {
    gl_FragColor = vec4(ink.rgb, ink.a * (1. - smoothstep(.34,1.,abs(edge))));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Give each stroke its own width profile. A short parallel stroke makes
// the wind readable in fast turns when the curled tip is outside the view.
function brush(points, width, alpha, color, vertex) {
  const end = points.length - 1;
  for (let i = 0; i <= end; i++) {
    const u = i/end;
    const [x,y] = points[i];
    const a = points[Math.max(0,i-1)], b = points[Math.min(end,i+1)];
    const dx = b[0]-a[0], dy = b[1]-a[1];
    const weight = Math.sin(Math.PI * u)**.67;
    const scale = width * weight / Math.hypot(dx,dy);
    for (const side of [-1,1]) {
      vertex(x-side*dy*scale,y+side*dx*scale,side,color,alpha*weight, i>0 && side===1);
    }
  }
}

function stroke(vertex, length, radius, bend, color) {
  const points = [];
  for (let k=0;k<=16;k++) {
    const u=k/16;
    points.push([(u-.5)*length, bend*.24*Math.sin(tau*u)]);
  }
  if (radius>0) for (let k=1;k<=22;k++) {
    const u=k/22, a=u*7.7;
    const r=radius*(1-.62*u);
    points.push([length*.5+Math.sin(a)*r,bend*(radius-Math.cos(a)*r)]);
  }
  brush(points,.136,.91,color,vertex);
  const echo = [];
  for (let k=0;k<=10;k++) {
    const u=k/10;
    echo.push([(u*.7-.42)*length,bend*(.22*Math.sin(tau*(u*.7+.08))-.24)]);
  }
  brush(echo,.074,.72,color,vertex);
}

// Pinwheels from world-props are merged into a single local-space mesh.
// Keep both masts planted on their shoulders. Only the blades turn.
function rotors(geometry, left, right) {
  const {position:p, normal:n} = geometry.attributes;
  const blades=[];
  for (let i=0;i<p.count;i++) {
    const side = Math.sign(p.getX(i)), centre=side*(side>0?left:right);
    const x=p.getX(i) - side*12.7, y=p.getY(i)-5.88;
    p.setX(i,centre+x);
    if (p.getZ(i)<-.4) blades.push({i,x,y,centre,nx:n.getX(i),ny:n.getY(i)});
  }
  p.setUsage(THREE.DynamicDrawUsage);
  n.setUsage(THREE.DynamicDrawUsage);
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius += 1;
  return angle=>{
    const c=Math.cos(angle), s=Math.sin(angle);
    for (let j=0;j<blades.length;j++) {
      const {i,x,y,centre,nx,ny}=blades[j];
      p.setXY(i,centre+x*c-y*s,5.88+x*s+y*c);
      n.setXY(i,nx*c-ny*s,nx*s+ny*c);
    }
    p.needsUpdate=n.needsUpdate=true;
  };
}

export function crosswind(L,t,span,flags,addMesh,mat) {
  const index = Math.round(t*L.N);
  const turn = rotors(flags.geometry,L.wallL[index],L.wallR[index]);
  const field = L.map === 'dutch-windmills';
  const wind = new THREE.Color(field ? 0xe1fffe : 0xfff6cf);
  const petals = (field ? [0xff4260,0xffdc4e,0xff8fc0] : [0xffbd51,0xff8834,0xffdf83]).map(c=>new THREE.Color(c));
  const positions=[], road=[], shape=[], drift=[], tint=[], indices=[];
  // One gust and three tumbling petals per four metres of actual road.
  const count = Math.ceil(2*span*L.length/4);
  let seed = index;
  const random = () => (seed = Math.imul(seed,16807)>>>0)/4294967296;
  const geo = new THREE.BufferGeometry();
  let reach=0;
  for (let j=0;j<count*4;j++) {
    const petal = j>=count;
    const u = (j%count+.12+.76*random())/count;
    const i = Math.round((t+span*(2*u-1))*L.N);
    reach=Math.max(reach,L.wallL[i],L.wallR[i]);
    const lane = (j*.618+.13*random())%1, speed = .5+.16*random();
    const height = petal ? .68+random()*2.35 : (j%2 ? .55+random()*.45 : 1.17+random()*1.65);
    const phase = tau*random();
    function vertex(x,y,e,color,alpha,join) {
      const k = positions.length/3;
      positions.push(L.px[i],L.py[i]+height,L.pz[i]);
      road.push(L.rx[i],L.rz[i],L.wallL[i],L.wallR[i]);
      shape.push(x,y,e,phase);
      drift.push(lane,speed);
      tint.push(color.r,color.g,color.b,alpha);
      if (join) indices.push(k-3,k-2,k,k-3,k,k-1);
    }
    if (petal) {
      const r=.13+.11*random(), color=petals[j%3];
      for (let k=0;k<=4;k++) {
        const u=k/4, x=(2*u-1)*r, y=Math.sin(Math.PI*u)*r*(field ? .64 : .46);
        vertex(x,-y,0,color,.94,false);
        vertex(x,y,0,color,.94,k>0);
      }
    } else {
      const curl = j%3===1 ? .57+.42*random() : 0;
      stroke(vertex,4.8+5.3*random(),curl,height>2.1 ? -1 : 1,wind);
    }
  }
  for (const [name,data,size] of [['position',positions,3],['road',road,4],['shape',shape,4],['drift',drift,2],['tint',tint,4]]) {
    geo.setAttribute(name,new THREE.Float32BufferAttribute(data,size));
  }
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  geo.boundingSphere.radius+=reach+1;
  const flow=new THREE.Vector3();
  const material=mat(new THREE.ShaderMaterial({
    uniforms:{flow:{value:flow}}, vertexShader, fragmentShader,
    side:THREE.DoubleSide, transparent:true, depthWrite:false, forceSinglePass:true,
  }));
  const mesh=addMesh(geo,material,{name:'crosswind',receive:false});
  mesh.renderOrder=1;
  function update(z) {
    const phase=z.phase*tau, travel=-Math.cos(phase);
    mesh.visible=Math.abs(z.wave)>.045;
    flow.set(z.wave,travel,phase);
    turn(5.8*travel);
  }
  return {mesh,update};
}
