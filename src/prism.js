import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const spectrum = ['#ff547d','#ff9759','#ffe16a','#59e8ae','#3cdfff','#547dff','#b664ff'];

function canvasMap(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function prismTexture() {
  const map = canvasMap(1024, 1024, g => {
    const band = g.createLinearGradient(0,0,1024,0);
    spectrum.forEach((color,i) => {
      band.addColorStop((i+.2)/7, color);
      band.addColorStop((i+.8)/7, color);
    });
    g.fillStyle = band;
    g.fillRect(0,0,1024,1024);
    for (let i=0;i<14;i++) for (let j=0;j<12;j++) {
      const x = 1024*i/14, y = 1024*j/12;
      g.fillStyle = (i+j)%2 ? '#41248632' : '#45108317';
      g.fillRect(x,y,1024/14,1024/12);
      g.fillStyle = '#ffffff3a';
      g.fillRect(x,y,1024/14,2);
    }
    for (const side of [-1,1]) {
      g.save();
      g.translate(side<0 ? 1024 : 0,0);
      g.scale(side,1);
      g.fillStyle = '#302264';
      g.fillRect(0,0,46,1024);
      g.fillStyle = '#fffbee';
      g.fillRect(44,0,7,1024);
      g.fillRect(0,0,8,1024);
      g.fillStyle = '#89fcff';
      for(let y=0;y<1024;y+=64) g.fillRect(14,y,22,49);
      for(let y=0;y<1024;y+=512) for(let j=0;j<3;j++) {
        g.beginPath();
        g.moveTo(68,y+130+j*54);
        g.lineTo(112,y+103+j*54);
        g.lineTo(156,y+130+j*54);
        g.lineJoin = 'round';
        g.lineWidth = 15;
        g.strokeStyle = '#ffffffcc';
        g.stroke();
      }
      g.restore();
    }
  });
  map.wrapT = map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

// One arch marks entry to a powered stretch. Align it with the local
// cross-section, even where the surface has already begun to roll.
export function addPrismPortal(L,i,width) {
  const rings = spectrum.map((hex,j)=>{
    const ring = new THREE.TorusGeometry(width+1.7+(6-j)*.39,.22,6,36,Math.PI);
    const tint = new THREE.Color(hex);
    const attr = new THREE.BufferAttribute(new Float32Array(ring.attributes.position.count*3),3);
    for (let k=0;k<attr.count;k++) {
      const shine = .65 + .5*Math.abs(ring.attributes.normal.getZ(k));
      attr.setXYZ(k,tint.r*shine,tint.g*shine,tint.b*shine);
    }
    return ring.setAttribute('color',attr);
  });
  const arch = L.addMesh(mergeGeometries(rings),L.mat(new THREE.MeshBasicMaterial({
    vertexColors:true, toneMapped:false,
  })),{name:'rainbow-entry',receive:false});
  rings.forEach(g=>g.dispose());
  arch.position.set(L.px[i],L.py[i],L.pz[i]);
  const roll = L.frame ? Math.atan2(L.frame.sin[i],L.frame.cos[i]) : 0;
  arch.rotation.set(0,L.head[i],roll,'YXZ');
}

function skyMap() {
  let seed = 99;
  const random = () => ((seed = Math.imul(1664525,seed)+1013904223 >>> 0)/4294967296);
  return canvasMap(2048,1024,g=>{
    const grad = g.createLinearGradient(0,0,0,1024);
    ['#100c44','#151456','#362694','#8f6aea','#f6a9cf','#8963cc','#28216d','#100940'].forEach((c,i)=>
      grad.addColorStop([0,.21,.36,.46,.52,.55,.67,1][i],c));
    g.fillStyle = grad;
    g.fillRect(0,0,2048,1024);
    for(let i=0;i<120;i++) {
      const x=random()*2048,y=409+65*Math.sin(x*Math.PI/512)+random()*40;
      for(const offset of [-2048,0,2048]) {
        const haze = g.createRadialGradient(x+offset,y,0,x+offset,y,78);
        haze.addColorStop(0,i%2 ? '#ff87ee26' : '#4de7ff24');
        haze.addColorStop(1,'#8c81ff00');
        g.fillStyle = haze;
        g.fillRect(x+offset-78,y-78,156,156);
      }
    }
    for(let i=0;i<3900;i++) {
      const x=random()*2048,y=150+random()*621,r=random()**6*1.5+.4;
      g.fillStyle = i%3 ? '#ffffffbd' : '#fff2ad';
      g.beginPath(); g.arc(x,y,r,0,Math.PI*2);g.fill();
      if(i%23===0) {
        g.beginPath();
        for(let j=0;j<8;j++) {
          const a=j*Math.PI/4,s=(j%2 ? .85 : 4)*r;
          g.lineTo(x+s*Math.cos(a),y+s*1.35*Math.sin(a));
        }
        g.closePath();g.fill();
      }
    }
  });
}

// Keep the sky and distant planets centered on the camera, without parallax.
// All gates, stars and track lights use three instanced draws for the lap.
export function createPrismEnvironment(scene, renderer, root, L) {
  const owned = [];
  function keep(resource) { owned.push(resource); return resource; }
  const oldFog = scene.fog;
  scene.fog = new THREE.FogExp2(0xc196f8,.0038);
  const hemi = new THREE.HemisphereLight(0xfff6ff,0xd1b3ff,1.88);
  const sun = new THREE.DirectionalLight(0xfff3dc,2.43);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-46,right:46,top:46,bottom:-46,near:1,far:320});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=.03;
  sun.shadow.bias=-.00045;
  sun.shadow.intensity=.77;
  root.add(sun,sun.target,hemi);
  const sky = new THREE.Group();
  root.add(sky);
  const backdrop = keep(new THREE.MeshBasicMaterial({
    map:keep(skyMap()), side:THREE.BackSide, fog:false, depthWrite:false, toneMapped:false,
  }));
  const dome = new THREE.Mesh(keep(new THREE.SphereGeometry(2190,64,40)),backdrop);
  dome.renderOrder = -5;
  sky.add(dome);
  const globe = keep(new THREE.SphereGeometry(1,48,32));
  const ring = keep(new THREE.RingGeometry(1.28,1.88,96));
  const ice = keep(new THREE.MeshBasicMaterial({color:0xffeab2,fog:false,side:THREE.DoubleSide}));
  const candy = keep(new THREE.MeshBasicMaterial({color:0x89f9ff,fog:false,side:THREE.DoubleSide}));
  const palettes = [
    ['#ff8681','#ffc26d','#fff194','#ffb074','#f56287','#be61b4'],
    ['#796fff','#a38bff','#73e5ff','#39baff','#008ed0','#7759cb'],
    ['#eb70ce','#ffc2c9','#ffe4cf','#f092ec','#a77afa','#6463cd']
  ];
  const gases = palettes.map(colors=>keep(new THREE.MeshPhongMaterial({
    map:keep(canvasMap(16,256,g=>{
      const tint=g.createLinearGradient(0,0,0,256);
      colors.forEach((c,i)=>tint.addColorStop(i/5,c));
      g.fillStyle=tint;g.fillRect(0,0,16,256);
      for(const y of [62,66,104,120,132,152,155,190]) {
        g.fillStyle='#fff4ce4a';g.fillRect(0,y,16,y%5+1);
      }
    })), fog:false, emissive:0x352166, shininess:9,
  })));
  for(const [x,y,z,size,id,tilt] of [
    [363,198,1250,152,0,.32], [-728,137,1100,71,1,-.24], [-1300,320,-172,212,2,.19],
    [-530,160,-1150,95,0,-.28], [814,203,-1080,160,1,.44], [1240,173,392,80,2,-.28],
  ]) {
    const group = new THREE.Group();
    group.position.set(x,y,z);
    group.rotation.set(-.24,Math.atan2(x,z),tilt,'YXZ');
    group.scale.setScalar(size);
    group.add(new THREE.Mesh(globe,gases[id]));
    if(size>=95) {
      const rings = new THREE.Mesh(ring,id===0 ? candy : ice);
      rings.rotation.x = -Math.PI/2;
      group.add(rings);
    }
    sky.add(group);
  }

  function scatter(geometry, material, entries) {
    const batch = new THREE.InstancedMesh(keep(geometry),material,entries.length);
    const pose = new THREE.Object3D();
    entries.forEach(([i,x,y,scale,color,forward=0],j)=>{
      pose.position.set(L.px[i]+L.rx[i]*x+L.tx[i]*forward,L.py[i]+y,L.pz[i]+L.rz[i]*x+L.tz[i]*forward);
      pose.rotation.y=L.head[i];
      pose.scale.setScalar(scale);
      pose.updateMatrix();
      batch.setMatrixAt(j,pose.matrix);
      batch.setColorAt(j,new THREE.Color(color));
    });
    root.add(batch);
    return batch;
  }
  const gates=[], gems=[], bulbs=[];
  const shape = new THREE.Shape();
  for(let j=0;j<10;j++) {
    const a=Math.PI*j/5, r=j%2 ? .56 : 1;
    shape[j ? 'lineTo' : 'moveTo'](Math.sin(a)*r,Math.cos(a)*r);
  }
  shape.closePath();
  for (const t of [.016,.089,.175,.24,.371,.455,.511,.585,.682,.731,.948]) {
    for(let n=0;n<3;n++) {
      const i=Math.round(t*L.N+n*15/L.ds);
      for(let band=0;band<7;band++) gates.push([i,0,-1,14.15+band*.53,spectrum[6-band]]);
      gems.push([i,0,14.8,2.12,'#ffdf32',-1.25]);
      for(const side of [-1,1]) gems.push([i,side*10.5,10.8,1.05,'#fff5cb',-.95]);
    }
  }
  for(let j=0;j<300;j++) for(const side of [-1,1]) {
    const i=Math.floor(j*L.N/300);
    const x = side*14.4, y = 1.6+.62*Math.sin(j*.6);
    const c = L.frame.cos[i], s = L.frame.sin[i];
    bulbs.push([i,x*c+y*s,y*c-x*s,.34,j%4 ? '#fffde2' : '#6fffff']);
    if(j%3===0 && (i<L.frame.first || i>L.frame.last)) gems.push([i,side*(21+5*Math.cos(j)),4+6*Math.sin(j*.34),1.1+.45*Math.sin(j),spectrum[j%7]]);
  }
  const glow=keep(new THREE.MeshBasicMaterial({toneMapped:false}));
  // Bake a highlight and a shaded inside rim into the bands, avoiding a
  // second lighting pass for the repeated hoops.
  const hoop = new THREE.TorusGeometry(1,.0195,6,32,Math.PI);
  const normals = hoop.attributes.normal;
  const shine = new Float32Array(normals.count*3);
  for (let i=0;i<normals.count;i++) {
    const light=.62+.46*Math.abs(normals.getZ(i))+.26*normals.getY(i);
    shine.fill(light,i*3,i*3+3);
  }
  hoop.setAttribute('color',new THREE.BufferAttribute(shine,3));
  scatter(hoop,keep(new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false})),gates);
  scatter(new THREE.IcosahedronGeometry(1,0),glow,bulbs);
  const stars = scatter(new THREE.ExtrudeGeometry(shape,{depth:.23,bevelSegments:1,bevelSize:.16,bevelThickness:.22}),
    keep(new THREE.MeshStandardMaterial({roughness:.35,metalness:.12,emissive:0x5d330d})),gems);
  const delta = new THREE.Vector3(85,128,-51);
  return {
    sunLight:sun,
    setShadowFocus(v) {
      sun.target.position.copy(v).multiplyScalar(10).round().multiplyScalar(.1);
      sun.position.copy(sun.target.position).add(delta);
    },
    update(dt,time,camera) {
      if(camera) sky.position.copy(camera.position);
      stars.position.y=.32*Math.sin(time*1.9);
    },
    setPaintedGround(){}, setStylizedWater(){}, setSunset(){},
    dispose() {
      scene.fog=oldFog;
      sun.shadow.dispose();
      owned.forEach(resource=>resource.dispose());
    },
  };
}
