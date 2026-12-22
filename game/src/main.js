// main.js — game state and loop: title, countdown on the grid, the 3-lap
// race, finish and results; keyboard/mouse input; camera; photo scenes used
// for the entry screenshots (?shot=grid|race|drift|finish).

import { makeItemBoxes, BOOST_PADS, TRACK_LENGTH, LAPS, pointAt } from './track.js';
import { makeKarts, stepKart, aiInput, collideKarts, collectItems, rankKarts } from './karts.js';
import { useItem, stepProjectiles } from './items.js';
import { SoundBank } from './audio.js';
import { VIEW, drawWorld, drawHud, drawTitle, drawCountdown, drawResults, ordinal } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sound = new SoundBank();
const keys = new Set();
let mouseDown = false;

const world = {
  karts: [], player: null, standings: [], itemBoxes: [], boostPads: BOOST_PADS,
  projectiles: [], particles: [], raceTime: 0, message: '', messageTimer: 0,
  bestLap: null, sound,
  announce(msg) { this.message = msg; this.messageTimer = 2.6; },
  spawnParticle(x, y, color, speed, life) {
    const a = Math.random() * 6.28;
    this.particles.push({ x, y, vx: Math.cos(a) * speed * Math.random(), vy: Math.sin(a) * speed * Math.random(),
                          color, r: 3 + Math.random() * 4, life, maxLife: life });
  },
  burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) this.spawnParticle(x, y, color, speed, 0.45 + Math.random() * 0.4);
  },
  // Gentle rubber-banding keeps the pack honest without deciding the race.
  rubberBand(kart) {
    if (!this.player) return 1;
    const gap = kart.progress - this.player.progress;
    if (gap < -700) return 1.055;
    if (gap > 700) return 0.955;
    return 1;
  },
};

let screen = 'title';            // title | countdown | race | results
let countdown = 3;
let countdownTimer = 0;
let lastLapSeen = 1;
let lapStartTime = 0;
let confettiTimer = 0;
const cam = { x: 700, y: 1100 };

function resetRace() {
  world.karts = makeKarts();
  world.player = world.karts.find((k) => k.isPlayer);
  world.itemBoxes = makeItemBoxes();
  world.projectiles = [];
  world.particles = [];
  world.raceTime = 0;
  world.bestLap = null;
  world.message = '';
  world.messageTimer = 0;
  world.standings = rankKarts(world);
  lastLapSeen = 1;
  lapStartTime = 0;
  cam.x = world.player.x;
  cam.y = world.player.y - 60;
}

function startCountdown() {
  resetRace();
  screen = 'countdown';
  countdown = 3;
  countdownTimer = 0;
  sound.ensure();
  sound.countdown(false);
}

function playerInput() {
  const steer = (keys.has('arrowleft') || keys.has('a') ? -1 : 0) +
                (keys.has('arrowright') || keys.has('d') ? 1 : 0);
  return {
    throttle: (keys.has('arrowup') || keys.has('w') || mouseDown) ? 1 : 0,
    brake: (keys.has('arrowdown') || keys.has('s')) ? 1 : 0,
    steer,
    drift: keys.has('shift'),
  };
}

function stepRace(dt) {
  world.raceTime += dt;
  for (const kart of world.karts) {
    if (kart.finished && !kart.isPlayer) {
      // Finished rivals cruise a victory lap at half pace.
      stepKart(kart, { throttle: 0.45, brake: 0, steer: aiInput(kart, world, dt).steer, drift: false }, dt, world);
      continue;
    }
    const input = kart.isPlayer ? playerInput() : aiInput(kart, world, dt);
    stepKart(kart, input, dt, world);
  }
  collideKarts(world);
  collectItems(world, dt);
  stepProjectiles(world, dt);
  world.standings = rankKarts(world);

  for (const kart of world.karts) {
    if (!kart.finished && kart.progress >= LAPS * TRACK_LENGTH) {
      kart.finished = true;
      kart.finishTime = world.raceTime;
      if (kart.isPlayer) {
        screen = 'results';
        confettiTimer = 3;
        sound.fanfare();
        sound.stopMusic();
        world.announce('');
      } else {
        world.announce(`${kart.name} finishes ${ordinal(kart.position)}!`);
      }
    }
  }

  const player = world.player;
  if (player.lap !== lastLapSeen && !player.finished) {
    const lapTime = world.raceTime - lapStartTime;
    lapStartTime = world.raceTime;
    if (lastLapSeen >= 1 && lapTime > 5) {
      world.bestLap = world.bestLap == null ? lapTime : Math.min(world.bestLap, lapTime);
    }
    lastLapSeen = player.lap;
    sound.lap(player.lap === LAPS);
    world.announce(player.lap === LAPS ? 'FINAL LAP — bring it home!' : `Lap ${player.lap} of ${LAPS}`);
  }
}

