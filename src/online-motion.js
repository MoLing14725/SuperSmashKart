import { projectDriver, racerTrackVelocity } from './online-driving.js';
import { RACE_RULES, flightHeight } from './race-rules.js';

const REMOTE_BUFFER_MS = 100;
const MAX_REMOTE_BUFFER_MS = 210;
const REMOTE_EXTRAPOLATION_MS = 90;
const LOCAL_PREDICTION_MS = 200;
const CORRECTION_TIME_MS = 85;
const MAX_CLOCK_LEAD_MS = 100;
const BUMP_CORRECTION_MS = 45;

export const angleDelta = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const mix = (a, b, t) => a + (b - a) * t;

function advanceClock(previous, desired, elapsed) {
  const next = previous + elapsed;
  const correction = (desired - next) * (1 - Math.exp(-elapsed / 450));
  return next + clamp(correction, -elapsed * 0.25, elapsed * 0.1);
}

function slope(a, b) {
  return a * b > 0 ? 2 * a * b / (a + b) : 0;
}

function interpolate(a, delta, incoming, outgoing, before, span, after, t) {
  const rate = delta / span;
  const start = before > 0 ? slope(incoming / before, rate) * span : delta;
  const end = after > 0 ? slope(rate, outgoing / after) * span : delta;
  return a + t * (start + t * (3 * delta - 2 * start - end + t * (start + end - 2 * delta)));
}

// Re-sample the same arc after interpolation or reconciliation changes the
// station. Interpolating heights across a lip would lift a kart on the road.
function alignFlight(state, pose, previousAt) {
  const height = flightHeight(state.map, pose.at % state.length / state.length);
  if (height === null && !(pose.airHeight > 0 &&
      flightHeight(state.map, previousAt % state.length / state.length) !== null)) return false;
  pose.airHeight = height ?? 0;
  if (height === null) pose.airVy = 0;
  return true;
}

function extrapolatePose(state, previous, seat, clock, output) {
  const racer = state.racers[seat];
  const old = previous?.racers[seat];
  const age = clamp(clock - state.clock, 0, REMOTE_EXTRAPOLATION_MS) / 1000;
  const travelling = age > 0 && state.elapsed > 0 && !racer.abandoned && racer.finish === null && !racer.respawn;
  const velocity = travelling ? racerTrackVelocity(racer, state.map) : null;
  const turning = travelling && old && previous.clock < state.clock && racer.wallCount === old.wallCount && racer.hitCount === old.hitCount;
  const yaw = turning ? clamp(angleDelta(old.angle, racer.angle) * 1000 / (state.clock - previous.clock), -2.5, 2.5) : 0;
  output.at = racer.at + (velocity?.at ?? 0) * age;
  output.lat = velocity ? clamp(racer.lat + velocity.lat * age, velocity.minLat, velocity.maxLat) : racer.lat;
  output.angle = racer.angle + yaw * age;
  // Only use the distance profile inside the gap. Red Rock also has
  // ballistic jump ramps elsewhere on the same lap.
  output.airHeight = racer.airHeight;
  if (alignFlight(state,output,racer.at)) {
    output.airVy = output.airHeight ? (age > 0 ? (output.airHeight - racer.airHeight) / age : racer.airVy) : 0;
    return output;
  }
  output.airHeight = racer.airHeight > 0 ? Math.max(0, racer.airHeight + (racer.airVy ?? 0) * age - RACE_RULES.gravity * age ** 2 * 0.5) : 0;
  output.airVy = output.airHeight ? (racer.airVy ?? 0) - RACE_RULES.gravity * age : 0;
  return output;
}

export class OnlineMotion {
  constructor() {
    this.predicted = {};
    this.previousPrediction = {};
    this.correction = { at: 0, lat: 0, angle: 0 };
    this.reset();
  }

