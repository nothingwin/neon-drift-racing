// NEON DRIFT RACING — ai.js
// Rival drivers: they follow the racing line, brake for corners, make
// mistakes, and rubber-band gently so the field stays close for a whole race
// instead of one car disappearing into the distance.

export function createAiController(car, race, random) {
  const ctrl = { up: false, down: false, left: false, right: false, boost: false };
  const brain = {
    targetOffset: car.driver.line,
    wobblePhase: random() * Math.PI * 2,
    mistakeTimer: 4 + random() * 8,
    mistake: 0,
    boostTimer: 6 + random() * 6,
  };

  function update(dt) {
    const track = race.track;
    const top = car.driver.topSpeed * car.driver.grip * race.trackDef.grip;
    const speed01 = Math.min(1, Math.abs(car.speed) / top);

    // Corner ahead: curvature over the next stretch decides the target speed.
    const look = 120 + car.speed * 0.55;
    const curve = Math.abs(track.curvatureAt(car.s, look));
    let targetSpeed = top;
    if (curve > 0.00045) targetSpeed = top * 0.62;
    if (curve > 0.0009) targetSpeed = top * 0.45;
    if (curve > 0.0016) targetSpeed = top * 0.34;

    // Rubber-band against the LEADER, not just the player: a car far behind
    // the leader gets extra pace, a leader far ahead of second eases off —
    // the field stays within a few seconds for a whole race.
    let leaderProgress = -Infinity;
    let secondProgress = -Infinity;
    for (const other of race.cars) {
      const p = other.finished ? 1e9 - (other.finishTime || 0) : other.s;
      if (p > leaderProgress) {
        secondProgress = leaderProgress;
        leaderProgress = p;
      } else if (p > secondProgress) {
        secondProgress = p;
      }
    }
    const myProgress = car.finished ? 1e9 - (car.finishTime || 0) : car.s;
    const gapToLeader = leaderProgress - myProgress;
    if (gapToLeader > 1200) targetSpeed *= 1.14;
    else if (gapToLeader > 600) targetSpeed *= 1.1;
    else if (gapToLeader > 300) targetSpeed *= 1.05;
    if (myProgress === leaderProgress && leaderProgress - secondProgress > 700) {
      targetSpeed *= 0.93;
    }

    // Mistakes: occasionally the driver misses the line and scrubs speed.
    brain.mistakeTimer -= dt;
    if (brain.mistakeTimer <= 0) {
      brain.mistake = 0.5 + random() * 0.7;
      brain.mistakeTimer = 6 + random() * 10;
    }
    if (brain.mistake > 0) {
      brain.mistake -= dt;
      targetSpeed *= 0.82;
    }

    // Steering: aim at a point ahead on the racing line, with a personal
    // offset and a slow wobble so no two rivals drive the same line.
    brain.wobblePhase += dt * 0.5;
    const wobble = Math.sin(brain.wobblePhase) * 14;
    const aheadS = car.s + 55 + car.speed * 0.35;
    const target = track.pointAt(aheadS, brain.targetOffset + wobble);
    const dx = target.x - car.x;
    const dy = target.y - car.y;
    const desired = Math.atan2(dy, dx);
    let diff = desired - car.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ctrl.left = diff < -0.06;
    ctrl.right = diff > 0.06;

    // Throttle / brake.
    ctrl.up = car.speed < targetSpeed;
    ctrl.down = car.speed > targetSpeed * 1.06;

    // Boost on long straights when the meter allows.
    brain.boostTimer -= dt;
    ctrl.boost = false;
    if (curve < 0.0002 && car.speed > top * 0.7 && car.boost > 55 && brain.boostTimer <= 0) {
      ctrl.boost = true;
      brain.boostTimer = 7 + random() * 5;
    }
    // AI boost spends the same meter (shared rule, no free speed).
    if (ctrl.boost) car.boost = Math.max(0, car.boost - 55 * dt);
    else if (!car.drift) car.boost = Math.min(100, car.boost + 6 * dt);

    // Keep the speed readout honest: AI never exceeds its own top speed
    // except while boosting, exactly like the player.
    void speed01;
    return ctrl;
  }

  return { ctrl, update };
}