function stepParticles(dt) {
  for (const p of world.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.92; p.vy *= 0.92;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
}

let lastTs = performance.now();
let frozen = false;
function frame(ts) {
  if (frozen) {
    // Photo scene: render the staged state without advancing it.
    const time = 12.5;
    drawWorld(ctx, world, cam, time);
    if (screen === 'title') drawTitle(ctx, world, time);
    else {
      drawHud(ctx, world);
      if (screen === 'countdown') drawCountdown(ctx, Math.max(0, countdown));
      if (screen === 'results') drawResults(ctx, world);
    }
    requestAnimationFrame(frame);
    return;
  }
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  const time = ts / 1000;

  if (screen === 'countdown') {
    countdownTimer += dt;
    if (countdownTimer >= 1) {
      countdownTimer = 0;
      countdown -= 1;
      if (countdown >= 0) sound.countdown(countdown === 0);
      if (countdown < 0) {
        screen = 'race';
        sound.startMusic();
        world.announce('GO! Grab a ? crate on the straight!');
      }
    }
    // Racers rev on the grid, karts trembling with held throttle.
    for (const kart of world.karts) kart.wheelie = Math.sin(time * 30 + kart.index * 2) * 1.5;
  } else if (screen === 'race' || screen === 'results') {
    stepRace(dt);
    if (screen === 'results' && confettiTimer > 0) {
      confettiTimer -= dt;
      const colors = ['#ffd24a', '#ff7ac8', '#54c8ff', '#9be15d', '#ffb347'];
      for (let i = 0; i < 4; i++) {
        world.spawnParticle(world.player.x + (Math.random() - 0.5) * 500,
                            world.player.y - 220 + Math.random() * 80,
                            colors[(Math.random() * colors.length) | 0], 60, 1.4);
      }
    }
  } else {
    // Title: slow harbour pan over the grid.
    cam.x = 760 + Math.sin(time * 0.11) * 260;
    cam.y = 1060 + Math.cos(time * 0.09) * 130;
  }

  if (screen !== 'title') {
    const lead = 120;
    const tx = world.player.x + Math.cos(world.player.angle) * lead;
    const ty = world.player.y + Math.sin(world.player.angle) * lead;
    cam.x += (tx - cam.x) * Math.min(1, dt * 4.2);
    cam.y += (ty - cam.y) * Math.min(1, dt * 4.2);
  }
  stepParticles(dt);
  if (world.messageTimer > 0) world.messageTimer -= dt;
  sound.setEngine(Math.min(1, Math.abs(world.player?.speed || 0) / 640), screen === 'race');

  drawWorld(ctx, world, cam, time);
  if (screen === 'title') drawTitle(ctx, world, time);
  else {
    drawHud(ctx, world);
    if (screen === 'countdown') drawCountdown(ctx, Math.max(0, countdown));
    if (screen === 'results') drawResults(ctx, world);
  }
  requestAnimationFrame(frame);
}

// ---- input ---------------------------------------------------------------
window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
  keys.add(key === ' ' ? 'space' : key);
  sound.ensure();
  if (key === 'enter') {
    if (screen === 'title' || screen === 'results') startCountdown();
  }
  if ((key === ' ' || key === 'e') && screen === 'race') useItem(world.player, world);
  if (key === 'm') world.announce(sound.toggleMute() ? 'Sound off' : 'Sound on');
  if (key === 'r' && (screen === 'race' || screen === 'results')) startCountdown();
});
window.addEventListener('keyup', (e) => {
  const key = e.key.toLowerCase();
  keys.delete(key === ' ' ? 'space' : key);
});
canvas.addEventListener('pointerdown', () => {
  sound.ensure();
  if (screen === 'title' || screen === 'results') startCountdown();
  else if (screen === 'race' && world.player.item) useItem(world.player, world);
  mouseDown = true;
});
window.addEventListener('pointerup', () => { mouseDown = false; });

