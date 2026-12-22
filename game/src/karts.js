// karts.js — the eight racers, their arcade physics (grip, drift, boost,
// off-road drag), and the rival drivers who follow the racing line, fight
// for item boxes and occasionally take the pier shortcut.

import { pointAt, nearestOnTrack, distToPier, PIER, PIER_CRATES, ROAD_HALF, TRACK_LENGTH, LAPS } from './track.js';
import { rollItem, useItem, hitKart } from './items.js';

export const RACERS = [
  { name: 'Momo',   color: '#ff5d5d', helmet: '#fff3f3', skill: 0.965 },
  { name: 'Pip',    color: '#ffb020', helmet: '#3a2a12', skill: 0.945 },
  { name: 'Sable',  color: '#8b5cf6', helmet: '#f3efff', skill: 0.975 },
  { name: 'Juno',   color: '#22b8a6', helmet: '#083b36', skill: 0.935 },
  { name: 'YOU',    color: '#2f9df4', helmet: '#ffffff', skill: 1.0, isPlayer: true },
  { name: 'Bram',   color: '#7ac74f', helmet: '#1d3312', skill: 0.955 },
  { name: 'Odette', color: '#ff7ac8', helmet: '#4a1030', skill: 0.985 },
  { name: 'Kip',    color: '#f4f1e6', helmet: '#c0392b', skill: 0.925 },
];

const BASE_TOP = 438;          // px/s on tarmac
const BOOST_TOP = 648;

