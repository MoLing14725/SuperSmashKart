// Local +Z is forward. A positive rotation around it moves the rider's
// shoulders toward -X, the rider's right. Keep this separate from terrain roll.
export function bikeBank(steer, yawRate, speed, drift, banking) {
  if (!banking) return 0;
  const pace = Math.min(1, Math.max(0, (Math.abs(speed) - 1) / 32));
  const turn = Math.max(-1, Math.min(1, yawRate / 1.58));
  // Steering initiates the lean. Actual yaw also covers assisted steering.
  // Countersteering changes the depth of a drift without crossing the centre.
  const amount = drift
    ? drift * (.49 + .095 * drift * steer)
    : .48 * (.46 * steer + .54 * turn);
  return amount * Math.sqrt(pace);
}

// The shoulder of a rounded tire touches the road as the bike banks.
// Keep the centre of the roll on the road and compensate for tread width.
export function tireLift(bank, width) {
  const bevel = Math.min(.085, width * .32);
  return Math.abs(Math.sin(bank)) * (width * .5 - bevel) + bevel * (1 - Math.cos(bank));
}
