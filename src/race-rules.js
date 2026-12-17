// Generated from room.server.js by tools/online-driving-source.mjs.
// Browser rules are generated from this section. Keep it independent of either track representation.
// Roughly five kilometres per race. Ignore lap counts from older clients.
function courseLaps(map) {
  if (map==='iceland-lights' || map==='kenya-safari' || map==='marrakesh-market') return 1;
  return map==='mexico-fiesta' ? 3 : 2;
}

const RACE_RULES = {
  physicsHz: 60, countdownMs: 3500, finishWindowMs: 10000, loadingMinMs: 3000, loadingTimeoutMs: 15000,
  drawMs: 5100, intermissionMs: 5500,
  maxSpeed: 38, accel: 22, reverseSpeed: 12, brake: 45, coast: 8,
  boostAccel: 60, boostKick: 5, boostSpeed: 16, offroadSpeed: 0.45, overspeed: 16, offroadOverspeed: 48,
  gravity: 38, hopGravity: 40, hopVelocity: 4.8, wallImpact: 3, wallDriftCancel: 12, wallCooldown: 0.25,
  wallRestitution: 0.35, kartRestitution: 0.55, kartRadius: 1.3,
  kartHalfWidth: 0.85, kartHalfLength: 1.33, kartContactHeight: 1.05, bumpImpact: 2, bumpCooldown: 0.3,
  itemCooldown: 0.28, itemDraw: 1.6, itemDrawRecovery: 0.2,
  coinCap: 10, coinSpeed: 0.006, coinKick: 1.1, coinRadius: 2.15, coinRespawn: 6, coinLoss: 3,
  dropLandMs: 450, dropOwnerMs: 1800, dropLifeMs: 6000, dropLimit: 72,
  magnetRadius: 9, magnetTime: 8, shieldTime: 6, shieldGrace: 0.65, pulseRadius: 12, pouchBoost: 0.45,
  mushroomBoost: 1.3, hitProtection: 1.4, spinTime: 1.1, tumbleTime: 1.6,
  padBoost: 1, padCooldown: 0.35, trickBoost: 0.7, trickStrength: 0.8, rampCooldown: 0.6, rampMinSpeed: 6,
  driftMinSpeed: 9.6, driftCancelSpeed: 8, driftSteer: 0.22, driftSpeedFactor: 0.88,
  driftThresholds: [0.9, 1.9, 3.0], turboTimes: [0.55, 0.45, 0.5], turboStrength: [0.72, 0.86, 1],
};
const CLASS_SPEED = { easy: 0.86, normal: 1, hard: 1.14 };
const DIFFICULTY = {
  easy: { aiSpeedFactor: 0.86, aiSkill: 0.55, rubberBand: 0.08 },
  normal: { aiSpeedFactor: 0.94, aiSkill: 0.75, rubberBand: 0.12 },
  hard: { aiSpeedFactor: 1, aiSkill: 0.95, rubberBand: 0.16 },
};
const ONLINE_ITEM_CYCLE = ['mushroom', 'banana', 'green_shell', 'red_shell', 'coin_pouch', 'shield', 'magnet', 'pulse'];
// Three coins per line. Centre of line, lateral offset, then sideways step in metres.
// Coin trails on the inside of actual turns. As for boost pads, store
// metres biased by 128. Leave room for lap-specific gates and landing zones.
const APEX_ROWS = {
  'rainbow-orbit': [[.073,123],[.124,131],[.177,128],[.245,133],[.302,125],[.354,123],[.417,128],[.491,133],[.569,123],[.631,128],[.699,131],[.754,133],[.795,123],[.869,125],[.904,128]],
  'kyoto-bloom': [[.075,123],[.132,125],[.174,123],[.249,133],[.339,125],[.396,123],[.495,133],[.570,133],[.618,123],[.660,123],[.843,125],[.921,123]],
  'dutch-windmills': [[.090,133],[.264,128],[.357,128],[.411,133],[.453,133],[.516,133],[.597,123],[.657,123],[.711,133],[.753,133],[.855,128],[.903,133],[.945,131]],
  'rio-carnival': [[.069,133],[.174,123],[.216,123],[.261,125],[.303,133],[.381,133],[.546,128],[.591,125],[.633,125],[.675,123],[.723,133],[.771,133],[.816,133],[.858,133],[.924,123]],
  'iceland-lights': [[.075,123],[.120,123],[.195,123],[.273,123],[.345,123],[.405,133],[.424,133],[.469,123],[.496,133],[.540,123],[.609,123],[.663,123],[.717,123],[.801,123],[.861,123],[.942,133]],
  'mexico-fiesta': [[.087,123],[.141,133],[.222,131],[.264,123],[.324,123],[.390,133],[.441,123],[.510,123],[.576,123],[.648,133],[.798,128],[.852,133],[.909,123]],
  'paris-glow': [[.078,125],[.132,123],[.183,125],[.225,123],[.276,131],[.318,133],[.366,131],[.432,123],[.570,128],[.618,123],[.702,128],[.765,125],[.807,123],[.855,131],[.897,123],[.945,128]],
  'kenya-safari': [[.084,133],[.144,133],[.204,123],[.246,133],[.408,125],[.510,123],[.561,133],[.606,133],[.657,133],[.723,123],[.786,133],[.852,133],[.897,133],[.942,123]],
  'guilin-river': [[.087,133],[.147,123],[.228,133],[.303,123],[.363,133],[.405,133],[.489,133],[.543,133],[.597,133],[.702,123],[.747,133],[.789,133],[.894,133]],
  'outback-rush': [[.072,123],[.132,123],[.189,123],[.237,133],[.297,133],[.342,125],[.393,123],[.570,123],[.612,123],[.654,131],[.783,131],[.858,123],[.921,123]],
  'marrakesh-market': [[.093,133],[.147,123],[.213,133],[.255,123],[.303,125],[.363,133],[.444,131],[.486,133],[.555,133],[.621,123],[.666,123],[.732,133],[.774,133],[.816,133],[.858,133],[.900,131],[.945,128]],
};

function coinLayout(map) {
  const rows = APEX_ROWS[map];
  const lines = rows ? rows.map(([t,x])=>[t,x-128,Math.sign(x-128)]) : map === 'sky-harbor'
    ? [[.088,3,1],[.088,-5,0],[.143,0,-1],[.182,-3,0],[.215,2,1],[.261,1,-1],[.323,-4,1],[.323,5,1],
       [.376,5,0],[.376,-5,0],[.433,-3,1],[.493,0,0],[.567,-3,0],[.594,2,1],[.622,1,-1],
       [.695,-4,1],[.695,5,1],[.767,3,0],[.767,-6,0],[.837,-2,-1],[.837,6,0],[.929,0,0]]
    : map === 'coral-reef'
    ? [[.068,5,0],[.068,-5,0],[.117,-3,0],[.117,6,0],[.153,-3,0],[.218,2,1],[.267,4,0],[.267,-5,0],
       [.301,4,0],[.357,0,0],[.397,-4,0],[.397,5,0],[.436,-4,0],[.502,1,1],[.555,3,0],[.609,-4,1],
       [.688,0,-1],[.736,4,0],[.736,-5,0],[.793,0,0],[.861,-3,-1],[.861,6,0],[.942,2,1]]
    : [[.065,0,0],[.121,-4,1],[.121,5,1],[.177,3,1],[.177,-6,1],[.213,0,0],[.302,-3,-1],[.302,6,-1],
       [.364,3,1],[.409,0,-1],[.467,-3,0],[.467,6,0],[.528,4,0],[.597,-3,-1],[.636,0,0],[.704,3,1],
       [.774,-4,0],[.774,5,0],[.838,0,-1],[.865,4,0],[.865,-5,0],[.943,0,0]];
  for (const fork of [FORKS[map], EXTRA_FORKS[map]]) if (fork) {
    const [start, end] = fork;
    // Reachable coin trails lead into both lanes, away from the divider.
    for (let i = lines.length - 1; i >= 0; i--) {
      if (lines[i][0] > start - .025 && lines[i][0] < end + .012) lines.splice(i, 1);
    }
    for (const side of [-1, 1]) {
      for (const u of [-.07, .26, .62, .88]) {
        lines.push([start + (end - start) * u, side * 7, u < .5 ? side : -side]);
      }
    }
  }
  const islands=ROAD_ISLANDS[map];
  if (islands) for (const t of islands.centers) {
    for (let i=lines.length-1;i>=0;i--) if (Math.abs(lines[i][0]-t)<.012) lines.splice(i,1);
    const lane=Math.round(islands.radius+4.5);
    lines.push([t,-lane,0],[t,lane,0]);
  }
  const coins = [];
  for (const [mid, offset, step] of [[.021,-4.5,0],[.021,4.5,0],[.037,0,0],...lines,[.969,-4.5,0],[.969,4.5,0]]) {
    for (let i = -1; i <= 1; i++) {
      coins.push({ t: mid + i * .0036, lat: offset + i * step });
    }
  }
  return coins.sort((a, b) => a.t - b.t);
}

