// Aurora Shepherd entry point: input, the game-state machine, the frame loop
// and wiring between flight model, renderer, instruments and sound.

import {
  createPilotState, startAirborneForDemo, startFinalApproachForDemo, stepFlight, sortieCount,
} from './flight.js';
import {
  VIEW_W, VIEW_H, makeCamera, drawSkyAndAurora, drawMountainsAndFjord,
  drawVillagesAndLighthouse, drawSnowStrip, drawRingsBeaconsDronesTowers,
  drawShepherdAircraft, drawSnowfallAndFog, makeSnowParticles,
} from './render.js';
import {
  drawFlightHud, drawTitleScreen, drawHelpScreen, drawPauseScreen, drawDebriefScreen,
  titleButtons, helpButtons, pauseButtons, debriefButtons,
} from './hud.js';
import { createSoundBank } from './audio.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const sound = createSoundBank();
const snowParticles = makeSnowParticles();

const params = new URLSearchParams(location.search);
const demoSortie = Math.max(0, Math.min(sortieCount() - 1, (parseInt(params.get('sortie'), 10) || 1) - 1));

let screen = 'title';
let state = createPilotState(demoSortie, null);
let hoveredButton = null;
let elapsed = 0;
let lastTimestamp = performance.now();

const input = {
  throttleUp: false, throttleDown: false,
  pitchUp: false, pitchDown: false, rollLeft: false, rollRight: false,
  mouseSteer: false, mouseX: 0, mouseY: 0,
};

function resetSortie(index, keep) {
  state = createPilotState(index, keep);
}

function beginFlight() {
  sound.unlock();
  sound.click();
  resetSortie(0, null);
  screen = 'flying';
}

function advanceAfterDebrief() {
  sound.unlock();
  sound.click();
  if (state.crashed || state.sortie >= sortieCount() - 1) {
    resetSortie(0, null);
  } else {
    const keep = { fuel: state.fuel, hull: state.hull, score: state.score, beacons: state.beacons };
    resetSortie(state.sortie + 1, keep);
  }
  screen = 'flying';
}

function activeButtons() {
  if (screen === 'title') return titleButtons();
  if (screen === 'help') return helpButtons();
  if (screen === 'paused') return pauseButtons();
  if (screen === 'debrief') return debriefButtons(state.crashed || state.sortie >= sortieCount() - 1);
  return [];
}

function pressButton(id) {
  sound.unlock();
  if (id === 'fly') beginFlight();
  else if (id === 'help') { sound.click(); screen = 'help'; }
  else if (id === 'back') { sound.click(); screen = 'title'; }
  else if (id === 'resume') { sound.click(); screen = 'flying'; }
  else if (id === 'restart') { sound.click(); resetSortie(state.sortie, null); screen = 'flying'; }
  else if (id === 'next' || id === 'again') advanceAfterDebrief();
  else if (id === 'title') { sound.click(); resetSortie(0, null); screen = 'title'; }
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * VIEW_W / rect.width,
    y: (event.clientY - rect.top) * VIEW_H / rect.height,
  };
}

canvas.addEventListener('pointermove', (event) => {
  const point = canvasPoint(event);
  const hit = activeButtons().find((b) => point.x >= b.x && point.x <= b.x + b.w
    && point.y >= b.y && point.y <= b.y + b.h);
  hoveredButton = hit ? hit.id : null;
  canvas.style.cursor = hit ? 'pointer' : 'crosshair';
  if (screen === 'flying') {
    input.mouseSteer = true;
    input.mouseX = Math.max(-1, Math.min(1, (point.x - VIEW_W / 2) / (VIEW_W * 0.34)));
    input.mouseY = Math.max(-1, Math.min(1, (point.y - VIEW_H / 2) / (VIEW_H * 0.34)));
  }
});

canvas.addEventListener('pointerdown', (event) => {
  sound.unlock();
  const point = canvasPoint(event);
  const hit = activeButtons().find((b) => point.x >= b.x && point.x <= b.x + b.w
    && point.y >= b.y && point.y <= b.y + b.h);
  if (hit) pressButton(hit.id);
});

const KEY_MAP = {
  KeyW: 'throttleUp', ShiftLeft: 'throttleUp', ShiftRight: 'throttleUp',
  KeyS: 'throttleDown', ControlLeft: 'throttleDown', ControlRight: 'throttleDown',
  ArrowUp: 'pitchUp', ArrowDown: 'pitchDown',
  ArrowLeft: 'rollLeft', KeyA: 'rollLeft',
  ArrowRight: 'rollRight', KeyD: 'rollRight',
};

