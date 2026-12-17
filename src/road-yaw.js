// Heading is stored on the overhead map. The driver, camera and rider need
// the same change of basis across a bank. Integrate the non-steering part once
// so a draw spanning several simulation ticks, or a reverse, uses the same arc.
export function createRoadYaw(head, { first, last, cos }) {
  const n = head.length;
  const start = first - 1, end = last + 1;
  const yaw = new Float64Array(end - start + 1);
  for (let i = start; i < end; i++) {
    const dh = head[i+1] - head[i];
    const bend = Math.atan2(Math.sin(dh), Math.cos(dh));
    yaw[i+1-start] = yaw[i-start] + bend * (1 - (cos[i]+cos[i+1])*.5);
  }
  function sample(s) {
    if (s <= start) return 0;
    if (s >= end) return yaw[end-start];
    const i = Math.floor(s), j = i-start;
    return yaw[j] + (s-i)*(yaw[j+1]-yaw[j]);
  }
  return (from, to) => {
    // Ignore a spawn, teleport or wrap across the finish. Rolls occupy a
    // single interval away from the start grid on every course.
    if (!Number.isFinite(from) || !Number.isFinite(to) || Math.abs(to-from) > .02) return 0;
    return sample(to*n) - sample(from*n);
  };
}
