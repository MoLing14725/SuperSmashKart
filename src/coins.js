import { RACE_RULES, coinLayout, nearbyCoinIds, scatterCoins, expireDrops, claimDrops, closedCoin } from './race-rules.js';
import { bus } from './events.js';
import { trackItemPosition } from './track-position.js';
import { createCoinVisuals } from './coin-visuals.js';

export class RaceCoins {
  constructor(scene, track, localRace) {
    this.track = track;
    this.length = track.length;
    this.layout = coinLayout(track.map);
    this.positions = this.layout.map(({ t, lat }) => {
      const pos = trackItemPosition(track, track.length, t * track.length, lat);
      pos.y += 1.05;
      return pos;
    });
    this.bridgeCoins = [];
    if (track.bridgeHeight) {
      for (const [id, {t}] of this.layout.entries()) {
        if (track.onBridge(t)) this.bridgeCoins.push({ position: this.positions[id], t,
          y: this.positions[id].y - track.bridgeHeight(t) });
      }
    }
    this.ready = new Array(this.layout.length).fill(0);
    this.closed = this.layout.map(coin=>[false,false,closedCoin(coin,2,track.map),closedCoin(coin,3,track.map)]);
    this.ids = [];
    this.drops = [];
    this.landings = new Map();
    // Online loss events are feedback only. Their drops already exist in the snapshot.
    if (localRace) this.offLoss = bus.on('coin:loss', ({ kart, amount }) => {
      if (kart.track !== track || localRace.phase !== 'racing') return;
      scatterCoins(this.drops, kart.index, amount, localRace.raceTime * 1000,
        kart.trackT * this.length, kart.lateral, this.length, track.map);
    });
    this.visuals = createCoinVisuals(scene, this.positions, track.frame);
  }

  collect(karts, elapsedMs) {
    const now = Math.round(elapsedMs);
    expireDrops(this.drops, now);
    for (const kart of karts) {
      if (kart.itemUseBlocked) continue;
      const clearance = kart.airborne && kart.motion?.kind !== 'glide'
        ? Math.max(0, kart.position.y - kart.groundHeight) : 0;
      nearbyCoinIds(this.layout, kart.trackT, kart.lateral, this.length, clearance, kart.magnetTimer, this.ids, this.track.map);
      for (const id of this.ids) {
        if (this.ready[id] > elapsedMs || this.closed[id][this.track.stage]) continue;
        this.ready[id] = Math.round(elapsedMs + RACE_RULES.coinRespawn * 1000);
        kart.collectCoins(1, this.positions[id]);
      }
      if (this.drops.length) {
        claimDrops(this.drops, kart.index, now, kart.trackT * this.length, kart.lateral, this.length,
          clearance, kart.magnetTimer, this.ids, this.track.map);
        for (const id of this.ids) kart.collectCoins(1, this.landings.get(id)?.position);
      }
    }
  }

  // Project each landing once. Keep the start fixed as its owner drives away.
  syncDrops(karts) {
    if (!this.drops.length && !this.landings.size) return;
    for (const landing of this.landings.values()) landing.live = false;
    for (const coin of this.drops) {
      let landing = this.landings.get(coin.id);
      if (!landing) {
        const position = trackItemPosition(this.track, this.length, coin.at, coin.lat);
        position.y += .83;
        const owner = karts[coin.owner];
        const origin = owner.position.clone();
        origin.y += .85 + owner.hopY;
        const t = coin.at / this.length;
        landing = { position, origin, born: coin.born, t, y: position.y - (this.track.bridgeHeight?.(t) || 0) };
        this.landings.set(coin.id, landing);
      }
      landing.live = true;
      if (this.track.bridgeHeight) landing.position.y = landing.y + this.track.bridgeHeight(landing.t);
    }
    for (const [id, landing] of this.landings) if (!landing.live) this.landings.delete(id);
  }

  update(dt, time, karts, race, camera, roomData) {
    const elapsedMs = race.raceTime * 1000;
    for (const c of this.bridgeCoins) c.position.y = c.y + this.track.bridgeHeight(c.t);
    // Only the room can award online coins, including contested pickups.
    if (roomData) {
      if (!roomData.coinReady) return;
      this.ready = roomData.coinReady;
      this.drops = roomData.drops ?? [];
    } else if (race.phase === 'racing') {
      this.collect(karts, elapsedMs);
    }
    this.syncDrops(karts);
    this.visuals.update(dt, time, karts, this.ready, elapsedMs, camera, this.landings, this.closed, this.track.stage);
  }

  dispose() {
    this.offLoss?.();
    this.landings.clear();
    this.visuals.dispose();
  }
}
