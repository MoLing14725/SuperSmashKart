import * as THREE from 'three';
import { COURSE_ZONES, QUAY } from './race-rules.js';

const { smoothstep } = THREE.MathUtils;
const TAU = Math.PI * 2;
const navy = 0x162954, white = 0xfff9e8, cyan = 0x5dfaff, gold = 0xffbd22;
const [entry] = COURSE_ZONES.water[0], [, exit] = COURSE_ZONES.water[1];

// Connect successive cross sections. Rings run clockwise viewed from the stern.
// Duplicate the geometry at paint boundaries for crisp stripes.
function skin(rings) {
  const points = [], indices = [], n = rings[0].length;
  for (let j = 0; j < rings.length; j++) {
    for (let k = 0; k < n; k++) {
      points.push(...rings[j][k]);
      if (!j) continue;
      const a = (j - 1) * n + k, b = (j - 1) * n + (k + 1) % n;
      indices.push(a,b,b+n, a,b+n,a+n);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Twin hulls with an upswept bow, a dark waterline, and a white rubbing strip.
function pontoon(part, paint, accent) {
  const cuts = [
    // z, half-width, half-height, lift, outboard offset
    [-1.47,0,0,.06,.20],[-1.44,.18,.135,.06,.20],[-1.34,.27,.20,.03,.20],
    [-1.16,.30,.22,.01,.20],[-.62,.31,.22,0,.19],[.32,.30,.23,0,.17],
    [.86,.265,.22,.025,.14],[1.17,.20,.17,.09,.105],[1.39,.12,.125,.18,.06],[1.51,0,0,.28,.04],
  ];
  const ring = ([z,w,h,y,x], scale = 1) => Array.from({ length: 14 }, (_,i) =>
    [x + w * scale * Math.cos(TAU*i/14), y + h * scale * Math.sin(TAU*i/14), z]);
  part(skin(cuts.map(c => ring(c))), paint);
  for (const [start, end, color] of [[2,3,white],[6,7,accent],[7,8,gold]]) {
    part(skin([ring(cuts[start],1.022),ring(cuts[end],1.022)]), color);
  }
  const rail = new THREE.CatmullRomCurve3(cuts.slice(1).map(([z,w,,y,x]) => new THREE.Vector3(x + w,y,z)));
  part(new THREE.TubeGeometry(rail,18,.038,6,false), white);
  part(new THREE.TubeGeometry(rail,18,.046,6,false).translate(-.02,-.056,0), navy);
  part(new THREE.CapsuleGeometry(.09,1.35,3,8).rotateX(Math.PI/2).translate(-.085,-.012,.03), navy);
  // Short swept spray deflector on the stern, with a rear running light.
  part(new THREE.CapsuleGeometry(.074,.31,3,8).scale(.85,1,1.95).rotateX(-.56).translate(.34,.225,-.89), accent);
  part(new THREE.SphereGeometry(.133,12,8).scale(1,.91,.32).translate(.2,.062,-1.448), navy);
  part(new THREE.TorusGeometry(.11,.014,5,16).translate(.2,.062,-1.469), white);
  part(new THREE.SphereGeometry(.075,10,6).scale(1,.86,.4).translate(.2,.062,-1.48), cyan);
}

// A swept dive plane folds out of each drive pod. Local +X points outboard.
function divePod(part, paint, accent) {
  part(new THREE.CapsuleGeometry(.231,1.61,4,12).rotateX(Math.PI/2).translate(0,0,-.15), paint);
  part(new THREE.CylinderGeometry(.233,.245,.19,20).rotateX(Math.PI/2).translate(0,0,-1.205), white);
  part(new THREE.CircleGeometry(.227,20).rotateY(Math.PI).translate(0,0,-1.305), navy);
  part(new THREE.TorusGeometry(.225,.032,6,24).translate(0,0,-1.313), paint);
  part(new THREE.TorusGeometry(.201,.012,5,24).translate(0,0,-1.333), cyan);
  const stations = [
    // Span, depth above axle, leading and trailing edge.
    [-.135,.075,.65,-.87],[.23,.13,.51,-.91],[.54,.19,.12,-.98],
    [.63,.22,-.015,-.99],[.76,.29,-.25,-1.00],[.89,.41,-.53,-1.01],[.97,.55,-.77,-1.0],[.99,.66,-.96,-.96],
  ];
  const airfoil = ([x,y,lead,tail]) => {
    const h = .085 * Math.sqrt(lead - tail);
    return [[x,y,lead],[x,y+h,(lead*2 + tail)/3],[x,y+h*.28,tail],[x,y-h*.46,(lead + tail)/2]];
  };
  const colors = [paint,paint,white,accent,paint,cyan,cyan];
  for (let i=0; i<colors.length; i++) {
    part(skin([airfoil(stations[i]),airfoil(stations[i+1])]), colors[i]);
  }
  const rim = new THREE.CatmullRomCurve3(stations.map(s => new THREE.Vector3(...airfoil(s)[2])));
  part(new THREE.TubeGeometry(rim,14,.018,5,false), white);
}

function propeller(part) {
  for (let i=0; i<3; i++) {
    const a = i * TAU/3;
    const blade = new THREE.SphereGeometry(1,10,6).scale(.054,.081,.017)
      .rotateY(.43).rotateZ(-.34).translate(.014,.095,0).rotateZ(a);
    part(blade, gold);
  }
  part(new THREE.SphereGeometry(.056,12,8).scale(1,1,.86).translate(0,0,-.018), white);
}

// All assemblies are parented below the sprung body, so the normal kart
// animation, hit rotations, and shrink effects also drive the water equipment.
export function createAquaKarts(karts, material, paintedMesh) {
  const kits = new Map(), rigs = [];
  const rotor = paintedMesh(propeller);
  function mesh(parent, name, geo) {
    const m = new THREE.Mesh(geo,material);
    m.name = name;
    parent.add(m);
    return m;
  }
  for (const kart of karts) {
    const root = kart.model?.root ?? kart.bodyGroup;
    const { body = root, wheels = [] } = kart.model?.parts ?? {};
    const { color = 0x368bee, accent = white } = kart.character;
    const key = color + ':' + accent;
    if (!kits.has(key)) kits.set(key, {
      float: paintedMesh(part => pontoon(part,color,accent)),
      pod: paintedMesh(part => divePod(part,color,accent)),
    });
    const kit = kits.get(key);
    const sides = [];
    const anchors = kart.model?.anchors ?? {};
    for (const direction of [-1,1]) {
      const group = new THREE.Group(), suffix = direction === 1 ? 'L' : 'R';
      group.name = 'hydro-' + suffix;
      group.scale.x = direction;
      group.visible = false;
      body.add(group);
      const float = mesh(group,'pontoon',kit.float);
      const pod = mesh(group,'dive-pod',kit.pod);
      const screw = mesh(pod,'propeller',rotor);
      screw.position.z = -1.348;
      for (const [key,x,y,z] of [['wake',.27,-.18,-1.5],['propeller',0,0,-1.45]]) {
        const point = new THREE.Object3D();
        point.name = key + suffix;
        point.position.set(x,y,z);
        anchors[point.name] = point;
        group.add(point);
      }
      sides.push({group, float, pod, screw, direction});
    }
    rigs.push({kart,root,wheels,sides,anchors,active:false});
  }

  function retract(rig) {
    rig.active = false;
    rig.root.position.y = 0;
    for (const w of rig.wheels) { w.visible = true; w.scale.setScalar(1); }
    for (const {group} of rig.sides) group.visible = false;
  }
  function update(dt,time) {
    for (const rig of rigs) {
      const { kart,root,wheels,sides } = rig;
      const t = kart.trackT;
      // Distance-based deployment is reversible, including when backing onto
      // shore. A remote join halfway around the lap gets the right pose at once.
      const fork = kart.track.map === 'venice-tide' && kart.track.fork;
      let shore = Math.min(t - (fork?.[0] ?? entry), (fork?.[1] ?? exit) - t);
      if (fork) {
        const span=fork[1]-fork[0], d=t-fork[0];
        shore=Math.min(shore,Math.max(QUAY[0]*span-d,d-QUAY[1]*span));
      }
      const wet = fork && kart.motion?.kind !== 'water' ? 0 : smoothstep(shore*kart.track.length,0,10);
      if (!wet) {
        if (rig.active) retract(rig);
        continue;
      }
      rig.active = true;
      const dive = fork ? 0 : smoothstep(-kart.position.y,.1,1.2);
      const speed = Math.min(1.5,Math.abs(kart.speed)/38);
      const steer = kart.steerSmoothed * speed;
      const wave = Math.sin(time * 6 + kart.index) * (1 - dive) + Math.sin(time * 3 + kart.index) * dive;
      root.position.y = wet * (.055 + .024 * wave + dive * .09);
      for (const w of wheels) {
        w.visible = wet < .94;
        w.scale.setScalar(Math.max(.02,1-wet));
      }
      for (const {group,float,pod,screw,direction} of sides) {
        group.visible = true;
        group.position.set(direction*(.29+.38*wet),.27,0);
        float.visible = dive < 1;
        if (float.visible) {
          const size = wet * (1 - dive);
          float.scale.set(size,size,.24 + .76*wet);
          float.rotation.x = -.03 * speed + .014 * wave;
        }
        pod.visible = dive > 0;
        if (pod.visible) {
          pod.scale.set(dive,dive,1);
          pod.rotation.z = direction * steer * .12;
          screw.rotation.z = (screw.rotation.z + dt * (3 + speed*18 + steer*direction*3)) % TAU;
        }
      }
    }
  }
  function dispose() {
    for (const rig of rigs) {
      retract(rig);
      for (const {group} of rig.sides) group.removeFromParent();
      for (const name of ['wakeL','wakeR','propellerL','propellerR']) delete rig.anchors[name];
    }
    for (const kit of kits.values()) { kit.float.dispose(); kit.pod.dispose(); }
    rotor.dispose();
  }
  return {update, dispose};
}
