// items.js — the pickup economy: four harbour-flavoured items, odds that
// favour whoever is losing (comebacks are the point), and bubble shots.

export const ITEMS = {
  turbo:  { name: 'TURBO LANTERN', short: 'TURBO',  color: '#ffb347', blurb: 'a lit lantern kicks you forward' },
  bubble: { name: 'BUBBLE SHOT',   short: 'BUBBLE', color: '#7ad7ff', blurb: 'one soap bubble, one spin' },
  shield: { name: 'UMBRELLA',      short: 'SHIELD', color: '#9be15d', blurb: 'blocks one hit, rain or rival' },
  sugar:  { name: 'STAR SUGAR',    short: 'SUGAR',  color: '#ff7ac8', blurb: 'fast, glowing, untouchable' },
};

// Position-weighted draw: leaders mostly get a bubble or an umbrella,
// tail-enders get the sugar rush that hauls them back into the race.
export function rollItem(position, fieldSize) {
  const back = (position - 1) / Math.max(1, fieldSize - 1);   // 0 leader … 1 last
  const table = [
    ['bubble', 0.42 - 0.22 * back],
    ['shield', 0.30 - 0.12 * back],
    ['turbo',  0.24 + 0.18 * back],
    ['sugar',  0.04 + 0.16 * back],
  ];
  let roll = Math.random();
  for (const [id, weight] of table) {
    roll -= weight;
    if (roll <= 0) return id;
  }
  return 'turbo';
}

// Fire an item for a kart. `world` carries projectiles, particles and sound.
export function useItem(kart, world) {
  const id = kart.item;
  if (!id || kart.spinTimer > 0) return false;
  kart.item = null;
  if (id === 'turbo') {
    kart.boostTimer = Math.max(kart.boostTimer, 1.5);
    world.burst(kart.x, kart.y, '#ffb347', 16, 160);
    world.sound.boost();
  } else if (id === 'sugar') {
    kart.sugarTimer = 4.2;
    kart.boostTimer = Math.max(kart.boostTimer, 4.2);
    world.burst(kart.x, kart.y, '#ff7ac8', 26, 200);
    world.sound.sugar();
  } else if (id === 'shield') {
    kart.shield = true;
    world.sound.shield();
  } else if (id === 'bubble') {
    world.projectiles.push({
      x: kart.x + Math.cos(kart.angle) * 34,
      y: kart.y + Math.sin(kart.angle) * 34,
      vx: Math.cos(kart.angle) * 640 + kart.vx * 0.35,
      vy: Math.sin(kart.angle) * 640 + kart.vy * 0.35,
      owner: kart, life: 2.6, wobble: Math.random() * 6,
    });
    world.sound.bubbleShot();
  }
  return true;
}

// Advance bubble shots; a hit spins the victim exactly once (or pops a shield).
export function stepProjectiles(world, dt) {
  for (const p of world.projectiles) {
    p.life -= dt;
    p.wobble += dt * 9;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    for (const kart of world.karts) {
      if (kart === p.owner || kart.finished || p.life <= 0) continue;
      if (Math.hypot(kart.x - p.x, kart.y - p.y) < 34) {
        p.life = 0;
        hitKart(kart, world, p.owner);
      }
    }
  }
  world.projectiles = world.projectiles.filter((p) => p.life > 0);
}

export function hitKart(kart, world, attacker) {
  if (kart.sugarTimer > 0) return;                    // sugar shrugs it off
  if (kart.shield) {
    kart.shield = false;
    world.burst(kart.x, kart.y, '#9be15d', 18, 170);
    world.sound.shieldPop();
    world.announce(`${kart.name}'s umbrella pops!`);
    return;
  }
  kart.spinTimer = 1.25;
  kart.boostTimer = 0;
  world.burst(kart.x, kart.y, '#7ad7ff', 22, 190);
  world.sound.spin();
  if (attacker && attacker.isPlayer) world.announce(`Bubble hit on ${kart.name}!`);
  else if (kart.isPlayer) world.announce('Spun out! Shake it off!');
}
