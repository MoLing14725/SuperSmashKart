import assert from 'node:assert/strict';
import { test } from 'node:test';
import { initial, onJoin, step } from '../room.server.js';
import { projectDriver } from '../src/online-driving.js';
import { OnlineMotion } from '../src/online-motion.js';
import { CIRCUITS } from '../src/online-settings.js';

const drive = { f: 1, b: 0, s: 0.25, d: false, i: false };

function runningRace(map) {
  const state = onJoin(initial(1, null, { map }), 0, { name: 'Racer' });
  Object.assign(state.racers[0], { at: 629, lat: 1.5, speed: 24 });
  return { ...state, clock: 4000, elapsed: 500 };
}

test('predicts the same driving step as the room without changing its snapshot', () => {
  for (const map of Object.keys(CIRCUITS)) {
    const state = runningRace(map);
    const saved = structuredClone(state);
    const pose = { ...state.racers[0] };
    projectDriver(pose, drive, 50, 550, state);
    const confirmed = step(state, [[drive]], 50).state.racers[0];
    for (const key of ['at', 'lat', 'angle', 'speed', 'slip', 'steer', 'hop']) {
      assert.equal(pose[key], confirmed[key], map + ' ' + key);
    }
    assert.deepEqual(state, saved);
  }
});

test('predicts newly pressed controls and bounds movement when snapshots stop arriving', () => {
  const motion = new OnlineMotion();
  const state = runningRace();
  motion.receive(state, 100);
  // A slower server tick must stay usable when its packet arrives.
  motion.receive({ ...state, clock: 4050, elapsed: 550 }, 450);
  motion.recordControls(drive, 455);
  const pose = motion.localPose(0, 470, 1 / 60);
  assert.ok(pose.at > state.racers[0].at && pose.speed > 0.4);
  const capped = motion.localPose(0, 650, 1 / 60).at;
  assert.equal(motion.localPose(0, 1200, 1 / 60).at, capped);
  const remote = motion.sampleRemote(1200);
  assert.equal(remote.alpha, 1);
  assert.ok(remote.extra > 0 && remote.clock - remote.to.clock <= 90);
  assert.equal(motion.sampleRemote(1800).clock, remote.clock);
  motion.reset();
  assert.equal(motion.sampleRemote(1200), null);
});

test('the authoritative clock echo covers time spent in transit before replaying steering', () => {
  const motion = new OnlineMotion();
  const state = runningRace();
  const sent = { ...drive, s: 0 };
  Object.assign(state.racers[0], { input: sent, inputAck: 2, inputClock: state.clock - 30 });
  motion.recordControls(sent, 0);
  motion.recordSent(2, 0);
  motion.receive(state, 130, 0);
  const frame = motion.frames.at(-1);
  assert.equal(frame.simAt, 80);
  assert.equal(frame.confirmedControlAt, 0);
  const turn = { ...sent, s: 0.6 };
  motion.recordControls(turn, 120);
  const target = 150;
  const expected = { ...state.racers[0] };
  projectDriver(expected, sent, 40, state.elapsed + 40, state);
  projectDriver(expected, turn, 30, state.elapsed + 70, state);
  const pose = motion.replay(frame, 0, target, {});
  assert.equal(pose.at, expected.at);
  assert.equal(pose.angle, expected.angle);
  assert(pose.at > state.racers[0].at + 1.4);
  assert.equal(motion.sentControls.length, 0);
});

test('an already confirmed reversal is skipped when rebasing a delayed snapshot', () => {
  const motion = new OnlineMotion();
  const state = runningRace();
  const left = { ...drive, s: -0.7 }, straight = { ...drive, s: 0 }, right = { ...drive, s: 0.7 };
  const racer = state.racers[0];
  racer.input = straight;
  motion.recordControls(left, 30);
  motion.recordControls(straight, 75);
  motion.recordControls(right, 90);
  const actual = motion.replay({ data: state, simAt: 10, confirmedControlAt: 75 }, 0, 115, {});
  const expected = { ...racer };
  projectDriver(expected, straight, 80, state.elapsed + 80, state);
  projectDriver(expected, right, 25, state.elapsed + 105, state);
  assert.equal(actual.angle, expected.angle);
  assert.equal(actual.lat, expected.lat);
});

