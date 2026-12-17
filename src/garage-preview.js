import * as THREE from 'three';
import { createGliders } from './glider.js';
import { createAquaKarts } from './aqua-kart.js';
import { paintedMesh } from './adventure-features.js';

// Show the selected attachment on dry pavement without writing a fake flight
// or underwater section into the driver's physics state.
function previewGear(model, category, kart) {
  const display = {
    model, speed: 0, steerSmoothed: 0, index: kart?.index ?? 0,
    trackT: 0, track: { length: 1 }, tiltGroup: kart?.tiltGroup ?? model.root,
    flightPose: { span: 100, from: 50, to: 50 },
  };
  if (category === 3) return createGliders([display], [[0,1]], 100);
  if (category !== 4 && category !== 5) return null;
  const enamel = new THREE.MeshStandardMaterial({ vertexColors:true, side:THREE.DoubleSide, roughness:.42 });
  const gear = createAquaKarts([display],enamel,paintedMesh);
  if (model.footprint) model.footprint.hull = true;
  return {
    update(dt,time) {
      display.speed = kart?.speed ?? 0;
      display.steerSmoothed = kart?.steerSmoothed ?? 0;
      gear.update(dt,time,category === 4 ? 'dive' : 'float');
      model.root.position.y = (category === 4 ? .077 : .016) - (model.rideLift ?? 0);
    },
    dispose() {
      if (model.footprint) model.footprint.hull = false;
      gear.dispose();
      enamel.dispose();
    },
  };
}

// The parts artwork exporter needs a detached rig. The menu uses the live grid.
export function displayRig(model, category) {
  const holder = new THREE.Group();
  holder.add(model.root);
  const gear = previewGear(model,category);
  function update(dt,time) {
    model.animate({dt,time,speed:0});
    gear?.update(dt,time);
  }
  update(0,0);
  return {holder,model,update,dispose() {
    gear?.dispose();
    model.dispose();
    holder.removeFromParent();
  }};
}

