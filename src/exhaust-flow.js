// Shared by both nozzles, the particle plume and its continuous bright core.
// Only the horizontal plane has memory. Height always follows the current tip.
export const FLAME_DEPTH = 4.4; // unscaled distance in the imported effect

// Integrate the prefab's per-60-Hz damping over a fractional number of ticks.
// The exhaust slows down, while the inherited kart velocity stays constant.
export function advanceFlame(p, dt, cap, damping) {
  const { velocity, position, carry, scale } = p;
  const speed = Math.sqrt(velocity.x * velocity.x + velocity.z * velocity.z);
  let travel = dt, retain = 1;
  if (speed > cap && damping > 0) {
    const decay = (1 - damping) ** (dt * 60);
    const excess = (speed - cap) / speed;
    travel += excess * ((1 - decay) / (60 * damping) - dt);
    retain -= excess * (1 - decay);
  }
  position.x += velocity.x * scale * travel + carry.x * dt;
  position.z += velocity.z * scale * travel + carry.z * dt;
  velocity.x *= retain;
  velocity.z *= retain;
}

// Keep the first few centimetres on the nozzle, then let each particle
// continue on its own horizontal path. The kart only supplies height after that.
export function sampleFlame(out, position, age, nozzle, rear) {
  const dx = position.x - nozzle.x, dz = position.z - nozzle.z;
  const along = dx * rear.x + dz * rear.z;
  // A hard stop can put a moving ember in front of the exhaust.
  if (along < 0) return false;
  const u = Math.min(1, age / .075);
  const attach = 1 - u * u * (3 - 2 * u);
  out.x = position.x + (along * rear.x - dx) * attach;
  out.z = position.z + (along * rear.z - dz) * attach;
  out.y = nozzle.y + position.y;
  return true;
}

export class ExhaustFlow {
  constructor() {
    this.reset();
  }

  reset() {
    this.power = 0;
    this.stretch = 1;
    this.bend = 0;
    this.x = this.z = this.trailX = this.trailZ = 0;
  }

  update(dt, position, rear, speed, boosting) {
    const dx = this.x - position.x, dz = this.z - position.z;
    const distance = Math.hypot(dx, dz);
    this.x = position.x;
    this.z = position.z;
    if (!this.power || dt > .15 || distance > 5) {
      this.trailX = rear.x;
      this.trailZ = rear.z;
      this.bend = 0;
      this.stretch = 1;
      this.power = boosting ? 1 : 0;
      return;
    }
    this.power = boosting ? 1 : Math.max(0, this.power - dt / .18);
    if (!this.power) return this.reset();

    // Use presented displacement so remote karts retain their slip angle
    // too. Reject sideways network corrections and near-stationary jitter.
    const aligned = rear.x * dx + rear.z * dz;
    const weight = aligned > distance * .45 && distance > dt * 4 ? .58 : 0;
    const follow = 1 - Math.exp(-dt / .145);
    const travel = weight / Math.max(.001, distance);
    this.trailX += ((1 - weight) * rear.x + travel * dx - this.trailX) * follow;
    this.trailZ += ((1 - weight) * rear.z + travel * dz - this.trailZ) * follow;
    const slip = this.trailX * rear.z - this.trailZ * rear.x;
    this.bend = Math.max(-.52, Math.min(.52, slip * 1.28));
    const target = 1 + Math.min(.45, Math.max(0, speed - 8) * .0105);
    this.stretch += (target - this.stretch) * (1 - Math.exp(-dt / .105));
  }

  // Zero slope at the nozzle. Only the tail lags when the kart turns.
  offset(distance, reach) {
    return this.bend * distance * distance / reach;
  }
}
