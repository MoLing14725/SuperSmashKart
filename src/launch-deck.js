import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paintedMesh } from './adventure-features.js';
import { courseMotion, runUp } from './race-rules.js';
import { DECK_EDGE } from './adventure-layout.js';

// One luminous inlay atlas. Up the image is forward on both road pieces.
// The landing uses a runway threshold instead of another acceleration arrow.
function runwayAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 1024;
  const c = canvas.getContext('2d');
  const fill = (color, x, y, w, h) => {
    c.fillStyle = color;
    c.fillRect(x,y,w,h);
  };
  function gradient(y, h, colors) {
    const g = c.createLinearGradient(0,y,0,y+h);
    colors.forEach((tint,i) => g.addColorStop(i/(colors.length-1),tint));
    return g;
  }
  fill('#182846',0,0,768,1024);
  fill(gradient(12,680,['#1bebfa','#078ae6','#174ae3','#5028c6','#423399']),8,12,752,680);
  fill(gradient(744,268,['#253855','#176372','#0dcaa4']),8,744,752,268);
  for (const x of [160,608]) fill('#00174220',x-72,12,144,680);
  for (const x of [24,744]) {
    fill('#17265b',x-16,12,32,680);
    fill('#7efcff',x-12,12,24,680);
    for (let y=12;y<692;y+=68) fill('#ffffff',x-8,y,16,55);
    fill('#68ffcd',x-10,744,20,266);
  }
  // A broad central arrow remains legible from the approach. The two wings
  // are visible alongside the car when the chase camera crosses the ramp.
  for (const y of [38,255,472]) {
    for (const x of [151,384,617]) {
      const w = x===384 ? 126 : 83;
      const tip = x===384 ? y : y+34;
      c.beginPath();
      c.moveTo(x,tip);
      c.lineTo(x+w,y+107);
      c.lineTo(x+w,y+191);
      c.lineTo(x,tip+84);
      c.lineTo(x-w,y+191);
      c.lineTo(x-w,y+107);
      c.closePath();
      c.lineJoin = 'round';
      c.lineWidth = 9;
      c.strokeStyle = '#12289980';
      c.stroke();
      c.shadowColor = '#65fcff';
      c.shadowBlur = 15;
      c.fillStyle = gradient(tip,180,['#ffffff','#fffde3',x===384 ? '#ffe164' : '#60eaff']);
      c.fill();
      c.shadowBlur = 0;
    }
  }
  for (const side of [-1,1]) {
    for (let j=0;j<6;j++) fill('#e8ffef',366+side*(84+j*44),795,36,156);
  }
  fill('#b9ffec',10,973,748,17);
  fill('#fffbd3',8,12,752,10);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// py already contains the launch incline. Sample the same rings as the road,
// including the cut edges, so the plate cannot float on a grade or a bend.
export function addLaunchDecks(ctx, spans, sky) {
  if (!spans?.length) return;
  const { N, ds, px, py, pz, head, map, halfWidth, extrude, addMesh, mat } = ctx;
  const plates = [];
  function panel(a,b,top,bottom) {
    const geo = extrude(a,b,() => [[-halfWidth,.058],[0,.058],[halfWidth,.058]],
      { across:[0,.5,1], alongScale:(b-a)*ds });
    const uv = geo.attributes.uv;
    for (let j=0;j<uv.count;j++) uv.setY(j,1-(bottom-(bottom-top)*uv.getY(j))/1024);
    plates.push(geo);
  }
  const navy = 0x222c53, cream = 0xfff6d7, gold = 0xff981a;
  const cyan = new THREE.Color(0x3befff).multiplyScalar(1.8);
  const mint = new THREE.Color(0x46ffac).multiplyScalar(1.8);
  const frame = paintedMesh(part => {
    const place = (i,g,color) => part(g.rotateY(head[i]).translate(px[i],py[i],pz[i]),color);
    const box = (i,x,y,z,w,h,d,color,roll=0) =>
      place(i,new THREE.BoxGeometry(w,h,d).rotateZ(roll).translate(x,y,z),color);
    function lip(i,side,light) {
      // Seal the hollow end of the existing 2.4 m thick bridge deck.
      box(i,0,-1.2,side*.16,28.08,2.44,.56,navy);
      box(i,0,-.36,side*.47,27.8,.5,.15,light);
      box(i,0,-2.2,side*.47,27,.22,.15,gold);
      for (const s of [-1,1]) {
        const x = s*(DECK_EDGE+.54);
        box(i,x,.12,0,1.48,2.1,1.72,navy);
        box(i,x,.91,0,1.54,.37,1.77,gold);
        // Beacons lean away from the camera corridor, leaving the horizon open.
        box(i,x+s*.46,2.5,0,1.08,3.35,.84,navy,-s*.31);
        box(i,x+s*.46,2.5,-.44,.64,2.89,.12,light,-s*.31);
        box(i,x+s*.96,4,0,1.12,.34,.89,cream,-s*.31);
        place(i,new THREE.SphereGeometry(.42,10,6).translate(x+s*1.07,4.28,0),gold);
      }
    }
    for (const [start,end] of spans) {
      const a = Math.round(start*N), b = Math.round(end*N);
      const first = a-Math.round(N*runUp(start,end)), last = b+Math.round(Math.min(8,(end-start)*N*ds*.22)/ds);
      panel(first,a,2,707);
      panel(b,last,732,1022);
      lip(a,1,cyan);
      lip(b,-1,mint);
      for (const [from,to,light] of [[first,a,cyan],[b,last,mint]]) {
        for (const s of [-1,1]) {
          part(extrude(from,to,()=>[[s*11.96,.015],[s*12.2,.31],[s*12.93,.31],[s*13.14,-.05]]),navy);
          part(extrude(from,to,()=>[[s*12.24,.32],[s*12.34,.39],[s*12.76,.39],[s*12.86,.32]]),light);
          for (const i of [from,to]) box(i,s*12.55,.18,0,1.16,.44,.34,gold);
        }
      }
      if (sky) continue; // Sky Harbor supplies its own guide lights and hoops.
      const intervals = Math.max(3,Math.round((b-a)*ds/16));
      for (let j=1;j<intervals;j++) {
        const i = Math.round(a+(b-a)*j/intervals);
        const y = courseMotion(map,i/N,0,0)?.height ?? 0;
        for (const s of [-1,1]) {
          const x = s*DECK_EDGE;
          const lamp = j/intervals<.67 ? cyan : mint;
          place(i,new THREE.OctahedronGeometry(.72).scale(1,1.45,1).translate(x,y,0),lamp);
          place(i,new THREE.TorusGeometry(.78,.12,5,12).rotateX(Math.PI/2).translate(x,y,0),cream);
        }
      }
    }
  });
  const face = mat(new THREE.MeshBasicMaterial({ map:runwayAtlas(), toneMapped:false,
    polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1 }));
  face.color.setScalar(1.38);
  addMesh(mergeGeometries(plates),face,{name:'launch-surfaces',receive:false});
  plates.forEach(g=>g.dispose());
  const trim = mat(new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.46, side:THREE.DoubleSide }));
  addMesh(frame,trim,{name:'launch-frames',receive:false});
}