export function garagePreview(world, camera) {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const look = new THREE.Vector3();
  const offset = new THREE.Vector3(), panSpeed = new THREE.Vector3();
  let kart, gear, pose, angle, radius, lift, focus, elapsed = 0;
  let from, clearance = 0, orbit = 0, lastTurn, manual = false, side = 0;
  let route;
  const original = new Map();
  const items = world.items?.group;
  const itemsVisible = items?.visible;
  if (items) items.visible = false;
  world.ctx.itemSystem = null;
  camera.fov = 55;
  camera.setViewOffset(1280,720,-208,77,1280,720);

  function restore(driver) {
    const preview = driver.model;
    driver.mountModel(original.get(driver));
    original.delete(driver);
    preview.dispose();
  }

  function sync(menu, create) {
    const target = world.karts[menu.charIndex];
    const changed = target !== kart;
    const swap = !original.has(target) || target.model.kit !== menu.kit;
    const nextPose = menu.category >= 3 && menu.category <= 5 ? menu.category : 0;
    const refresh = changed || swap || pose !== nextPose;
    if (refresh) {
      gear?.dispose();
      gear = null;
    }
    if (changed) {
      // Rebase the moving camera on the new driver. Keep the current pan
      // velocity when another selection interrupts the first one.
      from = still.matches ? null : kart;
      if (from) {
        offset.copy(look).sub(target.position);
        offset.y -= focus;
        panSpeed.add(from.velocity).sub(target.velocity);
        panSpeed.clampLength(0, Math.min(65, offset.length() * 4));
        // For widely separated drivers, follow the bend rather than cutting
        // through the scenery between the two sections of road.
        route = null;
        const distance = offset.length();
        if (distance > 28) {
          const origin = world.track.getSurfaceInfo(look);
          const gap = origin.t - target.trackT;
          route = { distance, gap: gap - Math.round(gap), lateral: origin.lateral };
        }
      } else panSpeed.set(0,0,0);
      kart = target;
    }
    // Keep the outgoing racer dressed through the pan. The rest of the
    // pack gets its own mix of parts and paints back, even after rapid taps.
    if (original.size > 1 || changed) {
      for (const driver of original.keys()) {
        if (driver !== kart && (driver !== from || offset.lengthSq() < .25)) restore(driver);
      }
    }
    if (swap) {
      const model = create(menu.charIndex, menu.kit, menu.paint);
      const old = kart.model;
      kart.mountModel(model, true);
      if (!original.has(kart)) original.set(kart,old);
      else old.dispose();
    }
    if (kart.model.livery?.color !== menu.paint) kart.model.setPaint?.(menu.paint);
    pose = nextPose;
    if (refresh) gear = previewGear(kart.model,pose,kart);
  }

  // Pick the nearest clear angle on the incoming racer. A small preference
  // for the current side prevents hunting when the pack is side by side.
  function clearAngle(yaw) {
    let best = Infinity, choice = 0;
    for (let j = -2; j <= 2; j++) {
      const bias = j * .33;
      const sin = Math.sin(yaw+bias), cos = Math.cos(yaw+bias);
      let cost = bias*bias + .45*(bias-side)**2;
      for (const other of world.karts) {
        if (other === kart) continue;
        const x = other.position.x - kart.position.x, z = other.position.z - kart.position.z;
        const along = x*sin + z*cos;
        if (along <= 0 || along > 6) continue;
        const across = Math.abs(x*cos - z*sin);
        cost += 2 * (1 - THREE.MathUtils.smoothstep(across,.25,1.8));
      }
      if (cost < best) { best = cost; choice = bias; }
    }
    return choice;
  }

  function update(dt,menu) {
    elapsed += dt;
    gear?.update(dt,elapsed);
    const portrait = menu.category === 0;
    const span = pose === 3;
    const tall = ['rabbit','bat','fox','frog','shark'].includes(kart.model.character?.id);
    const zoom = portrait ? 4.32 : span ? 6.65 : pose ? 5.55 : 5.24;
    const h = portrait ? (tall ? 1.33 : 1.22) : span && menu.parts[2] === 4 ? 1.31 : pose >= 4 ? .855 : .94;
    const k = still.matches ? 1 : 1 - Math.exp(-15*dt);
    focus = THREE.MathUtils.lerp(focus ?? h,h,k);
    kart.bodyGroup.getWorldPosition(look);
    look.y += focus;
    if (from) {
      // Critically damp only the relative motion. The camera travels with
      // the pack at full speed, easing into the new shot without overshoot.
      const rate = 9.5 + 11 * THREE.MathUtils.smoothstep(offset.length(), 9, 68);
      const decay = Math.exp(-rate * dt);
      panSpeed.addScaledVector(offset, rate);
      offset.addScaledVector(panSpeed, dt).multiplyScalar(decay);
      panSpeed.multiplyScalar(decay).addScaledVector(offset, -rate);
      if (still.matches || (offset.lengthSq() < .0004 && panSpeed.lengthSq() < .04)) {
        from = null;
        panSpeed.set(0,0,0);
      } else {
        look.add(offset);
        if (route) {
          const left = Math.min(1,offset.length()/route.distance);
          const path = world.track.getLanePoint(kart.trackT + route.gap*left,
            THREE.MathUtils.lerp(kart.lateral,route.lateral,left));
          path.y += focus;
          look.lerp(path, THREE.MathUtils.smoothstep(left,0,.22));
        }
      }
    }
    // A little lateral room while passing through the pack, with a level
    // horizon. The slow orbit yields to a manual drag or keyboard rotation.
    if (!portrait) { manual = false; orbit = 0; }
    else if (lastTurn !== undefined && lastTurn !== menu.turn) manual = true;
    const auto = portrait && !still.matches && !manual;
    if (auto) orbit += dt * .38;
    lastTurn = portrait ? menu.turn : undefined;
    const pan = from ? Math.min(1, panSpeed.length() / 44) : 0;
    const base = kart.heading + menu.turn + .22*Math.sin(orbit);
    const bias = auto ? clearAngle(base) : 0;
    side = THREE.MathUtils.lerp(side,bias,still.matches ? 1 : 1 - Math.exp(-6*dt));
    const desired = base + side + .2*pan;
    const delta = desired - (angle ?? desired);
    const turn = from ? 1 - Math.exp(-7*dt) : k;
    angle = (angle ?? desired) + Math.atan2(Math.sin(delta),Math.cos(delta))*turn;
    radius = THREE.MathUtils.lerp(radius ?? zoom,zoom + pan*1.1,k);
    lift = THREE.MathUtils.lerp(lift ?? 1.18,portrait ? 1.18 : span ? 2.24 : 1.54,k);
    const sin = Math.sin(angle), cos = Math.cos(angle);
    // Ease above a passing racer instead of letting it fill the close-up.
    let rise = 0;
    for (const other of world.karts) {
      if (other === kart) continue;
      const x = other.position.x - look.x, z = other.position.z - look.z;
      const along = x*sin + z*cos;
      if (along < .5 || along > radius + 1.5) continue;
      const across = Math.abs(x*cos - z*sin);
      const overlap = 1 - THREE.MathUtils.smoothstep(across,.9,2.5);
      const needed = (other.position.y + 2.55 - look.y) * radius / along - lift;
      rise = Math.max(rise, overlap * Math.min(1.65,needed));
    }
    clearance = THREE.MathUtils.lerp(clearance,rise,1-Math.exp(-(rise > clearance ? 8 : 4)*dt));
    camera.position.set(look.x+sin*radius,look.y+lift+clearance,look.z+cos*radius);
    camera.lookAt(look);
    const head = kart.model.parts?.head;
    if (portrait && head && !kart.spinning) {
      head.rotation.y += .38 * Math.sin(angle-kart.heading);
      head.rotation.x -= .10;
    }
  }

  function dispose() {
    gear?.dispose();
    for (const driver of original.keys()) restore(driver);
    if (items) items.visible = itemsVisible;
    world.ctx.itemSystem = world.items ?? null;
    camera.clearViewOffset();
  }
  return {sync,update,dispose};
}