function nearbyCoinIds(layout, t, lat, length, clearance, magnetTimer, ids = [], map) {
  ids.length = 0;
  const radius = magnetTimer > 0 ? RACE_RULES.magnetRadius : RACE_RULES.coinRadius;
  if (clearance > radius) return ids;
  // Search the short arc around the kart. The arc may cross the finish line.
  const start = t - radius / length;
  const firstT = start - Math.floor(start);
  let lo = 0, hi = layout.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (layout[mid].t < firstT) lo = mid + 1;
    else hi = mid;
  }
  for (let i = lo; i < lo + layout.length; i++) {
    const id = i % layout.length;
    const coin = layout[id];
    const dx = (coin.t + (i >= layout.length ? 1 : 0) - firstT) * length - radius;
    if (dx > radius) break;
    const dy = coin.lat - lat;
    if (dx * dx + dy * dy + clearance * clearance <= radius * radius && !separated(map,t,lat,coin.lat)) ids.push(id);
  }
  return ids;
}

// Scatter in track coordinates so every landing stays inside the road, even
// at a wall, a lap seam or a flying section. Only the landing is networked.
function scatterCoins(drops, owner, amount, elapsed, at, lateral, length, map) {
  const born = Math.round(elapsed);
  const center = Math.max(-7.5, Math.min(7.5, lateral));
  for (let i = 0; i < amount; i++) {
    const side = i - (amount - 1) / 2;
    const distance = at - 4.2 + 2 * Math.abs(side);
    const lane = forkLimits(map,(distance/length)%1,lateral,1);
    const x = center + side * 3.2;
    // Nonnegative ids belong to fixed coins, -1 to the pouch. A driver
    // cannot be hit twice on one tick, so the timestamp and seat are unique.
    const id = -2 - born * 32 - owner * 3 - i;
    drops.push({ id, owner, born,
      at: Math.round((distance - Math.floor(distance / length) * length) * 100) / 100,
      lat: Math.round((lane ? Math.max(lane[0]+1,Math.min(lane[1]-1,x)) : x) * 100) / 100 });
  }
  if (drops.length > RACE_RULES.dropLimit) drops.splice(0, drops.length - RACE_RULES.dropLimit);
}

function expireDrops(drops, elapsed) {
  let n = 0;
  while (n < drops.length && elapsed - drops[n].born >= RACE_RULES.dropLifeMs) n++;
  if (n) drops.splice(0, n);
}

function dropAvailable(coin, seat, elapsed) {
  const age = elapsed - coin.born;
  const delay = seat === coin.owner ? RACE_RULES.dropOwnerMs : RACE_RULES.dropLandMs;
  return age >= delay && age < RACE_RULES.dropLifeMs;
}

// Remove each claimed coin immediately, including at the ten-coin cap.
function claimDrops(drops, seat, elapsed, at, lat, length, clearance, magnetTimer, ids, map) {
  ids.length = 0;
  const radius = magnetTimer > 0 ? RACE_RULES.magnetRadius : RACE_RULES.coinRadius;
  for (let i = drops.length - 1; i >= 0; i--) {
    const coin = drops[i];
    if (!dropAvailable(coin, seat, elapsed)) continue;
    const delta = coin.at - at;
    const dx = delta - Math.round(delta / length) * length, dy = coin.lat - lat;
    if (dx * dx + dy * dy + clearance * clearance > radius * radius || separated(map,(at/length)%1,lat,coin.lat)) continue;
    ids.push(coin.id);
    drops.splice(i, 1);
  }
}

function coinLane(layout, ready, elapsed, length, at, lateral, lane, range, drops, seat) {
  let choice = Infinity, aim = lane;
  const count = layout.length + (drops?.length ?? 0);
  for (let i = 0; i < count; i++) {
    const drop = i >= layout.length ? drops[i - layout.length] : null;
    if (drop ? !dropAvailable(drop, seat, elapsed) : ready[i] > elapsed) continue;
    const lat = (drop ?? layout[i]).lat;
    const delta = (drop ? drop.at : layout[i].t * length) - at;
    const ahead = delta - Math.round(delta / length) * length;
    if (ahead < 0 || ahead > range || Math.abs(lat - lateral) > 2 + ahead * 0.16) continue;
    const score = Math.abs(lat - lane) + Math.abs(lat - lateral) + ahead * 0.25;
    if (score < choice) { choice = score; aim = lat; }
  }
  return aim;
}