// ---- photo scenes for the entry screenshots ------------------------------
// Each scene stages the real game state (grid, mid-race boost, drift corner,
// finish) and freezes it, so screenshots are honest renders of this code.
function place(kart, s, lateral, speed) {
  const p = pointAt(s, lateral);
  kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
  kart.vx = Math.cos(p.angle) * speed;
  kart.vy = Math.sin(p.angle) * speed;
  kart.speed = speed;
  kart.progress = s;
  kart.lastS = ((s % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
  kart.lap = Math.max(1, Math.min(LAPS, Math.floor(s / TRACK_LENGTH) + 1));
}

function setupShot(name) {
  resetRace();
  const ks = world.karts;
  if (name === 'grid') {
    screen = 'countdown';
    countdown = 3;
    cam.x = world.player.x + 190;
    cam.y = world.player.y - 40;
  } else if (name === 'race') {
    screen = 'race';
    const base = TRACK_LENGTH * 1.045;               // lap 2, first item row
    const spots = [[120, -40], [60, 44], [190, 30], [-30, -52], [0, 0], [-90, 48], [260, -24], [-170, -30]];
    ks.forEach((kart, i) => place(kart, base + spots[i][0], spots[i][1], 430));
    world.player.boostTimer = 1.2;
    world.player.item = 'bubble';
    world.raceTime = 19.2;
    world.announce('Turbo lantern lit — bubble loaded!');
    world.projectiles.push({ x: world.player.x + 190, y: world.player.y - 60, vx: 500, vy: -60,
                             owner: world.player, life: 2, wobble: 2 });
    cam.x = world.player.x + 130;
    cam.y = world.player.y - 30;
  } else if (name === 'drift') {
    screen = 'race';
    const base = TRACK_LENGTH * 2.335;               // final lap, east hairpin
    const spots = [[150, -30], [40, 52], [300, 10], [-70, -48], [0, -8], [-160, 40], [430, -20], [-260, -20]];
    ks.forEach((kart, i) => place(kart, base + spots[i][0], spots[i][1], 400));
    world.player.drift = 1.9;
    world.player.angle += 0.5;
    world.player.shield = true;
    world.player.item = 'turbo';
    world.raceTime = 41.7;
    world.announce('Gold drift charged — release SHIFT!');
    for (let i = 0; i < 26; i++) {
      world.spawnParticle(world.player.x - 30 - i * 7, world.player.y + 16 + Math.sin(i) * 9,
                          i % 2 ? '#ffd24a' : '#54c8ff', 40, 0.8);
    }
    cam.x = world.player.x - 30;
    cam.y = world.player.y - 60;
  } else if (name === 'finish') {
    screen = 'results';
    const base = LAPS * TRACK_LENGTH;
    const spots = [[-260, -40], [-150, 44], [-420, 20], [-560, -50], [36, 0], [-700, 42], [-90, -26], [-860, -30]];
    ks.forEach((kart, i) => place(kart, base + spots[i][0], spots[i][1], 380));
    world.player.finished = true;
    world.player.finishTime = 58.4;
    world.bestLap = 18.6;
    ks[6].finished = true; ks[6].finishTime = 61.9;
    ks[1].finished = true; ks[1].finishTime = 64.3;
    world.raceTime = 66.0;
    confettiTimer = 2;
    for (let i = 0; i < 90; i++) {
      const colors = ['#ffd24a', '#ff7ac8', '#54c8ff', '#9be15d', '#ffb347'];
      world.spawnParticle(world.player.x + (Math.random() - 0.5) * 640,
                          world.player.y - 240 + Math.random() * 300,
                          colors[i % colors.length], 70, 1.6);
    }
    cam.x = world.player.x + 60;
    cam.y = world.player.y - 40;
  }
  world.standings = rankKarts(world);
  // Freeze the staged scene: screenshots must not drift between frames.
  screen = name === 'grid' ? 'countdown' : screen;
  frozen = true;
}

const shot = new URLSearchParams(location.search).get('shot');
resetRace();
if (shot) setupShot(shot);

// Hooks for headless playtesting (not used by the game itself).
window.__kart = {
  world, startCountdown,
  get screen() { return screen; },
  setScreen(s) { screen = s; },
  autopilot(seconds) {
    // Drive the player with the rival brain to prove the loop completes.
    let t = 0;
    const dt = 1 / 60;
    while (t < seconds && !world.player.finished) {
      const input = aiInput(world.player, world, dt);
      if (world.player.item && Math.random() < 0.01) useItem(world.player, world);
      stepKart(world.player, input, dt, world);
      for (const kart of world.karts) {
        if (!kart.isPlayer) stepKart(kart, aiInput(kart, world, dt), dt, world);
      }
      collideKarts(world);
      collectItems(world, dt);
      stepProjectiles(world, dt);
      world.raceTime += dt;
      world.standings = rankKarts(world);
      for (const kart of world.karts) {
        if (!kart.finished && kart.progress >= LAPS * TRACK_LENGTH) {
          kart.finished = true;
          kart.finishTime = world.raceTime;
        }
      }
      t += dt;
    }
    return {
      finished: world.player.finished,
      position: world.player.position,
      lap: world.player.lap,
      progress: Math.round(world.player.progress),
      trackLength: Math.round(TRACK_LENGTH),
      raceTime: Math.round(world.raceTime),
      standings: world.standings.map((k) => `${k.name}:${k.finished ? 'F' : Math.round(k.progress)}`),
    };
  },
};

requestAnimationFrame(frame);