  reset() {
    this.frames = [];
    this.remotePoses = [];
    this.controls = [];
    this.sentControls = [];
    this.inputAck = 0;
    this.confirmedControlAt = -Infinity;
    this.anchor = null;
    this.clockOffset = 0;
    this.clockLead = 0;
    this.remoteDelay = REMOTE_BUFFER_MS;
    this.playhead = null;
    this.localPlayhead = null;
    this.lastRenderAt = null;
    this.clearCorrection();
  }

  clearCorrection() {
    this.correction.at = this.correction.lat = this.correction.angle = 0;
  }

  receive(data, arrivedAt, localSeat) {
    if (!Number.isFinite(data?.clock)) return;
    const previous = this.frames.at(-1);
    if (previous && data.clock <= previous.data.clock) return;
    const offset = arrivedAt - data.clock;
    if (previous) {
      const error = clamp(offset - this.clockOffset, -100, 100);
      // A late packet includes queuing time, so trust a shorter trip sooner.
      this.clockOffset += error * (error < 0 ? 0.22 : 0.025);
      const gap = Math.max(data.clock - previous.data.clock + 20, arrivedAt - previous.at - 10);
      this.remoteDelay = Math.max(clamp(gap, REMOTE_BUFFER_MS, MAX_REMOTE_BUFFER_MS), this.remoteDelay - 3);
    } else this.clockOffset = offset;
    const local = data.racers?.[localSeat];
    if (local?.inputAck > this.inputAck) this.acknowledge(local, data.clock, arrivedAt);
    const earliest = Math.max(previous?.simAt ?? -Infinity, arrivedAt - MAX_CLOCK_LEAD_MS);
    const simAt = clamp(data.clock + this.clockOffset - this.clockLead, earliest, arrivedAt);
    this.frames.push({ data, at: arrivedAt, simAt, confirmedControlAt: this.confirmedControlAt });
    if (this.frames.length > 12) this.frames.shift();
  }

  recordControls(input, at) {
    const last = this.controls.at(-1)?.input;
    if (last && last.f === input.f && last.b === input.b && last.s === input.s && last.d === input.d) return;
    this.controls.push({ input, at });
    if (this.controls.length > 48) this.controls.shift();
  }

  recordSent(sequence, sentAt) {
    this.sentControls.push({ sequence, sentAt, inputAt: this.controls.at(-1)?.at ?? sentAt });
    if (this.sentControls.length > 64) this.sentControls.shift();
  }

  acknowledge(racer, clock, arrivedAt) {
    this.inputAck = racer.inputAck;
    let confirmed;
    while (this.sentControls[0]?.sequence <= racer.inputAck) {
      const entry = this.sentControls.shift();
      if (entry.sequence === racer.inputAck) confirmed = entry;
    }
    if (!confirmed) return;
    const first = this.confirmedControlAt === -Infinity;
    this.confirmedControlAt = confirmed.inputAt;
    // The echo reports when the input ran. Exclude the server time between execution and this snapshot.
    const roundTrip = arrivedAt - confirmed.sentAt;
    if (!Number.isFinite(racer.inputClock) || racer.inputClock > clock || roundTrip < 0 || roundTrip > 450) return;
    const lead = clamp((roundTrip - (clock - racer.inputClock)) * 0.5, 0, MAX_CLOCK_LEAD_MS);
    this.clockLead = first ? lead : mix(this.clockLead, lead, lead < this.clockLead ? 0.25 : 0.07);
  }

  sampleRemote(at) {
    const latest = this.frames.at(-1);
    if (!latest) return null;
    const arrivalClock = at - this.clockOffset;
    const localDesired = arrivalClock + this.clockLead;
    const desired = arrivalClock - this.remoteDelay;
    const newestClock = latest.data.clock;
    const limit = newestClock + REMOTE_EXTRAPOLATION_MS;
    if (this.playhead === null) {
      this.playhead = Math.min(desired, limit);
      this.localPlayhead = Math.min(localDesired, newestClock + LOCAL_PREDICTION_MS);
    }
    else {
      // Advance with the display. Slowly correct clock offset without copying
      // packet-arrival jitter or moving the presentation backwards.
      const elapsed = Math.max(0, at - this.lastRenderAt);
      this.playhead = Math.min(limit, advanceClock(this.playhead, desired, elapsed));
      this.localPlayhead = Math.min(newestClock + LOCAL_PREDICTION_MS, advanceClock(this.localPlayhead, localDesired, elapsed));
    }
    this.lastRenderAt = at;
    const clock = Math.max(this.frames[0].data.clock, this.playhead);
    return this.bracket(clock, this.localPlayhead);
  }

