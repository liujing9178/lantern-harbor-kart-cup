// render.js — all drawing: the dusk harbour, road with kerbs and lanterns,
// karts with drivers, item crates, bubbles, HUD (lap, position, item slot,
// minimap, standings) and the title / countdown / results screens.

import { SAMPLES, ROAD_HALF, TRACK_LENGTH, LAPS, SCENERY, PIER, PIER_CRATES, pointAt, WORLD } from './track.js';
import { ITEMS } from './items.js';

export const VIEW = { w: 1280, h: 720 };

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function text(ctx, str, x, y, size, color = '#fff', align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(6,24,36,.55)';
  ctx.fillText(str, x + 2, y + 3);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

const ordinal = (n) => n + (['th', 'st', 'nd', 'rd'][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || 'th');
export { ordinal };

export function drawWorld(ctx, world, cam, time) {
  ctx.save();
  ctx.translate(VIEW.w / 2 - cam.x, VIEW.h / 2 - cam.y);

  // Harbour water with slow wave strokes.
  ctx.fillStyle = '#16455e';
  ctx.fillRect(cam.x - VIEW.w / 2 - 40, cam.y - VIEW.h / 2 - 40, VIEW.w + 80, VIEW.h + 80);
  ctx.strokeStyle = 'rgba(140,210,235,.16)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 26; i++) {
    const wx = ((i * 373 + (time * 14) % 373) % (VIEW.w + 200)) + cam.x - VIEW.w / 2 - 100;
    const wy = cam.y - VIEW.h / 2 + ((i * 197) % VIEW.h);
    ctx.beginPath();
    ctx.arc(wx, wy, 22, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }

  // The island: sand rim, then grass.
  ctx.fillStyle = '#e6cf9a';
  rr(ctx, 70, 60, WORLD.w - 140, WORLD.h - 120, 190); ctx.fill();
  ctx.fillStyle = '#4d8f57';
  rr(ctx, 118, 106, WORLD.w - 236, WORLD.h - 212, 160); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.05)';
  for (let i = 0; i < 40; i++) {
    ctx.beginPath();
    ctx.ellipse(200 + (i * 521) % 2000, 180 + (i * 337) % 1240, 90, 34, i, 0, 6.29);
    ctx.fill();
  }

  drawPier(ctx);
  drawRoad(ctx);
  drawStartLine(ctx);
  for (const item of SCENERY) drawScenery(ctx, item, time);
  for (const pad of world.boostPads) drawBoostPad(ctx, pad, time);
  for (const box of world.itemBoxes) if (box.active) drawItemBox(ctx, box, time);
  for (const p of world.projectiles) drawBubble(ctx, p);
  for (const part of world.particles) {
    ctx.globalAlpha = Math.max(0, part.life / part.maxLife);
    ctx.fillStyle = part.color;
    ctx.beginPath(); ctx.arc(part.x, part.y, part.r, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const sorted = [...world.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, kart, time);
  ctx.restore();
}

function roadPath(ctx, offset) {
  ctx.beginPath();
  SAMPLES.forEach((sm, i) => {
    const x = sm.x + sm.nx * offset, y = sm.y + sm.ny * offset;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath();
}

function drawRoad(ctx) {
  // Kerbs first (wide red/white dashes), then asphalt, then centre dashes.
  ctx.lineJoin = 'round';
  roadPath(ctx, 0);
  ctx.strokeStyle = '#f3ead8';
  ctx.lineWidth = ROAD_HALF * 2 + 22;
  ctx.stroke();
  ctx.setLineDash([46, 46]);
  roadPath(ctx, 0);
  ctx.strokeStyle = '#d64541';
  ctx.lineWidth = ROAD_HALF * 2 + 22;
  ctx.stroke();
  ctx.setLineDash([]);
  roadPath(ctx, 0);
  ctx.strokeStyle = '#3d4756';
  ctx.lineWidth = ROAD_HALF * 2;
  ctx.stroke();
  roadPath(ctx, 0);
  ctx.strokeStyle = 'rgba(255,255,255,.06)';
  ctx.lineWidth = ROAD_HALF * 1.1;
  ctx.stroke();
  ctx.setLineDash([30, 42]);
  roadPath(ctx, 0);
  ctx.strokeStyle = 'rgba(255,240,200,.75)';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.setLineDash([]);
  // Grid slots painted behind the start line.
  for (let row = 0; row < 4; row++) {
    for (const lat of [-46, 46]) {
      const p = pointAt(-56 - row * 74, lat);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.strokeStyle = 'rgba(255,255,255,.65)';
      ctx.lineWidth = 4;
      ctx.strokeRect(-30, -24, 60, 48);
      ctx.restore();
    }
  }
}

function drawStartLine(ctx) {
  const p = pointAt(0, 0);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  const sq = 16;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 12; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#14181f' : '#f7f7f2';
      ctx.fillRect(-sq + r * sq, -ROAD_HALF + c * sq, sq, sq);
    }
  }
  // Gantry banner over the line.
  ctx.fillStyle = '#274b63';
  ctx.fillRect(-8, -ROAD_HALF - 58, 16, 58);
  ctx.fillRect(-8, ROAD_HALF, 16, 58);
  ctx.fillStyle = '#ffb347';
  rr(ctx, -27, -ROAD_HALF - 44, 54, 2 * ROAD_HALF + 88, 14); ctx.fill();
  ctx.fillStyle = '#17384d';
  rr(ctx, -21, -ROAD_HALF - 37, 42, 2 * ROAD_HALF + 74, 10); ctx.fill();
  ctx.save();
  ctx.rotate(Math.PI / 2);
  text(ctx, 'LANTERN HARBOR CUP', 0, 0, 24, '#ffd97a', 'center', 900);
  ctx.restore();
  ctx.restore();
}

function drawPier(ctx) {
  const { ax, ay, bx, by, half } = PIER;
  const angle = Math.atan2(by - ay, bx - ax);
  const len = Math.hypot(bx - ax, by - ay);
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(10,30,44,.35)';
  ctx.fillRect(6, -half + 12, len, half * 2);
  ctx.fillStyle = '#9a6b43';
  ctx.fillRect(0, -half, len, half * 2);
  ctx.fillStyle = '#b07f52';
  for (let x = 0; x < len; x += 34) ctx.fillRect(x, -half, 26, half * 2);
  ctx.strokeStyle = '#6e4a2c';
  ctx.lineWidth = 5;
  ctx.strokeRect(0, -half, len, half * 2);
  ctx.fillStyle = '#ffd97a';
  for (let x = 40; x < len; x += 130) {
    ctx.beginPath(); ctx.arc(x, -half + 9, 6, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(x, half - 9, 6, 0, 6.29); ctx.fill();
  }
  ctx.restore();
  for (const crate of PIER_CRATES) drawCrate(ctx, crate.x, crate.y, crate.r, 0.4);
  const mid = { x: (ax + bx) / 2, y: (ay + by) / 2 };
  text(ctx, 'PIER SHORTCUT', mid.x, mid.y - half - 26, 21, '#ffe9b8', 'center', 900);
}

function drawCrate(ctx, x, y, r, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  ctx.fillRect(-r + 4, -r + 7, r * 2, r * 2);
  ctx.fillStyle = '#b07f52';
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.strokeStyle = '#6e4a2c';
  ctx.lineWidth = 4;
  ctx.strokeRect(-r, -r, r * 2, r * 2);
  ctx.beginPath();
  ctx.moveTo(-r, -r); ctx.lineTo(r, r);
  ctx.moveTo(r, -r); ctx.lineTo(-r, r);
  ctx.stroke();
  ctx.restore();
}

function drawScenery(ctx, item, time) {
  const { x, y } = item;
  if (item.kind === 'house') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(item.rot);
    ctx.fillStyle = 'rgba(0,0,0,.22)';
    rr(ctx, -item.w / 2 + 6, -item.h / 2 + 9, item.w, item.h, 8); ctx.fill();
    ctx.fillStyle = '#f2e3c6';
    rr(ctx, -item.w / 2, -item.h / 2, item.w, item.h, 8); ctx.fill();
    ctx.fillStyle = item.roof;
    rr(ctx, -item.w / 2 + 7, -item.h / 2 + 7, item.w - 14, item.h - 14, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.25)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-item.w / 2 + 7, 0); ctx.lineTo(item.w / 2 - 7, 0); ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(-item.w / 4 - 6, -item.h / 4 - 5, 12, 10);
    ctx.fillRect(item.w / 4 - 6, item.h / 4 - 5, 12, 10);
    ctx.restore();
  } else if (item.kind === 'pine' || item.kind === 'tree') {
    ctx.fillStyle = 'rgba(0,0,0,.2)';
    ctx.beginPath(); ctx.ellipse(x + 5, y + 7, item.r, item.r * 0.8, 0, 0, 6.29); ctx.fill();
    const greens = item.kind === 'pine' ? ['#256b45', '#2f8455', '#3da068'] : ['#3f9153', '#55a866', '#74c184'];
    greens.forEach((g, i) => {
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y - i * 5, item.r * (1 - i * 0.24), 0, 6.29);
      ctx.fill();
    });
  } else if (item.kind === 'crate') {
    drawCrate(ctx, x, y, item.r, item.rot);
  } else if (item.kind === 'barrel') {
    ctx.fillStyle = '#7c5233';
    ctx.beginPath(); ctx.arc(x, y, item.r, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#54371f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, item.r * 0.68, 0, 6.29); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, item.r * 0.34, 0, 6.29); ctx.stroke();
  } else if (item.kind === 'lantern') {
    const glow = 0.75 + Math.sin(time * 3 + x * 0.05) * 0.25;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, 46);
    grad.addColorStop(0, item.hue);
    grad.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.globalAlpha = 0.5 * glow;
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(x, y, 46, 0, 6.29); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#3a2c1c';
    ctx.fillRect(x - 2.5, y - 4, 5, 16);
    ctx.fillStyle = item.hue;
    rr(ctx, x - 8, y - 17, 16, 19, 6); ctx.fill();
    ctx.strokeStyle = '#8a5a20'; ctx.lineWidth = 2;
    rr(ctx, x - 8, y - 17, 16, 19, 6); ctx.stroke();
  } else if (item.kind === 'boat') {
    ctx.save();
    ctx.translate(x, y + Math.sin(time * 1.4 + x) * 4);
    ctx.rotate(item.rot);
    ctx.fillStyle = item.hull;
    ctx.beginPath();
    ctx.moveTo(-52, 0); ctx.quadraticCurveTo(0, 30, 58, 0); ctx.quadraticCurveTo(0, -16, -52, 0);
    ctx.fill();
    ctx.fillStyle = '#f7f2e2';
    ctx.beginPath();
    ctx.moveTo(2, -4); ctx.lineTo(2, -52); ctx.lineTo(34, -4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#6e4a2c'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(2, 2); ctx.lineTo(2, -56); ctx.stroke();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(2, -58, 6, 0, 6.29); ctx.fill();
    ctx.restore();
  }
}

function drawBoostPad(ctx, pad, time) {
  ctx.save();
  ctx.translate(pad.x, pad.y);
  ctx.rotate(pad.angle);
  const pulse = 0.65 + Math.sin(time * 6) * 0.35;
  ctx.fillStyle = `rgba(30,110,160,${0.75 * pulse + 0.2})`;
  rr(ctx, -34, -52, 68, 104, 10); ctx.fill();
  ctx.strokeStyle = '#aee6ff';
  ctx.lineWidth = 5;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 22 - 12, -26);
    ctx.lineTo(i * 22 + 14, 0);
    ctx.lineTo(i * 22 - 12, 26);
    ctx.stroke();
  }
  ctx.restore();
}

