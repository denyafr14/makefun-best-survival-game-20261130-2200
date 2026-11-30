// WILDHOLLOW — the player: one wanderer with an axe, a belly and a heartbeat.
// This file owns the player's numbers and how they move; what the axe hits and what
// the wolves bite is decided in main.js, where the whole game can see it.
import { CONFIG } from './config.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    face: -Math.PI / 2, // the direction the axe points, in radians
    hp: CONFIG.playerMaxHp,
    hunger: CONFIG.playerMaxHunger,
    swingT: 0, // counts down while the swing animation plays
    swingCooldown: 0, // counts down until the next swing may start
    swingHitDone: false, // the hit lands once, mid-swing
    hurtT: 0, // counts down after a bite; the player flashes while it runs
    guardT: 0, // brief invulnerability after a bite, so two wolves cannot land
    // the same frame and end a run in one instant
    stepT: 0, // walk-cycle phase for the little bob while moving
    moving: false,
    nearFire: false, // set by main.js each frame: standing in a fire's light
    nearShelter: false, // set by main.js each frame: resting by the shelter
  };
}

// Move with WASD or the arrow keys, face the mouse when it has moved, and run
// the swing and hurt timers down. Returns nothing; the player is mutated in place.
export function updatePlayer(p, input, dt) {
  let mx = 0;
  let my = 0;
  if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) my -= 1;
  if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) my += 1;
  if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) mx -= 1;
  if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) mx += 1;
  const len = Math.hypot(mx, my);
  p.moving = len > 0;
  if (len > 0) {
    mx /= len;
    my /= len;
    p.x += mx * CONFIG.playerSpeed * dt;
    p.y += my * CONFIG.playerSpeed * dt;
    p.stepT += dt * 9;
  }
  p.x = Math.max(24, Math.min(CONFIG.worldW - 24, p.x));
  p.y = Math.max(24, Math.min(CONFIG.worldH - 24, p.y));

  // The axe follows the mouse. When the mouse has not moved, the player faces
  // the way they walk, so keyboard-only play still aims sensibly.
  if (input.mouse.moved) {
    p.face = Math.atan2(input.mouse.wy - p.y, input.mouse.wx - p.x);
  } else if (len > 0) {
    p.face = Math.atan2(my, mx);
  }

  if (p.swingT > 0) p.swingT -= dt;
  if (p.swingCooldown > 0) p.swingCooldown -= dt;
  if (p.hurtT > 0) p.hurtT -= dt;
  if (p.guardT > 0) p.guardT -= dt;
}

// Start a swing, if the axe is ready. The hit itself lands mid-swing, in main.js.
export function trySwing(p) {
  if (p.swingCooldown > 0) return false;
  p.swingT = CONFIG.swingTime;
  p.swingCooldown = CONFIG.axeCooldown;
  p.swingHitDone = false;
  return true;
}

// How far through the swing we are, 0 at the start and 1 at the end.
export function swingProgress(p) {
  if (p.swingT <= 0) return 0;
  return 1 - p.swingT / CONFIG.swingTime;
}

// Take a hit of `dmg`. Returns false while the post-bite guard is up, so a pack
// cannot land twice in the same instant; otherwise applies the damage, starts
// the flash and the guard, and returns true.
export function takeHit(p, dmg) {
  if (p.guardT > 0) return false;
  p.hp = Math.max(0, p.hp - dmg);
  p.hurtT = 0.6;
  p.guardT = 0.7;
  return true;
}
