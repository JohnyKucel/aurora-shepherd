// Chase-view renderer: aurora sky, snow mountains, the frozen fjord, lit
// villages, rescue rings, storm drones, ice towers, snow strips and the
// Shepherd herself, big in frame with her instruments lit.

import { VILLAGES, LIGHTHOUSE, seededUnit } from './missions.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
const FOCAL = 640;

export function makeCamera(state, time) {
  const headingRad = state.heading * Math.PI / 180;
  const shake = state.stalled ? Math.sin(time * 47) * 2.4
    : state.world.def.turbulence * Math.sin(time * 9.3) * 1.6;
  return {
    x: state.x - Math.sin(headingRad) * 30,
    y: Math.max(6, state.y + 8.5),
    z: state.z - Math.cos(headingRad) * 30,
    sinH: Math.sin(headingRad), cosH: Math.cos(headingRad),
    horizon: VIEW_H * 0.46 + state.pitch * 7 + shake,
    roll: state.roll * 0.5,
  };
}

export function projectPoint(cam, x, y, z) {
  const dx = x - cam.x, dz = z - cam.z;
  const forward = dx * cam.sinH + dz * cam.cosH;
  if (forward < 4) return null;
  const right = dx * cam.cosH - dz * cam.sinH;
  return {
    x: VIEW_W / 2 + (right / forward) * FOCAL,
    y: cam.horizon - ((y - cam.y) / forward) * FOCAL,
    forward,
    scale: FOCAL / forward,
  };
}

