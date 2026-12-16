import * as THREE from 'three';
import { paintedMesh } from './adventure-features.js';

const { smoothstep } = THREE.MathUtils;
const navy = 0x182953, ivory = 0xfff8de, gold = 0xffb524;
const MIN_SPAN = 55;

// Local +X points outboard. Each station defines the span, lift, leading
// and trailing edges, plus the optional slant of a painted stripe.
function panel(part, stations, colors) {
  const section = [[0,0],[.05,.72],[.29,1],[.66,.74],[.97,.23],[1,0],[.93,-.19],[.29,-.38],[.05,-.34]];
  const n = section.length, indices = [];
  for (let i=0; i<n; i++) {
    const j = (i+1)%n;
    indices.push(i,i+n,j+n, i,j+n,j);
  }
  const rings = stations.map(([x,y,front,back,rake=0]) => section.flatMap(([u,v]) =>
    [x+u*rake, y+v*.12*Math.sqrt(front-back), front+(back-front)*u]));
  for (let i=0; i<colors.length; i++) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...rings[i],...rings[i+1]],3));
    g.setIndex(indices);
    g.computeVertexNormals();
    part(g,colors[i]);
  }
  for (const end of [0,-1]) {
    const cap = new THREE.BufferGeometry();
    cap.setAttribute('position',new THREE.Float32BufferAttribute(rings.at(end),3));
    const faces = [];
    for (let i=1; i<n-1; i++) {
      if (end === 0) faces.push(0,i,i+1);
      else faces.push(0,i+1,i);
    }
    cap.setIndex(faces);
    cap.computeVertexNormals();
    part(cap,colors.at(end));
  }
}

// All four profiles use the same two hinges and folding travel as the stock wing.
function sportWing(paint, style) {
  const ink = [0,0x09cfe2,0xff8928,0xffc331,0xff7455][style];
  const rib = (part, a, b, r, color) => {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
    const curve = new THREE.LineCurve3(from,to);
    part(new THREE.TubeGeometry(curve,1,r,6,false),color);
  };
  const spar = paintedMesh(part => {
    part(new THREE.CapsuleGeometry(.059,.48,2,8).rotateZ(Math.PI/2).translate(-.155,-.016,-.39),navy);
    panel(part,[[0,0,.11,-.72],[.31,.04,.165,-.91],[.42,.062,.135,-.92],
      [1,.17,-.1,-1.01],[1.18,.204,-.17,-1.03]],[navy,ivory,paint,ink]);
    rib(part,[0,0,-.22],[1.13,.2,-.46],.048,ivory);
    if (style===3) {
      panel(part,[[.18,.64,.13,-.62],[.83,.674,.12,-.69],[1.17,.693,.045,-.76]],[paint,ivory]);
      for (const x of [.34,1.04]) rib(part,[x,.1,-.48],[x,.71,-.27],.033,navy);
    }
    if (style===4) {
      for (const z of [.19,-1.13]) rib(part,[.06,0,-.39],[.32,1.89,z],.024,navy);
      panel(part,[[-.5,1.815,.39,-1.22],[.09,1.89,.39,-1.22],[.39,1.91,.45,-1.28],[.82,1.845,.418,-1.215],[1.14,1.741,.36,-1.16]],[ivory,ink,ivory,paint]);
    }
  });
  const tip = paintedMesh(part=>{
    if (style===1) {
      panel(part,[[0,0,.116,-.71],[.15,.02,.044,-.744],[.56,.034,-.29,-.828],
        [1.18,.02,-.788,-.992],[1.45,.086,-1.01,-1.081]],[navy,ink,ivory,paint]);
      part(new THREE.CapsuleGeometry(.075,.7,3,10).rotateX(Math.PI/2).translate(.34,.035,-.45),navy);
      part(new THREE.TorusGeometry(.073,.014,5,12).translate(.34,.035,-.82),ink);
    } else if (style===2) {
      // Two scalloped lobes and pale eyespots.
      for(const [z,scale] of [[.012,1],[-.695,.77]]) {
        panel(part,[[0,0,.03+z,-.41+z],[.35,.13,.22+z,-.42+z],[.83*scale,.492,.56+z,-.373+z],
          [1.09*scale,.747,.49+z,-.21+z],[1.18*scale,.808,.396+z,.21+z]],[navy,ink,paint,navy]);
        for (const [x,y,r,c] of [[.89,.6,.122,navy],[.897,.61,.073,ivory]]) {
          part(new THREE.SphereGeometry(r,12,8).scale(scale,.4,1).rotateZ(.78).translate(x*scale,y,.11+z),c);
        }
      }
    } else if (style===3) {
      for (const h of [0,.49]) {
        panel(part,[[0,h,.15,-.69],[.6,h+.056,.13,-.654],[.74,h+.067,.11,-.645],
          [1.1,h+.075,.057,-.612],[1.27,h+.09,-.1,-.41]],[paint,ivory,ink,navy]);
      }
      for(const z of [.015,-.52]) rib(part,[.87,.04,z],[.76,.58,z],.03,navy);
    } else {
      panel(part,[[0,1.55,.64,-.89],[.44,1.394,.53,-.79],[.81,1.152,.396,-.73],
        [1.1,.86,.275,-.554],[1.28,.45,.154,-.434]],[ink,ivory,paint,ink]);
      for(const z of [.10,-.409]) rib(part,[.09,.01,-.44],[1.26,.47,z],.021,navy);
      part(new THREE.SphereGeometry(.081,10,6).translate(.09,.021,-.44),gold);
    }
  });
  return {spar,tip};
}

