// WILDHOLLOW — the wolves. They come with the night, they hunt the player, and they
// will not step into a campfire's light. At dawn the survivors turn tail and run.
import { CONFIG } from './config.js';

export function createWolf(x, y) {
  return {
    x,
    y,
    hp: CONFIG.wolfHp,
    maxHp: CONFIG.wolfHp,
    biteT: 0, // counts down until the next bite may land
    hurtT: 0, // flashes after an axe hit
    paceT: Math.random() * 2, // staggers each wolf's circling so they do not stack
    state: 'hunt', // 'hunt' or 'flee'
    fade: 1, // drops toward 0 while fleeing off the map
    growled: false,
    targetX: x, // where the wolf is facing: set to the player each frame
    targetY: y,
  };
}

// Pick a spawn point on the world's edge, far from the player, for one wolf.
export function spawnPoint(world, player, rng) {
  const margin = 60;
  const side = Math.floor(rng() * 4);
  let x;
  let y;
  if (side === 0) {
    x = margin + rng() * (CONFIG.worldW - margin * 2);
    y = margin;
  } else if (side === 1) {
    x = margin + rng() * (CONFIG.worldW - margin * 2);
    y = CONFIG.worldH - margin;
  } else if (side === 2) {
    x = margin;
    y = margin + rng() * (CONFIG.worldH - margin * 2);
  } else {
    x = CONFIG.worldW - margin;
    y = margin + rng() * (CONFIG.worldH - margin * 2);
  }
  // If the edge point landed too close to the player, push it to the far side.
  const dx = x - player.x;
  const dy = y - player.y;
  if (dx * dx + dy * dy < 500 * 500) {
    x = CONFIG.worldW - x;
    y = CONFIG.worldH - y;
  }
  return { x, y };
}

// One wolf's step. It runs toward the player, steers around campfire light, bites
// when it gets close, and flees at dawn. Returns 'bite' on the frame it lands one.
export function updateWolf(w, player, world, dt) {
  if (w.hurtT > 0) w.hurtT -= dt;
  if (w.biteT > 0) w.biteT -= dt;
  w.paceT += dt;

  if (w.state === 'flee') {
    const dx = w.x - player.x;
    const dy = w.y - player.y;
    const d = Math.hypot(dx, dy) || 1;
    w.x += (dx / d) * CONFIG.wolfSpeed * 1.25 * dt;
    w.y += (dy / d) * CONFIG.wolfSpeed * 1.25 * dt;
    if (d > 700) w.fade -= dt * 1.5;
    return null;
  }

  const dx = player.x - w.x;
  const dy = player.y - w.y;
  const dist = Math.hypot(dx, dy) || 1;
  let vx = dx / dist;
  let vy = dy / dist;

  // A campfire's light is a wall: inside its keep-out radius the wolf circles
  // the edge instead of closing in, pacing until the player steps away from it.
  for (const f of world.fires) {
    const fx = w.x - f.x;
    const fy = w.y - f.y;
    const fd = Math.hypot(fx, fy) || 1;
    const keep = CONFIG.campfireWolfKeepOut;
    if (fd < keep + 30) {
      // Push out along the radius, and slide around it, so the wolf paces the rim.
      const out = (keep + 30 - fd) / 60;
      vx += (fx / fd) * out * 1.6;
      vy += (fy / fd) * out * 1.6;
      const orbit = Math.sin(w.paceT * 1.3) > 0 ? 1 : -1;
      vx += (-fy / fd) * orbit * 0.55;
      vy += (fx / fd) * orbit * 0.55;
    }
  }

  const vl = Math.hypot(vx, vy) || 1;
  vx /= vl;
  vy /= vl;
  w.x += vx * CONFIG.wolfSpeed * dt;
  w.y += vy * CONFIG.wolfSpeed * dt;
  w.x = Math.max(20, Math.min(CONFIG.worldW - 20, w.x));
  w.y = Math.max(20, Math.min(CONFIG.worldH - 20, w.y));

  // Spike traps bite back: step on one and it snaps, spending a charge.
  for (const t of world.traps) {
    if (t.charges <= 0) continue;
    const tx = w.x - t.x;
    const ty = w.y - t.y;
    if (tx * tx + ty * ty < CONFIG.trapRadius * CONFIG.trapRadius) {
      t.charges -= 1;
      w.hp -= CONFIG.trapDamage;
      w.hurtT = 0.25;
      w.x -= vx * 26;
      w.y -= vy * 26;
    }
  }

  if (dist < CONFIG.wolfAttackRange && w.biteT <= 0) {
    w.biteT = CONFIG.wolfBiteCooldown;
    return 'bite';
  }
  return null;
}