function drawItemBox(ctx, box, time) {
  const bob = Math.sin(time * 3.2 + box.spin) * 5;
  ctx.save();
  ctx.translate(box.x, box.y + bob);
  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 52);
  glow.addColorStop(0, 'rgba(255,217,122,.75)');
  glow.addColorStop(1, 'rgba(255,217,122,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, 52, 0, 6.29); ctx.fill();
  ctx.rotate(Math.sin(box.spin) * 0.22);
  ctx.fillStyle = '#ffb347';
  rr(ctx, -21, -21, 42, 42, 9); ctx.fill();
  ctx.fillStyle = '#ff8a3c';
  rr(ctx, -21, -21, 42, 15, 9); ctx.fill();
  ctx.strokeStyle = '#fff3d6';
  ctx.lineWidth = 3.5;
  rr(ctx, -21, -21, 42, 42, 9); ctx.stroke();
  text(ctx, '?', 0, 2, 32, '#ffffff', 'center', 900);
  ctx.restore();
}

function drawBubble(ctx, p) {
  const r = 17 + Math.sin(p.wobble) * 2.5;
  ctx.fillStyle = 'rgba(150,225,255,.4)';
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(230,250,255,.95)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.29); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  ctx.beginPath(); ctx.arc(p.x - r * 0.38, p.y - r * 0.42, r * 0.24, 0, 6.29); ctx.fill();
}