window.addEventListener('keydown', (event) => {
  if (KEY_MAP[event.code]) {
    input[KEY_MAP[event.code]] = true;
    if (event.code.startsWith('Arrow')) { input.mouseSteer = false; event.preventDefault(); }
  }
  if (event.repeat) return;
  sound.unlock();
  if (event.code === 'KeyM') sound.setMuted(!sound.isMuted());
  else if (event.code === 'KeyP' || event.code === 'Escape') {
    if (screen === 'flying') screen = 'paused';
    else if (screen === 'paused') screen = 'flying';
    else if (screen === 'help') screen = 'title';
  } else if (event.code === 'KeyR' && (screen === 'flying' || screen === 'paused' || screen === 'debrief')) {
    resetSortie(state.sortie, null);
    screen = 'flying';
  } else if (event.code === 'Enter' || event.code === 'Space') {
    if (screen === 'title') beginFlight();
    else if (screen === 'debrief') advanceAfterDebrief();
    else if (screen === 'paused') screen = 'flying';
    event.preventDefault();
  } else if (event.code === 'KeyH') {
    if (screen === 'title') screen = 'help';
    else if (screen === 'help') screen = 'title';
  }
});

window.addEventListener('keyup', (event) => {
  if (KEY_MAP[event.code]) input[KEY_MAP[event.code]] = false;
});

function handleFlightEvents(events) {
  for (const event of events) {
    if (event === 'ring') sound.ringChime();
    else if (event === 'beacon') sound.beaconBlip();
    else if (event === 'nearMiss') sound.nearMissWhoosh();
    else if (event === 'stall') sound.stallAlarm();
    else if (event === 'thud' || event === 'miss') sound.thud();
    else if (event === 'crash') sound.crash();
    else if (event === 'landed') sound.sortieFanfare();
  }
  if (state.finished && screen === 'flying') {
    // Let the touchdown settle for a breath before the debrief panel.
    setTimeout(() => { if (screen === 'flying') screen = 'debrief'; }, state.crashed ? 900 : 1400);
    screen = 'settling';
  }
}

function drawWorld() {
  const cam = makeCamera(state, elapsed);
  drawSkyAndAurora(ctx, state, elapsed);
  ctx.save();
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.rotate(-cam.roll * Math.PI / 180);
  ctx.translate(-VIEW_W / 2, -VIEW_H / 2);
  drawMountainsAndFjord(ctx, state, cam);
  drawVillagesAndLighthouse(ctx, state, cam, elapsed);
  drawSnowStrip(ctx, cam, { x: 0, z: -260, length: 820, halfWidth: 26 }, elapsed, false);
  drawSnowStrip(ctx, cam, state.world.strip, elapsed, state.world.nextRing >= state.world.rings.length);
  drawRingsBeaconsDronesTowers(ctx, state, cam, elapsed);
  ctx.restore();
  drawShepherdAircraft(ctx, state, elapsed);
  drawSnowfallAndFog(ctx, state, elapsed, snowParticles);
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  elapsed += dt;

  if (screen === 'flying' || screen === 'settling') {
    const events = stepFlight(state, input, dt);
    handleFlightEvents(events);
    sound.updateEngine(state.throttle, state.speedKt, state.airborne);
  } else if (screen === 'title' || screen === 'help') {
    // Slow aurora drift behind the title: the Shepherd idles on the strip.
    state.heading = Math.sin(elapsed * 0.05) * 7;
    state.throttle = 0.12 + Math.sin(elapsed * 0.8) * 0.02;
  }

  drawWorld();
  if (screen === 'flying' || screen === 'settling' || screen === 'paused' || screen === 'debrief') {
    drawFlightHud(ctx, state, elapsed, sound.isMuted());
  }
  if (screen === 'title') drawTitleScreen(ctx, state, elapsed, hoveredButton);
  else if (screen === 'help') drawHelpScreen(ctx, hoveredButton);
  else if (screen === 'paused') drawPauseScreen(ctx, hoveredButton);
  else if (screen === 'debrief') {
    drawDebriefScreen(ctx, state, hoveredButton,
      !state.crashed && state.sortie >= sortieCount() - 1, state.crashed);
  }
  requestAnimationFrame(frame);
}

// Demo staging for screenshots: ?sortie=2&air=1 starts airborne on final
// approach to the first ring, exactly as a player would arrive there.
if (params.get('approach') === '1') {
  startFinalApproachForDemo(state);
  screen = 'flying';
} else if (params.get('air') === '1') {
  startAirborneForDemo(state, parseInt(params.get('ahead'), 10) || 520);
  screen = 'flying';
}

requestAnimationFrame(frame);