function polygon(ctx, points, fill) {
  ctx.beginPath();
  points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function drawSkyAndAurora(ctx, state, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H * 0.72);
  sky.addColorStop(0, '#050d24'); sky.addColorStop(0.45, '#0a1d3d');
  sky.addColorStop(0.78, '#14355c'); sky.addColorStop(1, '#1d4a6e');
  ctx.fillStyle = sky;
  ctx.fillRect(-160, -160, VIEW_W + 320, VIEW_H + 320);

  // Stars, fixed to the heading so turning sweeps the sky.
  ctx.fillStyle = 'rgba(230,244,255,0.85)';
  for (let i = 0; i < 150; i++) {
    const sx = ((seededUnit(i * 3 + 1) * 2200 - state.heading * 6) % 1500 + 1500) % 1500 - 110;
    const sy = seededUnit(i * 7 + 2) * 330;
    const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(time * 0.8 + i));
    ctx.globalAlpha = twinkle * 0.8;
    ctx.fillRect(sx, sy, seededUnit(i) > 0.85 ? 2.4 : 1.4, 1.4);
  }
  ctx.globalAlpha = 1;

  // Moon with a cold halo, high over the fjord.
  const moonX = 1055 - state.heading * 2.2, moonY = 96;
  const halo = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, 92);
  halo.addColorStop(0, 'rgba(220,240,255,0.5)'); halo.addColorStop(1, 'rgba(220,240,255,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(moonX, moonY, 92, 0, 7); ctx.fill();
  ctx.fillStyle = '#eef6ff'; ctx.beginPath(); ctx.arc(moonX, moonY, 27, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(170,200,230,0.55)';
  ctx.beginPath(); ctx.arc(moonX - 9, moonY - 5, 6, 0, 7); ctx.arc(moonX + 8, moonY + 10, 4.5, 0, 7); ctx.fill();

  // Three aurora ribbons: hero layer drifting, support layer answering late.
  const ribbons = [
    { base: 118, amp: 46, hue: '83,255,194', alpha: 0.34, speed: 0.16, width: 92 },
    { base: 168, amp: 58, hue: '64,224,255', alpha: 0.2, speed: 0.11, width: 120 },
    { base: 82, amp: 34, hue: '168,120,255', alpha: 0.2, speed: 0.21, width: 64 },
  ];
  for (const ribbon of ribbons) {
    ctx.beginPath();
    for (let x = -160; x <= VIEW_W + 160; x += 32) {
      const wave = Math.sin(x * 0.0042 + time * ribbon.speed + state.heading * 0.012) * ribbon.amp
        + Math.sin(x * 0.011 - time * ribbon.speed * 1.7) * ribbon.amp * 0.32;
      const y = ribbon.base + wave;
      x === -160 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    for (let x = VIEW_W + 160; x >= -160; x -= 32) {
      const wave = Math.sin(x * 0.0042 + time * ribbon.speed + state.heading * 0.012) * ribbon.amp
        + Math.sin(x * 0.011 - time * ribbon.speed * 1.7) * ribbon.amp * 0.32;
      ctx.lineTo(x, ribbon.base + wave + ribbon.width + Math.sin(x * 0.02 + time * 0.5) * 12);
    }
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, ribbon.base - 60, 0, ribbon.base + ribbon.width + 70);
    grad.addColorStop(0, `rgba(${ribbon.hue},0)`);
    grad.addColorStop(0.35, `rgba(${ribbon.hue},${ribbon.alpha})`);
    grad.addColorStop(1, `rgba(${ribbon.hue},0)`);
    ctx.fillStyle = grad;
    ctx.fill();
  }
}

export function drawMountainsAndFjord(ctx, state, cam) {
  const segLen = 160, segments = 17;
  const startSeg = Math.floor((state.z - 240) / segLen);
  // Far to near so nearer snow overlaps the peaks behind it.
  for (let s = segments; s >= 0; s--) {
    const seg = startSeg + s;
    const z0 = seg * segLen, z1 = z0 + segLen;
    drawGroundBand(ctx, cam, z0, z1, seg);
    drawMountainSide(ctx, cam, z0, z1, seg, -1);
    drawMountainSide(ctx, cam, z0, z1, seg, 1);
  }
}

function drawGroundBand(ctx, cam, z0, z1, seg) {
  const shade = seg % 2 === 0 ? 0 : 1;
  const bands = [
    [-2400, -190, shade ? '#9db9d9' : '#a9c4e2'],   // west snowfield
    [-190, 190, shade ? '#123c5e' : '#16466b'],      // frozen fjord water
    [190, 2400, shade ? '#93b1d4' : '#a2bede'],      // east snowfield
  ];
  for (const [x0, x1, fill] of bands) {
    const pts = [projectPoint(cam, x0, 0, z1), projectPoint(cam, x1, 0, z1),
                 projectPoint(cam, x1, 0, z0), projectPoint(cam, x0, 0, z0)];
    if (pts.some((p) => !p)) continue;
    polygon(ctx, pts, fill);
  }
  // Ice cracks and pressure ridges across the fjord, seeded per segment.
  ctx.strokeStyle = 'rgba(190,230,255,0.4)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 3; i++) {
    const cx = -160 + seededUnit(seg * 13 + i * 7) * 320;
    const cz = z0 + seededUnit(seg * 17 + i * 3) * segLenStep(z0, z1);
    const a = projectPoint(cam, cx - 55, 0.4, cz);
    const b = projectPoint(cam, cx + 20, 0.4, cz + 34);
    const c = projectPoint(cam, cx + 78, 0.4, cz + 12);
    if (a && b && c) {
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.stroke();
    }
  }
  // Pine-dark shoreline speckle on both snowfields.
  ctx.fillStyle = 'rgba(18,52,66,0.8)';
  for (let i = 0; i < 7; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const tx = side * (240 + seededUnit(seg * 29 + i * 11) * 320);
    const tz = z0 + seededUnit(seg * 31 + i * 5) * (z1 - z0);
    const p = projectPoint(cam, tx, 0, tz);
    if (!p || p.forward > 1900) continue;
    const h = Math.max(2, 15 * p.scale);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - h); ctx.lineTo(p.x - h * 0.32, p.y); ctx.lineTo(p.x + h * 0.32, p.y);
    ctx.closePath(); ctx.fill();
  }
}
function segLenStep(z0, z1) { return z1 - z0; }