export function drawKart(ctx, kart, time) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Soft shadow and boost flame behind the kart.
  ctx.fillStyle = 'rgba(0,0,0,.3)';
  ctx.beginPath(); ctx.ellipse(4, 8, 30, 19, kart.angle, 0, 6.29); ctx.fill();
  ctx.rotate(kart.angle);
  if (kart.boostTimer > 0 && kart.spinTimer <= 0) {
    const flick = 26 + Math.sin(time * 42 + kart.index) * 9;
    const grad = ctx.createLinearGradient(-24, 0, -24 - flick - 26, 0);
    grad.addColorStop(0, kart.sugarTimer > 0 ? '#ff7ac8' : '#ffd24a');
    grad.addColorStop(0.55, '#ff8a3c');
    grad.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-22, -11); ctx.lineTo(-26 - flick - 24, 0); ctx.lineTo(-22, 11);
    ctx.closePath(); ctx.fill();
  }
  // Wheels.
  ctx.fillStyle = '#1b1f26';
  for (const [wx, wy] of [[16, -19], [16, 13], [-18, -20], [-18, 14]]) {
    rr(ctx, wx - 8, wy, 17, 10, 4); ctx.fill();
  }
  // Body: nose, side pods, seat and rear wing, all in the racer's colour.
  ctx.fillStyle = kart.color;
  rr(ctx, -26, -17, 54, 34, 13); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(24, -13); ctx.quadraticCurveTo(42, 0, 24, 13); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.28)';
  rr(ctx, -20, -13, 40, 9, 5); ctx.fill();
  ctx.fillStyle = '#232a35';
  rr(ctx, -14, -11, 24, 22, 7); ctx.fill();          // seat
  ctx.fillStyle = kart.color;
  rr(ctx, -32, -21, 9, 42, 4); ctx.fill();           // rear wing
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(17, 0, 9.5, 0, 6.29); ctx.fill();
  text(ctx, String(kart.index + 1), 17, 1, 14, '#22303e', 'center', 900);
  // Driver: suit shoulders and a helmet with a visor stripe.
  ctx.fillStyle = kart.color;
  ctx.beginPath(); ctx.arc(-2, 0, 12, 0, 6.29); ctx.fill();
  ctx.fillStyle = kart.helmet;
  ctx.beginPath(); ctx.arc(1, 0, 10.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#22303e';
  rr(ctx, 4, -8, 7, 16, 3); ctx.fill();
  ctx.restore();

  // Shield umbrella / sugar halo / spin stars, drawn upright over the kart.
  if (kart.shield) {
    ctx.strokeStyle = 'rgba(155,225,93,.9)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(kart.x, kart.y, 40, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = 'rgba(155,225,93,.16)';
    ctx.beginPath(); ctx.arc(kart.x, kart.y, 40, Math.PI, 0); ctx.closePath(); ctx.fill();
  }
  if (kart.sugarTimer > 0) {
    ctx.strokeStyle = `rgba(255,122,200,${0.55 + Math.sin(time * 10) * 0.3})`;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(kart.x, kart.y, 42, 0, 6.29); ctx.stroke();
  }
  if (kart.spinTimer > 0) {
    for (let i = 0; i < 3; i++) {
      const a = time * 9 + i * 2.1;
      text(ctx, '★', kart.x + Math.cos(a) * 26, kart.y - 30 + Math.sin(a) * 7, 19, '#ffd24a', 'center', 900);
    }
  }
  // Name tag (and a bouncing marker over the player).
  text(ctx, kart.name, kart.x, kart.y - 44, kart.isPlayer ? 19 : 15,
       kart.isPlayer ? '#aee6ff' : 'rgba(255,255,255,.92)', 'center', 900);
  if (kart.isPlayer) {
    const bob = Math.sin(time * 5) * 4;
    ctx.fillStyle = '#ffd24a';
    ctx.beginPath();
    ctx.moveTo(kart.x - 11, kart.y - 74 + bob);
    ctx.lineTo(kart.x + 11, kart.y - 74 + bob);
    ctx.lineTo(kart.x, kart.y - 58 + bob);
    ctx.closePath(); ctx.fill();
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,32,47,.86)';
  rr(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,122,.5)';
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 16); ctx.stroke();
}

