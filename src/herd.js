import * as THREE from 'three';
import { paintedMesh } from './adventure-features.js';
import { kit } from './world-props.js';

const TAU = 2 * Math.PI;
const ink = 0x35233a, cream = 0xffedc5;
const boneLength = .65;

// Use a single skinned draw per crossing, including both animals. Geometry
// is authored in joint coordinates, so every bind transform starts at rest.
export function createHerd(addMesh, material) {
  const bones = [], starts = [], animals = [];
  const geometry = paintedMesh(part => {
    let count = 0;
    const tools = kit((g, color) => {
      count += g.index?.count ?? g.attributes.position.count;
      part(g, color);
    });
    function joint(parent) {
      const bone = new THREE.Bone();
      parent?.add(bone);
      bones.push(bone);
      starts.push(count);
      return bone;
    }
    for (const side of [-1, 1]) animals.push(antelope(side, joint, tools));
  });
  const count = geometry.attributes.position.count;
  const ids = new Uint16Array(count * 4), weights = new Float32Array(count * 4);
  for (let i = 0; i < bones.length; i++) {
    const end = starts[i + 1] ?? count;
    for (let v = starts[i]; v < end; v++) {
      ids[v * 4] = i;
      weights[v * 4] = 1;
    }
  }
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(ids, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
  const mesh = addMesh(geometry, material, { name: 'crossing-herd', cast: true, receive: false, skinned: true });
  for (const animal of animals) mesh.add(animal.root);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.4, 0), 4.5);
  function update({ x, phase }) {
    // Travel is sinusoidal. Tie each stride to distance, including when
    // seeking a replay or reconnecting. Turn in place beyond the rails.
    const speed = Math.cos(phase * TAU);
    const turn = Math.PI * THREE.MathUtils.smoothstep(speed, -.24, .24);
    const stride = (16 + (speed < 0 ? -x : x)) / 4;
    for (const animal of animals) gallop(animal, stride, turn);
  }
  return { mesh, update };
}

function antelope(side, joint, { ball, box }) {
  const hide = side > 0 ? 0xe79545 : 0xb85b2a;
  const root = joint(), body = joint(root);
  ball(0, 0, 0, 1.02, .49, .49, hide);
  ball(-.09, -.16, 0, .84, .34, .47, cream);
  const neck = joint(body);
  box(.18, .35, 0, .46, .94, .49, hide, -.5);
  ball(.56, .75, 0, .49, .37, .36, hide);
  ball(.83, .65, 0, .31, .23, .29, cream);
  ball(1.04, .71, 0, .14, .12, .21, ink);
  for (const d of [-1, 1]) {
    box(.36, 1.21, d*.18, .115, .68, .105, ink, .48);
    box(.21, 1.61, d*.18, .077, .26, .085, ink, -.1);
    box(.07, .97, d*.28, .43, .17, .12, hide, -.49);
    ball(.65, .83, d*.33, .08, .09, .069, ink);
    ball(.68, .86, d*.388, .028, .029, .016, 0xffffff);
  }
  const tail = joint(body);
  box(-.2, 0, 0, .44, .11, .12, hide);
  ball(-.42, 0, 0, .15, .102, .1, ink);
  const legs = [];
  for (const end of [-1, 1]) for (const flank of [-1, 1]) {
    const upper = joint(root);
    ball(0, -.17, 0, end < 0 ? .22 : .16, .4, .15, hide);
    box(0, -.43, 0, .147, .53, .15, hide);
    const shin = joint(upper);
    box(0, -.29, 0, .116, .64, .122, cream);
    box(.025, -.61, 0, .2, .18, .18, ink);
    legs.push({ upper, shin, end, flank });
  }
  return { root, body, neck, tail, legs, side };
}

function gallop({ root, body, neck, tail, legs, side }, stride, turn) {
  const phase = stride + (side > 0 ? .37 : 0);
  const angle = phase * TAU;
  root.position.set(side * 1.68, 0, side * .78);
  root.rotation.y = turn;
  body.position.y = 1.29 + .081 * Math.cos(angle + .73);
  body.rotation.z = -.11 * Math.sin(angle);
  neck.position.set(.58, .07, 0);
  neck.rotation.z = -.6 * body.rotation.z + .08 * Math.sin(angle - .52);
  tail.position.set(-.86, .19, 0);
  tail.rotation.z = -.16 + .39 * Math.sin(angle - 1.1);
  // Front and hind hooves plant on opposite beats. Solve the two
  // equal-length segments from the moving shoulder to the planted hoof.
  for (const { upper, shin, end, flank } of legs) {
    const u = (phase + (end < 0 ? .47 : 0) + (flank < 0 ? .11 : 0)) % 1;
    const swing = Math.max(0, (u - .25) / .75);
    const reach = u < .25 ? .5 - 4*u : -.5 * Math.cos(Math.PI * swing) - .28 * Math.sin(TAU * swing);
    const rise = .1 + .4 * Math.sin(Math.PI * swing) ** 2;
    const hip = body.position.y - .205 + end * .61 * Math.sin(body.rotation.z);
    const down = hip - rise;
    const bend = end * Math.acos(Math.min(1, Math.hypot(reach, down) / (2 * boneLength)));
    upper.position.set(end * .61, hip, flank * .26);
    upper.rotation.z = Math.atan2(reach, down) + bend;
    shin.position.y = -boneLength;
    shin.rotation.z = -2 * bend;
  }
}
