// WILDHOLLOW — the world itself: where the trees, rocks and berry bushes grow, and the
// structures the player builds. Everything is placed once from the seed, then only the
// nodes' hit points and the structures change as the game is played.
import { CONFIG } from './config.js';
import { mulberry32, range, int } from './random.js';

function scatter(rng, count, margin, keepOut) {
  // Points spread over the world, kept out of the given circles (the spawn clearing).
  const pts = [];
  let guard = 0;
  while (pts.length < count && guard < count * 40) {
    guard++;
    const x = range(rng, margin, CONFIG.worldW - margin);
    const y = range(rng, margin, CONFIG.worldH - margin);
    let ok = true;
    for (const c of keepOut) {
      const dx = x - c.x;
      const dy = y - c.y;
      if (dx * dx + dy * dy < c.r * c.r) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    // A little breathing room between neighbours of the same kind.
    let crowded = false;
    for (const p of pts) {
      const dx = x - p.x;
      const dy = y - p.y;
      if (dx * dx + dy * dy < 42 * 42) {
        crowded = true;
        break;
      }
    }
    if (!crowded) pts.push({ x, y });
  }
  return pts;
}

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const cx = CONFIG.worldW / 2;
  const cy = CONFIG.worldH / 2;
  const clearing = [{ x: cx, y: cy, r: 170 }];

  const trees = scatter(rng, 96, 70, clearing).map((p) => ({
    kind: 'tree',
    x: p.x,
    y: p.y,
    hp: CONFIG.treeHits,
    maxHp: CONFIG.treeHits,
    sway: rng() * Math.PI * 2, // each tree sways on its own phase
    size: range(rng, 0.9, 1.25),
    tint: rng(),
  }));
  const rocks = scatter(rng, 48, 70, clearing).map((p) => ({
    kind: 'rock',
    x: p.x,
    y: p.y,
    hp: CONFIG.rockHits,
    maxHp: CONFIG.rockHits,
    sway: 0,
    size: range(rng, 0.85, 1.3),
    tint: rng(),
  }));
  const bushes = scatter(rng, 38, 70, clearing).map((p) => ({
    kind: 'bush',
    x: p.x,
    y: p.y,
    hp: 1,
    maxHp: 1,
    sway: rng() * Math.PI * 2,
    size: range(rng, 0.9, 1.2),
    tint: rng(),
    regrowT: 0, // counts down after a pick; 0 means berries are on the bush
  }));

  // Decoration that never interacts: grass tufts, flowers, pebbles, ground patches.
  const tufts = [];
  for (let i = 0; i < 340; i++) {
    tufts.push({
      x: range(rng, 20, CONFIG.worldW - 20),
      y: range(rng, 20, CONFIG.worldH - 20),
      s: range(rng, 0.7, 1.4),
      a: range(rng, 0, Math.PI),
    });
  }
  const flowers = [];
  for (let i = 0; i < 90; i++) {
    flowers.push({
      x: range(rng, 20, CONFIG.worldW - 20),
      y: range(rng, 20, CONFIG.worldH - 20),
      c: ['#e8e36b', '#e58bb1', '#f2f2f2', '#c98ae5'][int(rng, 0, 3)],
    });
  }
  const patches = [];
  for (let i = 0; i < 70; i++) {
    patches.push({
      x: range(rng, 40, CONFIG.worldW - 40),
      y: range(rng, 40, CONFIG.worldH - 40),
      r: range(rng, 40, 130),
      c: rng() < 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,220,0.045)',
    });
  }
  // A few dirt clearings far from spawn, so the map reads as varied ground.
  const dirtSpots = [];
  for (let i = 0; i < 6; i++) {
    dirtSpots.push({
      x: range(rng, 200, CONFIG.worldW - 200),
      y: range(rng, 200, CONFIG.worldH - 200),
      r: range(rng, 70, 130),
    });
  }
  // Old stumps: trees some earlier wanderer felled, left as decoration.
  const stumps = [];
  for (let i = 0; i < 9; i++) {
    stumps.push({
      x: range(rng, 60, CONFIG.worldW - 60),
      y: range(rng, 60, CONFIG.worldH - 60),
      r: range(rng, 9, 15),
    });
  }

  return {
    seed,
    spawn: { x: cx, y: cy },
    trees,
    rocks,
    bushes,
    tufts,
    flowers,
    patches,
    dirtSpots,
    stumps,
    fires: [], // {x, y, flame (anim phase), lit}
    shelters: [], // {x, y}
    traps: [], // {x, y, charges}
    floaters: [], // {x, y, text, color, t, life}
    rain: { on: false, amount: 0, until: 0 }, // a weather spell, in day-fraction
    clouds: Array.from({ length: 9 }, () => ({
      x: range(rng, 0, CONFIG.worldW),
      y: range(rng, 0, CONFIG.worldH),
      s: range(rng, 90, 220),
      v: range(rng, 6, 14),
    })),
    fireflies: Array.from({ length: 40 }, () => ({
      x: range(rng, 0, CONFIG.worldW),
      y: range(rng, 0, CONFIG.worldH),
      p: range(rng, 0, Math.PI * 2),
      s: range(rng, 0.4, 1.1),
    })),
  };
}

// Every gatherable node in one flat list, for the nearest-node search.
export function allNodes(world) {
  return [...world.trees, ...world.rocks, ...world.bushes];
}

// The closest living node to (x, y) inside maxDist, or null. A bush with its
// berries already picked does not count until it regrows.
export function nearestNode(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist * maxDist;
  for (const n of allNodes(world)) {
    if (n.hp <= 0) continue;
    if (n.kind === 'bush' && n.regrowT > 0) continue;
    const dx = n.x - x;
    const dy = n.y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

// Is (x, y) free of nodes and structures, so a building may stand there?
export function spotIsFree(world, x, y) {
  if (x < 60 || y < 60 || x > CONFIG.worldW - 60 || y > CONFIG.worldH - 60) return false;
  for (const n of allNodes(world)) {
    if (n.hp <= 0) continue;
    const dx = n.x - x;
    const dy = n.y - y;
    if (dx * dx + dy * dy < 58 * 58) return false;
  }
  for (const s of [...world.fires, ...world.shelters, ...world.traps]) {
    const dx = s.x - x;
    const dy = s.y - y;
    if (dx * dx + dy * dy < 64 * 64) return false;
  }
  return true;
}

// A short-lived floating "+2 wood" label above the world.
export function addFloater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, color, t: 0, life: 1.1 });
}