function drawMountainSide(ctx, cam, z0, z1, seg, side) {
  const peakH = 240 + seededUnit(seg * 41 + (side > 0 ? 7 : 3)) * 260;
  const innerX = side * 560, peakX = side * (880 + seededUnit(seg * 43) * 260), outerX = side * 2100;
  const midZ = (z0 + z1) / 2;
  const base1 = projectPoint(cam, innerX, 0, z0);
  const base2 = projectPoint(cam, innerX, 0, z1);
  const peak = projectPoint(cam, peakX, peakH, midZ);
  const outer1 = projectPoint(cam, outerX, peakH * 0.55, z0);
  const outer2 = projectPoint(cam, outerX, peakH * 0.55, z1);
  if (!base1 || !base2 || !peak || !outer1 || !outer2) return;
  polygon(ctx, [base1, peak, outer1], side < 0 ? '#33517a' : '#2c4a72');
  polygon(ctx, [base1, base2, peak], side < 0 ? '#41648f' : '#3a5c86');
  polygon(ctx, [base2, outer2, peak], side < 0 ? '#2a4568' : '#274163');
  // Snow cap catching the aurora.
  const capL = { x: peak.x + (base1.x - peak.x) * 0.3, y: peak.y + (base1.y - peak.y) * 0.3 };
  const capR = { x: peak.x + (base2.x - peak.x) * 0.3, y: peak.y + (base2.y - peak.y) * 0.3 };
  polygon(ctx, [peak, capL, capR], 'rgba(226,242,255,0.92)');
}

