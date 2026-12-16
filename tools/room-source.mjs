import { minify_sync } from 'terser';

// Keep the hand-edited coin lines as ordinary pairs in the game and source.
// The portable room alone stores a 0..1000 station and an eight-lane code
// in the same two printable digits used by the road reader.
function packCoinRows(source) {
  const table = /const APEX_ROWS = (\{[^;]+\});/;
  const literal = source.match(table)?.[1];
  if (!literal) return source;
  const rows = JSON.parse(literal.replaceAll("'", '"').replace(/\[\s*\./g, '[0.').replace(/,\s*}/, '}'));
  const lanes = [...new Set(Object.values(rows).flat().map(pair => pair[1]))].sort((a,b) => a-b);
  if (lanes.length > 8) throw Error('Room coin lines require more than three lane bits');
  for (const [map, pairs] of Object.entries(rows)) {
    rows[map] = pairs.map(([t,x]) => {
      const lane = lanes.indexOf(x), station = Math.round(t * 1000);
      if (lane < 0 || station / 1000 !== t || station < 0 || station > 1000) {
        throw Error(`Cannot pack coin line at ${map} ${t}/${x}`);
      }
      const code = station * 8 + lane;
      return String.fromCharCode(33 + Math.floor(code / 94), 33 + code % 94);
    }).join('');
  }
  const decoder = `function unpackRows(s) {
    if (s) return Array.from({ length:s.length/2 }, (_,i) => {
      const n=digitPair(s,2*i);
      return [(n>>3)/1000,${JSON.stringify(lanes)}[n&7]];
    });
  }`;
  if (!source.includes('APEX_ROWS[map]')) throw Error('Missing room coin table reader');
  return source.replace('APEX_ROWS[map]', 'unpackRows(APEX_ROWS[map])')
    .replace(table, () => 'const APEX_ROWS = '+JSON.stringify(rows)+';\n'+decoder);
}

// Map names cross the room boundary in setup, snapshots and views. Inside
// the simulation the same keys occur in a dozen tables and comparisons.
// Assign each course one positive integer, retaining the public string
// lookup in circuit(). Nothing to unpack on a physics tick.
function packCourses(source) {
  const end = source.indexOf('// END SHARED COURSE DATA');
  if (end < 0) throw Error('Missing room course data boundary');
  const ids = new Map();
  let fallback;
  const data = source.slice(0,end).replace(/const (COURSE|ADVENTURE_COURSES) = (.*);/g, (_, name, json) => {
    const table = JSON.parse(json);
    if (name === 'COURSE') fallback = table.map;
    for (const entry of name === 'COURSE' ? [table] : Object.values(table)) {
      if (!entry.map || ids.has(entry.map)) throw Error('Invalid course ID: '+entry.map);
      ids.set(entry.map, ids.size + 1);
      entry.map = ids.size;
      // Give these private fields unique spellings before mangling. Ordinary
      // array lengths and the public state.boxes must never be mangled.
      entry.metres = entry.length;
      entry.pickups = entry.boxes;
      delete entry.length;
      delete entry.boxes;
    }
    return 'const '+name+' = '+JSON.stringify(table)+';';
  });
  if (!fallback || ids.size < 2 || !source.includes('map: course.map,')) throw Error('Missing room course mapping');
  const body = source.slice(end)
    .replace(/(['"])([\w-]+)\1/g, (literal, _, id)=>ids.get(id) ?? literal)
    .replaceAll(/\b(course|COURSE)\.length\b/g,'$1.metres')
    .replaceAll(/\bcourse\.boxes\b/g,'course.pickups')
    .replace(/\{([^{}]+)\}\s*=\s*course;/g, fields =>
      fields.replace(/\blength\b/g,'metres:length').replace(/\bboxes\b/g,'pickups:boxes'))
    .replace('map: course.map,','map: course === COURSE ? '+JSON.stringify(fallback)+' : setup.map,')
    .replace('coinLayout(state.map)', 'coinLayout(circuit(state.map).map)')
    .replace('nextCourseStage(state.map,', 'nextCourseStage(course.map,')
    .replaceAll(/\broom\.map\b/g, 'course.map');
  // A new rules call must receive the course ID, not a public map name.
  if (/(?<!circuit\(|map: )\bstate\.map\b/.test(body)) throw Error('Unmapped room state.map reference');
  return data + body;
}

// The room sandbox permits top-level functions and literal constants, but
// not aliases such as const abs = Math.abs. Share short, allocation-free
// wrappers for the frequently used unary operations in the portable build.
function packMath(source) {
  for (const name of ['abs','sign','sin','cos','round','floor']) {
    source = source.replaceAll('Math.' + name + '(', 'room_' + name + '(')
      + '\nfunction room_' + name + '(x){return Math.' + name + '(x)}';
  }
  return source;
}

// Only internal static data and transient physics records. Never rename
// player inputs, room snapshots, bot views or result properties.
const internal = /^(metres|pickups|road|pads|width|fork|padLength|ramps|glides|dive|rings|currents|water|grip|aiSpeedFactor|aiSkill|rubberBand|span|wave|impact|ground|turnRate|accel|maxSpeed|driftCharge|fromHeight|toHeight|handling|weight|scale|along|side|duration|leap)$/;

// ShortGame requires named function exports and literal module constants.
// In particular, !0 and !1 are expressions, not valid boolean literals here.
export function roomSourceForExport(source) {
  const room = source.includes('// BEGIN SHARED COURSE DATA');
  const { code } = minify_sync(room ? packMath(packCourses(packCoinRows(source))) : source, {
    module: true,
    ecma: 2022,
    compress: { passes: 3, booleans: false },
    mangle: room ? { properties: { regex:internal } } : true,
  });
  const bytes = Buffer.byteLength(code);
  if (bytes > 64 * 1024) throw Error(`Exported room.server.js exceeds the 64 KiB ShortGame source limit (${bytes} bytes)`);
  return code;
}
