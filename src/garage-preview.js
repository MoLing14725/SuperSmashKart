import * as THREE from 'three';
import { createGliders } from './glider.js';
import { createAquaKarts } from './aqua-kart.js';
import { paintedMesh } from './adventure-features.js';

// A stationary display rig uses the race meshes, including the actual wing
// hinges and water propellers. It never participates in race physics.
export function displayRig(model, category) {
  const holder = new THREE.Group();
  holder.add(model.root);
  const display = {
    model, character: model.character, speed: 0, steerSmoothed: 0, index: 0,
    trackT: 0, track: { length: 1 }, tiltGroup: holder,
    flightPose: { span: 100, from: 50, to: 50 },
  };
  let gear, enamel;
  if (category === 3) gear = createGliders([display], [[0,1]], 100);
  if (category === 4 || category === 5) {
    enamel = new THREE.MeshStandardMaterial({ vertexColors:true, side:THREE.DoubleSide, roughness:.42 });
    gear = createAquaKarts([display],enamel,paintedMesh);
  }
  function update(dt,time) {
    model.animate({dt,time, speed:0});
    gear?.update(dt,time,category === 4 ? 'dive' : 'float');
    // Rest the extended hulls on the tarmac.
    if (enamel) model.root.position.y = (category === 4 ? .077 : .016) - (model.rideLift ?? 0);
  }
  function dispose() {
    gear?.dispose();
    enamel?.dispose();
    model.dispose();
    holder.removeFromParent();
  }
  update(0,0);
  return {holder,model,update,dispose};
}

// Soft contact patch on the starting grid. Reuse this single plane across
// part changes, including those which retract the tires.
function contactShadow(world,origin,heading) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  function patch(x, z, w, h, opacity) {
    ctx.save();
    ctx.translate(x,z);
    ctx.scale(w,h);
    const ink = ctx.createRadialGradient(0,0,0,0,0,1);
    ink.addColorStop(0,'rgba(5,9,32,.72)');
    ink.addColorStop(.52,'rgba(5,9,32,.54)');
    ink.addColorStop(1,'rgba(5,9,32,0)');
    ctx.globalAlpha=opacity;
    ctx.fillStyle=ink;
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  const plane=new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
  plane.position.copy(origin);
  plane.position.y=world.track.getSurfaceInfo(origin).height+.018;
  plane.rotation.y=heading;
  world.scene.add(plane);
  return {
    fit(model,water) {
      const fp = model.footprint;
      const width = water ? 3.6 : (fp?.width ?? .93) * 3.1;
      const depth = water ? 4.2 : 3.73;
      plane.scale.set(width,1,depth);
      ctx.clearRect(0,0,128,128);
      patch(64,64,64,64,water ? 1 : .9 - (model.rideLift ?? 0));
      if (!water && fp) {
        // Stamp the actual contact points only when the selected kit changes.
        for (const {x,z,radius,width:w} of [fp.front,fp.rear]) {
          for (const side of x ? [-1,1] : [0]) {
            patch(64+128*side*x/width,64+128*z/depth,
              128*(w*.6+.11)/width,128*(radius+.09)/depth,1);
          }
        }
      }
      map.needsUpdate = true;
    },
    dispose() {
      plane.removeFromParent();
      plane.material.dispose();
      plane.geometry.dispose();
      map.dispose();
    },
  };
}

export function garagePreview(world,camera) {
  const t = 1 - 19 / world.track.length;
  const origin = world.track.getLanePoint(t,2.08);
  const tangent = world.track.getTangentAt(t);
  const heading = Math.atan2(tangent.x,tangent.z);
  const look = origin.clone();
  origin.y = world.track.getSurfaceInfo(origin,t).height;
  const shadow = contactShadow(world,origin,heading);
  // Contact shadows, trails and loose items are siblings of the demo karts.
  const demo = [...world.karts.map(k => k.object3D), world.effects?.group, world.items?.group]
    .filter(object => object?.visible);
  for (const object of demo) object.visible = false;
  world.track.setShadowFocus?.(origin);
  camera.fov = 55;
  camera.setViewOffset(1280,720,-208,77,1280,720);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let rig, id, yaw, radius, lift, focus, elapsed=0;
  return {
    update(dt,menu,create) {
      elapsed += dt;
      const index = menu.category;
      const pose = index >= 3 && index <= 5 ? index : 0;
      const key = (menu.charIndex*3125 + menu.kit)*6 + pose;
      if (key !== id) {
        const next = displayRig(create(menu.charIndex,menu.kit,menu.paint),pose);
        rig?.dispose();
        rig=next;
        id=key;
        world.scene.add(rig.holder);
        rig.holder.position.copy(origin);
        rig.holder.rotation.y = heading;
        shadow.fit(rig.model,pose>=4);
      }
      if (rig.model.livery?.color !== menu.paint) rig.model.setPaint?.(menu.paint);
      rig.update(dt,elapsed);
      if (still.matches || yaw===undefined) yaw=menu.turn;
      else {
        const delta=menu.turn-yaw;
        yaw += Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-17*dt));
      }
      const angle = heading + yaw + (still.matches ? 0 : .072*Math.sin(elapsed*.71));
      const span = pose===3;
      const canopy = span && menu.parts[2] === 4;
      const portrait = index === 0;
      const smoothing = still.matches || radius === undefined ? 1 : 1 - Math.exp(-16*dt);
      const r = portrait ? 3.26 : span ? 6.52 : pose ? 5.35 : 4.94;
      const tall = ['crown','mushroom','bow'].includes(rig.model.character?.hat);
      const height = portrait ? (tall ? 1.32 : 1.23) : canopy ? 1.31 : pose >= 4 ? .855 : .895;
      radius = THREE.MathUtils.lerp(radius ?? r,r,smoothing);
      lift = THREE.MathUtils.lerp(lift ?? .89,portrait ? .89 : span ? 2.24 : 1.38,smoothing);
      focus = THREE.MathUtils.lerp(focus ?? height,height,smoothing);
      // Let the racer glance towards the camera while choosing a driver.
      if (portrait) {
        const head=rig.model.parts?.head;
        if (head) {
          const idle = still.matches ? 0 : Math.sin(elapsed*2.25);
          head.rotation.y += .38 * Math.sin(yaw) + idle*.039;
          head.rotation.x -= .10 + idle*.016;
          head.rotation.z += idle*.026;
        }
      }
      look.y = origin.y + focus;
      camera.position.set(origin.x+Math.sin(angle)*radius, look.y + lift, origin.z+Math.cos(angle)*radius);
      camera.lookAt(look);
    },
    dispose() {
      rig?.dispose();
      for (const object of demo) object.visible = true;
      shadow.dispose();
      camera.clearViewOffset();
    },
  };
}