const RACER_STATS = [
  { speed: 3, accel: 3, handling: 3, weight: 3 },
  { speed: 3, accel: 4, handling: 3, weight: 2 },
  { speed: 2, accel: 4, handling: 5, weight: 2 },
  { speed: 2, accel: 5, handling: 4, weight: 1 },
  { speed: 5, accel: 1, handling: 2, weight: 5 },
  { speed: 4, accel: 2, handling: 2, weight: 4 },
  { speed: 3, accel: 3, handling: 4, weight: 2 },
  { speed: 2, accel: 4, handling: 4, weight: 1 },
];
// Forward start as a fraction of the circuit, half-width and rise in meters.
// For each optional feature a character per stage: "-" absent, "+" active,
// "L"/"R" active on a particular side. A missing pattern means always on.
const WORLD_RAMPS = {
  'palm-cove': [[.806,4.5,1.6,"-++",122.5],[.244,9,1.48],[.5415,9,1.61],[.667,9,1.74]],
  'sky-harbor': [[.366,3.8,1.61,null,122.4],[.6135,5,1.74],[.83,3.8,1.35,null,122.4]],
  'coral-reef': [[.247,3.8,1.61,null,122.4],[.614,5,1.74],[.894,3.8,1.35,null,122.4]],
  'kyoto-bloom': [[.0485,3.8,1.74,null,133.6],[.2095,5,1.35],[.529,3.8,1.48,null,133.6]],
  'dutch-windmills': [[.0715,3.8,1.74,null,133.6],[.47,5,1.35],[.7315,3.8,1.48,null,133.6]],
  'giza-sands': [[.254,3.8,1.61,null,122.4],[.825,5,1.74],[.707,3.8,1.35,null,122.4]],
  'rio-carnival': [[.365,3.8,1.35,null,133.6],[.548,5,1.48],[.715,3.8,1.61,null,122.4]],
  'iceland-lights': [[.198,3.8,1.61,null,122.4],[.3685,5,1.74],[.492,3.8,1.35,null,122.4],[.913,3.8,1.48,null,133.6]],
  'venice-tide': [[.23,3.8,1.74,null,133.6],[.5875,5,1.35],[.861,3.8,1.48,null,133.6]],
  'mexico-fiesta': [[.2515,3.8,1.48,null,133.6],[.5275,5,1.61]],
  'paris-glow': [[.123,3.8,1.61,null,122.4],[.6885,5,1.74],[.8235,3.8,1.35,null,122.4]],
  'kenya-safari': [[.096,3.8,1.35,null,122.4],[.2895,5,1.48],[.493,3.8,1.61,null,133.6],[.734,3.8,1.74,null,122.4]],
  'alpine-rail': [[.35,5,1.6,"-++"],[.0505,3.8,1.74,null,133.6],[.2905,3.8,1.35,null,122.4],[.4805,3.8,1.48,null,122.4]],
  'guilin-river': [[.637,7,1.6,"-++"],[.113,3.8,1.35,null,133.6],[.8185,5,1.48],[.9645,3.8,1.61,null,122.4]],
  'outback-rush': [[.289,9,1.8,"-++"],[.0475,3.8,1.35,null,122.4],[.1685,5,1.48]],
  'marrakesh-market': [[.3075,3.8,1.35,null,122.4],[.4015,5,1.48],[.564,3.8,1.61,null,122.4],[.819,3.8,1.74,null,133.6]],
  'rainbow-orbit': [[.118,5,1.48],[.358,3.8,1.61,"+-+",133.6],[.358,3.8,1.61,"-+-",122.4],[.45,4.6,1.74],[.562,3.8,1.35,null,122.4],[.965,5,1.48]],
};
function activeAt(pattern, stage = 1) { return !pattern || pattern[stage-1] !== '-'; }
const RAMP_SAMPLES = 2000;
const ITEM_ROW = { count:7, spacing:2.8, radius:2.35 };
function boxLane(i) { return (i - (ITEM_ROW.count-1)*.5)*ITEM_ROW.spacing; }
// ShortGame literal constants use unsigned offsets, biased by 128 like the pads.
const ZONES = {
  glides: [[.294,.34],[.434,.482],[.875,.965]],
  rings: [[0.25, 125], [0.5, 131], [0.75, 128]],
  water: [[.046,.094],[.5,.536]],
  dive: [.094,.5],
  channels: [[.349,.371],[.477,.5]],
  currents: [[.055,.078,125], [0.275, 0.305, 132], [.314,.329,124], [.509,.528,131]],
};
// The second flight changes from a slalom to a sweeping line. Underwater
// currents reverse, then split wider. The approach sections stay familiar.
function zoneLane(start, offset, stage) {
  if (!(stage > 1)) return offset;
  if (start === ZONES.glides[1][0]) {
    return stage === 2 ? (offset ? -Math.sign(offset)*4 : 3) : offset < 0 ? -6 : offset > 0 ? 0 : 6;
  }
  if (ZONES.currents.some(([a]) => a === start && a > ZONES.dive[0] && a < ZONES.dive[1])) return stage === 2 ? -offset : Math.sign(offset)*6;
  return offset;
}
// Each sector follows the race clock. Clients and bots can sample the same
// lane in the future without sending animated transforms in room snapshots.
const WORLD_EVENTS = {
  'kyoto-bloom': ['gate', 'bridge', 'gate'],
  'dutch-windmills': ['wind', 'gate', 'wind'],
  'giza-sands': ['sand', 'rock', 'sand'],
  'rio-carnival': ['beat', 'gate', 'beat'],
  'iceland-lights': ['ice', 'geyser', 'ice'],
  'venice-tide': ['bridge', 'tide', 'bridge'],
  'mexico-fiesta': ['cart', 'beat', 'gate'],
  'paris-glow': ['signal', 'gate', 'signal'],
  'kenya-safari': ['herd', 'sand', 'herd'],
  'alpine-rail': ['rail', 'ice', 'rail'],
  'guilin-river': ['tide', 'bridge', 'gate'],
  'outback-rush': ['rock', 'wind', 'rock'],
  'marrakesh-market': ['cart', 'signal', 'cart'],
};
// Place the three permanent sectors around the actual turns. The second
// array is a short sequence which can change while the sector is clear.
const SECTORS = {
  'alpine-rail': [[.13,.39,.908], [[.777,'ski','LRL'],[.812,'ski','RLR'],[.847,'ski','-RL'],[.879,'ski','--R']]],
  'kyoto-bloom': [[.152,.442,.857], [[.705,'chicane','-LR'],[.751,'chicane','-RL'],[.799,'gate','--+']]],
  'dutch-windmills': [[.146,.428,.79], [[.312,'wind','-++'],[.58,'wind','--+']]],
  'rio-carnival': [[.213,.344,.823], [[.402,'beat','+LR'],[.426,'beat','-RR'],[.452,'beat','-LL'],[.474,'beat','--R']]],
  'iceland-lights': [[.151,.424,.83], [[.287,'geyser','L--'],[.34,'geyser','R--']]],
  'mexico-fiesta': [[.209,.493,.866], [[.704,'cart','-++'],[.739,'chicane','-RL'],[.781,'cart','--+']]],
  'paris-glow': [[.237,.412,.79], [[.455,'chicane','-LR'],[.493,'chicane','--L'],[.535,'chicane','-RR']]],
  'kenya-safari': [[.158,.535,.753], [[.196,'herd','+--'],[.226,'herd','+--']]],
  'guilin-river': [[.16,.736,.854], [[.66,'tide','--+']]],
  'outback-rush': [[.223,.795,.848], []],
  'marrakesh-market': [[.126,.342,.786], [[.16,'chicane','R--'],[.196,'cart','+--'],[.238,'chicane','L--']]],
};
const PISTE = [.756,.896];

// Piecewise smooth half-widths in metres. Each run joins a normal road
// with a flat tangent. Junctions, water and launch lips keep their own mesh.
const ROAD_WIDTHS = {
  'dutch-windmills': [
    [.148,12,.162,17,.179,24,.19,19,.202,24,.215,18,.229,22,.249,14,.269,12],
    [.476,12,.516,10,.558,12], [.864,12,.891,16,.93,12],
  ],
  'kenya-safari': [[.17,12,.193,16,.207,15,.237,12]],
  'sky-harbor': [[.236,12,.259,17,.282,12]],
  'coral-reef': [[.647,12,.68,16,.717,11,.746,12]],
  'giza-sands': [[.271,12,.294,16,.306,16,.333,12]],
  'kyoto-bloom': [[.205,12,.242,10,.277,16,.296,16,.325,12]],
  'guilin-river': [[.053,12,.084,16,.119,12]],
  'outback-rush': [[.022,12,.049,16,.079,12]],
  'paris-glow': [[.643,12,.665,17,.68,17,.722,10,.764,12]],
  'rio-carnival': [[.255,12,.283,15,.31,12]],
};
// A circular median has a world-space radius and a half-span in lap units.
// Shared by the model, collision edges, both maps and steering helpers.
const ROAD_ISLANDS = {
  'dutch-windmills': { centers:[.179,.202,.229], radius:8.25, span:.00325 },
  'kyoto-bloom': { centers:[.288], radius:4.2, span:.001685 },
  'paris-glow': { centers:[.669], radius:4.5, span:.001778 },
  'giza-sands': { centers:[.3], radius:3.9, span:.00159 },
};
function roadHalf(map,t) {
  const rows = ROAD_WIDTHS[map];
  if (rows) for (const row of rows) {
    if (t<row[0] || t>row[row.length-2]) continue;
    for (let i=2;i<row.length;i+=2) if(t<=row[i]) {
      const u=(t-row[i-2])/(row[i]-row[i-2]);
      return row[i-1]+(row[i+1]-row[i-1])*u*u*(3-2*u);
    }
  }
  return 12;
}