export function drawVillagesAndLighthouse(ctx, state, cam, time) {
  for (const village of VILLAGES) {
    const base = projectPoint(cam, village.x, 0, village.z);
    if (!base || base.forward > 2600) continue;
    for (let i = 0; i < 16; i++) {
      const hx = village.x + (seededUnit(village.z + i * 3) - 0.5) * 190;
      const hz = village.z + (seededUnit(village.z + i * 7) - 0.5) * 260;
      const p = projectPoint(cam, hx, 0, hz);
      if (!p) continue;
      const w = Math.max(2, 15 * p.scale), h = Math.max(2, 10 * p.scale);
      ctx.fillStyle = i % 3 === 0 ? '#5b3b34' : '#4a3a44';
      ctx.fillRect(p.x - w / 2, p.y - h, w, h);
      ctx.fillStyle = '#e8f2ff';
      ctx.beginPath();
      ctx.moveTo(p.x - w * 0.62, p.y - h); ctx.lineTo(p.x, p.y - h * 1.75); ctx.lineTo(p.x + w * 0.62, p.y - h);
      ctx.closePath(); ctx.fill();
      const flicker = 0.75 + 0.25 * Math.sin(time * 3 + i * 2.1);
      ctx.fillStyle = `rgba(255,179,92,${flicker})`;
      ctx.fillRect(p.x - w * 0.16, p.y - h * 0.62, Math.max(1.4, w * 0.3), Math.max(1.4, h * 0.34));
    }
    if (base.forward < 1500) {
      ctx.font = '600 13px "Avenir Next", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(220,240,255,0.75)';
      ctx.fillText(village.name, base.x, base.y + 16);
    }
  }
  const lh = projectPoint(cam, LIGHTHOUSE.x, 0, LIGHTHOUSE.z);
  if (lh && lh.forward < 2800) {
    const h = Math.max(6, 58 * lh.scale), w = Math.max(3, 13 * lh.scale);
    ctx.fillStyle = '#dfe9f4'; ctx.fillRect(lh.x - w / 2, lh.y - h, w, h);
    ctx.fillStyle = '#c33d31'; ctx.fillRect(lh.x - w / 2, lh.y - h * 0.72, w, h * 0.2);
    ctx.fillRect(lh.x - w / 2, lh.y - h * 0.34, w, h * 0.18);
    const sweep = Math.sin(time * 0.7) * 0.9;
    const beam = ctx.createLinearGradient(lh.x, lh.y - h, lh.x + Math.sin(sweep) * 340, lh.y - h + 60);
    beam.addColorStop(0, 'rgba(255,224,150,0.5)'); beam.addColorStop(1, 'rgba(255,224,150,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(lh.x, lh.y - h);
    ctx.lineTo(lh.x + Math.sin(sweep) * 340 - 26, lh.y - h + 84);
    ctx.lineTo(lh.x + Math.sin(sweep) * 340 + 26, lh.y - h + 40);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(lh.x, lh.y - h - 3, Math.max(2, 5 * lh.scale), 0, 7); ctx.fill();
  }
}

export function drawSnowStrip(ctx, cam, strip, time, isTarget) {
  const x0 = strip.x - strip.halfWidth, x1 = strip.x + strip.halfWidth;
  const corners = [projectPoint(cam, x0, 0.3, strip.z + strip.length),
                   projectPoint(cam, x1, 0.3, strip.z + strip.length),
                   projectPoint(cam, x1, 0.3, strip.z), projectPoint(cam, x0, 0.3, strip.z)];
  if (corners.some((p) => !p)) return;
  polygon(ctx, corners, isTarget ? '#dcebf7' : '#c9dcee');
  // Centreline dashes and threshold bars.
  ctx.fillStyle = 'rgba(30,70,110,0.75)';
  for (let z = strip.z + 30; z < strip.z + strip.length - 20; z += 64) {
    const a = projectPoint(cam, strip.x - 1.6, 0.5, z);
    const b = projectPoint(cam, strip.x + 1.6, 0.5, z + 30);
    if (a && b) ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y),
      Math.max(1.5, Math.abs(b.x - a.x)), Math.max(1.5, Math.abs(b.y - a.y)));
  }
  // Edge lamps: warm amber, chasing toward the threshold on the target strip.
  for (let z = strip.z; z <= strip.z + strip.length; z += 56) {
    for (const edgeX of [x0 - 3, x1 + 3]) {
      const p = projectPoint(cam, edgeX, 1.2, z);
      if (!p) continue;
      const chase = isTarget ? 0.55 + 0.45 * Math.sin(time * 5 - (z - strip.z) * 0.05) : 0.8;
      ctx.fillStyle = `rgba(255,179,92,${chase})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.6, 3.4 * p.scale), 0, 7); ctx.fill();
    }
  }
  // PAPI-style glide lights beside the threshold.
  const papi = projectPoint(cam, x0 - 14, 1.5, strip.z + 26);
  if (papi) {
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i < 2 ? '#ff5a4e' : '#f4fbff';
      ctx.beginPath(); ctx.arc(papi.x + i * Math.max(4, 9 * papi.scale), papi.y, Math.max(1.8, 3.6 * papi.scale), 0, 7); ctx.fill();
    }
  }
}

export function drawRingsBeaconsDronesTowers(ctx, state, cam, time) {
  const world = state.world;
  const items = [];
  world.towers.forEach((t) => items.push({ kind: 'tower', z: t.z, item: t }));
  world.rings.forEach((r) => items.push({ kind: 'ring', z: r.z, item: r }));
  world.beacons.forEach((b) => { if (!b.taken) items.push({ kind: 'beacon', z: b.z, item: b }); });
  world.drones.forEach((d) => { if (!d.hit) items.push({ kind: 'drone', z: d.z, item: d }); });
  items.sort((a, b) => b.z - a.z);
  for (const { kind, item } of items) {
    if (kind === 'ring') drawRescueRing(ctx, state, cam, item, time);
    else if (kind === 'beacon') drawSupplyBeacon(ctx, cam, item, time);
    else if (kind === 'drone') drawStormDrone(ctx, cam, item, time);
    else drawIceTower(ctx, cam, item);
  }
}

function drawRescueRing(ctx, state, cam, ring, time) {
  const p = projectPoint(cam, ring.x, ring.y, ring.z);
  if (!p || p.forward > 3200) return;
  const isNext = state.world.rings[state.world.nextRing] === ring;
  const radius = Math.max(3, ring.r * p.scale);
  const pulse = isNext ? 1 + Math.sin(time * 4.2) * 0.045 : 1;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(pulse, pulse * 0.94);
  ctx.shadowColor = isNext ? 'rgba(255,196,64,0.9)' : 'rgba(83,255,194,0.7)';
  ctx.shadowBlur = isNext ? 26 : 12;
  ctx.lineWidth = Math.max(2, 4.6 * p.scale);
  ctx.strokeStyle = ring.passed ? 'rgba(120,255,170,0.85)'
    : ring.missed ? 'rgba(255,110,100,0.5)'
    : isNext ? '#ffc440' : 'rgba(83,255,194,0.75)';
  ctx.beginPath(); ctx.arc(0, 0, radius, 0, 7); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.lineWidth = Math.max(1, 1.6 * p.scale);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(0, 0, radius * 0.88, 0, 7); ctx.stroke();
  // Four rescue lamps around the ring, blinking in sequence.
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + time * (isNext ? 1.6 : 0.4);
    ctx.fillStyle = Math.sin(time * 6 + i * 1.57) > 0 ? '#fff3cf' : 'rgba(255,220,150,0.35)';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * radius, Math.sin(a) * radius, Math.max(1.6, 3.6 * p.scale), 0, 7);
    ctx.fill();
  }
  ctx.restore();
  if (isNext && p.forward > 120) {
    ctx.font = '700 15px "Avenir Next", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd97a';
    ctx.fillText(`RESCUE RING · ${Math.round(p.forward)} m`, p.x, p.y - radius - 12);
  }
}

function drawSupplyBeacon(ctx, cam, beacon, time) {
  const bob = Math.sin(time * 2.2 + beacon.z * 0.01) * 3;
  const p = projectPoint(cam, beacon.x, beacon.y + bob, beacon.z);
  if (!p || p.forward > 2400) return;
  const r = Math.max(2.5, 7 * p.scale);
  const glow = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, r * 3.4);
  glow.addColorStop(0, 'rgba(255,214,120,0.85)'); glow.addColorStop(1, 'rgba(255,214,120,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.4, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffb35c';
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff7e6';
  ctx.fillRect(p.x - r * 0.18, p.y - r * 0.62, r * 0.36, r * 1.24);
  ctx.fillRect(p.x - r * 0.62, p.y - r * 0.18, r * 1.24, r * 0.36);
}

function drawStormDrone(ctx, cam, drone, time) {
  const p = projectPoint(cam, drone.x, drone.y, drone.z);
  if (!p || p.forward > 2600) return;
  const s = Math.max(0.16, p.scale);
  const w = 30 * s, h = 11 * s;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.sin(time * 1.8 + drone.phase) * 0.16);
  // Rotor discs, blurred by speed.
  ctx.fillStyle = 'rgba(190,220,245,0.35)';
  for (const rx of [-w * 0.85, -w * 0.3, w * 0.3, w * 0.85]) {
    ctx.beginPath(); ctx.ellipse(rx, -h * 0.85, w * 0.3, h * 0.24, 0, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = '#1b2735'; ctx.lineWidth = Math.max(1.4, 3 * s);
  ctx.beginPath();
  ctx.moveTo(-w * 0.85, -h * 0.7); ctx.lineTo(0, 0); ctx.lineTo(w * 0.85, -h * 0.7);
  ctx.moveTo(-w * 0.3, -h * 0.7); ctx.lineTo(0, h * 0.3); ctx.lineTo(w * 0.3, -h * 0.7);
  ctx.stroke();
  const body = ctx.createLinearGradient(0, -h, 0, h);
  body.addColorStop(0, '#3d4c5e'); body.addColorStop(1, '#141e2a');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(0, 0, w * 0.52, h * 0.72, 0, 0, 7); ctx.fill();
  // Angry sensor eye and blinking red strobes.
  ctx.fillStyle = '#ff3b30';
  ctx.beginPath(); ctx.arc(0, h * 0.12, Math.max(1.6, 4.4 * s), 0, 7); ctx.fill();
  ctx.fillStyle = Math.sin(time * 7 + drone.phase) > 0 ? '#ff6b60' : 'rgba(255,80,70,0.25)';
  for (const rx of [-w * 0.85, w * 0.85]) {
    ctx.beginPath(); ctx.arc(rx, -h * 0.55, Math.max(1.4, 3.4 * s), 0, 7); ctx.fill();
  }
  ctx.restore();
}

function drawIceTower(ctx, cam, tower) {
  const base = projectPoint(cam, tower.x, 0, tower.z);
  const tip = projectPoint(cam, tower.x + 6, tower.height, tower.z);
  if (!base || !tip || base.forward > 2800) return;
  const halfBase = Math.max(3, 26 * base.scale);
  polygon(ctx, [
    { x: base.x - halfBase, y: base.y }, tip, { x: base.x + halfBase * 0.35, y: base.y },
  ], '#7fb6d9');
  polygon(ctx, [
    tip, { x: base.x + halfBase, y: base.y }, { x: base.x + halfBase * 0.35, y: base.y },
  ], '#a8d4ee');
  polygon(ctx, [
    { x: base.x - halfBase * 0.45, y: base.y - (base.y - tip.y) * 0.45 },
    tip,
    { x: base.x + halfBase * 0.2, y: base.y - (base.y - tip.y) * 0.45 },
  ], 'rgba(240,250,255,0.9)');
}

export function drawShepherdAircraft(ctx, state, time) {
  const cx = VIEW_W / 2;
  const bob = state.airborne ? Math.sin(time * 1.7) * 3.2 : 0;
  const cy = VIEW_H * 0.665 - state.pitch * 2.1 + bob;
  // Ground shadow while low: the support layer that sells height.
  if (state.y < 90) {
    const shadowScale = 1 - state.y / 130;
    ctx.fillStyle = `rgba(6,24,44,${0.34 * shadowScale})`;
    ctx.beginPath();
    ctx.ellipse(cx + state.roll * 1.4, VIEW_H * 0.9, 190 * shadowScale + 40, 20 * shadowScale + 5, 0, 0, 7);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(state.roll * Math.PI / 180);
  const flex = Math.max(-7, Math.min(7, state.rollRate * 0.05));

  // Exhaust puffs trailing with follow-through lag.
  ctx.fillStyle = 'rgba(215,235,250,0.28)';
  for (let i = 0; i < 5; i++) {
    const puffAge = (time * 2.4 + i / 5) % 1;
    ctx.beginPath();
    ctx.arc(-14 - puffAge * 26, 34 + puffAge * 46, 5 + puffAge * 15, 0, 7);
    ctx.fill();
  }

  // Main wing: broad rescue wing with red tips and lit leading edge.
  const wing = ctx.createLinearGradient(0, -16, 0, 26);
  wing.addColorStop(0, '#f2f7fc'); wing.addColorStop(0.55, '#c8d9ea'); wing.addColorStop(1, '#8fb0cc');
  ctx.fillStyle = wing;
  ctx.beginPath();
  ctx.moveTo(-238, 6 + flex); ctx.quadraticCurveTo(-120, -14, -34, -8);
  ctx.lineTo(34, -8); ctx.quadraticCurveTo(120, -14, 238, 6 - flex);
  ctx.quadraticCurveTo(244, 20 - flex, 228, 24 - flex);
  ctx.quadraticCurveTo(110, 16, 36, 18); ctx.lineTo(-36, 18);
  ctx.quadraticCurveTo(-110, 16, -228, 24 + flex);
  ctx.quadraticCurveTo(-244, 20 + flex, -238, 6 + flex);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d63a2e';
  ctx.beginPath();
  ctx.moveTo(-238, 6 + flex); ctx.lineTo(-196, 2 + flex * 0.8); ctx.lineTo(-194, 22 + flex * 0.8);
  ctx.lineTo(-228, 24 + flex); ctx.quadraticCurveTo(-244, 20 + flex, -238, 6 + flex);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(238, 6 - flex); ctx.lineTo(196, 2 - flex * 0.8); ctx.lineTo(194, 22 - flex * 0.8);
  ctx.lineTo(228, 24 - flex); ctx.quadraticCurveTo(244, 20 - flex, 238, 6 - flex);
  ctx.closePath(); ctx.fill();
  // Rescue crosses on the wings.
  for (const sx of [-138, 138]) {
    ctx.fillStyle = '#d63a2e';
    ctx.fillRect(sx - 4, -2, 8, 22);
    ctx.fillRect(sx - 11, 5, 22, 8);
  }
  // Navigation lights and white strobe.
  ctx.fillStyle = '#ff3b30'; ctx.beginPath(); ctx.arc(-240, 14 + flex, 5.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#2ee66b'; ctx.beginPath(); ctx.arc(240, 14 - flex, 5.5, 0, 7); ctx.fill();
  if (Math.sin(time * 5.2) > 0.86) {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.arc(0, 96, 6, 0, 7); ctx.fill();
  }

  // Fuselage tapering to the tail, rescue-red cheatline.
  const fuselage = ctx.createLinearGradient(-46, 0, 46, 0);
  fuselage.addColorStop(0, '#9db8d2'); fuselage.addColorStop(0.32, '#eef5fc');
  fuselage.addColorStop(0.62, '#d7e6f3'); fuselage.addColorStop(1, '#87a7c4');
  ctx.fillStyle = fuselage;
  ctx.beginPath();
  ctx.moveTo(-40, -34);
  ctx.quadraticCurveTo(-48, 26, -26, 74);
  ctx.quadraticCurveTo(-14, 102, 0, 104);
  ctx.quadraticCurveTo(14, 102, 26, 74);
  ctx.quadraticCurveTo(48, 26, 40, -34);
  ctx.quadraticCurveTo(22, -58, 0, -58);
  ctx.quadraticCurveTo(-22, -58, -40, -34);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d63a2e';
  ctx.beginPath();
  ctx.moveTo(-43, 30); ctx.quadraticCurveTo(0, 44, 43, 30);
  ctx.lineTo(38, 48); ctx.quadraticCurveTo(0, 62, -38, 48);
  ctx.closePath(); ctx.fill();

  // Lit canopy with the pilot silhouette and glowing instrument panel.
  const canopy = ctx.createLinearGradient(0, -58, 0, 6);
  canopy.addColorStop(0, '#bfe9ff'); canopy.addColorStop(0.5, '#3f7fb8'); canopy.addColorStop(1, '#173d63');
  ctx.fillStyle = canopy;
  ctx.beginPath();
  ctx.moveTo(-27, -18);
  ctx.quadraticCurveTo(-26, -54, 0, -56);
  ctx.quadraticCurveTo(26, -54, 27, -18);
  ctx.quadraticCurveTo(14, -2, 0, -2);
  ctx.quadraticCurveTo(-14, -2, -27, -18);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(10,26,44,0.85)';
  ctx.beginPath(); ctx.arc(0, -30, 10.5, 0, 7); ctx.fill();
  ctx.fillRect(-13, -22, 26, 15);
  ctx.fillStyle = '#ffb35c';
  ctx.fillRect(-16, -9, 7, 4.5); ctx.fillRect(9, -9, 7, 4.5);
  ctx.fillStyle = '#53ffc2'; ctx.fillRect(-3.5, -10, 7, 5);

  // Propeller blur disc and spinner ahead of the nose.
  const propAlpha = 0.1 + state.throttle * 0.22;
  ctx.fillStyle = `rgba(210,232,250,${propAlpha})`;
  ctx.beginPath(); ctx.ellipse(0, -64, 74, 13, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = `rgba(230,245,255,${propAlpha + 0.14})`;
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(0, -64, 74, 13, 0, 0, 7); ctx.stroke();
  const bladeAngle = time * (6 + state.throttle * 46);
  ctx.strokeStyle = 'rgba(24,38,54,0.75)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(Math.cos(bladeAngle) * -68, -64 + Math.sin(bladeAngle) * -11);
  ctx.lineTo(Math.cos(bladeAngle) * 68, -64 + Math.sin(bladeAngle) * 11);
  ctx.stroke();
  ctx.fillStyle = '#d63a2e';
  ctx.beginPath(); ctx.ellipse(0, -62, 11, 9, 0, 0, 7); ctx.fill();

  // Tailplane, fin with aurora stripe, and snow skis.
  ctx.fillStyle = '#d7e6f3';
  ctx.beginPath();
  ctx.moveTo(-86, 88); ctx.quadraticCurveTo(0, 76, 86, 88);
  ctx.quadraticCurveTo(88, 100, 72, 101); ctx.quadraticCurveTo(0, 94, -72, 101);
  ctx.quadraticCurveTo(-88, 100, -86, 88);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d63a2e';
  ctx.fillRect(-86, 86, 22, 14); ctx.fillRect(64, 86, 22, 14);
  ctx.fillStyle = '#eef5fc';
  ctx.beginPath();
  ctx.moveTo(-7, 104); ctx.lineTo(-4, 58); ctx.quadraticCurveTo(0, 46, 7, 56);
  ctx.lineTo(9, 104); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#53ffc2';
  ctx.beginPath();
  ctx.moveTo(-5, 82); ctx.quadraticCurveTo(1, 66, 7, 74); ctx.lineTo(8, 88);
  ctx.quadraticCurveTo(1, 80, -4, 92); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#33465c'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  for (const sx of [-34, 34]) {
    ctx.beginPath(); ctx.moveTo(sx, 58); ctx.lineTo(sx * 1.25, 96); ctx.stroke();
    ctx.strokeStyle = '#c33d31'; ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(sx * 1.25 - 30, 100); ctx.quadraticCurveTo(sx * 1.25 + 34, 104, sx * 1.25 + 44, 90);
    ctx.stroke();
    ctx.strokeStyle = '#33465c'; ctx.lineWidth = 5;
  }
  ctx.restore();
}

export function drawSnowfallAndFog(ctx, state, time, particles) {
  const def = state.world.def;
  if (def.snow > 0) {
    ctx.fillStyle = 'rgba(240,250,255,0.85)';
    const count = Math.floor(particles.length * def.snow);
    for (let i = 0; i < count; i++) {
      const p = particles[i];
      p.y += p.speed * (0.6 + state.speedKt / 130);
      p.x += Math.sin(time * 2 + p.phase) * 0.7 + def.wind * 0.06;
      if (p.y > VIEW_H + 6) { p.y = -6; p.x = Math.random() * VIEW_W; }
      if (p.x > VIEW_W + 6) p.x = -6;
      if (p.x < -6) p.x = VIEW_W + 6;
      ctx.globalAlpha = p.alpha;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  if (def.fog > 0) {
    const fog = ctx.createLinearGradient(0, VIEW_H * 0.3, 0, VIEW_H);
    fog.addColorStop(0, `rgba(196,222,242,${def.fog * 0.55})`);
    fog.addColorStop(1, `rgba(196,222,242,${def.fog * 0.16})`);
    ctx.fillStyle = fog;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  const vignette = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
  vignette.addColorStop(0, 'rgba(2,10,24,0)');
  vignette.addColorStop(1, 'rgba(2,10,24,0.42)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

export function makeSnowParticles() {
  return Array.from({ length: 260 }, () => ({
    x: Math.random() * VIEW_W, y: Math.random() * VIEW_H,
    r: 0.9 + Math.random() * 2.3, speed: 0.7 + Math.random() * 2.1,
    phase: Math.random() * 7, alpha: 0.35 + Math.random() * 0.6,
  }));
}
