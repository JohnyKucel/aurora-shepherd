// Flight model and sortie rules: pitch, roll, throttle, stall, wind drift,
// ring scoring, drone and ice-tower collisions, fuel, hull and landing grades.

import { buildSortieWorld, SORTIES } from './missions.js';

export const STALL_KT = 54;
export const ROTATE_KT = 66;

export function createPilotState(sortieIndex, keep) {
  return {
    sortie: sortieIndex,
    world: buildSortieWorld(sortieIndex),
    x: 0, y: 0, z: -160,
    heading: 0, pitch: 0, roll: 0, rollRate: 0,
    speedKt: 0, throttle: 0, verticalSpeed: 0,
    airborne: false, stalled: false, onStrip: true,
    fuel: keep ? Math.min(100, keep.fuel + 55) : 100,
    hull: keep ? Math.min(100, keep.hull + 30) : 100,
    score: keep ? keep.score : 0,
    beacons: keep ? keep.beacons : 0,
    ringsHit: 0, timeInSortie: 0, invulnerableFor: 0,
    message: '', messageFor: 0, warning: '',
    landingGrade: null, finished: false, crashed: false,
    gustPhase: Math.random() * 10,
  };
}

export function startAirborneForDemo(state, zAhead) {
  const ring = state.world.rings[0];
  state.x = ring.x - 30; state.y = ring.y + 6; state.z = ring.z - (zAhead || 520);
  state.heading = 4; state.pitch = 1; state.roll = -9;
  state.speedKt = 118; state.throttle = 0.72; state.airborne = true; state.onStrip = false;
  state.score = 750; state.ringsHit = 0;
}

export function startFinalApproachForDemo(state) {
  const strip = state.world.strip;
  state.world.rings.forEach((ring) => { ring.passed = true; });
  state.world.nextRing = state.world.rings.length;
  state.ringsHit = state.world.rings.length;
  state.x = strip.x + 6; state.y = 40; state.z = strip.z - 460;
  state.heading = 359; state.pitch = -3; state.roll = 4;
  state.speedKt = 88; state.throttle = 0.34; state.airborne = true; state.onStrip = false;
  state.score = 2400; state.beacons = 3; state.fuel = 61; state.hull = 88;
  say(state, 'All rings clear — land on the lit snow strip ahead.', 9);
}

function say(state, text, seconds = 2.6) { state.message = text; state.messageFor = seconds; }

function damage(state, amount, why, events) {
  if (state.invulnerableFor > 0) return;
  state.hull -= amount;
  state.invulnerableFor = 1.4;
  say(state, why, 3);
  events.push('thud');
  if (state.hull <= 0) { state.hull = 0; state.crashed = true; state.finished = true; events.push('crash'); }
}

export function judgeLanding(state, sinkFpm) {
  const strip = state.world.strip;
  const centerError = Math.abs(state.x - strip.x);
  const headingError = Math.abs(((state.heading + 540) % 360) - 180) > 90
    ? Math.min(state.heading, 360 - state.heading) : Math.min(state.heading, 360 - state.heading);
  let points = 1000;
  points -= Math.min(420, centerError * 16);
  points -= Math.min(300, Math.max(0, sinkFpm - 240) * 0.55);
  points -= Math.min(220, Math.max(0, state.speedKt - 92) * 7);
  points -= Math.min(160, headingError * 9);
  points = Math.max(80, Math.round(points));
  const label = points >= 880 ? 'Feather landing' : points >= 680 ? 'Firm, tidy landing'
    : points >= 460 ? 'Rough arrival' : 'You walked away from it';
  return { points, label, sinkFpm: Math.round(sinkFpm), centerError: Math.round(centerError) };
}