// Distances are fractions of the original centreline so both roads share a
// lap counter. The last field moves the old events clear of the junctions.
// Encode signed offsets as positive literals for the room module validator.
const FORKS = {
  'kenya-safari': [.306,.362,128],
  'marrakesh-market': [.834,.934,128],
  'sky-harbor': [0.102,0.227,128],
  'guilin-river': [0.282,0.441,128],
  'outback-rush': [0.433,0.612,128],
  'coral-reef': [0.371,0.477,128],
  'rio-carnival': [0.077,0.136,128],
  'venice-tide': [.335, .531, 128, [.18, .651, .759]],
  'alpine-rail': [.531, .726, 128],
  'giza-sands': [.468, .659, 125.5, [.18, .41, .767]],
};
const EXTRA_FORKS = {
  'giza-sands': [.07,.15,125.5],
  'guilin-river': [.456,.537,128],
  'outback-rush': [.905,.968,128],
  'rio-carnival': [.887,.961,128],
};
function forkAt(map,t) {
  const extra = EXTRA_FORKS[map];
  const main = FORKS[map];
  // Include the approach to a second fork, even when it precedes the main one.
  return extra && (extra[0]<main[0] ? t<=extra[1] : t>main[1]) ? extra : main;
}
function eventCenters(map) { return FORKS[map]?.[3] ?? SECTORS[map][0]; }

// Signed inside edge of a drift spreading from one shoulder. Rendering,
// tyre contact and the approach line must agree even as the tide pulses.
function bankEdge(map,i,u) {
  const side = i===2 || map==='alpine-rail' ? -1 : 1;
  const k = 1-u*u;
  return side*(13.2-k*k*(10.8+.9*Math.sin(9*u+i)+.45*Math.sin(19*u)));
}

// A whole field sees the same change. Finish the previous passage before
// lowering a gate, even for backmarkers or a kart reversing out of a fork.
function nextCourseStage(map, current, racers, length) {
  const fork = FORKS[map], links = SECTORS[map]?.[1], ramps = WORLD_RAMPS[map]?.filter(r=>r[3]);
  const zone = map === 'sky-harbor' ? ZONES.glides[1] : map === 'coral-reef' ? ZONES.dive : fork;
  const start = Math.min(zone?.[0] ?? 1, fork?.[0] ?? 1, links?.[0]?.[0] ?? 1, ramps?.[0]?.[0] ?? 1);
  const end = Math.max(zone?.[1] ?? 0, links?.[links.length-1]?.[0] ?? 0, ramps?.[ramps.length-1]?.[0] ?? 0);
  let lap = 1;
  for (const k of racers) {
    if (k.abandoned) continue;
    const t = length ? (k.at / length) % 1 : k.trackT;
    if (t > start - .055 && t < end + .04) return current;
    lap = Math.max(lap, k.lap);
  }
  return 1 + (lap - 1) % 3;
}
// Normalized distances on the branches. The arcade is a level quay shared
// by both routes. Keep the wall, water and AI transitions at the same edges.
const QUAY = [.42,.57];
const GIZA_GATES = [.212,.793];
function tombGate(i, elapsed, stage) {
  const x = (i === 0) === (stage !== 3) ? -10.4 : -5.9;
  const drop = stage === 1 && i ? 0 : Math.min(1, Math.max(0,
    .6 + 1.65 * Math.cos(elapsed * (stage===3 ? .0014 : .0011) + i*Math.PI)));
  return {x,drop,shut:drop>.68};
}
function forkLane(map, t, lat, seat, stage, elapsed=0, length=0, speed=0) {
  const islands = ROAD_ISLANDS[map];
  if (islands && t>islands.centers[0]-.04 && t<islands.centers[islands.centers.length-1]+.016) {
    // Commit before the nose of the first bed. A displaced driver can
    // take the other side at either of the two open crossovers.
    const right = t<islands.centers[0]-.017 ? seat%2 : lat>=0;
    return (right ? 1 : -1)*Math.min(islands.radius+5.25,roadHalf(map,t)-3);
  }
  const f = forkAt(map,t);
  if (!f || t < f[0] - .034 || t >= f[1]) return null;
  if (map === 'alpine-rail' && stage > 1) return stage === 2 ? 7 : -7;
  const u = (t - f[0]) / (f[1] - f[0]);
  if (f === EXTRA_FORKS[map]) {
    // After a short merge, keep the current side rather than cutting across traffic.
    return (u<0 && (f[0]<FORKS[map][0] || f[0]-FORKS[map][1]>.034) ? seat%2 : lat>=f[2]-128) ? 7 : -7;
  }
  const chase = stage > 1 && seat % 3;
  let side = t < f[0] ? (chase ? forkBonus(map,stage,0) : seat%2 ? 1 : -1) : lat < f[2]-128 ? -1 : 1;
  if (map === 'venice-tide' && chase && u <= QUAY[1]) {
    const exit = forkBonus(map,stage,1);
    if (u>=QUAY[0]) side=exit;
    else if (u>.34 && side!==exit) return side*3.6;
  }
  if (map === 'giza-sands' && side < 0) {
    for (let i=0; i<GIZA_GATES.length; i++) {
      const d = GIZA_GATES[i]-u;
      if (d < -.009 || d > .14) continue;
      const gate = tombGate(i,elapsed+Math.max(0,d)*(f[1]-f[0])*length*1000/Math.max(speed,15),stage);
      if (gate.shut) return gate.x < -8 ? -6 : -10;
    }
  }
  for (const [p,x,flow] of FORK_PADS[map]) {
    if (Math.sign(x-128) === side && p > u-.012 && p < u+.15 && (flow || litForkPad(map,x-128,stage,p))) return x-128;
  }
  return side*7;
}
// Signed inside limits for the current lane. Retain the previous side on
// collision so a sideways hit cannot move a kart through the median.
function forkLimits(map, t, lat, stage) {
  const beds=ROAD_ISLANDS[map];
  if (beds) for (const center of beds.centers) {
    const u=(t-center)/beds.span;
    if (Math.abs(u)>=1) continue;
    const r=beds.radius*Math.sqrt(1-u*u), outer=roadHalf(map,t)+1.2;
    return lat<0 ? [-outer,-r] : [r,outer];
  }
  const f = forkAt(map,t);
  if (!f || t < f[0] - .02 || t > f[1] + .02) return null;
  let d = Math.min(t - f[0], f[1] - t);
  if (map === 'alpine-rail' && stage > 1) {
    const boundary = -13.2 + 14.4 * Math.min(1, 1 + d / .02);
    return stage === 2 ? [boundary,13.2] : [-13.2,-boundary];
  }
  if (d < 0) return null;
  if (map === 'venice-tide') {
    const span=f[1]-f[0], offset=t-f[0];
    d=Math.min(d,Math.max(QUAY[0]*span-offset,offset-QUAY[1]*span));
    if (d<=0) return [-13.2,13.2];
  }
  const gap = Math.min(1,d * 100) * (map === 'venice-tide' ? .9 : 1.2);
  const pinch = map === 'giza-sands' ? Math.max(0,1-Math.abs(t-.575)/.036)*1.8 : 0;
  const mid = f[2]-128;
  return lat < mid ? [-13.2 + pinch, mid - gap] : [mid + gap, 13.2];
}
function separated(map,t,x,y) {
  const lane=forkLimits(map,t,x,1);
  return lane && (y<lane[0] || y>lane[1]);
}
function closedCoin(coin, stage, map = 'alpine-rail') {
  if (map !== 'alpine-rail' || !(stage > 1)) return false;
  const f = FORKS['alpine-rail'];
  return coin.t >= f[0]-.02 && coin.t <= f[1]+.02 && (stage === 2 ? coin.lat < 0 : coin.lat > 0);
}

