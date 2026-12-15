// The route sketches share a 195-unit drawing space, +X right, +Z down.
// The first station is the finish stripe. Keep the drawn orientation in the
// race and both maps, and use a separate metres-per-unit scale per circuit.
const plans = {
  // Canal crossing, long diagonal and the return loop below the dike.
  'dutch-windmills': { scale: 4.45, overpass: true, stations: [
    [74, 77], [95, 52], [116, 23], [125, 18], [143, 20], [151, 23], [153, 37],
    [166, 37], [176, 40], [174, 52], [164, 57], [151, 54], [139, 50], [125, 59], [108, 83], [85, 111], [61, 138],
    [53, 150], [65, 160], [96, 177], [110, 178], [121, 168], [120, 157], [103, 145],
    [65, 122], [47, 113], [24, 114], [18, 103], [24, 94], [48, 95], [59, 91],
  ] },
  // Two runway straights, a diagonal glide and winding island connectors.
  'sky-harbor': { scale: 3.25, overpass: true, stations: [
    [169,49], [169,76], [152,80], [171,100], [171,143], [153,138], [141,150],
    [132,126], [125,149], [118,176], [48,170], [4,145], [33,138], [61,128],
    [116,112], [51,98], [5,84], [12,72], [31,72], [56,75], [70,64],
    [53,50], [68,6], [44,2], [43,48], [8,35], [21,80], [52,65],
    [39,33], [73,46], [104,54], [164,12], [169,23],
  ] },
  // The river doubles back below the upper gorge and crosses the home straight.
  'guilin-river': { scale: 3.39, overpass: true, stations: [
    [67,138], [110,142], [113,157], [89,168], [38,176], [10,169], [33,138],
    [58,93], [80,70], [104,86], [128,112], [148,84], [174,78], [178,55],
    [151,51], [101,61], [118,28], [101,12], [69,24], [42,40], [38,75],
    [73,64], [84,45], [67,24], [54,52], [48,75], [18,91], [51,110],
    [9,126], [16,133], [42,136],
  ] },
  // Climb to the jump plateau and cross the ravine on the way back down.
  'outback-rush': { scale: 4.1, overpass: true, stations: [
    [73,128], [98,118], [130,107], [142,133], [161,127], [143,99], [148,93],
    [169,82], [155,60], [144,18], [138,18], [112,29], [115,48], [134,75],
    [162,107], [161,162], [127,162], [66,167], [48,164], [43,181], [21,175],
    [14,151], [32,145], [43,144], [50,135],
  ] },
  // Run up the boulevard, round the riverfront and loop through the southern plaza.
  'paris-glow': { scale: 4.51, stations: [
    [50,87], [46,61], [41,38], [55,35], [88,29], [122,25], [152,14],
    [181,36], [163,64], [147,84], [155,99], [158,115], [143,128], [116,140],
    [101,155], [72,155], [53,175], [25,177], [12,166], [19,150], [45,153],
    [76,145], [62,128], [54,114],
  ] },
  // Two temple loops under a single high ridge, followed by the downhill slalom.
  'kyoto-bloom': { scale: 3.59, overpass: true, stations: [
    [128,159], [88,169], [55,175], [62,140], [26,142], [25,120], [61,98],
    [54,56], [63,30], [85,22], [103,33], [108,64], [117,94], [141,99],
    [143,92], [126,63], [120,29], [134,13], [156,26], [156,51], [144,61],
    [111,66], [87,68], [84,86], [111,103], [120,130], [151,128], [165,142],
    [158,153],
  ] },
  // The irregular northern reef is submerged. The wide lagoon is the dry run home.
  'coral-reef': { scale: 4.68, stations: [
    [52,139], [30,123], [45,89], [15,79], [9,60], [42,74], [46,52],
    [53,10], [73,13], [72,35], [101,47], [73,61], [93,73], [110,78],
    [111,97], [148,92], [160,110], [178,137], [175,158], [153,169], [108,177],
    [84,171], [57,164], [66,152],
  ] },
  // Climb along the eastern shore and wind down into the parade district.
  'rio-carnival': { scale: 4.74, stations: [
    [160,141], [151,113], [180,106], [169,78], [167,54], [155,16], [135,15],
    [110,53], [87,49], [72,41], [57,51], [79,76], [51,110], [49,135],
    [25,119], [12,135], [15,140], [43,149], [73,155], [90,165], [103,166],
    [114,177], [135,174], [176,181], [165,157],
  ] },
};

function resample(loop, spacing) {
  const distances = [0];
  for (let i=0; i<loop.length; i++) {
    const a=loop[i], b=loop[(i+1)%loop.length];
    distances.push(distances[i] + Math.hypot(b[0]-a[0],b[1]-a[1]));
  }
  const length=distances[loop.length], count=Math.round(length/spacing);
  const points=[];
  for (let i=0,j=0; i<count; i++) {
    const d=i*length/count;
    while (distances[j+1]<d) j++;
    const a=loop[j], b=loop[(j+1)%loop.length];
    const f=(d-distances[j])/(distances[j+1]-distances[j]);
    points.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]);
  }
  return points;
}

// Cut corners with a periodic quadratic B-spline. On a uniformly sampled
// arc the size of the second difference is about spacing² / radius. Relax
// the tightest turns without softening the rest of the silhouette.
export function routePlan(map) {
  return tracePlan(plans[map]);
}

export function tracePlan({stations, scale, overpass=false}) {
  const pts=stations.map(([x,z])=>[(x-stations[0][0])*scale,(z-stations[0][1])*scale]);
  const n=pts.length, poly=[];
  for (let j=0; j<n; j++) {
    const a=pts[(j+n-1)%n], b=pts[j], c=pts[(j+1)%n];
    for (let i=0; i<16; i++) {
      const f=i/16, v=f*f/2, u=(1-f)*(1-f)/2;
      poly.push([b[0]*(1-u-v)+a[0]*u+c[0]*v,b[1]*(1-u-v)+a[1]*u+c[1]*v]);
    }
  }
  let loop=resample(poly.slice(8).concat(poly.slice(0,8)),15);
  const spacing=13, radius=39;
  for (let pass=0; pass<26; pass++) {
    if (pass>=3) loop=resample(loop,spacing);
    const count=loop.length;
    loop=loop.map((b,j)=>{
      const a=loop[(j+count-1)%count], c=loop[(j+1)%count];
      const dx=a[0]+c[0]-2*b[0], dz=a[1]+c[1]-2*b[1];
      const amount=pass<3 ? .2 : .48*Math.max(0,1-spacing*spacing/(radius*Math.hypot(dx,dz)));
      return [b[0]+amount*dx,b[1]+amount*dz];
    });
  }
  return { points:resample(loop,14), overpass, drawing:{ scale, x:stations[0][0], z:stations[0][1] } };
}
