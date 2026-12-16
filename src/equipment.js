// On the wire the five parts occupy one small integer. Zero is the classic setup.
export function unpackKit(code) {
  if (!Number.isInteger(code) || code < 0 || code >= 3125) code = 0;
  return Array.from({length: 5}, (_, i) => Math.floor(code / (5 ** i)) % 5);
}
export function packKit(parts) {
  return parts.reduceRight((code, slot) => code * 5 + slot, 0);
}

// The primary color is the stable ID on the wire. Trim is fixed per finish.
export const PAINTS = [
  [0xf02d43, 'Racing Red', '竞速红', 0xfff9e9], [0xff8025, 'Tangerine', '蜜橘橙', 0x242445],
  [0xffcb19, 'Sunbeam', '向日葵黄', 0x42247e], [0x40bf68, 'Clover', '四叶草绿', 0xfff9e9],
  [0x05c6cd, 'Lagoon', '浅滩青', 0x123672], [0x2265f4, 'Cobalt', '钴蓝', 0xffd245],
  [0x8e42ef, 'Iris', '鸢尾紫', 0x78ffec], [0xff519d, 'Berry', '莓果粉', 0xfff1cf],
  [0xf2f6ff, 'Pearl', '珍珠白', 0x2154ae], [0x252439, 'Carbon', '碳黑', 0xff632b],
];
export const validPaint = value => Number.isInteger(value) && value >= 0 && value <= 0xffffff;

// Old saves and room snapshots can still contain a custom sRGB value.
export function paintPreset(value) {
  if (!validPaint(value)) return PAINTS[0];
  let nearest, best = Infinity;
  for (const preset of PAINTS) {
    const [color] = preset;
    if (value === color) return preset;
    const dr = (value >> 16) - (color >> 16);
    const dg = (value >> 8 & 255) - (color >> 8 & 255);
    const db = (value & 255) - (color & 255);
    const distance = dr*dr + dg*dg + db*db;
    if (distance < best) { best = distance; nearest = preset; }
  }
  return nearest;
}
export function livery(value) {
  const [color,,,accent] = paintPreset(value);
  return { color, accent };
}

// Both axles gain the same radius so the chassis keeps its original rake.
// Dimensions are in world metres, measured to the outside of the tread.
export const TIRES = [
  { size:'M',  lift:0,     width:1    },
  { size:'S',  lift:-.035, width:1.16 },
  { size:'XL', lift:.07,   width:1.1  },
  { size:'XS', lift:-.07,  width:.86  },
  { size:'L',  lift:.035,  width:1    },
];
export function wheelFit(type, tires) {
  const profile = TIRES[tires];
  const truck = type === 2;
  const bike = type === 1;
  const lift = profile.lift + (truck ? .025 : 0);
  const width = profile.width * (truck ? 1.12 : 1);
  return {
    lift,
    front: { radius:(bike ? .348 : .28) + lift, width:(bike ? .191 : .25) * width },
    rear:  { radius:(bike ? .361 : .33) + lift, width:(bike ? .248 : .30) * width },
  };
}

// Each row is in the same order as KIT_BONUSES in the shared driving rules.
export const EQUIPMENT = [
  [['Club Kart','经典卡丁'],['Volt Moto','闪电摩托'],['Trail Boss','荒野越野'],['Apex GP','巅峰方程式'],['Sunliner','复古跑车']],
  [['Star Alloy','星芒轮'],['Race Slick','光头胎'],['Rock Claw','岩爪胎'],['Roller','小滚轮'],['Whitewall','白边胎']],
  [['Skyblade','流光翼'],['Delta Jet','三角翼'],['Monarch','蝶舞翼'],['Biplane','双层翼'],['Sun Sail','落日伞翼']],
  [['Manta','蝠鲼鳍'],['Torpedo','疾速桨'],['Reef Shark','礁鲨鳍'],['Sea Sprite','海精灵'],['Bathyscaphe','深海潜艇']],
  [['Twin Hull','双体浮筒'],['Longboard','冲浪板'],['Hydrofoil','竞速水翼'],['Sea Skis','滑水橇'],['Lifeboat','气垫浮圈']],
];