// The exposed detours have longer acceleration zones to reward holding
// a clean line. Short routes have ordinary pads that rotate with the lap.
const FORK_PADS = {
  'kenya-safari': [[.32,121,1.6],[.68,135]],
  'marrakesh-market': [[.26,121,1.3],[.71,135,1.3]],
  'sky-harbor': [[.28,135],[.6,121,1.32]],
  'guilin-river': [[.22,121],[.55,135,1.4],[.79,121]],
  'outback-rush': [[.2,135,1.45],[.54,121],[.74,135]],
  'coral-reef': [[.32,135,1.4],[.67,121]],
  'rio-carnival': [[.32,121],[.64,135,1.1]],
  'venice-tide': [[.135,121],[.23,133],[.265,119,2.6],[.603,134,2.4],[.68,137],[.74,121],[.873,133]],
  'alpine-rail': [[.37,135,2.1],[.623,137,2.1],[.78,121]],
  'giza-sands': [[.078,133,2.5],[.30,119],[.337,136,2.6],[.57,134]],
};
function forkBonus(map, stage, u) {
  return (map === 'venice-tide' && u>.5 ? -1 : 1) * (stage === 2 ? 1 : -1);
}
function litForkPad(map, x, stage, u) {
  return !(stage > 1) || Math.sign(x) === forkBonus(map,stage,u);
}
function forkMotion(map, t, lat, stage, elapsed) {
  const f = forkAt(map,t);
  if (!f || t < f[0] || t > f[1]) return null;
  const u = (t - f[0]) / (f[1] - f[0]);
  const water = map === 'venice-tide' && lat > 0 && (u<QUAY[0] || u>QUAY[1]);
  const snow = map === 'alpine-rail' && stage === 3 && lat < 0;
  if (map === 'giza-sands' && f === FORKS[map] && lat < -2.5) {
    for (let i=0; i<GIZA_GATES.length; i++) {
      if (Math.abs(u-GIZA_GATES[i])>.006) continue;
      const gate=tombGate(i,elapsed,stage);
      if (gate.shut && Math.abs(lat-gate.x)<2.25)
        return {kind:'fork',grip:13,steer:1,speed:.68,drag:105,impact:true,push:gate.x < -8 ? 42 : -42,ground:true};
    }
  }
  const pad = f === FORKS[map] && FORK_PADS[map].find(([p,x,flow]) => Math.abs(u-p) < .012 && Math.abs(lat-(x-128)) < 2.45 && (flow || litForkPad(map,x-128,stage,p)));
  const speed = water ? (u>QUAY[1] ? 1.17 : .98) : 1;
  return { kind: water ? 'water' : snow ? 'snow' : 'fork', speed, grip: water ? 9 : snow ? 10 : 13, steer: water ? .9 : 1, boost:!!pad, duration:pad?.[2], ground: true };
}

function eventState(kind, index, elapsed, sideMark) {
  const time = elapsed / 1000 + index * 2.17;
  const period = kind === 'beat' ? 3 : kind === 'gate' ? 6 : kind === 'geyser' ? 5 : 8;
  const phase = (time % period) / period;
  const wave = Math.sin(phase * 2 * Math.PI);
  const side = phase < .5 ? -1 : 1;
  let x = wave * 7, width = 3.4, span = .0026, active = true;
  if (kind === 'bridge') {
    x = 0; width = 7; span = .028; active = wave > 0;
  } else if (kind === 'signal' || kind === 'beat') {
    x = side * 5.8; width = 5.25; span = kind === 'signal' ? .006 : .005;
  } else if (kind === 'wind') {
    x = 0; width = 14; span = .025;
  } else if (kind === 'ice' || kind === 'sand' || kind === 'tide') {
    x = wave * 5.8; width = 5.6; span = .019;
  } else if (kind === 'geyser') {
    x = 0; width = 3.6; active = phase > .45;
  } else if (kind === 'chicane') {
    width = 5.8; span = .002;
  } else if (kind === 'ski') {
    width = 3.7; span = .002;
  } else if (kind !== 'gate') {
    // The obstacle moves beyond the rails before reversing direction.
    x = wave * (kind === 'rail' ? 22 : 16);
    width = kind === 'rail' ? 6.1 : kind === 'herd' ? 3.7 : 2.55;
    span = .0016;
  }
  if (sideMark === 'L' || sideMark === 'R') x = sideMark === 'L' ? -5.8 : 5.8;
  return { kind, x, width, span, wave, phase, active };
}

function bridgeRise(u, wave) {
  return Math.abs(u) < 1 ? (1 + Math.cos(Math.PI * u)) * (1 + wave) * 1.35 : 0;
}

// Query the nearest live feature. Bots may look past a feature they just
// cleared to set up the next turn before reaching the midpoint.
function nearbyEvent(map, t, elapsed, stage, length, speed) {
  const events = WORLD_EVENTS[map];
  if (!events) return null;
  const centers = eventCenters(map);
  const links = SECTORS[map]?.[1];
  let nearest = null, best = Infinity;
  const range = length ? 70 / length : .028;
  for (let i=0; i<3+(links?.length ?? 0); i++) {
    const link = i>=3 ? links[i-3] : null;
    const ahead = (link ? link[0] : centers[i]) - t;
    const distance = Math.abs(ahead);
    if (distance > range || distance >= best || (link && !activeAt(link[2],stage))) continue;
    const arrival = elapsed + (length ? 1000 * Math.max(0,ahead) * length / Math.max(15,speed) : 0);
    const z = eventState(link ? link[1] : events[i],i,arrival,link?.[2][stage-1]);
    if (ahead < -z.span || (!length && distance > z.span)) continue;
    if ((map==='alpine-rail'||map==='giza-sands'||map==='venice-tide') && (z.kind==='sand' || z.kind==='ice' || z.kind==='tide')) {
      const edge=bankEdge(map,i,length ? 0 : -ahead/z.span);
      z.width=(13.2-Math.abs(edge))/2;
      z.x=edge+Math.sign(edge)*z.width;
    }
    best = distance;
    z.distance = distance;
    nearest = z;
  }
  return nearest;
}
function worldMotion(map, t, lat, elapsed, stage) {
  const z = nearbyEvent(map,t,elapsed,stage);
  if (map==='alpine-rail' && t>=PISTE[0] && t<PISTE[1]) {
    return {kind:z?'ski':'snow',grip:10,steer:.95,speed:1.06,ground:true,
      boost:!!z && Math.abs(lat-z.x)<=z.width};
  }
  if (!z) return null;
  const {kind,distance} = z;
  const inside = Math.abs(lat - z.x) <= z.width;
  let boost = false, grip = 13, steer = 1, speed = 1, push = 0, drag = 0, impact = false;
  if (kind === 'chicane') {
    boost = inside;
    if (lat * z.x <= 0) { impact = true; drag = 78; push = z.x * 7; boost = false; }
  } else if (kind === 'wind') push = z.wave * 39;
  else if (kind === 'bridge') boost = inside && z.active && distance < .003;
  else if (kind === 'signal' || kind === 'beat' || kind === 'gate') {
    boost = inside;
    if (kind === 'signal' && Math.abs(lat + z.x) <= z.width) drag = 26;
  } else if (inside && z.active) {
    if (kind === 'ice') { grip = 4; steer = .82; }
    else if (kind === 'sand') { speed = .72; drag = 9; }
    else if (kind === 'tide') { speed = .83; push = 24 * z.wave; }
    else {
      impact = true;
      drag = kind === 'rail' ? 128 : 92;
      // A glancing hit nudges toward the nearer clear lane, without pinning
      // stopped drivers at a crossing or taking away their steering.
      push = (lat >= z.x ? 1 : -1) * 42;
    }
  } else return null;
  return { kind, speed, steer, grip, push, drag, boost, impact, ground: true };
}

