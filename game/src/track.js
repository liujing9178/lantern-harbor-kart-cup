// track.js — the Lantern Harbor circuit: a closed spline through a dusk
// fishing harbor, its item-box rows, boost pads, the pier shortcut that cuts
// the south-east sweeper, and the deterministic scenery scattered around it.

export const WORLD = { w: 2400, h: 1600 };
export const ROAD_HALF = 96;          // half the drivable width, in world px
export const LAPS = 3;

// Control points, driven clockwise from the start straight on the south quay.
const CONTROL = [
  [950, 1310], [1500, 1265], [1890, 1130], [2065, 825],
  [1885, 555], [1520, 625], [1385, 345], [985, 240], [625, 305],
  [435, 565], [625, 825], [385, 1030], [430, 1240],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Dense samples along the centreline, each with tangent, normal and arc length.
export const SAMPLES = (() => {
  const pts = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < 56; j++) pts.push(catmullRom(p0, p1, p2, p3, j / 56));
  }
  let length = 0;
  const samples = pts.map(([x, y], i) => {
    const [nx, ny] = pts[(i + 1) % pts.length];
    const [px, py] = pts[(i - 1 + pts.length) % pts.length];
    let tx = nx - px, ty = ny - py;
    const m = Math.hypot(tx, ty) || 1; tx /= m; ty /= m;
    if (i > 0) length += Math.hypot(x - pts[i - 1][0], y - pts[i - 1][1]);
    return { x, y, tx, ty, nx: -ty, ny: tx, s: length };
  });
  samples.totalLength = length + Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]);
  return samples;
})();

export const TRACK_LENGTH = SAMPLES.totalLength;

// Point at arc length s (wrapping), pushed sideways by `lateral` px.
export function pointAt(s, lateral = 0) {
  const L = TRACK_LENGTH;
  const wrapped = ((s % L) + L) % L;
  // Binary search the sample table for the segment holding `wrapped`.
  let lo = 0, hi = SAMPLES.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (SAMPLES[mid].s <= wrapped) lo = mid; else hi = mid - 1;
  }
  const a = SAMPLES[lo], b = SAMPLES[(lo + 1) % SAMPLES.length];
  const segLen = ((b.s - a.s) + L) % L || 1;
  const t = Math.min(1, (wrapped - a.s) / segLen);
  const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
  let tx = a.tx + (b.tx - a.tx) * t, ty = a.ty + (b.ty - a.ty) * t;
  const m = Math.hypot(tx, ty) || 1; tx /= m; ty /= m;
  return { x: x - ty * lateral, y: y + tx * lateral, tx, ty, nx: -ty, ny: tx, angle: Math.atan2(ty, tx) };
}

// Nearest centreline sample to a world point: arc length + signed lateral.
export function nearestOnTrack(x, y) {
  let best = null, bestD2 = Infinity;
  for (const sm of SAMPLES) {
    const dx = x - sm.x, dy = y - sm.y, d2 = dx * dx + dy * dy;
    if (d2 < bestD2) { bestD2 = d2; best = sm; }
  }
  const dx = x - best.x, dy = y - best.y;
  return { s: best.s, lateral: dx * best.nx + dy * best.ny, dist: Math.sqrt(bestD2), sample: best };
}

// The pier shortcut: a narrow plank bridge from the south quay across the
// harbour mouth to the east climb. Shorter, but crates narrow it further.
export const PIER = (() => {
  const a = pointAt(TRACK_LENGTH * 0.155, 0);
  const b = pointAt(TRACK_LENGTH * 0.295, 0);
  return { ax: a.x, ay: a.y, bx: b.x, by: b.y, half: 52 };
})();

export function distToPier(x, y) {
  const vx = PIER.bx - PIER.ax, vy = PIER.by - PIER.ay;
  const t = Math.max(0, Math.min(1, ((x - PIER.ax) * vx + (y - PIER.ay) * vy) / (vx * vx + vy * vy)));
  return Math.hypot(x - (PIER.ax + vx * t), y - (PIER.ay + vy * t));
}

