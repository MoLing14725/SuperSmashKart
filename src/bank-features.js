// A cross section starts just in front of the physical edge, climbs towards
// the shoulder and rolls over the guard rail into the surrounding landscape.
import * as THREE from 'three';
import { bankEdge } from './race-rules.js';

export const bankKinds = {
  'giza-sands':'sand', 'alpine-rail':'ice', 'venice-tide':'tide',
};

// Keep the detail in metres, independent of the changing width of the bank.
// The texture repeats, so paint strokes straddling a seam on both sides.
export function bankDetail(c,kind) {
  const sand=kind==='sand', ice=kind==='ice';
  const water=kind==='tide';
  c.fillStyle=water ? '#a9a9a9' : '#f6f6f6';
  c.fillRect(0,0,512,512);
  c.lineCap='round';
  for (let i=0;i<36;i++) {
    const x=42+(i%6)*85+27*Math.sin(i*3.7);
    const y=42+Math.floor(i/6)*85+25*Math.cos(i*5.2);
    const r=16+i*47%39;
    for (const dx of [0,x<256?512:-512]) for (const dy of [0,y<256?512:-512]) {
      if (x+dx < -64 || x+dx > 576 || y+dy < -64 || y+dy > 576) continue;
      c.save(); c.translate(x+dx,y+dy);
      c.rotate(sand ? -.36+.19*Math.sin(i) : ice ? i*1.24 : .12*Math.cos(i));
      c.beginPath();
      c.moveTo(-r,0);
      if (ice) {
        c.lineTo(-.23*r,-5); c.lineTo(0,1); c.lineTo(r,-9);
        c.moveTo(0,1); c.lineTo(.26*r,21);
      } else {
        c.bezierCurveTo(-r*.19,-14,r*.27,12,r,-5);
      }
      c.strokeStyle=sand ? '#cb81363d' : ice ? '#609abd4b' : '#f6ffff9e';
      c.lineWidth=ice ? 1.7 : i%3+2;
      c.stroke();
      c.restore();
    }
  }
  for (let i=0;i<(sand ? 640 : 130);i++) {
    const x=i*149%509+1,y=(i*229+i*i*7)%509+1;
    c.fillStyle=sand ? '#b8793959' : ice ? '#5eadc04f' : '#f3ffffe0';
    if (water) {
      c.beginPath(); c.arc(x,y,1+i%3,0,2*Math.PI); c.fill();
    } else c.fillRect(x,y,i%3+1,1+i%2);
  }
}

const palettes = {
  sand:[0xffde90,0xf4b74c,0xc67730],
  ice:[0xf4ffff,0x8fd4f8,0x6598cb],
  tide:[0xe1ffff,0x18bccb,0x1767a5],
};

// RGBA vertices bake in the soft fringe, the shallow ridges and the shaded
// reverse slope. No extra transparent planes or per-frame vertex changes.
export function bankGeometry(L,extrude,a,b,center,span,index,kind) {
  const sand=kind==='sand', water=kind==='tide';
  const [light,base,shade]=palettes[kind].map(hex=>new THREE.Color(hex));
  const color=new THREE.Color(), rgba=[], rows=[];
  // Leave headroom for bright moving glints in the otherwise blue water.
  const gain=water ? 1/new THREE.Color(0xa9a9a9).r : 1;
  const smooth=THREE.MathUtils.smoothstep;
  for (let i=a;i<=b;i++) {
    const u=THREE.MathUtils.clamp((i/L.N-center)/span,-1,1);
    const edge=bankEdge(L.map,index,u), side=Math.sign(edge);
    const rail=side>0 ? L.wallR[i] : L.wallL[i];
    const z=(i-a)*L.ds+index*5.7;
    const t=.52*Math.sin(z*.54)+.33*Math.sin(z*.91)+.15*Math.sin(z*1.74);
    const x=Math.min(rail-.03,Math.abs(edge)+.21*t);
    const width=rail-x, fade=smooth(1-Math.abs(u),0,.13);
    const crest=fade*(.56+.31*Math.cos(z*.32)+.13*Math.sin(z*.87));
    const spill=smooth(width,2.4,7.1);
    const row=[];
    function point(lat,y,lightness,opacity) {
      row.push([side*lat,y]);
      color.copy(base).lerp(lightness < 0 ? shade : light,Math.abs(lightness));
      rgba.push(color.r*gain,color.g*gain,color.b*gain,opacity*fade);
    }
    // The physical edge sits inside the feathered lip. Short runs of white
    // foam break up the water's leading edge without a solid outline.
    point(x-.74-.23*t,.036,.52,0);
    point(x-.18,.047,.45,.17);
    point(x,.057,water ? .8+.2*t : .54,water ? .71 : .48);
    point(x+width*.04,.072,water ? .49+.37*t : .34,.73);
    for (const f of [.09,.16,.24,.34,.45,.55,.65,.74,.82,.89,.95,1]) {
      const lat=x+width*f;
      const wave=Math.sin(lat*1.91+z*.58+1.15*t);
      const ridge=Math.cos(lat*1.23-z*.34+Math.sin(z*.44));
      const shoulder=smooth(lat,rail-2,rail);
      const rise=shoulder*shoulder*spill;
      let h=.084+(.5+.33*ridge+.17*wave)*(sand ? .116 : .048);
      let tint=.18*ridge+.12*wave;
      if (water) {
        h+=rise*(1.32+.35*crest);
        tint+=-.33*f+.72*rise+.45*smooth(wave,.84,1);
      } else {
        h+=rise*(1.34+.59*crest);
        tint+=sand ? -.23*shoulder+.47*rise : .75*smooth(f+.11*t,.42,.89);
      }
      point(lat,h,Math.min(1,tint),water ? .71+.29*shoulder : .94+.06*shoulder);
    }
    // Uneven overlapping crests outside the playable ribbon give the spill
    // a visible source. They rise above the rail only at the largest drifts.
    const top=1.35*spill+(water ? .72 : 1.95)*crest;
    point(rail+.81,.23+top,water ? .87 : sand ? .28 : .93,1);
    point(rail+1.74,.31+1.14*top,water ? -.18 : sand ? .45 : .99,1);
    point(rail+3.24+t,.18+.73*top,-.41,1);
    point(rail+5.35+t,-2.44,-.87,0);
    rows.push(row);
  }
  const geo=extrude(a,b,i=>rows[i-a],{acrossScale:11,alongScale:13});
  geo.setAttribute('color',new THREE.Float32BufferAttribute(rgba,4));
  return geo;
}