export function formatTime(sec) {
  if (sec == null) return '--:--.-';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export function drawHud(ctx, world) {
  const player = world.player;
  // Lap + race clock, top left.
  panel(ctx, 22, 20, 306, 96);
  text(ctx, `LAP ${player.lap}/${LAPS}`, 42, 52, 42, '#ffffff', 'left', 900);
  text(ctx, formatTime(world.raceTime), 42, 92, 24, '#ffd97a', 'left', 800);
  if (player.lap === LAPS && !player.finished) text(ctx, 'FINAL LAP!', 168, 92, 22, '#ff8a7a', 'left', 900);

  // Position, top right.
  panel(ctx, VIEW.w - 216, 20, 194, 96);
  text(ctx, ordinal(player.position), VIEW.w - 119, 58, 52, '#ffd24a', 'center', 900);
  text(ctx, `of ${world.karts.length} karts`, VIEW.w - 119, 96, 20, '#cfe8f5', 'center', 700);

  drawMinimap(ctx, world);
  drawStandings(ctx, world);

  // Item slot, bottom left.
  panel(ctx, 22, VIEW.h - 128, 236, 106);
  if (player.item) {
    const item = ITEMS[player.item];
    ctx.fillStyle = item.color;
    rr(ctx, 40, VIEW.h - 112, 62, 62, 12); ctx.fill();
    drawItemIcon(ctx, player.item, 71, VIEW.h - 81, 1);
    text(ctx, item.short, 118, VIEW.h - 94, 27, '#ffffff', 'left', 900);
    text(ctx, 'SPACE to use', 118, VIEW.h - 62, 19, '#ffd97a', 'left', 800);
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,.35)';
    ctx.lineWidth = 3;
    rr(ctx, 40, VIEW.h - 112, 62, 62, 12); ctx.stroke();
    text(ctx, '?', 71, VIEW.h - 80, 36, 'rgba(255,255,255,.5)', 'center', 900);
    text(ctx, 'NO ITEM', 118, VIEW.h - 94, 25, 'rgba(255,255,255,.75)', 'left', 900);
    text(ctx, 'grab a ? crate', 118, VIEW.h - 62, 19, '#cfe8f5', 'left', 700);
  }
  if (player.shield) text(ctx, 'UMBRELLA UP', 40, VIEW.h - 140, 19, '#9be15d', 'left', 900);

  // Speed + drift charge, bottom right.
  const kmh = Math.round(Math.abs(player.speed || 0) * 0.36);
  panel(ctx, VIEW.w - 216, VIEW.h - 128, 194, 106);
  text(ctx, `${kmh}`, VIEW.w - 150, VIEW.h - 88, 46, '#ffffff', 'center', 900);
  text(ctx, 'km/h', VIEW.w - 82, VIEW.h - 80, 20, '#cfe8f5', 'left', 700);
  ctx.fillStyle = 'rgba(255,255,255,.18)';
  rr(ctx, VIEW.w - 196, VIEW.h - 48, 154, 13, 6); ctx.fill();
  if (player.drift > 0) {
    ctx.fillStyle = player.drift > 1.5 ? '#ffd24a' : player.drift > 0.7 ? '#54c8ff' : '#cfd8dc';
    rr(ctx, VIEW.w - 196, VIEW.h - 48, 154 * Math.min(1, player.drift / 1.6), 13, 6); ctx.fill();
  }
  text(ctx, 'DRIFT', VIEW.w - 119, VIEW.h - 58, 15, '#cfe8f5', 'center', 800);

  if (world.message && world.messageTimer > 0) {
    const alpha = Math.min(1, world.messageTimer);
    ctx.globalAlpha = alpha;
    panel(ctx, VIEW.w / 2 - 300, 132, 600, 58);
    text(ctx, world.message, VIEW.w / 2, 162, 29, '#ffe9b8', 'center', 900);
    ctx.globalAlpha = 1;
  }
}

