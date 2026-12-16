import { flightHeight, flights } from './race-rules.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// A pose is sampled at the presented station, including for remote karts.
// Never infer pitch from packet arrival intervals or the launch ramp normal.
export function flightPose(kart, angle, dt) {
  const { track, trackT: t, groundNormal: n, heading } = kart;
  for (const [a,b] of flights(track.map) ?? []) {
    if (t < a || t >= b) continue;
    const span = (b-a)*track.length, from = (t-a)*track.length, to = (b-t)*track.length;
    const yaw = heading + angle;
    const prev = kart.flightPose;
    const turn = prev ? prev.yaw - yaw : 0;
    const bend = clamp(Math.atan2(Math.sin(turn), Math.cos(turn))/Math.max(dt,.001), -2, 2);
    const base = -(n.x*Math.sin(yaw)+n.z*Math.cos(yaw))/Math.max(n.y,.3);
    const lo = Math.max(a,t-1/track.length), hi = Math.min(b,t+1/track.length);
    const slope = base + ((flightHeight(track.map,hi) ?? 0) - flightHeight(track.map,lo)) / ((hi-lo)*track.length);
    const remaining = clamp(to / Math.min(18,span*.28), 0, 1);
    const flare = remaining*remaining*(3-2*remaining);
    // +X points to the driver's left. A positive right turn lowers the right wing.
    const roll = clamp(angle*.8 + bend*.075, -.285, .285) * flare;
    // Raise the nose as the wings take load, then flare just before
    // contact. Sample distance, so braking never restarts the animation.
    const launch = Math.sin(Math.PI * clamp(from / Math.min(26, span*.38), 0, 1));
    const landing = Math.sin(Math.PI * remaining);
    const pitch = -Math.atan(base + (slope-base)*flare) * .61 - .075 * launch ** 2 - .065 * landing ** 2;
    return { span, from, to, yaw, angle, slope, pitch, roll };
  }
  return null;
}
