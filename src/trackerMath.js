export function normalizeAngle(deg) {
  return ((deg % 360) + 360) % 360;
}

export function shortestAngleDiff(fromDeg, toDeg) {
  return ((toDeg - fromDeg + 540) % 360) - 180;
}

export function buildAngleLut(frames) {
  const lut = new Array(720);
  for (let i = 0; i < 720; i++) {
    const queryAngle = i * 0.5;
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let j = 0; j < frames.length; j++) {
      const d = Math.abs(shortestAngleDiff(queryAngle, frames[j].angle));
      if (d < bestDist) {
        bestDist = d;
        bestIdx = j;
      }
    }
    lut[i] = bestIdx;
  }
  return lut;
}
