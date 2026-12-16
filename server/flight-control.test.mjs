import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bot, initial, onJoin, step } from '../room.server.js';
import { ROUTES } from '../src/adventure-layout.js';
import { flightPose } from '../src/flight-pose.js';
import { hitPose } from '../src/hit-pose.js';
import { OnlineMotion } from '../src/online-motion.js';
import { projectDriver } from '../src/online-driving.js';
import { flights, flightHeight, leapAngle, COURSE_ZONES } from '../src/race-rules.js';

const sky = 'sky-harbor';
const [[start,end]] = flights(sky);
const drive = { f:1, b:0, s:0, d:false, i:false };
function airborne(fraction, lat, mode = 'manual') {
  const state = onJoin(initial(1, 0, { map:sky, driveMode:mode }),0,{ name:'Pilot' });
  const t = start + (end-start)*fraction;
  state.clock = 4000;
  state.elapsed = 500;
  Object.assign(state.racers[0], { at:t*state.length, lat, speed:45, airHeight:flightHeight(sky,t), jumpCount:1 });
  return state;
}

test('reversing in flight is rate limited and releasing the stick holds the chosen line', () => {
  for (const hz of [30,60,120]) for (const leap of [false,true]) {
    let angle = 0, lat = 0;
    for (let i=0; i<hz; i++) {
      const steer = i<hz*.3 ? 1 : i<hz*.5 ? -1 : 0;
      const next = leapAngle(lat,steer,leap,angle,1/hz);
      assert.ok(Math.abs(next-angle) <= 2.25/hz+1e-8);
      angle = next;
      lat += 54*Math.sin(angle)/hz;
      if (i===0) assert.ok(angle>0);
      if (i===hz*.5-1) assert.ok(angle<-.06);
    }
    assert.ok(lat>.4 && Math.abs(angle)<.001);
    for (let i=0; i<3*hz; i++) {
      angle = leapAngle(lat,1,leap,angle,1/hz);
      lat += 60*Math.sin(angle)/hz;
    }
    assert.ok(lat>8 && lat<9.3);
  }
});

test('air steering ignores road braking assist and matches client prediction on reversal', () => {
  let manual = airborne(.2,7.5), assisted = airborne(.2,7.5,'assist');
  for (const s of [1,1,1,-1,-1,-1,0,0,0,0]) {
    const input = {...drive,s};
    const predicted = { ...assisted.racers[0] };
    const next = step(assisted,[[input]],50).state;
    projectDriver(predicted,input,50,next.elapsed,assisted);
    assisted = next;
    manual = step(manual,[[input]],50).state;
    for (const key of ['at','angle','lat','speed','airHeight']) {
      assert.equal(assisted.racers[0][key],manual.racers[0][key],key);
      assert.equal(predicted[key],manual.racers[0][key],key);
    }
    assert.equal(assisted.racers[0].assist,0);
  }
});

test('holding a lane through the second ring can collect coins and boost in the same flight', () => {
  let state = airborne(.4,3);
  for (let i=0; i<12; i++) state = step(state,[[drive]],50).state;
  const k = state.racers[0];
  assert.equal(k.lat,3);
  assert.ok(k.coins>0 && k.boostCount>0 && k.airHeight>0);
});

test('bots take the nearest ring in order without braking for the ground bend', () => {
  const { racers:[racer] } = airborne(.12,0);
  racer.speed = 58;
  const first = bot({ racer, map:sky },0);
  assert.ok(first.s < 0);
  assert.equal(first.f,1);
  assert.equal(first.b,0);
  const second = bot({ racer:airborne(.28,0).racers[0], map:sky },2);
  assert.ok(second.s>0);
});

test('the launch and flare reduce vertical speed at both lips, keeping gates in place', () => {
  for (const map of Object.keys(ROUTES)) for (const [a,b] of flights(map) ?? []) {
    const height = u => flightHeight(map,a+(b-a)*u);
    assert.equal(height(0),0);
    assert.equal(flightHeight(map,b),null);
    assert.ok(height(.001)>0 && height(.001)<height(.1)*.008,map);
    assert.ok(height(.999)>0 && height(.999)<height(.9)*.003,map);
    if (map===sky) for (const [u] of COURSE_ZONES.rings) {
      assert.ok(Math.abs(height(u)-12*Math.sin(Math.PI*u))<1e-8);
    }
  }
});

test('bank follows the lower wing, levels on approach and treats wrapped headings continuously', () => {
  const kart = { track:{map:sky,length:2531}, trackT:(start+end)/2, groundNormal:{x:0,y:1,z:0}, heading:0 };
  assert.ok(flightPose(kart,.23,1/60).roll>0);
  assert.ok(flightPose(kart,-.23,1/60).roll<0);
  kart.flightPose = { yaw: Math.PI-.001 };
  kart.heading = -Math.PI+.001;
  assert.ok(Math.abs(flightPose(kart,0,1/60).roll)<.015);
  kart.trackT = end-.0001;
  assert.ok(Math.abs(flightPose(kart,.23,1/60).roll)<.001);
});

test('air hits bank and draw the wings in without playing the ground flip on touchdown', () => {
  for (const kind of ['spin', 'tumble', 'shrink']) {
    const kick = hitPose(kind,.12,true,1,8);
    const low = hitPose(kind,.12,true,1,.1);
    assert.ok(kick.fold > .15 && kick.fold < .5);
    assert.ok(kick.roll > .2 && Math.abs(low.roll) < .1);
    assert.equal(hitPose(kind,.12,true,-1,8).roll, -kick.roll);
    for (let i=0; i<=120; i++) {
      const pose = hitPose(kind,i/120,true,1,Math.max(0,5-i/8));
      assert.ok(Math.abs(pose.pitch)<.4 && Math.abs(pose.roll)<.7 && Math.abs(pose.yaw)<.4);
      assert.ok(pose.lift>=0 && pose.lift<.2);
    }
    assert.deepEqual(hitPose(kind,1,true,1,0), { pitch:0, yaw:0, roll:0, lift:0, fold:0 });
  }
});

test('ground hits finish facing forward and reduced motion suppresses full rotations', () => {
  for (const kind of ['tumble','spin','shrink','stall']) {
    const last = hitPose(kind,.999,false,1,0);
    for (const angle of [last.pitch,last.roll,last.yaw]) assert.ok(Math.cos(angle)>.9999);
    assert.ok(last.lift < .001);
    const mild = hitPose(kind,.22,false,1,0,true);
    assert.ok(Math.abs(mild.pitch)<.1 && Math.abs(mild.yaw)<.15);
  }
});

test('online interpolation samples the actual arc instead of floating over the ramp or landing', () => {
  const motion = new OnlineMotion();
  for (const lip of [start,end]) {
    const a = airborne(.5,0), b = airborne(.5,0);
    b.clock += 100;
    for (const state of [a,b]) {
      const t = lip + (state===a ? -.001 : .001);
      Object.assign(state.racers[0],{at:t*state.length,airHeight:flightHeight(sky,t)??0});
    }
    for (const alpha of [.25,.75]) {
      const pose = motion.interpolateRacer(0,{from:a,to:b,span:100,alpha,clock:a.clock+alpha*100},{});
      assert.equal(pose.airHeight,flightHeight(sky,pose.at/a.length)??0);
    }
  }
});