export function stepFlight(state, input, dt) {
  const events = [];
  const def = state.world.def;
  state.timeInSortie += dt;
  state.invulnerableFor = Math.max(0, state.invulnerableFor - dt);
  if (state.messageFor > 0) state.messageFor -= dt;

  // Throttle: W/S or Shift/Ctrl, eased so the engine spools like a real prop.
  if (input.throttleUp) state.throttle = Math.min(1, state.throttle + dt * 0.55);
  if (input.throttleDown) state.throttle = Math.max(0, state.throttle - dt * 0.7);
  if (state.fuel <= 0) state.throttle = Math.max(0, state.throttle - dt * 0.4);
  state.fuel = Math.max(0, state.fuel - dt * (0.16 + state.throttle * 0.85));

  // Roll and pitch answer faster with airspeed; mouse nudges the same targets.
  const authority = Math.min(1, 0.3 + state.speedKt / 130);
  let rollTarget = 0;
  if (input.rollLeft) rollTarget -= 52;
  if (input.rollRight) rollTarget += 52;
  if (input.mouseSteer) rollTarget = input.mouseX * 55;
  const previousRoll = state.roll;
  state.roll += (rollTarget - state.roll) * Math.min(1, dt * 3.4 * authority + dt * 0.6);
  state.rollRate = (state.roll - previousRoll) / Math.max(dt, 0.001);

  let pitchInput = 0;
  if (input.pitchUp) pitchInput += 1;
  if (input.pitchDown) pitchInput -= 1;
  if (input.mouseSteer) pitchInput = -input.mouseY;
  const canRotate = state.airborne || state.speedKt >= ROTATE_KT;
  if (canRotate) {
    state.pitch += pitchInput * dt * 26 * authority;
    state.pitch -= state.pitch * dt * (pitchInput === 0 ? 0.55 : 0.08);
  } else {
    state.pitch = Math.max(0, state.pitch - dt * 30);
  }
  state.pitch = Math.max(-24, Math.min(22, state.pitch));

  // Airspeed: thrust against drag, gravity along the climb, gear drag on snow.
  const thrust = state.throttle * 46;
  const drag = state.speedKt * state.speedKt * 0.0019 + (state.airborne ? 0 : 2.2);
  const gravityAlongPath = Math.sin(state.pitch * Math.PI / 180) * 34;
  state.speedKt = Math.max(0, state.speedKt + (thrust - drag - gravityAlongPath) * dt);
  if (!state.airborne && state.throttle < 0.08) state.speedKt = Math.max(0, state.speedKt - dt * 9);

  state.stalled = state.airborne && state.speedKt < STALL_KT;
  if (state.stalled) {
    state.pitch = Math.max(-18, state.pitch - dt * 22);
    state.warning = 'STALL — nose down, add throttle';
    if (Math.floor(state.timeInSortie * 2) !== Math.floor((state.timeInSortie - dt) * 2)) events.push('stall');
  } else if (state.fuel <= 0) state.warning = 'FUEL EMPTY — glide to the strip';
  else if (state.fuel < 18) state.warning = 'LOW FUEL';
  else if (state.hull < 35) state.warning = 'HULL CRITICAL';
  else state.warning = '';

  // Bank turns the nose; crosswind and storm gusts push the whole aircraft.
  if (state.airborne) {
    state.heading = (state.heading + Math.sin(state.roll * Math.PI / 180) * 34 * authority * dt + 360) % 360;
  } else if (state.speedKt > 12) {
    state.heading = (state.heading + (input.rollRight ? 9 : input.rollLeft ? -9 : 0) * dt + 360) % 360;
  }
  state.gustPhase += dt;
  const gust = def.turbulence * Math.sin(state.gustPhase * 1.9) * 6
    + def.turbulence * Math.sin(state.gustPhase * 4.7) * 3;
  const windDrift = state.airborne ? def.wind + gust : 0;

  const speedMs = state.speedKt * 0.514;
  const headingRad = state.heading * Math.PI / 180;
  const pitchRad = state.pitch * Math.PI / 180;
  const previousZ = state.z, previousY = state.y;
  state.x += (Math.sin(headingRad) * Math.cos(pitchRad) * speedMs + windDrift) * dt;
  state.z += Math.cos(headingRad) * Math.cos(pitchRad) * speedMs * dt;
  if (state.airborne || (state.pitch > 2 && state.speedKt >= ROTATE_KT)) {
    state.verticalSpeed = Math.sin(pitchRad) * speedMs - (state.stalled ? 7.5 : 0);
    state.y += state.verticalSpeed * dt;
    if (state.y > 1.2) { state.airborne = true; state.onStrip = false; }
  } else {
    state.verticalSpeed = 0; state.y = 0;
  }
  state.x = Math.max(-1500, Math.min(1500, state.x));
  state.y = Math.min(620, state.y);

  // Drones patrol around their posts; the rest of the world is still.
  for (const drone of state.world.drones) {
    drone.x = drone.baseX + Math.sin(state.timeInSortie * 0.55 + drone.phase) * 46;
    drone.y = drone.baseY + Math.sin(state.timeInSortie * 1.15 + drone.phase * 2) * 9;
  }

  checkRingsAndBeacons(state, previousZ, events);
  checkCollisions(state, events);
  if (state.airborne && state.y <= 0) touchDown(state, previousY, dt, events);
  if (!state.airborne && state.z > state.world.strip.z + state.world.strip.length + 500) {
    say(state, 'You rolled past the strip — turn around or restart (R).', 4);
  }
  return events;
}