// Leave enough speed to recover from a crossing even with several karts nearby.
// A stunned, stopped kart shouldn't slide sideways across the whole track.
function sidePush(motion,speed) {
  return motion.kind==='wind' ? motion.push*Math.min(1,Math.abs(speed)/12) : motion.push;
}
function eventSpeed(speed, motion, dt) {
  return motion?.drag && speed > 12 ? Math.max(12, speed - motion.drag * dt) : speed;
}

function eventLane(map, t, length, elapsed, speed, stage = 1) {
  const z = nearbyEvent(map,t,elapsed,stage,length,speed);
  if (!z) return null;
  const kind = z.kind;
  if (kind === 'gate' || kind === 'signal' || kind === 'beat' || kind === 'bridge' || kind === 'chicane' || kind === 'ski') return z.x;
  if (kind === 'wind') return -z.wave * 2;
  if (!z.active || Math.abs(z.x) > z.width + 4) return null;
  return (z.x >= 0 ? -1 : 1) * Math.min(8, z.width + 2);
}

// Short jumps are guided between the two road lips. Keep lateral control
// but carry a braking or stunned kart all the way to the landing.
const LAUNCH_RUN = .009;
const LEAPS = {
  'iceland-lights': [[.554,.611],[.729,.771]],
  'marrakesh-market': [[.221,.23],[.248,.255],[.532,.537],[.553,.558],[.581,.586],[.597,.603],[.798,.805]],
  'kenya-safari': [[.372,.426],[.471,.479],[.803,.852],[.868,.919],[.934,.976]],
  'alpine-rail': [[.151,.215]],
  'venice-tide': [[.8,.852]],
  'dutch-windmills': [[.347,.386]],
  'outback-rush': [[.41,.422],[.694,.762]],
  'guilin-river': [[.207,.263]],
  'paris-glow': [[.161,.218],[.37,.385],[.559,.571],[.584,.6]],
  'rio-carnival': [[.142,.153],[.164,.176],[.49,.499],[.51,.519],[.53,.539],[.753,.794]],
  'coral-reef': [[.769,.852]],
};
function runUp(a,b) { return Math.min(LAUNCH_RUN,(b-a)*.45); }
function flights(map) { return map === 'sky-harbor' ? ZONES.glides : LEAPS[map]; }
// Steer relative to the air corridor. Release levels the wing and holds
// the chosen line. Only the outer edges guide the pilot back in.
function leapAngle(lat, steer, leap, angle, dt) {
  const room = Math.max(0, Math.min(1, (9 - Math.sign(steer)*lat)/3.5));
  const edge = Math.sign(lat)*Math.max(0,Math.abs(lat)-8.5);
  const target = steer*(leap ? .17 : .26)*room - edge*.06;
  const current = Math.max(-.42,Math.min(.42,angle));
  const change = (target-current)*(1-Math.exp(-(steer ? 10 : 15)*dt));
  return current + Math.max(-2.25*dt,Math.min(2.25*dt,change));
}
function flightSteer(aim, lat) { return Math.max(-1, Math.min(1, (aim-lat)*.32)); }
function leapSpeed(speed, leap) { return Math.max(leap ? 43 : 22, speed); }
function arc(map,t,a,b) {
  const u = (t-a)/(b-a);
  const lift = map === 'sky-harbor' ? 12*Math.sin(Math.PI*u) : Math.max(8,850*(b-a))*u*(1-u);
  // Match the ramp incline and flare over the landing deck. Leave the
  // middle of the arc (all three boost rings) at its original altitude.
  if (u < .16) return lift*(1-.38*(1-u/.16)**3);
  if (u > .84) return lift*(1-.82*((u-.84)/.16)**3);
  return lift;
}
function flightHeight(map,t) {
  const spans = flights(map);
  if (spans) for (const [a,b] of spans) {
    if (t>=a && t<b) return arc(map,t,a,b);
  }
  return null;
}

// Use the same normalized boundaries to cut the road mesh and drive the engine.
const RAINBOW_RUNS = {
  'rainbow-orbit': [0,1],
  'sky-harbor': [.51,.603],
  'iceland-lights': [.616,.699],
  'paris-glow': [.837,.924],
  'rio-carnival': [.259,.32],
};
function courseMotion(map, t, lateral = 0, elapsed = 0, stage = 1) {
  // A continuous power rail raises the engine ceiling while preserving
  // normal braking, coasting, drift charging and stackable item boosts.
  const rainbow = RAINBOW_RUNS[map];
  if (rainbow && t >= rainbow[0] && t < rainbow[1]) return {kind:'prism',speed:1.25,accel:1.55,ground:true};
  const spans = flights(map);
  if (spans) {
    for (const [start, end] of spans) {
      if (t >= start-runUp(start,end) && t < start) return {kind:'launch',speed:1.18,steer:.85,grip:14,ground:true,boost:true,duration:1.6};
      if (t < start || t >= end) continue;
      const height = arc(map,t,start,end);
      if (map !== 'sky-harbor') return {kind:'glide',leap:true,height,speed:1.2,steer:.72,grip:8};
      let boost = false;
      for (const [fraction, offset] of ZONES.rings) {
        if (Math.abs(t - (start + fraction * (end - start))) <= 0.0015 && Math.abs(lateral - zoneLane(start,offset-128,stage)) <= 3.8) boost = true;
      }
      return { kind: 'glide', height, speed: 1.10, steer: 0.72, grip: 8, boost };
    }
  }
  if (map === 'coral-reef') {
    const lane=forkMotion(map,t,lateral,stage,elapsed);
    if (lane) return {kind:'dive',speed:.93,steer:.92,grip:11,boost:lane.boost,ground:true,duration:lane.duration};
    if (t < ZONES.water[0][0] || t >= ZONES.water[1][1]) return null;
    let boost = false;
    for (const [start, end, offset] of ZONES.currents) {
      if (t >= start && t < end && Math.abs(lateral - zoneLane(start,offset-128,stage)) <= 3) boost = true;
    }
    return t >= ZONES.dive[0] && t < ZONES.dive[1]
      ? { kind: 'dive', height: 0, speed: 0.90, steer: 0.92, grip: 11, boost }
      : { kind: 'water', height: 0, speed: 0.97, steer: 0.90, grip: 10.5, boost };
  }
  return forkMotion(map, t, lateral, stage, elapsed) ?? worldMotion(map, t, lateral, elapsed, stage);
}
const ROCKET_STARTS = { full: [1.2, 1], partial: [0.5, 0.7], stall: [0.9, 0] };

function physicsSubsteps(dtMs) {
  return Math.max(1, Math.ceil(dtMs * RACE_RULES.physicsHz / 1000 - 1e-9));
}

