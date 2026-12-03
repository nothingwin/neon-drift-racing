// NEON DRIFT RACING — engine.js
// The race simulation: cars in (s, d) track space, arcade physics with drift
// and boost, lap/checkpoint logic, live positions, collisions, particles and
// event callouts. Rendering never touches this state directly — it reads the
// snapshots the engine exposes.

import {
  RACE_LAPS, BOOST_MAX, DRIFT_BOOST_GAIN, BOOST_DRAIN, BOOST_TOP_SPEED,
  OFFTRACK_GRIP, OFFTRACK_DRAG, CAR_LENGTH, CAR_WIDTH, POINTS_TABLE,
} from './config.js';
import { buildTrack } from './track.js';

export function createRace(trackDef, drivers, seed) {
  const track = buildTrack(trackDef);
  const race = {
    track,
    trackDef,
    drivers,
    cars: [],
    state: 'countdown', // countdown | racing | finished
    countdownT: 0,
    countdownStep: -1,
    raceTime: 0,
    finishGrace: null, // seconds left for the field once a rival wins first
    particles: [],
    callouts: [],
    floatingTexts: [],
    shake: 0,
    winner: null,
    results: null,
    events: [], // event log the UI reads for the results screen
    elapsed: 0,
  };

  // Grid: two columns behind the start line, player at the back (P6) so the
  // race is a fight forward — overtakes happen in the first minute.
  const gridOrder = [5, 4, 3, 2, 1, 0];
  race.cars = gridOrder.map((driverIdx, slot) => {
    const d = drivers[driverIdx];
    const row = Math.floor(slot / 2);
    const col = slot % 2;
    // Strictly staggered: no two cars share a distance, so the grid order
    // is the position order at the green light (no tie-break overtake).
    const startS = track.total - 40 - row * 140 - col * 12;
    return {
      driver: d,
      s: startS,
      startS,
      d: (col === 0 ? -64 : 64) + d.line * 0.2,
      speed: 0,
      latVel: 0,
      heading: 0,
      drift: false,
      driftTime: 0,
      driftScore: 0,
      boost: driverIdx === 0 ? 40 : 30,
      boosting: false,
      lap: 1,
      lapStartTime: 0, // raceTime when this car started its current lap
      crossings: 0, // start/finish line crossings (1 = lap 1 started)
      checkpoints: 0,
      lapTimes: [],
      totalProgress: 0,
      finished: false,
      finishTime: null,
      position: slot + 1,
      offTrack: false,
      scrapeCooldown: 0,
      wobble: (seed * 97 + driverIdx * 13) % 10,
      x: 0,
      y: 0,
      angle: 0,
    };
  });
  // Player starts last; grid order above puts the player (index 0) in slot 5.
  race.cars.forEach((car) => {
    const p = track.pointAt(car.s, car.d);
    car.x = p.x;
    car.y = p.y;
    car.angle = p.angle;
  });

  race.startCountdown = function startCountdown() {
    race.state = 'countdown';
    race.countdownT = 0;
    race.countdownStep = -1;
  };

  race.addCallout = function addCallout(text, sub, color) {
    race.callouts.push({ text, sub: sub || '', color: color || '#ffffff', t: 0, life: 1.6 });
    if (race.callouts.length > 3) race.callouts.shift();
  };

  race.addFloatingText = function addFloatingText(x, y, text, color) {
    race.floatingTexts.push({ x, y, text, color, t: 0, life: 1.1 });
  };

  race.spawnParticles = function spawnParticles(x, y, n, color, speed, life, size) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (0.3 + Math.random() * 0.7) * speed;
      race.particles.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: life * (0.6 + Math.random() * 0.6),
        t: 0,
        size: size * (0.7 + Math.random() * 0.6),
        color,
      });
    }
    if (race.particles.length > 420) race.particles.splice(0, race.particles.length - 420);
  };

  // --- physics for one car -------------------------------------------------
  function stepCar(car, dt, ctrl, isPlayer) {
    const top = car.driver.topSpeed * car.driver.grip * race.trackDef.grip;
    const grip = car.offTrack ? OFFTRACK_GRIP : 1;
    const accel = car.driver.accel * (car.offTrack ? OFFTRACK_DRAG : 1);

    // Throttle / brake.
    if (ctrl.up) car.speed += accel * dt * (car.speed < 0 ? 2.2 : 1);
    else if (ctrl.down) car.speed -= accel * 1.6 * dt;
    else car.speed -= car.speed * 0.25 * dt; // coast drag
    if (ctrl.down && car.speed < 5) car.speed = Math.max(car.speed - accel * dt, -60); // reverse

    // Boost: Space while the meter has charge and the car is moving.
    car.boosting = isPlayer && ctrl.boost && car.boost > 1 && car.speed > 40;
    if (car.boosting) {
      car.boost = Math.max(0, car.boost - BOOST_DRAIN * dt);
      car.speed += accel * 0.9 * dt;
    }
    const cap = top * (car.boosting ? BOOST_TOP_SPEED : 1);
    if (car.speed > cap) car.speed = Math.max(cap, car.speed - 260 * dt);
    if (car.speed < -70) car.speed = -70;

    // Steering: sharper at low speed, and a hard steer at speed starts a drift.
    const speed01 = Math.min(1, Math.abs(car.speed) / top);
    const steerInput = (ctrl.left ? -1 : 0) + (ctrl.right ? 1 : 0);
    const steerAuthority = 2.6 * (1 - speed01 * 0.45) * grip;
    const wantDrift = isPlayer && Math.abs(steerInput) > 0 && speed01 > 0.55 && ctrl.up;
    if (wantDrift && !car.drift) {
      car.drift = true;
      car.driftTime = 0;
    } else if ((!wantDrift || speed01 < 0.3) && car.drift) {
      if (car.driftTime > 0.7 && isPlayer) {
        const gained = Math.round(car.driftTime * 120);
        car.driftScore += gained;
        race.addFloatingText(car.x, car.y - 30, `DRIFT +${gained}`, '#4dff88');
      }
      car.drift = false;
    }
    if (car.drift) {
      car.driftTime += dt;
      car.boost = Math.min(BOOST_MAX, car.boost + DRIFT_BOOST_GAIN * dt);
      car.latVel += steerInput * 190 * dt;
      car.latVel *= Math.pow(0.12, dt); // slide decays slowly while drifting
      if (Math.random() < dt * 30) {
        race.spawnParticles(car.x, car.y, 1, 'rgba(200,200,210,0.55)', 40, 0.7, 5);
      }
    } else {
      car.latVel *= Math.pow(0.001, dt);
      car.latVel += steerInput * steerAuthority * 60 * dt * (car.speed >= 0 ? 1 : -1);
      car.latVel = Math.max(-160, Math.min(160, car.latVel));
    }

    // Cornering grip: a fast car cannot follow a tight corner — lateral
    // demand grows with speed squared, so entering a hairpin flat-out slides
    // the car to the outside wall and scrubs speed. Braking early matters.
    const curv = race.track.curvatureAt(car.s, 40);
    const latDemand = car.speed * car.speed * Math.abs(curv);
    const gripLimit = 320 * grip * car.driver.grip * race.trackDef.grip;
    if (latDemand > gripLimit && Math.abs(car.speed) > 60) {
      const excess = Math.min(2.5, (latDemand - gripLimit) / gripLimit);
      car.latVel += -Math.sign(curv || 1) * excess * 300 * dt;
      car.speed -= car.speed * 0.35 * excess * dt;
      if (isPlayer && Math.random() < dt * 10) {
        race.spawnParticles(car.x, car.y, 1, 'rgba(200,200,210,0.5)', 30, 0.6, 4);
      }
    }

    // Advance along the track and sideways.
    car.s += (car.speed * dt * (car.drift ? 0.94 : 1));
    car.d += car.latVel * dt;
    // Soft walls: the road edge pushes the car back with a scrape.
    const half = race.track.roadHalf - CAR_WIDTH / 2;
    if (Math.abs(car.d) > half) {
      const over = Math.abs(car.d) - half;
      car.d = Math.sign(car.d) * half;
      car.latVel *= -0.35;
      car.speed *= 1 - Math.min(0.5, over * 0.02);
      if (car.scrapeCooldown <= 0 && car.speed > 60) {
        car.scrapeCooldown = 0.6;
        race.spawnParticles(car.x, car.y, 8, '#ffd34d', 120, 0.4, 3);
        if (isPlayer) race.addCallout('SCRAPE!', 'stay on the asphalt', '#ffd34d');
      }
    }
    car.offTrack = Math.abs(car.d) > race.track.roadHalf + 26;
    if (car.offTrack) {
      car.speed *= 1 - 0.5 * dt;
      if (Math.random() < dt * 12) race.spawnParticles(car.x, car.y, 1, '#7fae5a', 30, 0.6, 4);
    }
    car.scrapeCooldown -= dt;

    // World pose from (s, d); heading blends track tangent with slide angle.
    const p = track.pointAt(car.s, car.d);
    car.x = p.x;
    car.y = p.y;
    const slide = Math.atan2(car.latVel, Math.max(60, Math.abs(car.speed))) * (car.speed >= 0 ? 1 : -1);
    const targetAngle = p.angle + (car.drift ? slide * 0.9 : slide * 0.4);
    let diff = targetAngle - car.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    car.angle += diff * Math.min(1, dt * 10);
  }

  // --- car-vs-car collisions (circle test in world space) ------------------
  function resolveCollisions() {
    for (let i = 0; i < race.cars.length; i++) {
      for (let j = i + 1; j < race.cars.length; j++) {
        const a = race.cars[i];
        const b = race.cars[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const min = CAR_LENGTH * 0.92;
        if (dist > 0.1 && dist < min) {
          const push = (min - dist) / 2;
          const nx = dx / dist;
          const ny = dy / dist;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
          const avg = (a.speed + b.speed) / 2;
          a.speed = avg * 0.985;
          b.speed = avg * 0.985;
          if (Math.random() < 0.5) {
            race.spawnParticles((a.x + b.x) / 2, (a.y + b.y) / 2, 5, '#ffd34d', 130, 0.35, 3);
          }
        }
      }
    }
  }

  // --- lap + checkpoint logic ----------------------------------------------
  // A car starts behind the line: its first crossing STARTS lap 1 (it does
  // not complete it). Each later crossing completes a lap. `crossings`
  // counts line crossings; lap = crossings once racing, 1 before that.
  function updateLap(car) {
    const total = race.track.total;
    const prog = car.s - car.crossings * total; // distance since last crossing
    const cp = Math.floor((prog / total) * 4);
    if (cp > car.checkpoints && cp < 4) car.checkpoints = cp;
    if (car.s >= (car.crossings + 1) * total && car.checkpoints >= 3) {
      car.crossings += 1;
      car.checkpoints = 0;
      if (car.crossings === 1) {
        car.lapStartTime = race.raceTime; // lap 1 starts at the line
        return;
      }
      const lapMs = (race.raceTime - car.lapStartTime) * 1000;
      car.lapTimes.push(lapMs);
      car.lapStartTime = race.raceTime;
      if (car.crossings === RACE_LAPS + 1) {
        car.finished = true;
        car.finishTime = race.raceTime;
        if (!race.winner) {
          race.winner = car;
          if (!car.driver.ai) {
            // Player wins: the race is over at once.
            race.results = buildResults();
            race.state = 'finished';
            race.addCallout('YOU WIN!', 'race complete — see the results', '#4dff88');
          } else {
            // A rival wins first: the player gets a grace window to finish
            // and take a real time instead of a DNF.
            race.finishGrace = 25;
            race.addCallout(
              `${car.driver.name} WINS`,
              'finish the race — 25s left',
              '#ffffff',
            );
          }
        }
        return;
      }
      car.lap = car.crossings; // crossings 2 → lap 2, crossings 3 → lap 3
      if (!car.driver.ai) {
        race.addCallout(
          car.lap === RACE_LAPS ? 'FINAL LAP!' : `LAP ${car.lap}/${RACE_LAPS}`,
          car.lap === RACE_LAPS ? 'make it count' : '',
          '#22e6ff',
        );
      }
    }
  }

  function buildResults() {
    const sorted = [...race.cars].sort((a, b) => {
      if (a.finished && b.finished) return (a.finishTime || 0) - (b.finishTime || 0);
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.totalProgress - a.totalProgress;
    });
    return sorted.map((car, i) => ({
      position: i + 1,
      driver: car.driver,
      lap: car.lap,
      totalMs: car.finished ? car.finishTime * 1000 : null,
      bestLapMs: car.lapTimes.length ? Math.min(...car.lapTimes) : null,
      lapTimes: [...car.lapTimes],
      driftScore: car.driftScore,
      points: POINTS_TABLE[i] || 0,
    }));
  }

  // --- live positions --------------------------------------------------------
  function updatePositions() {
    // Distance along the track (s) is monotonic across laps, so it orders
    // unfinished cars directly; a finished car locks its place by finish time.
    for (const car of race.cars) {
      car.totalProgress = car.finished ? 1e9 - (car.finishTime || 0) : car.s;
    }
    const sorted = [...race.cars].sort((a, b) => b.totalProgress - a.totalProgress);
    sorted.forEach((car, i) => {
      const prev = car.position;
      car.position = i + 1;
      if (!car.driver.ai && car.position < prev) {
        race.addCallout(`OVERTAKE! P${prev} → P${car.position}`, 'keep pushing', '#4dff88');
        race.events.push({ type: 'overtake', t: race.raceTime, from: prev, to: car.position });
      }
    });
  }

  // Recompute total progress + positions on demand (staged scenes teleport
  // cars, then call this so the HUD and standings match the staged moment).
  race.recomputePositions = function recomputePositions() {
    updatePositions();
  };

  // --- main step -------------------------------------------------------------
  race.update = function update(dt, playerInput, aiControls) {
    race.elapsed += dt;
    if (race.state === 'countdown') {
      race.countdownT += dt;
      const step = Math.floor(race.countdownT / 0.7 + 1e-4);
      if (step !== race.countdownStep) {
        race.countdownStep = step;
        if (step < 3) race.events.push({ type: 'light', t: race.countdownT, n: step + 1 });
        if (step >= 3) {
          race.state = 'racing';
          race.raceTime = 0;
          race.addCallout('GO!', 'lights out — race!', '#4dff88');
          race.events.push({ type: 'go', t: race.countdownT });
        }
      }
      // Revving on the grid: cars shiver, no movement yet.
      for (const car of race.cars) {
        car.x += (Math.random() - 0.5) * 0.6;
      }
      return;
    }
    if (race.state !== 'racing') {
      updateParticles(dt);
      updateCallouts(dt);
      return;
    }

    race.raceTime += dt;
    for (let i = 0; i < race.cars.length; i++) {
      const car = race.cars[i];
      if (car.finished) {
        // Finished cars cruise the cooldown lap slowly.
        stepCar(car, dt, { up: true, down: false, left: false, right: false, boost: false }, false);
        continue;
      }
      const ctrl = car.driver.ai ? aiControls[i] : playerInput;
      stepCar(car, dt, ctrl, !car.driver.ai);
      updateLap(car);
    }
    resolveCollisions();
    updatePositions();
    // Grace window: once a rival has won, the race ends when the player
    // finishes or the window runs out — whichever comes first.
    if (race.state === 'racing' && race.winner && race.winner.driver.ai) {
      if (race.playerCar().finished) {
        race.results = buildResults();
        race.state = 'finished';
      } else if (race.finishGrace != null) {
        race.finishGrace -= dt;
        if (race.finishGrace <= 0) {
          race.results = buildResults();
          race.state = 'finished';
          race.addCallout('TIME UP', 'the field is scored by progress', '#ffd34d');
        }
      }
    }
    updateParticles(dt);
    updateCallouts(dt);
    if (race.shake > 0) race.shake = Math.max(0, race.shake - dt * 6);
  };

  function updateParticles(dt) {
    for (let i = race.particles.length - 1; i >= 0; i--) {
      const p = race.particles[i];
      p.t += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 2.2 * dt;
      p.vy *= 1 - 2.2 * dt;
      if (p.t >= p.life) race.particles.splice(i, 1);
    }
    for (let i = race.floatingTexts.length - 1; i >= 0; i--) {
      const f = race.floatingTexts[i];
      f.t += dt;
      f.y -= 26 * dt;
      if (f.t >= f.life) race.floatingTexts.splice(i, 1);
    }
  }

  function updateCallouts(dt) {
    for (let i = race.callouts.length - 1; i >= 0; i--) {
      const c = race.callouts[i];
      c.t += dt;
      if (c.t >= c.life) race.callouts.splice(i, 1);
    }
  }

  race.playerCar = function playerCar() {
    return race.cars.find((c) => !c.driver.ai);
  };

  race.currentLapMs = function currentLapMs() {
    return (race.raceTime - race.playerCar().lapStartTime) * 1000;
  };

  race.speedKmh = function speedKmh(car) {
    return Math.max(0, Math.round(Math.abs(car.speed) * 0.9));
  };

  return race;
}