// Item boxes: rows of three glowing crates across the road.
export const ITEM_ROWS = [0.045, 0.21, 0.38, 0.55, 0.72, 0.88].map((f) => f * TRACK_LENGTH);
export function makeItemBoxes() {
  const boxes = [];
  for (const s of ITEM_ROWS) {
    for (const lat of [-56, 0, 56]) {
      const p = pointAt(s, lat);
      boxes.push({ x: p.x, y: p.y, s, lat, active: true, respawn: 0, spin: Math.random() * 6 });
    }
  }
  return boxes;
}

// Boost pads: chevron strips that kick a kart forward.
export const BOOST_PADS = [0.09, 0.30, 0.465, 0.645, 0.815].map((f) => {
  const p = pointAt(f * TRACK_LENGTH, 0);
  return { x: p.x, y: p.y, angle: p.angle, s: f * TRACK_LENGTH };
});

// Deterministic scenery: houses, pines, lanterns, crates and boats placed by
// a seeded scatter that keeps clear of the road and the pier.
function mulberry(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const SCENERY = (() => {
  const rnd = mulberry(20261223);
  const items = [];
  const clear = (x, y, pad) => nearestOnTrack(x, y).dist > ROAD_HALF + pad && distToPier(x, y) > PIER.half + pad;
  let guard = 0;
  while (items.length < 46 && guard++ < 900) {           // harbour houses
    const x = 140 + rnd() * (WORLD.w - 280), y = 120 + rnd() * (WORLD.h - 240);
    if (!clear(x, y, 98)) continue;
    items.push({ kind: 'house', x, y, w: 64 + rnd() * 46, h: 52 + rnd() * 34, rot: (rnd() - 0.5) * 0.5,
                 roof: ['#b5502f', '#8c4a63', '#2f6f6a', '#c98a2d', '#5d6fb5'][items.length % 5] });
  }
  guard = 0;
  while (items.length < 130 && guard++ < 1400) {          // pines and round trees
    const x = 90 + rnd() * (WORLD.w - 180), y = 90 + rnd() * (WORLD.h - 180);
    if (!clear(x, y, 26)) continue;
    items.push({ kind: rnd() < 0.55 ? 'pine' : 'tree', x, y, r: 17 + rnd() * 15 });
  }
  guard = 0;
  while (items.length < 168 && guard++ < 700) {           // crates and barrels
    const x = 110 + rnd() * (WORLD.w - 220), y = 110 + rnd() * (WORLD.h - 220);
    if (!clear(x, y, 8)) continue;
    items.push({ kind: rnd() < 0.5 ? 'crate' : 'barrel', x, y, r: 13 + rnd() * 8, rot: rnd() * 3 });
  }
  // Lanterns line both edges of the road, the harbour's namesake glow.
  for (let s = 90; s < TRACK_LENGTH; s += 235) {
    for (const side of [-1, 1]) {
      const p = pointAt(s + (side > 0 ? 60 : 0), side * (ROAD_HALF + 26));
      items.push({ kind: 'lantern', x: p.x, y: p.y, hue: ['#ffb347', '#ff7a59', '#ffd97a'][(s / 235 | 0) % 3] });
    }
  }
  // Boats bobbing in the water beyond the island rim.
  for (const [x, y, rot] of [[180, 180, 0.6], [2240, 240, -0.8], [2260, 1420, 2.4], [200, 1450, 1.2], [1200, 90, 0.1]]) {
    items.push({ kind: 'boat', x, y, rot, hull: ['#c95d3a', '#3a7ca5', '#e0a83c'][items.length % 3] });
  }
  return items;
})();

// Crates ON the pier: the shortcut's toll. They are solid.
export const PIER_CRATES = [0.3, 0.52, 0.74].map((f, i) => ({
  x: PIER.ax + (PIER.bx - PIER.ax) * f + (i % 2 ? 22 : -22),
  y: PIER.ay + (PIER.by - PIER.ay) * f + (i % 2 ? -14 : 14),
  r: 24,
}));
