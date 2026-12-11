// Animated Voronoi edge pattern adapted from Christian Ortiz (Cortiz), MIT.
// Source and full license are in assets/material-lab/ATTRIBUTION.md and WATER-MIT.txt.
export const waterCellPattern = /* glsl */`
  vec2 cellHash(vec2 p) {
    p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
    return fract(sin(p) * 43758.5453);
  }

  float waterCellEdge(vec2 uv, float time) {
    vec2 index = floor(uv), local = fract(uv);
    float closest = 8.0, smoothClosest = 8.0;
    const float blend = 0.42;
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 neighbor = vec2(float(x), float(y));
        vec2 point = 0.5 + 0.30 * sin(time + 6.283185 * cellHash(index + neighbor));
        float distanceToCell = length(neighbor + point - local);
        closest = min(closest, distanceToCell);
        float h = max(blend - abs(distanceToCell - smoothClosest), 0.0) / blend;
        smoothClosest = min(smoothClosest, distanceToCell) - h * h * h * blend / 6.0;
      }
    }
    return closest - smoothClosest;
  }
`;