function rocketStart(heldMs) {
  if (heldMs < 200) return null;
  if (heldMs <= 950) return ROCKET_STARTS.full;
  if (heldMs <= 1300) return ROCKET_STARTS.partial;
  return ROCKET_STARTS.stall;
}
function statMultiplier(value, min, max) {
  return min + (max - min) * Math.min(1, Math.max(0, ((Number.isFinite(value) ? value : 3) - 1) / 4));
}
// Five base-5 digits, least significant first: body, tires, wings, dive pods, floats.
// Each part trades quarter points in speed, acceleration, steering and weight.
// Values are biased by 4 because the portable room disallows unary minus in tables.
// Stock parts are neutral so older replays and unmodified karts keep their tuning.
const KIT_BONUSES = [
  [[4,4,4,4], [4,6,6,0], [5,2,2,7], [7,3,3,3], [2,7,5,2]],
  [[4,4,4,4], [6,4,2,4], [3,3,5,5], [4,6,4,2], [3,4,6,3]],
  [[4,4,4,4], [5,4,3,4], [4,4,5,3], [4,5,4,3], [3,4,4,5]],
  [[4,4,4,4], [4,5,3,4], [5,3,4,4], [3,4,5,4], [4,3,4,5]],
  [[4,4,4,4], [4,3,5,4], [5,4,4,3], [3,5,4,4], [4,4,3,5]],
];
// Deal each slot in a different order. The first five CPUs cover all five
// options per slot. Change the equipment on the second pass through the bodies.
function botKit(seed, index) {
  let kit = 0;
  for (let p = 1; p < 3125; p *= 5) {
    const slot = Math.floor(seed / p) + index * (1 + p % 3);
    kit += p * ((slot + (index >= 5 && p > 1 ? 1 : 0)) % 5);
  }
  return kit;
}
function garageStats(stats, kit) {
  if (!kit || !Number.isInteger(kit) || kit < 0 || kit >= 3125) return stats;
  let { speed, accel, handling, weight } = stats;
  for (let i = 0; kit > 0; i++, kit = Math.floor(kit / 5)) {
    const d = KIT_BONUSES[i][kit % 5];
    speed += (d[0] - 4) / 4; accel += (d[1] - 4) / 4; handling += (d[2] - 4) / 4; weight += (d[3] - 4) / 4;
  }
  return { speed, accel, handling, weight };
}
function kartTuning(stats, kit) {
  stats = garageStats(stats, kit);
  return {
    maxSpeed: RACE_RULES.maxSpeed * statMultiplier(stats.speed, 0.93, 1.07),
    accel: RACE_RULES.accel * statMultiplier(stats.accel, 0.8, 1.28),
    turnRate: 2.15 * statMultiplier(stats.handling, 0.88, 1.14),
    driftCharge: statMultiplier(stats.handling, 0.92, 1.1),
    mass: statMultiplier(stats.weight, 0.75, 1.4),
  };
}
function coinSpeedFactor(coins = 0) {
  return 1 + Math.min(RACE_RULES.coinCap, Math.max(0, coins)) * RACE_RULES.coinSpeed;
}
function roadTopSpeed(base, boost, offroad) {
  return (offroad && !boost ? base * RACE_RULES.offroadSpeed : base) + RACE_RULES.boostSpeed * boost;
}
function drivingSpeed(speed, top, accel, throttle, brake, boostAccel, spinDrag, offroad, dt) {
  if (boostAccel > 0) {
    if (speed < top) speed = Math.min(top, speed + boostAccel * dt);
  } else if (brake > 0 && brake >= throttle) {
    speed = speed > 0.5 ? Math.max(0, speed - RACE_RULES.brake * brake * dt)
      : Math.max(-RACE_RULES.reverseSpeed, speed - accel * 0.7 * brake * dt);
  } else if (throttle > 0) {
    if (speed < 0) speed = Math.min(0, speed + RACE_RULES.brake * throttle * dt) + (speed > -1 ? accel * throttle * dt : 0);
    else if (speed < top) speed = Math.min(top, speed + accel * Math.max(0.3, 1.6 - 1.2 * speed / Math.max(1, top)) * throttle * dt);
  } else speed = Math.sign(speed) * Math.max(0, Math.abs(speed) - RACE_RULES.coast * dt);
  if (spinDrag > 0) speed = Math.sign(speed) * Math.max(0, Math.abs(speed) - spinDrag * dt);
  if (speed > top) speed = Math.max(top, speed - (offroad && !boostAccel ? RACE_RULES.offroadOverspeed : RACE_RULES.overspeed) * dt);
  return speed;
}
// Horizontal turns look vertical on a wall and bend the other way upside
// down. Use the rendered bank to project the road tangent, never the input.
const ROAD_BANKS = {
  'rainbow-orbit': [.787,.924,360,0,true],
  'iceland-lights': [.616,.699,360],
  'marrakesh-market': [.627,.755,78,0,true],
  'rio-carnival': [.226,.330,86,.22,true],
  'outback-rush': [.618,.682,78,.10],
  'mexico-fiesta': [.601,.693,75,.12],
};
function roadRoll(map,t) {
  const spec = ROAD_BANKS[map];
  if (!spec || t<=spec[0] || t>=spec[1]) return 0;
  const [from,to,degrees,hold=0,reverse] = spec;
  const u = (t-from)/(to-from), radians = degrees*Math.PI/(reverse ? -180 : 180);
  if (degrees===360) return radians*u*u*(3-2*u);
  const phase = Math.min(1,2*Math.min(u,1-u)/(1-hold));
  return radians*(1-Math.cos(Math.PI*phase))/2;
}
function steeringRate(speed, tuning) {
  return tuning.turnRate * Math.min(1, Math.abs(speed) / 9) * (1 - 0.16 * Math.min(1, Math.abs(speed) / tuning.maxSpeed));
}
function canStartDrift(speed, steer) {
  return speed > RACE_RULES.driftMinSpeed && Math.abs(steer) > RACE_RULES.driftSteer;
}
function driftChargeFor(charge, steerIntoDrift, multiplier, dt) {
  const rate = 1 + steerIntoDrift * (steerIntoDrift < 0 ? 0.3 : 0.4);
  return charge + rate * multiplier * dt;
}
function driftLevelFor(charge) {
  const thresholds = RACE_RULES.driftThresholds;
  let level = 0;
  while (level < thresholds.length && charge >= thresholds[level]) level++;
  return level;
}
function driftBlendFor(seconds) {
  const t = Math.min(1, seconds / 0.15);
  return t * t * (3 - 2 * t);
}
function driftTopSpeed(roadTop, entrySpeed, driftingFor) {
  const entry = Math.min(roadTop, entrySpeed > 0 ? entrySpeed : roadTop);
  const target = Math.max(Math.min(entry, RACE_RULES.driftMinSpeed + 1.5), entry * RACE_RULES.driftSpeedFactor);
  return entry + (target - entry) * driftBlendFor(driftingFor);
}
function driftYawFor(yaw, dir, steer, turnRate, blend) {
  return yaw + (dir * 0.54 * (1 + steer * dir) * turnRate * 1.08 - yaw) * blend;
}
function driftGripFor(blend) { return 13 + (4.9 - 13) * blend; }
function driftPushFor(steerIntoDrift) { return 0.055 * (1 + Math.min(0, steerIntoDrift)); }
// Look ahead through the open space between beds. This is steering advice
// only: the physical divider still ends at each circular kerb.
function islandAvoid(map,t,lat,future,travel) {
  const beds=ROAD_ISLANDS[map];
  if (beds) for (const center of beds.centers) {
    const d=center-t;
    if (d<0 || d>travel) continue;
    const side=Math.sign(Math.abs(lat)>3 ? lat : future) || 1;
    return side*Math.min(1, (1-d/travel)*5, Math.max(0,(beds.radius+3.75-side*future)/3));
  }
  return 0;
}
function assistStrength(lateral, predictedLateral, edge) {
  if (Math.abs(predictedLateral) <= Math.abs(lateral) + 0.25) return 0;
  const t = Math.min(1, Math.max(0, (Math.abs(predictedLateral) - (edge - 1.6)) / 2.4));
  return t * t * (3 - 2 * t);
}
function wallParallelKeep(impact) { return 1 - 0.12 * Math.min(1, impact / 12); }
function kartDriftYaw(dir, steer) { return -dir * 0.42 * (0.85 + 0.15 * steer * dir); }
function kartWallReach(forwardTowardWall) {
  const n = Math.min(1, Math.abs(forwardTowardWall));
  return RACE_RULES.kartHalfLength * n + RACE_RULES.kartHalfWidth * Math.sqrt(1 - n * n);
}
function kartContactAllowed(spin, stall, respawn) { return !(respawn > 0 || spin > 0 && !stall); }
function kartImpactImpulse(impact, ma, mb) { return (1 + RACE_RULES.kartRestitution) * impact / (1 / ma + 1 / mb); }