export function makeKarts() {
  return RACERS.map((r, i) => {
    // Two-column grid behind the start line; the player starts fifth.
    const row = Math.floor(i / 2), col = i % 2;
    const s = -56 - row * 74;
    const p = pointAt(s, col === 0 ? -46 : 46);
    return {
      ...r, index: i,
      x: p.x, y: p.y, angle: p.angle, vx: 0, vy: 0,
      progress: s, lastS: ((s % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH,
      lap: 1, position: i + 1, finished: false, finishTime: null,
      item: null, itemTimer: 0, boostTimer: 0, sugarTimer: 0, shield: false,
      spinTimer: 0, drift: 0, driftDir: 0, offroad: false, wheelie: 0,
      laneBias: (Math.random() - 0.5) * 90, lanePhase: Math.random() * 6.28,
      aiItemDelay: 0, shortcutMood: Math.random(),
    };
  });
}

function wrapDelta(d) {
  const L = TRACK_LENGTH;
  return ((d + L * 1.5) % L) - L / 2;
}

// One physics step. `input` is {throttle, brake, steer, drift} in -1..1.
export function stepKart(kart, input, dt, world) {
  const near = nearestOnTrack(kart.x, kart.y);
  kart.progress += wrapDelta(near.s - kart.lastS);
  kart.lastS = near.s;
  kart.lap = Math.max(1, Math.min(LAPS, Math.floor(kart.progress / TRACK_LENGTH) + 1));
  kart.offroad = near.dist > ROAD_HALF - 6 && distToPier(kart.x, kart.y) > PIER.half;

  const fwdX = Math.cos(kart.angle), fwdY = Math.sin(kart.angle);
  let fwdSpeed = kart.vx * fwdX + kart.vy * fwdY;
  let latSpeed = kart.vx * -fwdY + kart.vy * fwdX;

  if (kart.spinTimer > 0) {
    kart.spinTimer -= dt;
    kart.angle += dt * 11;
    fwdSpeed *= Math.pow(0.12, dt);
    latSpeed *= Math.pow(0.12, dt);
  } else {
    const boosting = kart.boostTimer > 0;
    kart.boostTimer = Math.max(0, kart.boostTimer - dt);
    kart.sugarTimer = Math.max(0, kart.sugarTimer - dt);
    let top = boosting ? BOOST_TOP : BASE_TOP * (kart.isPlayer ? 1 : kart.skill * world.rubberBand(kart));
    if (kart.offroad && !boosting) top = Math.min(top, 205);

    if (input.throttle > 0) fwdSpeed += (boosting ? 560 : 385) * input.throttle * dt;
    if (input.brake > 0) fwdSpeed -= (fwdSpeed > 30 ? 620 : 260) * input.brake * dt;
    fwdSpeed -= fwdSpeed * (kart.offroad ? 0.85 : 0.32) * dt;
    fwdSpeed = Math.max(-150, Math.min(top, fwdSpeed));

    // Steering bites harder at speed; drifting trades grip for rotation and
    // charges a boost that pays out on release (blue, then gold sparks).
    const speedFactor = Math.min(1, Math.abs(fwdSpeed) / 240);
    const wantDrift = input.drift && Math.abs(input.steer) > 0.25 && fwdSpeed > 235;
    if (wantDrift) {
      if (kart.drift === 0) kart.driftDir = Math.sign(input.steer);
      kart.drift = Math.min(2.4, kart.drift + dt);
      kart.angle += kart.driftDir * 2.55 * speedFactor * dt;
      if (Math.random() < 0.75) {
        world.spawnParticle(kart.x - fwdX * 22, kart.y - fwdY * 22,
          kart.drift > 1.5 ? '#ffd24a' : kart.drift > 0.7 ? '#54c8ff' : '#cfd8dc', 90, 0.4);
      }
    } else {
      if (kart.drift > 0.7) {
        kart.boostTimer = Math.max(kart.boostTimer, kart.drift > 1.5 ? 1.15 : 0.65);
        world.sound.driftBoost(kart.isPlayer);
        if (kart.isPlayer) world.announce(kart.drift > 1.5 ? 'Gold drift boost!' : 'Drift boost!');
      }
      kart.drift = 0;
      kart.angle += input.steer * 2.35 * speedFactor * Math.sign(fwdSpeed || 1) * dt;
    }
    const grip = wantDrift ? 2.1 : 9.5;
    latSpeed *= Math.exp(-grip * dt);
  }

  const nfx = Math.cos(kart.angle), nfy = Math.sin(kart.angle);
  kart.vx = nfx * fwdSpeed - nfy * latSpeed;
  kart.vy = nfy * fwdSpeed + nfx * latSpeed;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.speed = fwdSpeed;

  // Pier crates are solid: bounce off with a thud.
  for (const crate of PIER_CRATES) {
    const dx = kart.x - crate.x, dy = kart.y - crate.y;
    const d = Math.hypot(dx, dy);
    if (d > 0 && d < crate.r + 20) {
      kart.x = crate.x + (dx / d) * (crate.r + 20);
      kart.y = crate.y + (dy / d) * (crate.r + 20);
      kart.vx *= 0.35; kart.vy *= 0.35;
      if (kart.isPlayer) world.sound.thud();
    }
  }
  kart.x = Math.max(50, Math.min(2350, kart.x));
  kart.y = Math.max(50, Math.min(1550, kart.y));
}

// Kart-to-kart contact: a shove, and sugar-rush karts spin whoever they touch.
export function collideKarts(world) {
  const ks = world.karts;
  for (let i = 0; i < ks.length; i++) {
    for (let j = i + 1; j < ks.length; j++) {
      const a = ks[i], b = ks[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d === 0 || d > 46) continue;
      const push = (46 - d) / 2, ux = dx / d, uy = dy / d;
      a.x -= ux * push; a.y -= uy * push;
      b.x += ux * push; b.y += uy * push;
      const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
      if (rel < 0) {
        a.vx += ux * rel * 0.55; a.vy += uy * rel * 0.55;
        b.vx -= ux * rel * 0.55; b.vy -= uy * rel * 0.55;
        if (a.isPlayer || b.isPlayer) world.sound.bump();
      }
      if (a.sugarTimer > 0 && b.spinTimer <= 0) hitKart(b, world, a);
      if (b.sugarTimer > 0 && a.spinTimer <= 0) hitKart(a, world, b);
    }
  }
}

// Rival brain: chase a point up the racing line, brake for curvature,
// wander between lanes, grab boxes, spend items, sometimes brave the pier.
export function aiInput(kart, world, dt) {
  const t = world.raceTime;
  const lane = kart.laneBias + Math.sin(t * 0.35 + kart.lanePhase) * 34;
  let target;
  const near = nearestOnTrack(kart.x, kart.y);
  const pierStart = TRACK_LENGTH * 0.155, pierEnd = TRACK_LENGTH * 0.295;
  const onPierRun = kart.shortcutMood > 0.72 && near.s > pierStart - 260 && near.s < pierEnd;
  if (onPierRun) {
    const f = Math.max(0, Math.min(1, (near.s - pierStart) / (pierEnd - pierStart)));
    target = {
      x: PIER.ax + (PIER.bx - PIER.ax) * Math.min(1, f + 0.22),
      y: PIER.ay + (PIER.by - PIER.ay) * Math.min(1, f + 0.22),
    };
  } else {
    target = pointAt(near.s + 190 + Math.abs(kart.speed || 0) * 0.42, lane);
  }
  // Steer around pier crates instead of nosing into them forever.
  for (const crate of PIER_CRATES) {
    const dx = kart.x - crate.x, dy = kart.y - crate.y;
    const d = Math.hypot(dx, dy);
    if (d < 120) { target = { x: target.x + (dx / (d || 1)) * 90, y: target.y + (dy / (d || 1)) * 90 }; }
  }
  // Recovery: a kart that has crawled to a halt aims back at the centreline
  // and gets a shove, so no rival ever parks on a kerb for the whole race.
  kart.stuckTimer = Math.abs(kart.speed || 0) < 45 && world.raceTime > 4
    ? (kart.stuckTimer || 0) + dt : 0;
  if (kart.stuckTimer > 1.1) {
    target = pointAt(near.s + 170, 0);
    kart.boostTimer = Math.max(kart.boostTimer, 0.7);
    kart.stuckTimer = 0;
  }
  const want = Math.atan2(target.y - kart.y, target.x - kart.x);
  let diff = want - kart.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;

  // Look further ahead: sharp curvature means lift off and drift the bend.
  const ahead1 = pointAt(near.s + 150, 0), ahead2 = pointAt(near.s + 330, 0);
  let curve = Math.abs(ahead2.angle - ahead1.angle);
  if (curve > Math.PI) curve = Math.PI * 2 - curve;
  const brave = 0.75 + kart.skill * 0.35;
  const throttle = curve > 0.85 * brave && (kart.speed || 0) > 330 ? 0.25 : 1;
  const drift = curve > 0.62 && Math.abs(diff) > 0.34 && (kart.speed || 0) > 300;

  if (kart.item && kart.spinTimer <= 0) {
    kart.aiItemDelay -= dt;
    if (kart.aiItemDelay <= 0) {
      const useful = kart.item !== 'bubble' || world.karts.some((k) =>
        k !== kart && k.progress > kart.progress && k.progress - kart.progress < 420);
      if (useful) useItem(kart, world);
      kart.aiItemDelay = 0.8 + Math.random() * 1.6;
    }
  }
  return { throttle, brake: 0, steer: Math.max(-1, Math.min(1, diff * 2.4)), drift };
}

// Pickups: driving through a glowing crate rolls an item (if hands are free).
export function collectItems(world, dt) {
  for (const box of world.itemBoxes) {
    box.spin += dt * 2.4;
    if (!box.active) {
      box.respawn -= dt;
      if (box.respawn <= 0) box.active = true;
      continue;
    }
    for (const kart of world.karts) {
      if (kart.item || kart.finished) continue;
      if (Math.hypot(kart.x - box.x, kart.y - box.y) < 40) {
        box.active = false;
        box.respawn = 6;
        kart.item = rollItem(kart.position, world.karts.length);
        kart.aiItemDelay = 1 + Math.random() * 2.2;
        world.burst(box.x, box.y, '#ffd97a', 14, 150);
        if (kart.isPlayer) {
          world.sound.pickup();
          world.announce(`Got ${kart.item === 'sugar' ? 'STAR SUGAR' : kart.item.toUpperCase()}! Press SPACE`);
        }
        break;
      }
    }
  }
  // Boost pads kick anyone who crosses them.
  for (const pad of world.boostPads) {
    for (const kart of world.karts) {
      if (Math.hypot(kart.x - pad.x, kart.y - pad.y) < 52 && kart.boostTimer < 0.55) {
        kart.boostTimer = 0.85;
        world.burst(pad.x, pad.y, '#54c8ff', 10, 130);
        if (kart.isPlayer) world.sound.boost();
      }
    }
  }
}

// Live standings: finished karts by time, the rest by race progress.
export function rankKarts(world) {
  const sorted = [...world.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  sorted.forEach((kart, i) => { kart.position = i + 1; });
  return sorted;
}