test('renders on server time while irregular packets arrive, and stops extrapolating after a gap', () => {
  const motion = new OnlineMotion();
  const initialState = runningRace();
  const packets = [[0, 0], [50, 90], [150, 155], [200, 240], [300, 307], [350, 405], [450, 458]];
  let packetIndex = 0;
  let previous;
  for (let at = 0; at <= 520; at += 16) {
    while (packetIndex < packets.length && packets[packetIndex][1] <= at) {
      const [clock, arrivedAt] = packets[packetIndex++];
      motion.receive({ ...initialState, clock: initialState.clock + clock }, arrivedAt);
    }
    const sample = motion.sampleRemote(at);
    if (previous && at >= 128) {
      assert.ok(sample.clock > previous.clock);
      assert.ok(sample.clock - previous.clock <= 17.6 + 1e-8);
      assert.ok(sample.localClock > previous.localClock);
      assert.ok(sample.localClock - previous.localClock <= 17.6 + 1e-8);
    }
    const duration = sample.to.clock - sample.from.clock;
    assert.ok(Math.abs(sample.from.clock + duration * (sample.alpha + sample.extra) - sample.clock) < 1e-8);
    assert.equal(sample.state, sample.alpha < 1 ? sample.from : sample.to);
    previous = sample;
  }
  const last = motion.sampleRemote(2000);
  assert.equal(last.clock, last.to.clock + 90);
  assert.equal(motion.sampleRemote(2500).clock, last.clock);
});

test('adapts to irregular packets while keeping the remote kart within a normal frame displacement', () => {
  const motion = new OnlineMotion();
  const state = runningRace();
  const packets = [[0, 0], [50, 65], [150, 170], [250, 247], [300, 393], [450, 472], [600, 740],
    [700, 787], [800, 947], [950, 1048], [1050, 1170], [1150, 1220], [1300, 1340], [1400, 1535], [1500, 1600]];
  let packet = 0, held = 0, previous;
  for (let at = 0; at < 1620; at += 16) {
    while (packets[packet]?.[1] <= at) {
      const [clock] = packets[packet++];
      const remote = { at: 400 + clock * 0.022, lat: 0, angle: 0, speed: 22, finish: null, spin: 0.7 };
      motion.receive({ ...state, clock: state.clock + clock, racers: [{ ...state.racers[0], at: 5 }, remote] }, at);
    }
    const sample = motion.sampleRemote(at);
    const current = motion.remotePose(1, sample, 0.016, 0).pose.at;
    if (previous !== undefined && at > 200) {
      if (current === previous) held++;
      assert(current >= previous, 'A new packet must not rewind the remote kart');
      assert(current - previous < 0.48, 'A late packet must not advance the kart by a full network tick');
    }
    previous = current;
  }
  assert(held < 5, 'Fewer frozen frames than a fixed 100 ms buffer on this trace');
});

test('between snapshots a stunned kart follows its confirmed motion and stops extrapolating after a gap', () => {
  const motion = new OnlineMotion();
  const state = runningRace();
  const remote = { at: 400, lat: 0, angle: 0, speed: 20, finish: null, spin: 0.8, hitCount: 1 };
  motion.receive({ ...state, racers: [{ ...state.racers[0], at: 402 }, remote] }, 0);
  motion.receive({ ...state, clock: state.clock + 50, racers: [{ ...state.racers[0], at: 403 }, { ...remote, at: 401 }] }, 50);
  const first = motion.remotePose(1, motion.sampleRemote(130), 0.016, 0);
  const position = first.pose.at;
  const second = motion.remotePose(1, motion.sampleRemote(146), 0.016, 0);
  assert(second.pose.at > position);
  for (let at = 162; at < 550; at += 16) motion.remotePose(1, motion.sampleRemote(at), 0.016, 0);
  const capped = motion.remotePose(1, motion.sampleRemote(550), 0.016, 0).pose.at;
  assert(capped <= 402.81);
  assert.equal(motion.remotePose(1, motion.sampleRemote(650), 0.016, 0).pose.at, capped);
});