// SAT on the two chassis footprints. Sweeping their relative translation catches fast crossings between ticks.
function kartHullContact(x, y, ax, ay, bx, by, scaleA = 1, scaleB = 1, oldX = x, oldY = y) {
  const length = RACE_RULES.kartHalfLength, width = RACE_RULES.kartHalfWidth;
  let entry = 0, exit = 1, depth = Infinity, initiallyOverlapping = true;
  let nx = 0, ny = 0, sweepX = 0, sweepY = 0;
  for (const [fx, fy] of [[ax, ay], [-ay, ax], [bx, by], [-by, bx]]) {
    const reach = scaleA * (length * Math.abs(fx * ax + fy * ay) + width * Math.abs(fx * ay - fy * ax)) +
      scaleB * (length * Math.abs(fx * bx + fy * by) + width * Math.abs(fx * by - fy * bx));
    const past = oldX * fx + oldY * fy;
    const now = x * fx + y * fy;
    initiallyOverlapping &&= Math.abs(past) < reach;
    const overlap = reach - Math.abs(now);
    if (overlap < depth) {
      depth = overlap;
      const sign = now < 0 ? -1 : 1;
      nx = fx * sign; ny = fy * sign;
    }
    const delta = now - past;
    if (Math.abs(delta) < 1e-6) {
      if (Math.abs(past) >= reach) return null;
    } else {
      const near = (Math.sign(delta) * -reach - past) / delta;
      const far = (Math.sign(delta) * reach - past) / delta;
      if (near >= entry) {
        entry = near;
        sweepX = -Math.sign(delta) * fx; sweepY = -Math.sign(delta) * fy;
      }
      exit = Math.min(exit, far);
      if (entry > exit) return null;
    }
  }
  if (!initiallyOverlapping) return { nx: sweepX, ny: sweepY, depth: 0.001, time: entry };
  return depth > 0 ? { nx, ny, depth, time: 1 } : null;
}

function circleSweep(x, y, dx, dy, radius) {
  const c = x * x + y * y - radius * radius;
  if (c <= 0) return 0;
  const a = dx * dx + dy * dy, b = x * dx + y * dy;
  const discriminant = b * b - a * c;
  if (!a || b >= 0 || discriminant < 0) return Infinity;
  const t = (-b - Math.sqrt(discriminant)) / a;
  return t <= 1 ? t : Infinity;
}

function boxSweep(x, y, dx, dy, halfX, halfY) {
  if ((!dx && Math.abs(x) > halfX) || (!dy && Math.abs(y) > halfY)) return Infinity;
  const x0 = dx ? (-halfX - x) / dx : -Infinity, x1 = dx ? (halfX - x) / dx : Infinity;
  const y0 = dy ? (-halfY - y) / dy : -Infinity, y1 = dy ? (halfY - y) / dy : Infinity;
  const entry = Math.max(0, Math.min(x0, x1), Math.min(y0, y1));
  return entry <= Math.min(1, Math.max(x0, x1), Math.max(y0, y1)) ? entry : Infinity;
}

function kartHullHit(x, y, dx, dy, fx, fy, radius, scale = 1) {
  const length = RACE_RULES.kartHalfLength * scale, width = RACE_RULES.kartHalfWidth * scale;
  const f = x * fx + y * fy, s = y * fx - x * fy;
  const df = dx * fx + dy * fy, ds = dy * fx - dx * fy;
  if (boxSweep(f, s, df, ds, length + radius, width + radius) === Infinity) return Infinity;
  const time = Math.min(boxSweep(f, s, df, ds, length + radius, width), boxSweep(f, s, df, ds, length, width + radius));
  if (time === 0) return time;
  return Math.min(time, circleSweep(f + length, s + width, df, ds, radius), circleSweep(f + length, s - width, df, ds, radius),
    circleSweep(f - length, s + width, df, ds, radius), circleSweep(f - length, s - width, df, ds, radius));
}
function jumpVelocity(speed) { return 9.5 + 0.17 * speed; }
function hopHeight(seconds = 0) { return Math.max(0, seconds * (RACE_RULES.hopVelocity - RACE_RULES.hopGravity * seconds * 0.5)); }
function rampSampleCount(stepSize) { return Math.max(4, Math.round(9 / stepSize)); }

// Renderers use signed offsets in metres.
const COURSE_ZONES = {
  ...ZONES,
  rings: ZONES.rings.map(([u, x]) => [u, x - 128]),
  currents: ZONES.currents.map(([a, b, x]) => [a, b, x - 128]),
};
const signedForks = routes => Object.fromEntries(Object.entries(routes).map(([id,[a,b,mid,events]])=>[id,[a,b,mid-128,events]]));
const forkRoutes = signedForks(FORKS), extraRoutes = signedForks(EXTRA_FORKS);
const forkStrips = Object.fromEntries(Object.entries(FORK_PADS).map(([id,pads])=>[id,pads.map(([u,x,...extra])=>[u,x-128,...extra])]));
const RAMP_LAYOUT = WORLD_RAMPS['palm-cove'].filter(r=>!r[3]);
const SNOW_RAMP = WORLD_RAMPS['alpine-rail'];
const nextRailStage = (stage,racers,length) => nextCourseStage('alpine-rail',stage,racers,length);
export { RAINBOW_RUNS, ITEM_ROW, boxLane, courseLaps, ROAD_WIDTHS, ROAD_ISLANDS, islandAvoid, PISTE, QUAY, GIZA_GATES, tombGate, RAMP_LAYOUT, zoneLane, SNOW_RAMP, forkRoutes as FORKS, extraRoutes as EXTRA_FORKS, forkStrips as FORK_PADS, forkLimits, forkLane, separated, closedCoin, nextRailStage, nextCourseStage, litForkPad, eventCenters, WORLD_EVENTS, SECTORS, eventState, bankEdge, bridgeRise, eventLane, eventSpeed, RACE_RULES, ROAD_BANKS, roadRoll, roadHalf, sidePush, ONLINE_ITEM_CYCLE, CLASS_SPEED, DIFFICULTY, RACER_STATS, WORLD_RAMPS, activeAt, RAMP_SAMPLES, COURSE_ZONES, LAUNCH_RUN, runUp, flights, flightHeight, leapSpeed, leapAngle, flightSteer, courseMotion, coinLayout, coinLane, nearbyCoinIds, scatterCoins, expireDrops, claimDrops, coinSpeedFactor, physicsSubsteps, rocketStart, botKit, garageStats, kartTuning, roadTopSpeed, drivingSpeed, steeringRate, canStartDrift, driftChargeFor, driftLevelFor, driftBlendFor, driftTopSpeed, driftYawFor, driftGripFor, driftPushFor, assistStrength, wallParallelKeep, kartContactAllowed, kartImpactImpulse, kartHullContact, kartHullHit, kartWallReach, kartDriftYaw, jumpVelocity, hopHeight, rampSampleCount };
