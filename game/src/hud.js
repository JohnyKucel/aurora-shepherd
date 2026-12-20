// Flight instruments and screens: speed and altitude tapes, compass ribbon,
// artificial horizon, throttle/fuel/hull bars, objective banner, and the
// title, briefing, pause and debrief panels. Big type, readable shrunk.

import { VIEW_W, VIEW_H } from './render.js';
import { STALL_KT } from './flight.js';

const INK = '#eaf6ff';
const DIM = 'rgba(190,220,245,0.72)';
const GOLD = '#ffc440';
const AURORA = '#53ffc2';
const ALERT = '#ff6b60';
const PANEL = 'rgba(6,22,42,0.72)';
const EDGE = 'rgba(140,210,255,0.4)';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = PANEL; ctx.fill();
  ctx.strokeStyle = EDGE; ctx.lineWidth = 1.4; ctx.stroke();
}

function label(ctx, text, x, y, size = 13, color = DIM, align = 'left', weight = 600) {
  ctx.font = `${weight} ${size}px "Avenir Next", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function drawFlightHud(ctx, state, time, muted) {
  drawCompassRibbon(ctx, state);
  drawSpeedTape(ctx, state);
  drawAltitudeTape(ctx, state);
  drawArtificialHorizon(ctx, state);
  drawEngineAndSurvivalBars(ctx, state);
  drawObjectiveBanner(ctx, state);
  drawWarningsAndMessages(ctx, state, time);
  label(ctx, muted ? 'SOUND OFF · M' : 'P pause · M mute · R restart', VIEW_W - 22, VIEW_H - 18, 13, DIM, 'right');
}

function drawCompassRibbon(ctx, state) {
  const w = 430, x = VIEW_W / 2 - w / 2, y = 16;
  panel(ctx, x, y, w, 46, 10);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 4, y + 4, w - 8, 38, 8); ctx.clip();
  const pxPerDeg = 3.4;
  for (let offset = -70; offset <= 70; offset += 5) {
    const heading = ((Math.round(state.heading / 5) * 5 + offset) % 360 + 360) % 360;
    const sx = VIEW_W / 2 + (heading - state.heading + (heading - state.heading > 180 ? -360 : heading - state.heading < -180 ? 360 : 0)) * pxPerDeg;
    if (sx < x + 8 || sx > x + w - 8) continue;
    const major = heading % 30 === 0;
    ctx.strokeStyle = major ? INK : DIM;
    ctx.lineWidth = major ? 2 : 1.2;
    ctx.beginPath(); ctx.moveTo(sx, y + 34); ctx.lineTo(sx, y + (major ? 22 : 28)); ctx.stroke();
    if (major) {
      const names = { 0: 'N', 30: '03', 60: '06', 90: 'E', 120: '12', 150: '15', 180: 'S', 210: '21', 240: '24', 270: 'W', 300: '30', 330: '33' };
      label(ctx, names[heading] || '', sx, y + 19, 14, heading === 0 ? GOLD : INK, 'center', 700);
    }
  }
  ctx.restore();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(VIEW_W / 2 - 8, y + 46); ctx.lineTo(VIEW_W / 2 + 8, y + 46); ctx.lineTo(VIEW_W / 2, y + 56);
  ctx.closePath(); ctx.fill();
  label(ctx, `HDG ${String(Math.round(state.heading)).padStart(3, '0')}°`, VIEW_W / 2, y + 76, 15, INK, 'center', 700);
}

function drawSpeedTape(ctx, state) {
  const x = 22, y = 150, w = 104, h = 360;
  panel(ctx, x, y, w, h, 12);
  label(ctx, 'AIRSPEED', x + w / 2, y + 24, 12, DIM, 'center', 700);
  label(ctx, 'knots', x + w / 2, y + 41, 11, DIM, 'center');
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 6, y + 50, w - 12, h - 104, 8); ctx.clip();
  const cy = y + h / 2 + 8;
  for (let kt = Math.floor((state.speedKt - 70) / 10) * 10; kt <= state.speedKt + 70; kt += 10) {
    if (kt < 0) continue;
    const sy = cy - (kt - state.speedKt) * 2.5;
    ctx.strokeStyle = kt < STALL_KT + 6 ? ALERT : DIM;
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x + 16, sy); ctx.lineTo(x + 34, sy); ctx.stroke();
    label(ctx, String(kt), x + 68, sy + 5, 14, kt < STALL_KT + 6 ? ALERT : INK, 'center', 600);
  }
  ctx.restore();
  ctx.fillStyle = state.stalled ? ALERT : GOLD;
  ctx.beginPath();
  ctx.moveTo(x + w - 4, cy - 13); ctx.lineTo(x + w + 14, cy); ctx.lineTo(x + w - 4, cy + 13);
  ctx.closePath(); ctx.fill();
  panel(ctx, x + 10, y + h - 48, w - 20, 38, 8);
  label(ctx, `${Math.round(state.speedKt)} KT`, x + w / 2, y + h - 22, 20, state.stalled ? ALERT : INK, 'center', 800);
}

function drawAltitudeTape(ctx, state) {
  const w = 112, x = VIEW_W - 22 - w, y = 150, h = 360;
  panel(ctx, x, y, w, h, 12);
  label(ctx, 'ALTITUDE', x + w / 2, y + 24, 12, DIM, 'center', 700);
  label(ctx, 'feet', x + w / 2, y + 41, 11, DIM, 'center');
  const altitudeFt = state.y * 3.281;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 6, y + 50, w - 12, h - 104, 8); ctx.clip();
  const cy = y + h / 2 + 8;
  for (let ft = Math.floor((altitudeFt - 700) / 100) * 100; ft <= altitudeFt + 700; ft += 100) {
    if (ft < 0) continue;
    const sy = cy - (ft - altitudeFt) * 0.32;
    ctx.strokeStyle = DIM; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x + w - 34, sy); ctx.lineTo(x + w - 16, sy); ctx.stroke();
    label(ctx, String(ft), x + 40, sy + 5, 14, INK, 'center', 600);
  }
  ctx.restore();
  ctx.fillStyle = AURORA;
  ctx.beginPath();
  ctx.moveTo(x + 4, cy - 13); ctx.lineTo(x - 14, cy); ctx.lineTo(x + 4, cy + 13);
  ctx.closePath(); ctx.fill();
  panel(ctx, x + 8, y + h - 48, w - 16, 38, 8);
  label(ctx, `${Math.round(altitudeFt)} FT`, x + w / 2, y + h - 22, 19, INK, 'center', 800);
  const vsFpm = Math.round(state.verticalSpeed * 196.85);
  label(ctx, `${vsFpm >= 0 ? '+' : ''}${vsFpm} fpm`, x + w / 2, y + h + 24, 14,
    vsFpm < -650 ? ALERT : DIM, 'center', 700);
}

function drawArtificialHorizon(ctx, state) {
  const cx = 86, cy = VIEW_H - 104, r = 58;
  panel(ctx, cx - r - 12, cy - r - 30, (r + 12) * 2, (r + 12) * 2 + 22, 14);
  label(ctx, 'ATTITUDE', cx, cy - r - 10, 11, DIM, 'center', 700);
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-state.roll * Math.PI / 180);
  const pitchPx = state.pitch * 2.6;
  ctx.fillStyle = '#1d5f96'; ctx.fillRect(-r - 30, -r - 60 + pitchPx, (r + 30) * 2, r + 60);
  ctx.fillStyle = '#d9e9f5'; ctx.fillRect(-r - 30, pitchPx, (r + 30) * 2, r + 60);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-r - 30, pitchPx - 1.5, (r + 30) * 2, 3);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.6;
  for (const deg of [-20, -10, 10, 20]) {
    const ly = pitchPx - deg * 2.6, half = deg % 20 === 0 ? 26 : 16;
    ctx.beginPath(); ctx.moveTo(-half, ly); ctx.lineTo(half, ly); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 38, cy); ctx.lineTo(cx - 13, cy); ctx.lineTo(cx - 13, cy + 8);
  ctx.moveTo(cx + 38, cy); ctx.lineTo(cx + 13, cy); ctx.lineTo(cx + 13, cy + 8);
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(cx, cy, 3.6, 0, 7); ctx.fill();
  ctx.strokeStyle = EDGE; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
}

function bar(ctx, x, y, w, fraction, color, text) {
  ctx.fillStyle = 'rgba(10,34,58,0.9)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 15, 7); ctx.fill();
  ctx.fillStyle = color;
  if (fraction > 0.01) {
    ctx.beginPath(); ctx.roundRect(x + 2, y + 2, Math.max(8, (w - 4) * Math.min(1, fraction)), 11, 5); ctx.fill();
  }
  label(ctx, text, x + w + 10, y + 13, 13, INK, 'left', 700);
}

function drawEngineAndSurvivalBars(ctx, state) {
  const x = 196, y = VIEW_H - 92, w = 168;
  panel(ctx, x - 14, y - 34, w + 128, 112, 12);
  label(ctx, 'THROTTLE', x, y - 12, 11, DIM, 'left', 700);
  bar(ctx, x, y - 6, w, state.throttle, GOLD, `${Math.round(state.throttle * 100)}%`);
  label(ctx, 'FUEL', x, y + 26, 11, DIM, 'left', 700);
  bar(ctx, x, y + 32, w, state.fuel / 100, state.fuel < 18 ? ALERT : AURORA, `${Math.round(state.fuel)}%`);
  label(ctx, 'HULL', x, y + 64, 11, DIM, 'left', 700);
  bar(ctx, x, y + 70, w, state.hull / 100, state.hull < 35 ? ALERT : '#7fd0ff', `${Math.round(state.hull)}%`);
}

function drawObjectiveBanner(ctx, state) {
  const world = state.world;
  panel(ctx, 22, 16, 330, 92, 12);
  label(ctx, world.def.name.toUpperCase(), 40, 42, 14, GOLD, 'left', 800);
  const ringsLeft = world.rings.length - world.nextRing;
  const objective = ringsLeft > 0
    ? `Rescue rings ${state.ringsHit} hit · ${ringsLeft} to go`
    : 'All rings done — land on the lit snow strip';
  label(ctx, objective, 40, 66, 15, INK, 'left', 600);
  const windText = world.def.wind === 0 ? 'wind calm'
    : `wind ${world.def.wind < 0 ? 'from west' : 'from east'} ${Math.abs(world.def.wind)} m/s`;
  label(ctx, `${world.def.weather} · ${windText}`, 40, 90, 13, DIM);
  panel(ctx, VIEW_W - 252, 16, 230, 92, 12);
  label(ctx, 'SCORE', VIEW_W - 234, 42, 12, DIM, 'left', 700);
  label(ctx, state.score.toLocaleString('en-US'), VIEW_W - 40, 52, 30, INK, 'right', 800);
  label(ctx, `beacons ${state.beacons} · ${Math.floor(state.timeInSortie / 60)}:${String(Math.floor(state.timeInSortie % 60)).padStart(2, '0')}`,
    VIEW_W - 234, 82, 14, DIM);
  // Ring progress pips.
  world.rings.forEach((ring, i) => {
    ctx.fillStyle = ring.passed ? AURORA : ring.missed ? ALERT
      : i === world.nextRing ? GOLD : 'rgba(160,200,235,0.4)';
    ctx.beginPath(); ctx.arc(VIEW_W - 228 + i * 24, 96, 6, 0, 7); ctx.fill();
  });
}

function drawWarningsAndMessages(ctx, state, time) {
  if (state.warning) {
    const flash = Math.sin(time * 8) > -0.25;
    if (flash) {
      panel(ctx, VIEW_W / 2 - 215, 104, 430, 42, 10);
      label(ctx, state.warning, VIEW_W / 2, 132, 19, ALERT, 'center', 800);
    }
  }
  if (state.messageFor > 0 && state.message) {
    ctx.globalAlpha = Math.min(1, state.messageFor);
    panel(ctx, VIEW_W / 2 - 330, VIEW_H - 168, 660, 44, 10);
    label(ctx, state.message, VIEW_W / 2, VIEW_H - 140, 18, INK, 'center', 700);
    ctx.globalAlpha = 1;
  }
  if (!state.airborne && state.speedKt < 4 && state.timeInSortie < 40) {
    label(ctx, 'Hold W for throttle · at 70 kt press ArrowUp to lift off', VIEW_W / 2, VIEW_H - 176, 17, GOLD, 'center', 700);
  }
}

export function drawButton(ctx, button, hovered) {
  ctx.beginPath();
  ctx.roundRect(button.x, button.y, button.w, button.h, 12);
  ctx.fillStyle = hovered ? '#ffb35c' : 'rgba(255,179,92,0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,210,0.9)'; ctx.lineWidth = 1.6; ctx.stroke();
  label(ctx, button.text, button.x + button.w / 2, button.y + button.h / 2 + 7, 19, '#231303', 'center', 800);
}

export function titleButtons() {
  return [
    { id: 'fly', text: 'Fly the rescue', x: VIEW_W / 2 - 150, y: 528, w: 300, h: 54 },
    { id: 'help', text: 'How to play', x: VIEW_W / 2 - 150, y: 594, w: 300, h: 46 },
  ];
}

export function drawTitleScreen(ctx, state, time, hoveredId) {
  ctx.fillStyle = 'rgba(3,12,28,0.34)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  label(ctx, 'AURORA SHEPHERD', VIEW_W / 2, 150, 74, INK, 'center', 800);
  label(ctx, 'night rescue over the Frostfjord', VIEW_W / 2, 192, 25, AURORA, 'center', 600);
  panel(ctx, VIEW_W / 2 - 372, 226, 744, 118, 14);
  label(ctx, 'Storm drones have scattered the supply beacons and the villages are dark.', VIEW_W / 2, 262, 19, INK, 'center', 600);
  label(ctx, 'Fly the lit rescue rings, dodge the drones and ice towers, mind fuel and hull,', VIEW_W / 2, 290, 19, INK, 'center', 600);
  label(ctx, 'then put her down gently on the far snow strip. Three sorties, worsening weather.', VIEW_W / 2, 318, 19, INK, 'center', 600);
  label(ctx, 'W/S throttle · Arrow keys pitch and roll · mouse steers too', VIEW_W / 2, 386, 18, GOLD, 'center', 700);
  label(ctx, 'P pause · M mute · R restart sortie', VIEW_W / 2, 416, 16, DIM, 'center', 600);
  for (const button of titleButtons()) drawButton(ctx, button, hoveredId === button.id);
  label(ctx, 'Enter to fly · H for help', VIEW_W / 2, 676, 15, DIM, 'center');
}

export function helpButtons() {
  return [{ id: 'back', text: 'Back', x: VIEW_W / 2 - 110, y: 618, w: 220, h: 50 }];
}

export function drawHelpScreen(ctx, hoveredId) {
  ctx.fillStyle = 'rgba(3,12,28,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 430, 66, 860, 528, 16);
  label(ctx, 'How to play', VIEW_W / 2, 122, 38, INK, 'center', 800);
  const lines = [
    ['Goal', 'Thread every gold rescue ring in order, then land on the lit snow strip.'],
    ['Throttle', 'W / S (or Shift / Ctrl). Rotate at 70 kt with ArrowUp.'],
    ['Pitch & roll', 'ArrowUp / ArrowDown climb and descend. ArrowLeft / ArrowRight bank to turn.'],
    ['Mouse', 'Move the mouse to steer; click buttons. Keys always work too.'],
    ['Stall', 'Below 54 kt the wing stalls: nose drops, alarm sounds. Dive and add power.'],
    ['Weather', 'Crosswind drifts you sideways, snow and fog hide the rings, gusts shake her.'],
    ['Hazards', 'Storm drones and ice towers tear the hull. Near misses pay +50.'],
    ['Beacons', 'Amber supply beacons: +100 and a splash of fuel.'],
    ['Landing', 'Slow, level, centred on the strip. Sink rate, speed and centreline are graded.'],
    ['Sorties', 'Three flights: calm aurora, crosswind snow, full storm. Fuel and hull carry over.'],
    ['Keys', 'P or Esc pause · M mute · R restart sortie · Enter continue.'],
  ];
  lines.forEach(([head, body], i) => {
    const y = 168 + i * 38;
    label(ctx, head, VIEW_W / 2 - 392, y, 17, GOLD, 'left', 800);
    label(ctx, body, VIEW_W / 2 - 248, y, 17, INK, 'left', 500);
  });
  for (const button of helpButtons()) drawButton(ctx, button, hoveredId === button.id);
}

export function pauseButtons() {
  return [
    { id: 'resume', text: 'Resume', x: VIEW_W / 2 - 130, y: 372, w: 260, h: 52 },
    { id: 'restart', text: 'Restart sortie', x: VIEW_W / 2 - 130, y: 438, w: 260, h: 52 },
    { id: 'title', text: 'Back to title', x: VIEW_W / 2 - 130, y: 504, w: 260, h: 52 },
  ];
}

export function drawPauseScreen(ctx, hoveredId) {
  ctx.fillStyle = 'rgba(3,12,28,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 230, 208, 460, 380, 16);
  label(ctx, 'Paused', VIEW_W / 2, 276, 42, INK, 'center', 800);
  label(ctx, 'The aurora waits for no one. Well, just this once.', VIEW_W / 2, 314, 16, DIM, 'center');
  for (const button of pauseButtons()) drawButton(ctx, button, hoveredId === button.id);
}

export function debriefButtons(isFinal) {
  return [
    { id: isFinal ? 'again' : 'next', text: isFinal ? 'Fly the whole night again' : 'Next sortie',
      x: VIEW_W / 2 - 170, y: 540, w: 340, h: 56 },
    { id: 'title', text: 'Back to title', x: VIEW_W / 2 - 130, y: 610, w: 260, h: 48 },
  ];
}

export function drawDebriefScreen(ctx, state, hoveredId, isFinal, crashed) {
  ctx.fillStyle = 'rgba(3,12,28,0.5)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 380, 128, 760, 392, 16);
  if (crashed) {
    label(ctx, 'The Shepherd is down', VIEW_W / 2, 196, 42, ALERT, 'center', 800);
    label(ctx, state.message || 'The fjord keeps what it catches.', VIEW_W / 2, 238, 19, INK, 'center', 600);
  } else if (isFinal) {
    label(ctx, 'The fjord is lit again', VIEW_W / 2, 196, 44, AURORA, 'center', 800);
    label(ctx, 'Every village has its beacons back. The Shepherd can rest.', VIEW_W / 2, 238, 19, INK, 'center', 600);
  } else {
    label(ctx, 'Sortie complete', VIEW_W / 2, 196, 44, AURORA, 'center', 800);
    label(ctx, state.world.def.name, VIEW_W / 2, 238, 19, GOLD, 'center', 700);
  }
  const grade = state.landingGrade;
  const rows = [
    ['Rescue rings', `${state.ringsHit} of ${state.world.rings.length}`],
    ['Supply beacons', String(state.beacons)],
    ['Landing', grade ? `${grade.label} · ${grade.points} pts · sink ${grade.sinkFpm} fpm` : '—'],
    ['Hull / fuel left', `${Math.round(state.hull)}% / ${Math.round(state.fuel)}%`],
    ['Score', state.score.toLocaleString('en-US')],
  ];
  rows.forEach(([head, value], i) => {
    const y = 298 + i * 42;
    label(ctx, head, VIEW_W / 2 - 320, y, 18, DIM, 'left', 700);
    label(ctx, value, VIEW_W / 2 + 320, y, 19, INK, 'right', 700);
  });
  for (const button of debriefButtons(isFinal || crashed)) drawButton(ctx, button, hoveredId === button.id);
}