function checkRingsAndBeacons(state, previousZ, events) {
  const world = state.world;
  const ring = world.rings[world.nextRing];
  if (ring && previousZ < ring.z && state.z >= ring.z) {
    const dx = state.x - ring.x, dy = state.y - ring.y;
    if (Math.hypot(dx, dy) <= ring.r) {
      ring.passed = true; world.nextRing++; state.ringsHit++;
      state.score += 250;
      say(state, world.nextRing >= world.rings.length
        ? 'All rings clear — land on the lit snow strip ahead.'
        : `Rescue ring ${state.ringsHit} of ${world.rings.length} · +250`);
      events.push('ring');
    } else if (state.airborne) {
      ring.missed = true; world.nextRing++;
      say(state, 'Ring missed — the next one is lit gold.', 3);
      events.push('miss');
    }
  }
  for (const beacon of world.beacons) {
    if (!beacon.taken && Math.abs(state.z - beacon.z) < 26
        && Math.hypot(state.x - beacon.x, state.y - beacon.y) < 30) {
      beacon.taken = true; state.beacons++; state.score += 100;
      state.fuel = Math.min(100, state.fuel + 7);
      say(state, 'Supply beacon recovered · +100 · fuel topped up');
      events.push('beacon');
    }
  }
}

function checkCollisions(state, events) {
  if (!state.airborne) return;
  for (const drone of state.world.drones) {
    const distance = Math.hypot(state.x - drone.x, state.y - drone.y, state.z - drone.z);
    if (!drone.hit && distance < 17) {
      drone.hit = true;
      damage(state, 24, 'Storm drone strike — hull torn!', events);
    } else if (!drone.nearMissed && distance < 44 && distance >= 17) {
      drone.nearMissed = true; state.score += 50;
      say(state, 'Near miss past a storm drone · +50');
      events.push('nearMiss');
    }
  }
  for (const tower of state.world.towers) {
    if (state.y < tower.height && Math.hypot(state.x - tower.x, state.z - tower.z) < 20) {
      damage(state, 34, 'Ice tower clipped — hull torn!', events);
      state.x += state.x < tower.x ? -34 : 34;
    }
  }
  if ((Math.abs(state.x) > 620 && state.y < 150) || (Math.abs(state.x) > 950 && state.y < 300)) {
    damage(state, 40, 'Mountain shoulder scraped!', events);
    state.x = Math.sign(state.x) * 600; state.y = Math.max(state.y, 165);
  }
}

function touchDown(state, previousY, dt, events) {
  const sinkFpm = Math.max(0, -(state.verticalSpeed) * 196.85);
  const strip = state.world.strip;
  const onFinalStrip = Math.abs(state.x - strip.x) <= strip.halfWidth + 8
    && state.z >= strip.z - 40 && state.z <= strip.z + strip.length;
  const onHomeStrip = Math.abs(state.x) <= 34 && state.z >= -260 && state.z <= 560;
  state.y = 0; state.airborne = false; state.pitch = Math.min(state.pitch, 2); state.roll *= 0.3;
  if (sinkFpm > 1150 || Math.abs(state.roll) > 26) {
    state.crashed = true; state.finished = true;
    say(state, 'Hard impact — the Shepherd is down.', 5);
    events.push('crash');
    return;
  }
  if (sinkFpm > 620) damage(state, 18, 'Heavy landing — gear bent.', events);
  else events.push('thud');
  if (onFinalStrip && state.world.nextRing >= state.world.rings.length) {
    state.landingGrade = judgeLanding(state, sinkFpm);
    state.score += state.landingGrade.points;
    state.finished = true;
    events.push('landed');
  } else if (onFinalStrip) {
    say(state, 'Strip reached early — rings remain. Throttle up and go again.', 4);
  } else if (onHomeStrip) {
    say(state, 'Home strip. The rescue rings are north, under the aurora.', 4);
  } else if (Math.abs(state.x) < 190) {
    damage(state, 12, 'Down on the fjord ice — rough, but rolling.', events);
  } else {
    damage(state, 22, 'Snowfield landing — deep and rough.', events);
  }
}

export function sortieCount() { return SORTIES.length; }