  bracket(clock, localClock) {
    const latest = this.frames.at(-1).data;
    const i = this.frames.findIndex(frame => frame.data.clock >= clock);
    const toIndex = i < 0 ? this.frames.length - 1 : i;
    const to = this.frames[toIndex].data;
    const from = (this.frames[toIndex - 1]?.data ?? to);
    const before = this.frames[toIndex - 2]?.data;
    const after = this.frames[toIndex + 1]?.data;
    const span = to.clock - from.clock;
    const alpha = span > 0 ? clamp((clock - from.clock) / span, 0, 1) : 1;
    const extra = span > 0 ? Math.max(0, clock - to.clock) / span : 0;
    return { from, to, before, after, latest, alpha, extra, clock, localClock, span, state: alpha < 1 ? from : to };
  }

  remotePose(seat, sample, dt, localSeat) {
    const latest = sample.latest;
    const player = latest.racers[localSeat];
    const racer = latest.racers[seat];
    const view = this.remotePoses[seat] ??= { pose: {}, oldPose: {}, correction: { at: 0, lat: 0, angle: 0 }, near: 0 };
    const course = latest.length;
    const gap = racer.at - player.at;
    const along = gap - Math.round(gap / course) * course;
    const distance = Math.hypot(along, racer.lat - player.lat);
    const near = latest.elapsed > 0 && !player.abandoned && player.finish === null ? clamp((10 - distance) / 6, 0, 1) : 0;
    const targetNear = near * near * (3 - 2 * near);
    view.near = mix(view.near, targetNear, 1 - Math.exp(-dt / 0.065));
    if (Math.abs(view.near - targetNear) < 0.001) view.near = targetNear;
    // Nearby cars share more of the local time line so contact looks like it happens where it is resolved.
    const desired = Math.min(latest.clock + REMOTE_EXTRAPOLATION_MS, mix(sample.clock, sample.localClock, view.near));
    const floor = Math.min(latest.clock + REMOTE_EXTRAPOLATION_MS, (view.clock ?? desired) + dt * 650);
    const clock = view.clock === undefined ? desired : Math.max(floor, Math.min(desired, view.clock + dt * 1700));
    const pair = clock === sample.clock ? sample : this.bracket(clock, sample.localClock);
    const { pose, oldPose, correction } = view;
    this.interpolateRacer(seat, pair, pose);
    const bump = view.near > 0.5 && racer.bumpClock > 0 && latest.clock - racer.bumpClock <= 120;
    if (view.latest && view.latest !== latest && view.clock >= view.latest.clock && !racer.respawn && !racer.abandoned && !bump) {
      extrapolatePose(view.latest, view.previous, seat, clock, oldPose);
      correction.at += oldPose.at - pose.at;
      correction.lat += oldPose.lat - pose.lat;
      correction.angle += angleDelta(pose.angle, oldPose.angle);
      const magnitude = Math.hypot(correction.at, correction.lat);
      if (magnitude > 2.4) { correction.at *= 2.4 / magnitude; correction.lat *= 2.4 / magnitude; }
      correction.angle = clamp(correction.angle, -0.5, 0.5);
    }
    if (racer.respawn || racer.abandoned) correction.at = correction.lat = correction.angle = 0;
    const remaining = Math.exp(-dt / (bump ? 0.045 : 0.11));
    const beforeCorrection = pose.at;
    pose.at += correction.at *= remaining;
    if (correction.at) alignFlight(latest,pose,beforeCorrection);
    pose.lat += correction.lat *= remaining;
    pose.angle += correction.angle *= remaining;
    view.clock = clock;
    view.latest = latest;
    view.previous = this.frames.at(-2)?.data;
    return { pose, sample: pair };
  }

