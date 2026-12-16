import * as THREE from 'three';
import { ROAD_BANKS, roadHalf } from './race-rules.js';

// Physics uses distance, lateral travel and clearance in the local road plane.
// Each ring of the rendered deck and all objects on it share this moving frame.
const BANKS = {
  'iceland-lights':  { degrees:360, roll:true, colors:[0x4de4e2,0xaa8dff] },
  'marrakesh-market':{ degrees:-78, colors:[0x39d3c7,0xffbc48] },
  'rio-carnival':   { degrees:-86, hold:.22, colors:[0x55ffe1,0xffba45] },
  'outback-rush':   { degrees:78, hold:.10, colors:[0xffcf62,0x5bdeff] },
  'mexico-fiesta':  { degrees:75, hold:.12, colors:[0xff7aae,0xffe15b] },
};

export function createRoadFrame(map, length, N, bend, project, tangentY) {
  const spec = BANKS[map];
  if (!spec) return null;
  const [from,to] = ROAD_BANKS[map];
  const {degrees,roll,colors,hold=0} = spec;
  const span = to-from, radians = THREE.MathUtils.degToRad(degrees);
  // Ease on and off the near-vertical wall, holding the bank through
  // the apex. The derivative vanishes at both ends of each transition.
  const ramp = (1-hold)/2;
  const phase = u => Math.min(u,1-u)/ramp;
  function angle(u) {
    if (roll) return radians*u*u*(3-2*u);
    const f = phase(u);
    return f>=1 ? radians : radians*(1-Math.cos(Math.PI*f))/2;
  }
  function rate(u) {
    if (roll) return radians*6*u*(1-u)/(length*span);
    const f = phase(u);
    const sign = u<.5 ? 1 : -1;
    return f>=1 ? 0 : sign*radians*Math.PI*Math.sin(Math.PI*f)/(2*ramp*length*span);
  }
  const sin = new Float32Array(N), cos = new Float32Array(N).fill(1);
  const first = Math.ceil(from*N), last = Math.floor(to*N);
  for (let i=first; i<=last; i++) {
    const a = angle((i/N-from)/span);
    sin[i] = Math.sin(a);
    cos[i] = Math.cos(a);
  }

  const q = new THREE.Quaternion(), tilt = new THREE.Quaternion();
  const axis = new THREE.Vector3(), pivot = new THREE.Vector3(), shift = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  // Return a transient transform. Pitch the outside wheels as the bank changes,
  // keeping a kart away from the centreline tangent to its own strip of road.
  function at(p, hint) {
    if (hint !== undefined && (hint<from-.01 || hint>to+.01)) return null;
    const {s,rx,rz,lat,cx,y,cz,a,b,f} = project(p.x,p.z,hint,p.y);
    const t = s/N;
    if (t<=from || t>=to || Math.abs(lat)>22 || Math.abs(p.y-y)>25) return null;
    const u = (t-from)/span, r = angle(u), c = Math.cos(r);
    const k = bend[a] + f*(bend[b]-bend[a]);
    // The chassis already follows the longitudinal grade. Only its
    // projection onto the bank normal still contributes to local pitch.
    const ty = tangentY ? tangentY[a]+f*(tangentY[b]-tangentY[a]) : 0;
    const grade = ty/Math.sqrt(1-ty*ty);
    const pitch = Math.atan2(grade*c-lat*rate(u),1+k*lat*c) - Math.atan2(grade,1+k*lat);
    q.setFromAxisAngle(axis.set(rz,0,-rx),r);
    q.multiply(tilt.setFromAxisAngle(axis.set(rx,0,rz),pitch));
    pivot.set(cx+rx*lat,y,cz+rz*lat).applyQuaternion(q);
    shift.set(cx+rx*lat*c, y-lat*Math.sin(r), cz+rz*lat*c).sub(pivot);
    return matrix.makeRotationFromQuaternion(q).setPosition(shift);
  }

  // Capture the actual lane after any contact displacement. project() reuses
  // a scratch object, so save the basis before the next road query.
  const lane = {};
  function readLane(p,hint) {
    const {rx,rz,lat} = project(p.x,p.z,hint,p.y);
    lane.rx = rx;
    lane.rz = rz;
    lane.lat = lat;
    lane.heading = Math.atan2(rz,-rx);
    return lane;
  }
  function advance(kart,dt,start) {
    const {position:p,velocity:v} = kart;
    const lateral = start.lat + (start.rx*v.x + start.rz*v.z)*dt;
    const next = project(p.x+v.x*dt,p.z+v.z*dt,kart.trackT,p.y);
    p.x = next.cx + next.rx*lateral;
    p.z = next.cz + next.rz*lateral;
    // Rotate momentum with the road, without creating tire slip or changing speed.
    const c = next.rx*start.rx + next.rz*start.rz;
    const s = next.rx*start.rz - next.rz*start.rx;
    kart.heading += Math.atan2(s,c);
    v.set(c*v.x+s*v.z, v.y, c*v.z-s*v.x);
  }

  const changed = [], savedCamera = new THREE.Matrix4(), savedUp = new THREE.Vector3();
  function place(node, transform) {
    if (!transform || !node?.visible || !node.matrixAutoUpdate) return;
    node.updateMatrix();
    node.matrix.premultiply(transform);
    node.matrixAutoUpdate = false;
    changed.push(node);
  }
  // Apply only during drawing. Physics, network snapshots, the map and
  // particle emitters always read the unmodified local positions.
  function render(world,camera,composer,dt) {
    const player = world.player, fx = world.effects;
    let turned = false;
    try {
      for (const kart of world.karts) place(kart.object3D,at(kart.position,kart.trackT));
      for (const holder of world.items?.group.children ?? []) {
        if (holder.visible) place(holder,at(holder.position));
      }
      const anchor = player && at(player.position,player.trackT);
      if (anchor) {
        camera.updateMatrix();
        savedCamera.copy(camera.matrix);
        savedUp.copy(camera.up);
        turned = true;
        camera.applyMatrix4(anchor);
        camera.up.transformDirection(anchor);
        camera.updateMatrixWorld();
        // Short-lived exhaust and smoke are emitted in the chase frame.
        // Contact shadows and skid marks already store their own road frames.
        if (fx) for (const node of fx.group.children) {
          if (node!==fx.contacts && node!==fx.tireMarks.mesh && node!==fx.streakMesh) place(node,anchor);
        }
      }
      composer.render(dt);
    } finally {
      for (const node of changed) {
        node.matrixAutoUpdate = true;
        node.updateMatrix();
      }
      changed.length = 0;
      if (turned) {
        savedCamera.decompose(camera.position,camera.quaternion,camera.scale);
        camera.up.copy(savedUp);
        camera.updateMatrixWorld();
      }
    }
  }

  // Different coloured guide rails keep the two edges legible upside down.
  function trim(extrude,addMesh,mat) {
    for (const side of [-1,1]) {
      const geo=extrude(first,last,i=>{
        const x=side*(roadHalf(map,i/N)+1.14);
        return [[x,.62],[x,.85]];
      },{step:2});
      addMesh(geo,mat(new THREE.MeshBasicMaterial({color:colors[side>0?1:0], side:THREE.DoubleSide})),
        {name:'bank-guide',receive:false});
    }
  }
  return { first, last, sin, cos, at, render, trim, readLane, advance };
}
