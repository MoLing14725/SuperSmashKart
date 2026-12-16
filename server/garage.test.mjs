import test from 'node:test';
import assert from 'node:assert/strict';
import { CHARACTERS } from '../src/config.js';
import { EQUIPMENT, PAINTS, TIRES, livery, paintPreset, packKit, unpackKit, wheelFit } from '../src/equipment.js';
import { bikeBank, tireLift } from '../src/bike-motion.js';
import { botKit, garageStats, kartTuning } from '../src/race-rules.js';
import { onlineSettings, platformQueue } from '../src/online-settings.js';
import { Matchmaker } from './matchmaker.mjs';
import { act,setup } from '../account.server.js';
import { initial, onJoin } from '../room.server.js';

const defaults = { characterIndex:0, driveMode:'manual', difficulty:'normal' };

test('8 drivers can equip all 3125 combinations and stock retains the original driving rules', () => {
  assert.equal(CHARACTERS.length,8);
  assert.deepEqual(EQUIPMENT.map(row=>row.length),[5,5,5,5,5]);
  for (const {stats} of CHARACTERS) {
    assert.deepEqual(kartTuning(stats,0),kartTuning(stats));
    for (let kit=0;kit<3125;kit++) {
      assert.equal(packKit(unpackKit(kit)),kit);
      const values=garageStats(stats,kit);
      const tuning=kartTuning(stats,kit);
      assert.deepEqual(tuning,kartTuning(values));
      assert.ok(Object.values(tuning).every(n=>Number.isFinite(n) && n>0));
    }
  }
  const {stats}=CHARACTERS[0];
  assert.ok(kartTuning(stats,1).turnRate > kartTuning(stats).turnRate);
  assert.ok(kartTuning(stats,3).maxSpeed > kartTuning(stats).maxSpeed);
});

test('malformed and legacy loadouts use stock equipment and do not affect queue selection', () => {
  for (const kit of [null,undefined,3125,-1,0.5,'1',{},Infinity]) {
    const args={...defaults,kit};
    assert.deepEqual(onlineSettings(args),defaults);
    assert.equal(packKit(unpackKit(kit)),0);
    const saved=act(null,'select-race',args).account;
    assert.equal(saved.kit,undefined);
    assert.equal(initial(1,null,{kits:[kit]}).racers[0].kit,0);
  }
  assert.equal(platformQueue({...defaults,kit:3124}),platformQueue(defaults));
});

test('private room keeps different machines for the same driver through setup and reconnect', () => {
  const selections=[1,3124].map(kit=>act(null,'select-race',{...defaults,kit}).account);
  const match=setup(selections).setup;
  let state=initial(2,null,match);
  state=onJoin(state,0,{name:'A'});
  state=onJoin(state,1,{name:'B'});
  state=onJoin({...state,clock:4500},1,{name:'B',kit:0});
  assert.deepEqual(state.racers.map(r=>r.kit),[1,3124]);
});

test('local quick match carries each kit into the starting grid without splitting the queue', () => {
  const queue=new Matchmaker();
  let first, last;
  for (let seat=0;seat<8;seat++) {
    last=queue.admit({id:String(seat),name:'P'+seat,guest:false},{...defaults,kit:seat+1},'queue',null,seat);
    first??=last;
    assert.equal(last.roomId,first.roomId);
  }
  assert.deepEqual(last.data.racers.map(r=>r.kit),[1,2,3,4,5,6,7,8]);
});

test('paint is independent from the driver and does not split queues or change stats', () => {
  const paints = [0,0xffffff,0x0a3b8f,0x00e0cc,0xff2277,0x44cc33,0x2200bb,0xed1680];
  const queue = new Matchmaker();
  let last;
  for (const [seat,paint] of paints.entries()) {
    const selected = { ...defaults, paint, kit:1 };
    assert.deepEqual(onlineSettings(selected),selected);
    assert.equal(platformQueue(selected),platformQueue(defaults));
    last = queue.admit({id:String(seat),name:'P'+seat,guest:false},selected,'queue',null,seat);
  }
  const saved = paints.map(paint => act(null,'select-race',{...defaults,paint}).account);
  const state = initial(8,null,setup(saved).setup);
  assert.deepEqual(state.racers.map(r=>r.paint),paints);
  assert.deepEqual(last.data.racers.map(r=>r.paint),paints);
  assert.equal(onJoin(state,0,{name:'Reconnected',paint:0xff}).racers[0].paint,0);
  for (const paint of [null,undefined,-1,16777216,'#aabbcc',0.5,NaN]) {
    assert.deepEqual(onlineSettings({...defaults,paint}),defaults);
    assert.equal(act(null,'select-race',{...defaults,paint}).account.paint,undefined);
    assert.equal(initial(1,null,{paints:[paint]}).racers[0].paint,null);
  }
});