function drawItemIcon(ctx, id, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (id === 'turbo') {
    ctx.fillStyle = '#fff3d6';
    rr(ctx, -11, -17, 22, 34, 8); ctx.fill();
    ctx.fillStyle = '#ff8a3c';
    ctx.beginPath(); ctx.arc(0, 1, 8, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffd24a';
    ctx.beginPath(); ctx.arc(0, 3, 4.5, 0, 6.29); ctx.fill();
  } else if (id === 'bubble') {
    ctx.fillStyle = 'rgba(230,250,255,.85)';
    ctx.beginPath(); ctx.arc(0, 0, 17, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-6, -7, 5, 0, 6.29); ctx.fill();
  } else if (id === 'shield') {
    ctx.fillStyle = '#eaffea';
    ctx.beginPath(); ctx.arc(0, 4, 19, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#2c5a2c'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(0, 18); ctx.stroke();
  } else if (id === 'sugar') {
    text(ctx, '★', 0, 1, 42, '#ffffff', 'center', 900);
  }
  ctx.restore();
}

function drawMinimap(ctx, world) {
  const w = 252, h = 168, x = VIEW.w / 2 - w / 2, y = 18;
  panel(ctx, x, y, w, h);
  const sx = (wx) => x + 16 + (wx / WORLD.w) * (w - 32);
  const sy = (wy) => y + 14 + (wy / WORLD.h) * (h - 28);
  ctx.beginPath();
  SAMPLES.forEach((sm, i) => { if (i === 0) ctx.moveTo(sx(sm.x), sy(sm.y)); else ctx.lineTo(sx(sm.x), sy(sm.y)); });
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255,255,255,.85)';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = '#3d4756';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,217,122,.8)';
  ctx.lineWidth = 3;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(sx(PIER.ax), sy(PIER.ay));
  ctx.lineTo(sx(PIER.bx), sy(PIER.by));
  ctx.stroke();
  ctx.setLineDash([]);
  for (const kart of world.karts) {
    ctx.fillStyle = kart.color;
    ctx.beginPath();
    ctx.arc(sx(kart.x), sy(kart.y), kart.isPlayer ? 7 : 5, 0, 6.29);
    ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
  }
}

function drawStandings(ctx, world) {
  const x = 22, y = 132, w = 196;
  panel(ctx, x, y, w, 34 + world.standings.length * 27);
  text(ctx, 'STANDINGS', x + 16, y + 20, 17, '#ffd97a', 'left', 900);
  world.standings.forEach((kart, i) => {
    const rowY = y + 48 + i * 27;
    ctx.fillStyle = kart.color;
    rr(ctx, x + 14, rowY - 9, 18, 18, 5); ctx.fill();
    text(ctx, `${i + 1}. ${kart.name}${kart.finished ? ' ✓' : ''}`, x + 42, rowY, 19,
         kart.isPlayer ? '#aee6ff' : '#ffffff', 'left', kart.isPlayer ? 900 : 700);
  });
}

export function drawTitle(ctx, world, time) {
  ctx.fillStyle = 'rgba(8,28,42,.38)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  text(ctx, 'LANTERN HARBOR', VIEW.w / 2, 128, 84, '#ffd97a', 'center', 900);
  text(ctx, 'K A R T   C U P', VIEW.w / 2, 198, 58, '#ffffff', 'center', 900);
  text(ctx, '8 karts · 3 laps · item crates · one very tempting pier shortcut', VIEW.w / 2, 252, 26, '#cfe8f5', 'center', 700);
  const pulse = 0.72 + Math.sin(time * 4) * 0.28;
  ctx.globalAlpha = pulse;
  panel(ctx, VIEW.w / 2 - 260, 540, 520, 74);
  text(ctx, 'PRESS ENTER OR CLICK TO RACE', VIEW.w / 2, 578, 32, '#ffe9b8', 'center', 900);
  ctx.globalAlpha = 1;
  panel(ctx, VIEW.w / 2 - 430, 630, 860, 62);
  text(ctx, 'W/↑ drive · A D steer · SHIFT drift (release for boost) · SPACE item · S brake · M sound',
       VIEW.w / 2, 662, 22, '#ffffff', 'center', 700);
}

export function drawCountdown(ctx, n) {
  const label = n > 0 ? String(n) : 'GO!';
  ctx.fillStyle = 'rgba(8,28,42,.25)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  text(ctx, label, VIEW.w / 2, VIEW.h / 2 - 60, n > 0 ? 190 : 170,
       n > 0 ? '#ffffff' : '#9be15d', 'center', 900);
  if (n > 0) text(ctx, 'Hold W… and mind the first ? crates!', VIEW.w / 2, VIEW.h / 2 + 70, 28, '#ffe9b8', 'center', 800);
}

