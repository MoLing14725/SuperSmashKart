// The room stores metres along the course and metres to the driver's right.
// All collectibles and projectiles follow the same surface, including glider lift.
export function trackItemPosition(track, length, distance, lateral) {
  const t = ((distance / length) % 1 + 1) % 1;
  const point = track.getPointAt(t,lateral), tangent = track.getTangentAt(t,lateral);
  const xz = Math.hypot(tangent.x, tangent.z) || 1;
  point.x -= tangent.z * lateral / xz;
  point.z += tangent.x * lateral / xz;
  point.y = track.getSurfaceInfo(point, t).height + (track.itemLift?.(t) ?? 0);
  return point;
}