  interpolateRacer(seat, { from, to, before, after, clock, span, alpha }, pose) {
    if (clock >= to.clock || span <= 0) return extrapolatePose(to, from, seat, clock, pose);
    const a = from.racers[seat], b = to.racers[seat];
    const old = before?.racers[seat] ?? a, next = after?.racers[seat] ?? b;
    const beforeTime = before ? from.clock - before.clock : 0;
    const afterTime = after ? after.clock - to.clock : 0;
    pose.at = interpolate(a.at, b.at - a.at, a.at - old.at, next.at - b.at, beforeTime, span, afterTime, alpha);
    pose.lat = interpolate(a.lat, b.lat - a.lat, a.lat - old.lat, next.lat - b.lat, beforeTime, span, afterTime, alpha);
    pose.angle = interpolate(a.angle, angleDelta(a.angle, b.angle), angleDelta(old.angle, a.angle),
      angleDelta(b.angle, next.angle), beforeTime, span, afterTime, alpha);
    pose.airHeight = mix(a.airHeight ?? 0, b.airHeight ?? 0, alpha);
    pose.airVy = mix(a.airVy ?? 0, b.airVy ?? 0, alpha);
    if (pose.airHeight > 0) alignFlight(to,pose,a.airHeight > 0 ? a.at : b.at);
    return pose;
  }

  localPose(seat, at, dt) {
    const latest = this.frames.at(-1);
    const racer = latest?.data.racers[seat];
    if (!racer || latest.data.elapsed <= 0 || racer.finish !== null || racer.respawn > 0 || racer.abandoned) {
      this.anchor = null;
      this.clearCorrection();
      return racer;
    }

    const target = at + Math.min(12, dt * 1000);
    const pose = this.replay(latest, seat, target, this.predicted);
    const error = this.correction;
    const bump = racer.bumpClock > 0 && latest.data.clock - racer.bumpClock <= 120;
    if (this.anchor && this.anchor !== latest) {
      const priorRacer = this.anchor.data.racers[seat];
      const prior = this.replay(this.anchor, seat, target, this.previousPrediction);
      error.at += prior.at - pose.at;
      error.lat += prior.lat - pose.lat;
      error.angle += angleDelta(pose.angle, prior.angle);
      if (racer.hitCount !== priorRacer.hitCount || Math.hypot(error.at, error.lat) > 4.5 || Math.abs(error.angle) > 0.8) {
        this.clearCorrection();
      } else if (bump && racer.bumpClock !== priorRacer.bumpClock) {
        const size = Math.hypot(error.at, error.lat);
        if (size > 1.2) { error.at *= 1.2 / size; error.lat *= 1.2 / size; }
        error.angle = clamp(error.angle, -0.3, 0.3);
      }
    }
    this.anchor = latest;
    const remaining = Math.exp(-dt * 1000 / (bump ? BUMP_CORRECTION_MS : CORRECTION_TIME_MS));
    error.at *= remaining;
    error.lat *= remaining;
    error.angle *= remaining;
    const beforeCorrection = pose.at;
    pose.at += error.at;
    if (error.at) alignFlight(latest.data,pose,beforeCorrection);
    pose.lat += error.lat;
    pose.angle += error.angle;
    return pose;
  }

  replay(frame, seat, target, result) {
    const { data, simAt: at, confirmedControlAt } = frame;
    Object.assign(result, data.racers[seat]);
    const end = Math.min(target, at + LOCAL_PREDICTION_MS);
    let cursor = at;
    let input = result.input;
    for (const entry of this.controls) {
      if (entry.at <= confirmedControlAt) continue;
      if (entry.at >= end) break;
      if (cursor < entry.at && result.finish === null) {
        projectDriver(result, input, entry.at - cursor, data.elapsed + entry.at - at, data);
        cursor = entry.at;
      }
      input = entry.input;
    }
    if (cursor < end && result.finish === null) projectDriver(result, input, end - cursor, data.elapsed + end - at, data);
    return result;
  }
}