function wingKit(paint) {
  // A spar rotates out of each side pod. Its sleeve houses a thinner
  // telescoping panel, with the joint just beyond the rear wheel.
  const spar = paintedMesh(part => {
    part(new THREE.CapsuleGeometry(.059,.48,2,8).rotateZ(Math.PI/2).translate(-.155,-.016,-.39),navy);
    panel(part,[
      [0,0,.11,-.76],[.29,.05,.09,-.88],[.37,.06,.07,-.89],
      [1.10,.19,-.15,-1.02],[1.18,.204,-.17,-1.03],
    ],[navy,ivory,paint,navy]);
    part(new THREE.CylinderGeometry(.115,.128,.22,12).translate(.09,0,-.23),navy);
    part(new THREE.CylinderGeometry(.076,.076,.04,10).translate(.09,.117,-.23),gold);
    part(new THREE.CapsuleGeometry(.066,.67,2,8).rotateZ(-1.18).translate(.32,-.027,-.35),navy);
    part(new THREE.CapsuleGeometry(.067,.8,2,8).rotateX(Math.PI/2).translate(.74,.18,-.46),ivory);
    part(new THREE.SphereGeometry(.08,8,5).translate(.74,.18,-.9),navy);
    part(new THREE.SphereGeometry(.056,8,5).translate(.74,.18,-.959),0x83ffff);
  });
  const tip = paintedMesh(part => {
    panel(part,[
      [0,0,.085,-.69],[.26,.046,-.008,-.73,.17],[.41,.074,-.063,-.75,.17],
      [.55,.096,-.11,-.77,.17],[.63,.11,-.14,-.78,.17],[1.015,.204,-.33,-.83],
      [1.12,.27,-.41,-.84],[1.23,.47,-.56,-.85],[1.26,.52,-.64,-.81],
    ],[paint,ivory,gold,ivory,paint,navy,paint,ivory]);
  });
  return { spar, tip };
}

export function createGliders(karts, spans, length) {
  // Skip short jumps. A fixed span threshold keeps braking, hits and
  // network corrections to speed from toggling wings halfway across a gap.
  if (!spans.some(([a,b]) => (b-a)*length >= MIN_SPAN)) return;
  const material = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.39,side:THREE.DoubleSide});
  const kits = new Map();
  const rigs = karts.map(kart => {
    const color = kart.model?.livery?.color ?? 0x368bee;
    const style = kart.model?.equipment?.wing ?? 0;
    const key = color * 5 + style;
    if (!kits.has(key)) kits.set(key,style ? sportWing(color,style) : wingKit(color));
    const kit = kits.get(key);
    const root = new THREE.Group();
    root.name = 'glider';
    root.visible = false;
    (kart.model?.parts?.body ?? kart.model?.root ?? kart.bodyGroup).add(root);
    const sides = [-1,1].map(side => {
      const spar = new THREE.Mesh(kit.spar,material);
      const tip = new THREE.Mesh(kit.tip,material);
      spar.scale.x = side;
      spar.add(tip);
      root.add(spar);
      return {side,spar,tip};
    });
    return {kart,root,sides};
  });

  function update() {
    for (const {kart,root,sides} of rigs) {
      // Use the presented position for both local and remote racers.
      // The two rigid pieces nest in reverse before the wheels touch down.
      const flight = kart.flightPose;
      const phase = flight && flight.span >= MIN_SPAN ? Math.min(flight.from/20, (flight.to-1)/17) : 0;
      root.visible = phase > 0;
      if (!root.visible) continue;
      const fold = kart.wingFold ?? 0;
      const open = smoothstep(phase,0,.72);
      const extend = smoothstep(phase,.24,1) * (1 - fold);
      const load = Math.sin(Math.PI * Math.min(1, flight.from / 30)) ** 2;
      for (const {side,spar,tip} of sides) {
        spar.position.set(side*(.24+.25*open), .42+.18*open, .47-.08*open);
        // The loaded wing flexes into a turn. On impact the tips pull
        // inward first and the spars sweep back without detaching.
        const flex = open * (.07 * load - side * kart.tiltGroup.rotation.z * .15 + .23 * fold);
        spar.rotation.set(0,side*(1.09*(1-open) + .62*fold*open),side*(flex-.16*(1-open)),'YXZ');
        tip.position.set(1.13*extend,.195*extend,-.29*extend);
      }
    }
  }
  function dispose() {
    for (const {root} of rigs) root.removeFromParent();
    for (const {spar,tip} of kits.values()) { spar.dispose(); tip.dispose(); }
    material.dispose();
  }
  return { update, dispose };
}