test('motorcycles lean into turns, hold the drift side through countersteer and level in flight', () => {
  for (const dir of [-1, 1]) {
    const bank = bikeBank(dir, 1.6 * dir, 36, 0, true);
    const drift = bikeBank(dir, dir, 36, dir, true);
    const counter = bikeBank(-dir, -dir, 36, dir, true);
    assert.ok(bank * dir > 0 && bank * dir < Math.PI / 6);
    assert.ok(bikeBank(0, dir, 36, 0, true) * dir > 0);
    assert.ok(counter * dir > 0 && counter * dir < drift * dir);
    assert.ok(Math.abs(bikeBank(dir, dir, 6, 0, true)) < Math.abs(bank));
    assert.ok(Math.abs(bikeBank(dir, dir, 0, 0, true)) === 0);
    assert.equal(bikeBank(dir, dir, 36, dir, false), 0);
    assert.ok(tireLift(bank, .248) > 0 && tireLift(bank, .248) < .04);
    assert.equal(tireLift(bank, .248), tireLift(-bank, .248));
  }
  assert.equal(tireLift(0, .248), 0);
});

test('every bot seed covers all five choices in each category without duplicating a kit', () => {
  for (let seed = 0; seed < 3125; seed++) {
    const kits = Array.from({length: 8}, (_, index) => botKit(seed, index));
    assert.equal(new Set(kits).size, 8);
    assert.ok(kits.every(kit => Number.isInteger(kit) && kit >= 0 && kit < 3125));
    const first = kits.slice(0, 5).map(unpackKit);
    for (let i = 0; i < EQUIPMENT.length; i++) {
      assert.equal(new Set(first.map(parts => parts[i])).size, 5);
    }
  }
});

test('private rooms keep human customizations and assign stable mixed kits to manually added bots', () => {
  const queue = new Matchmaker();
  const host = {id:'host', name:'Host', guest:false};
  const selected = {...defaults, kit:41, paint:0x40bf68};
  const {roomId} = queue.admit(host, selected, 'create', null, 0);
  for (let seat = 7; seat > 0; seat--) queue.changeSeat(host, {roomId, seat, action:'add-bot'}, 0);
  const {data} = queue.startPrivate(host, queue.status(host, 0), 0);
  assert.equal(data.racers[0].paint, selected.paint);
  const kits = [selected.kit, ...Array.from({length:7}, (_, i) => botKit(data.kitSeed, i))];
  assert.deepEqual(data.racers.map(r => r.kit), kits);
  const rejoined = onJoin({...data, clock:4500}, 4, {bot:true});
  assert.deepEqual(rejoined.racers.map(r => r.kit), kits);
});

test('paint presets bind trim to the primary color and map old saved colors to a selectable finish', () => {
  assert.equal(PAINTS.length,10);
  assert.equal(new Set(PAINTS.map(([color]) => color)).size,10);
  for (const [color,en,zh,accent] of PAINTS) {
    assert.ok(en && zh);
    assert.notEqual(color,accent);
    assert.deepEqual(livery(color),{color,accent});
    assert.deepEqual(livery(color ^ 1),{color,accent});
    const saved = act(null,'select-race',{...defaults,paint:color}).account;
    const remote = initial(1,null,setup([saved]).setup).racers[0];
    assert.deepEqual(livery(remote.paint),livery(color));
  }
  assert.equal(paintPreset(undefined),PAINTS[0]);
  assert.equal(paintPreset(0x2065f7)[0],0x2265f4);
  assert.equal(paintPreset(0x000000)[0],0x252439);
  assert.equal(paintPreset(0xffffff)[0],0xf2f6ff);
});

test('all five tire sizes lift both axles equally and keep the chassis rake on all vehicles', () => {
  assert.equal(TIRES.length,EQUIPMENT[1].length);
  const sizes = ['XS','S','M','L','XL'].map(size => TIRES.findIndex(tire => tire.size === size));
  for (const type of EQUIPMENT[0].keys()) {
    const stock = wheelFit(type,0);
    let last = -Infinity;
    for (const tires of sizes) {
      const fit = wheelFit(type,tires);
      assert.ok(fit.lift > last);
      last = fit.lift;
      for (const axle of ['front','rear']) {
        const wheel = fit[axle];
        assert.ok(wheel.radius > .2 && wheel.width > 0);
        assert.ok(Math.abs((wheel.radius-stock[axle].radius)-(fit.lift-stock.lift)) < 1e-9);
      }
    }
    assert.ok(Math.abs(last-wheelFit(type,sizes[0]).lift-.14) < 1e-9);
  }
});
