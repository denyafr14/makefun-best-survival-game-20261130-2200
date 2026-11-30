// WILDHOLLOW — screenshot staging. Open the game with ?shot=start|day|night|build
// (and ?seed=N) and it poses one scene, then sets window.__shotReady so a screenshot
// tool knows the frame is settled. Every staged scene is a real state of the game:
// the same world, the same HUD, the same wolves — only the moment is chosen.
import { CONFIG } from './config.js';
import { createWolf } from './wolf.js';
import { addFloater } from './world.js';

// A tree close to the player, so the day shot shows an axe mid-chop.
function treeBesidePlayer(G) {
  let best = null;
  let bestD = Infinity;
  for (const t of G.world.trees) {
    if (t.hp <= 0) continue;
    const dx = t.x - G.player.x;
    const dy = t.y - G.player.y;
    const d = dx * dx + dy * dy;
    if (d < bestD && d > 40 * 40) {
      bestD = d;
      best = t;
    }
  }
  return best;
}

export function shotParams() {
  const q = new URLSearchParams(window.location.search);
  return {
    shot: q.get('shot') || null,
    seed: q.get('seed') ? Number(q.get('seed')) || 7 : 7,
  };
}

// Pose the game for the requested shot. Called once, right after the game is built.
export function applyShot(G, kind) {
  const p = G.player;
  const w = G.world;

  if (kind === 'start') {
    // The title screen over the clearing, mid-morning light.
    G.state = 'title';
    G.clock = CONFIG.dayLength * 0.3;
    G.camera.x = p.x - CONFIG.canvasW / 2;
    G.camera.y = p.y - CONFIG.canvasH / 2;
    return;
  }

  G.state = 'play';
  if (kind === 'day') {
    // Mid-day gathering: the axe is mid-swing on a tree that already bears two
    // axe marks, and the pack already holds the morning's work.
    G.clock = CONFIG.dayLength * 0.32;
    G.inventory.wood = 6;
    G.inventory.stone = 4;
    G.inventory.berry = 5;
    const tree = treeBesidePlayer(G);
    if (tree) {
      tree.hp = 1;
      p.x = tree.x - 62;
      p.y = tree.y + 18;
      p.face = Math.atan2(tree.y - p.y, tree.x - p.x);
      p.swingT = CONFIG.swingTime * 0.55;
      p.swingCooldown = 0.1;
      addFloater(w, tree.x, tree.y - 52, '+2 wood', '#ffd23e');
    }
    G.objective = 'Chop wood and mine stone — build a campfire before night';
  } else if (kind === 'night') {
    // Deep night: a campfire burns beside the player and three wolves close in
    // at the edge of its light.
    G.clock = CONFIG.dayLength * 0.82;
    G.inventory.wood = 11;
    G.inventory.stone = 7;
    G.inventory.berry = 4;
    G.inventory.cooked = 2;
    p.hp = 82;
    p.hunger = 64;
    w.fires.push({ x: p.x + 90, y: p.y - 40, flame: 0 });
    const spots = [
      { x: p.x + 320, y: p.y - 180 },
      { x: p.x - 300, y: p.y - 120 },
      { x: p.x + 260, y: p.y + 210 },
    ];
    for (const s of spots) {
      const wolf = createWolf(s.x, s.y);
      wolf.targetX = p.x;
      wolf.targetY = p.y;
      G.wolves.push(wolf);
    }
    // One wolf already bears an axe mark, so its health bar shows over its head.
    if (G.wolves.length > 0) G.wolves[0].hp = 18;
    G.nightSpawned = true;
    G.objective = 'Night — stay in the firelight, the wolves will not follow';
    addFloater(w, p.x + 90, p.y - 90, 'Campfire lit', '#ffb14e');
  } else if (kind === 'build') {
    // Late morning with a little homestead: fire, shelter and a spike trap, and
    // a pack full enough to show every slot.
    G.clock = CONFIG.dayLength * 0.38;
    G.inventory.wood = 12;
    G.inventory.stone = 8;
    G.inventory.berry = 6;
    G.inventory.cooked = 3;
    w.fires.push({ x: p.x + 110, y: p.y - 50, flame: 0 });
    w.shelters.push({ x: p.x - 110, y: p.y + 40 });
    w.traps.push({ x: p.x + 40, y: p.y + 110, charges: 3 });
    G.stats.fires = 1;
    G.stats.shelters = 1;
    G.objective = 'Fire, shelter and trap ready — gather more before night';
    addFloater(w, p.x - 110, p.y - 10, 'Shelter built', '#9fe08a');
  }

  // Centre the camera on the player, clamped to the world.
  G.camera.x = Math.max(0, Math.min(CONFIG.worldW - CONFIG.canvasW, p.x - CONFIG.canvasW / 2));
  G.camera.y = Math.max(0, Math.min(CONFIG.worldH - CONFIG.canvasH, p.y - CONFIG.canvasH / 2));
}
