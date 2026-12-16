// Sample the same presentation clock for local and interpolated remote karts.
// All angles are relative to the surface or glide, never the steering heading.
const TAU = Math.PI * 2;
const smooth = t => t * t * (3 - 2 * t);

export function hitPose(kind, phase, inAir, side, clearance, reduced = false) {
  const t = Math.max(0, Math.min(1, phase));
  const out = { pitch: 0, yaw: 0, roll: 0, lift: 0, fold: 0 };
  if (t === 0 || t === 1) return out;
  if (kind === 'stall') {
    out.yaw = Math.sin(t * TAU * 3) * (reduced ? .05 : .18) * (1 - t);
    return out;
  }
  if (inAir || reduced) {
    // Short kick, opposite correction and a soft return. Taper pitch and
    // bank near touchdown, even when the stun outlasts the flight.
    const strength = (kind === 'tumble' ? 1 : .68) * (reduced ? .36 : 1);
    const room = smooth(Math.max(0, Math.min(1, clearance / 1.4)));
    const hit = strength * (1 - t) ** 2;
    const swing = Math.sin(t * TAU * 1.8) * hit;
    const kick = Math.sin(t * TAU * 1.35) * hit;
    out.pitch = -.36 * kick * (.12 + .88 * room);
    out.roll = side * .62 * swing * (.1 + .9 * room);
    out.yaw = -side * .39 * kick;
    out.lift = .18 * Math.abs(kick);
    out.fold = .4 * Math.abs(swing);
  } else if (kind === 'tumble') {
    // Clear the track for the full rotation and settle facing forward.
    const u = Math.min(t / .72, 1);
    out.pitch = -TAU * smooth(u);
    out.lift = 2.32 * Math.sin(Math.PI * u) ** 2;
    out.yaw = side * .42 * Math.sin(TAU * t) * (1 - t);
    if (t > .72) {
      const rebound = (t - .72) / .28;
      out.lift = .16 * Math.sin(Math.PI * rebound) ** 2;
    }
  } else {
    const turns = kind === 'shrink' ? 1 : 2;
    out.yaw = side * TAU * turns * (1 - (1 - t) ** 2 * (1 + .8 * t));
    out.lift = .2 * Math.sin(Math.PI * Math.min(1, t * 2)) ** 2;
  }
  return out;
}
