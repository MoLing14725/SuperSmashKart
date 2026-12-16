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

function wingKit(paint) {
  // A spar rotates out of each side pod. Its sleeve houses a thinner
  // telescoping panel, with the joint just beyond the rear wheel.
  const spar = paintedMesh(part => {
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
    const color = kart.character?.color ?? 0x368bee;
    if (!kits.has(color)) kits.set(color,wingKit(color));
    const kit = kits.get(color);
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