export function drawResults(ctx, world) {
  ctx.fillStyle = 'rgba(8,28,42,.45)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const place = world.player.position;
  text(ctx, place === 1 ? '🏆 YOU WIN THE CUP!' : `FINISH — ${ordinal(place)} PLACE`,
       VIEW.w / 2, 104, 62, place === 1 ? '#ffd24a' : '#ffffff', 'center', 900);
  text(ctx, `Your time ${formatTime(world.player.finishTime)} · best lap ${formatTime(world.bestLap)}`,
       VIEW.w / 2, 156, 27, '#cfe8f5', 'center', 700);
  panel(ctx, VIEW.w / 2 - 300, 196, 600, 64 + world.standings.length * 44);
  world.standings.forEach((kart, i) => {
    const y = 240 + i * 44;
    ctx.fillStyle = kart.color;
    rr(ctx, VIEW.w / 2 - 262, y - 15, 30, 30, 8); ctx.fill();
    text(ctx, `${ordinal(i + 1)}  ${kart.name}`, VIEW.w / 2 - 216, y, 29,
         kart.isPlayer ? '#aee6ff' : '#ffffff', 'left', kart.isPlayer ? 900 : 700);
    text(ctx, kart.finished ? formatTime(kart.finishTime) : `lap ${kart.lap}`,
         VIEW.w / 2 + 262, y, 25, '#ffd97a', 'right', 700);
  });
  text(ctx, 'ENTER — race again', VIEW.w / 2, 196 + 64 + world.standings.length * 44 + 42, 28, '#ffe9b8', 'center', 900);
}
