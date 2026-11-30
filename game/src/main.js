// WILDHOLLOW — the game itself. This file wires everything together: the loop, the
// state machine (title, play, pause, win, lose), the day and night, the axe, the
// gathering, the building, the wolves and the hunger. The drawing lives in render.js,
// the numbers in config.js; this file decides what happens, frame by frame.
import { CONFIG, daylightAt } from './config.js';
import { mulberry32 } from './random.js';
import { createWorld, nearestNode, spotIsFree, addFloater } from './world.js';
import { createPlayer, updatePlayer, trySwing, swingProgress, takeHit } from './player.js';
import { createWolf, spawnPoint, updateWolf } from './wolf.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { render } from './render.js';
import { shotParams, applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function newGame(seed) {
  const world = createWorld(seed);
  const player = createPlayer(world.spawn.x, world.spawn.y);
  return {
    seed,
    state: 'title', // 'title' | 'play' | 'pause' | 'win' | 'lose'
    world,
    player,
    wolves: [],
    inventory: { wood: 0, stone: 0, berry: 0, cooked: 0 },
    clock: CONFIG.dayLength * 0.3, // the title screen shows a mid-morning clearing
    prevFrac: 0.3,
    day: 1,
    time: 0, // seconds since the page loaded; drives every animation
    camera: { x: world.spawn.x - CONFIG.canvasW / 2, y: world.spawn.y - CONFIG.canvasH / 2 },
    objective: 'Chop wood and mine stone — build a campfire before night',
    toasts: [],
    stats: { daysSurvived: 0, wood: 0, stone: 0, berries: 0, wolves: 0, fires: 0, shelters: 0 },
    buildMenu: false,
    placing: null, // 'Campfire' | 'Shelter' | 'Spike trap' while placing
    placingOk: false,
    nearest: null,
    nightSpawned: false,
    rainPlan: { on: false, from: 0.08, to: 0.5 },
    staged: false,
    input: null,
    audio: null,
  };
}

let G = newGame(7);
G.input = createInput(canvas);
G.audio = createAudio();

function toast(text, life) {
  G.toasts.push({ text, life: life || 4 });
  if (G.toasts.length > 3) G.toasts.shift();
}

// Roll the weather for the day that just dawned: about a third of days rain.
function planWeather(rng) {
  G.rainPlan = { on: rng() < 0.35, from: 0.08, to: 0.52 };
}

// ---- the axe ----

function arcHit(tx, ty, range, halfArc) {
  const p = G.player;
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d > range) return false;
  let diff = Math.atan2(dy, dx) - p.face;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.abs(diff) < halfArc;
}

// The hit lands once, mid-swing: nodes in the arc take a hit, wolves take damage.
function resolveSwing() {
  const p = G.player;
  const range = CONFIG.axeRange;
  const halfArc = CONFIG.axeArc / 2 + 0.3;
  let hitSomething = false;

  for (const n of [...G.world.trees, ...G.world.rocks, ...G.world.bushes]) {
    if (n.hp <= 0) continue;
    if (n.kind === 'bush' && n.regrowT > 0) continue;
    if (!arcHit(n.x, n.y, range + 22, halfArc)) continue;
    hitSomething = true;
    n.hp -= 1;
    if (n.kind === 'tree') {
      G.inventory.wood += CONFIG.treeWood;
      G.stats.wood += CONFIG.treeWood;
      addFloater(G.world, n.x, n.y - 50, `+${CONFIG.treeWood} wood`, '#ffd23e');
      G.audio.chop();
      if (n.hp <= 0) {
        G.inventory.wood += 2;
        G.stats.wood += 2;
        addFloater(G.world, n.x, n.y - 70, 'Tree felled! +2 wood', '#ffd23e');
      }
    } else if (n.kind === 'rock') {
      G.inventory.stone += CONFIG.rockStone;
      G.stats.stone += CONFIG.rockStone;
      addFloater(G.world, n.x, n.y - 40, `+${CONFIG.rockStone} stone`, '#d8d8e0');
      G.audio.chop();
      if (n.hp <= 0) {
        G.inventory.stone += 2;
        G.stats.stone += 2;
        addFloater(G.world, n.x, n.y - 60, 'Rock broken! +2 stone', '#d8d8e0');
      }
    } else {
      G.inventory.berry += CONFIG.bushBerries;
      G.stats.berries += CONFIG.bushBerries;
      n.regrowT = CONFIG.bushRegrow;
      addFloater(G.world, n.x, n.y - 40, `+${CONFIG.bushBerries} berries`, '#ff8aa0');
      G.audio.pickup();
    }
  }

  for (const w of G.wolves) {
    if (w.hp <= 0 || w.state === 'flee') continue;
    if (!arcHit(w.x, w.y, range + 18, halfArc)) continue;
    hitSomething = true;
    w.hp -= CONFIG.axeDamage;
    w.hurtT = 0.25;
    const dx = w.x - p.x;
    const dy = w.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    w.x += (dx / d) * 24;
    w.y += (dy / d) * 24;
    G.audio.yelp();
    addFloater(G.world, w.x, w.y - 30, `-${CONFIG.axeDamage}`, '#ff9a8a');
    if (w.hp <= 0) {
      G.stats.wolves += 1;
      addFloater(G.world, w.x, w.y - 48, 'Wolf driven off!', '#ffe9a8');
    }
  }

  if (!hitSomething) G.audio.swing();
}

// ---- building ----

const BUILD_DEFS = [
  { name: 'Campfire', cost: CONFIG.campfireCost, key: 'Digit1' },
  { name: 'Shelter', cost: CONFIG.shelterCost, key: 'Digit2' },
  { name: 'Spike trap', cost: CONFIG.trapCost, key: 'Digit3' },
];

function canAfford(def) {
  return G.inventory.wood >= def.cost.wood && G.inventory.stone >= def.cost.stone;
}

function placeStructure(def, x, y) {
  G.inventory.wood -= def.cost.wood;
  G.inventory.stone -= def.cost.stone;
  if (def.name === 'Campfire') {
    G.world.fires.push({ x, y, flame: 0 });
    G.stats.fires += 1;
    G.objective = 'Fire lit — cook berries by the fire, build a shelter to heal';
    addFloater(G.world, x, y - 46, 'Campfire lit', '#ffb14e');
    toast('The fire pushes the dark back. Wolves will not cross its light.');
  } else if (def.name === 'Shelter') {
    G.world.shelters.push({ x, y });
    G.stats.shelters += 1;
    addFloater(G.world, x, y - 40, 'Shelter built', '#9fe08a');
    toast('Rest beside the shelter to heal and slow your hunger.');
  } else {
    G.world.traps.push({ x, y, charges: CONFIG.trapCharges });
    addFloater(G.world, x, y - 36, 'Spike trap set', '#d8d8e0');
  }
  G.audio.craft();
  G.placing = null;
}

// ---- the day ----

function startNight() {
  const count = CONFIG.wolvesPerNight(G.day);
  const rng = mulberry32((G.seed * 31 + G.day * 7919) >>> 0);
  for (let i = 0; i < count; i++) {
    const s = spawnPoint(G.world, G.player, rng);
    const wolf = createWolf(s.x, s.y);
    wolf.targetX = G.player.x;
    wolf.targetY = G.player.y;
    G.wolves.push(wolf);
  }
  G.nightSpawned = true;
  toast(`Night falls — ${count} wolves are coming.`, 5);
  G.audio.growl();
  G.audio.rumble();
  G.objective = 'Night — stay in the firelight, the wolves will not follow';
  if (G.world.fires.length === 0) {
    toast('No fire lit. Run, or fight with the axe.', 5);
  }
}

function startDawn() {
  for (const w of G.wolves) {
    if (w.state === 'hunt') w.state = 'flee';
  }
  G.audio.dawn();
  if (G.day <= CONFIG.daysToWin) {
    toast(`Day ${G.day} — the wolves grow bolder tonight.`, 5);
    G.objective = 'Gather and build — the next night brings more wolves';
  }
}

function updateDay(dt) {
  const prev = G.prevFrac;
  G.clock += dt;
  if (G.clock >= CONFIG.dayLength) {
    G.clock -= CONFIG.dayLength;
    G.day += 1;
    G.stats.daysSurvived = Math.min(G.day - 1, CONFIG.daysToWin);
    G.nightSpawned = false;
    planWeather(Math.random);
    if (G.day > CONFIG.daysToWin) {
      endGame(true);
      return;
    }
    startDawn();
  }
  const frac = G.clock / CONFIG.dayLength;
  G.prevFrac = frac;

  // Nightfall: the moment the light drops, the wolves arrive.
  if (!G.nightSpawned && prev < CONFIG.nightStart && frac >= CONFIG.nightStart) {
    startNight();
  }
  // Dawn: any wolf still hunting turns and runs.
  if (prev < CONFIG.nightEnd && frac >= CONFIG.nightEnd) {
    for (const w of G.wolves) {
      if (w.state === 'hunt') w.state = 'flee';
    }
  }

  // Rain follows the day's plan.
  const plan = G.rainPlan;
  G.world.rain.on = plan.on && frac >= plan.from && frac <= plan.to;
}

// ---- eating, hunger, shelter ----

function eat(kind) {
  const p = G.player;
  if (kind === 'berry') {
    if (G.inventory.berry <= 0) return;
    G.inventory.berry -= 1;
    p.hunger = Math.min(CONFIG.playerMaxHunger, p.hunger + CONFIG.berryHunger);
    addFloater(G.world, p.x, p.y - 34, `+${CONFIG.berryHunger} hunger`, '#ff8aa0');
  } else {
    if (G.inventory.cooked <= 0) return;
    G.inventory.cooked -= 1;
    p.hunger = Math.min(CONFIG.playerMaxHunger, p.hunger + CONFIG.cookedHunger);
    p.hp = Math.min(CONFIG.playerMaxHp, p.hp + CONFIG.cookedHeal);
    addFloater(G.world, p.x, p.y - 34, `+${CONFIG.cookedHunger} hunger`, '#ffb14e');
  }
  G.audio.eat();
}

function updateBody(dt) {
  const p = G.player;
  const frac = G.clock / CONFIG.dayLength;
  const night = frac >= CONFIG.nightStart && frac < CONFIG.nightEnd;

  // Near a fire? Near a shelter? Both change what the body does.
  p.nearFire = false;
  p.nearShelter = false;
  for (const f of G.world.fires) {
    const dx = p.x - f.x;
    const dy = p.y - f.y;
    if (dx * dx + dy * dy < 110 * 110) p.nearFire = true;
  }
  for (const s of G.world.shelters) {
    const dx = p.x - s.x;
    const dy = p.y - s.y;
    if (dx * dx + dy * dy < CONFIG.shelterRadius * CONFIG.shelterRadius) p.nearShelter = true;
  }

  const drain = (night ? CONFIG.hungerDrainNight : CONFIG.hungerDrainDay) * (p.nearShelter ? 0.25 : 1);
  p.hunger = Math.max(0, p.hunger - drain * dt);
  if (p.nearShelter && p.hp < CONFIG.playerMaxHp) {
    p.hp = Math.min(CONFIG.playerMaxHp, p.hp + CONFIG.shelterHeal * dt);
  }
  if (p.hunger <= 0) {
    p.hp = Math.max(0, p.hp - CONFIG.starveDrain * dt);
  }
  if (p.hp <= 0) endGame(false);
}

// ---- ending and restarting ----

function endGame(won) {
  G.state = won ? 'win' : 'lose';
  G.stats.daysSurvived = won ? CONFIG.daysToWin : Math.min(G.day - 1, CONFIG.daysToWin);
  if (won) G.audio.win();
  else G.audio.lose();
}

function restart() {
  const seed = G.seed;
  const audio = G.audio;
  const input = G.input;
  G = newGame(seed);
  G.input = input;
  G.audio = audio;
  G.state = 'play';
  planWeather(Math.random);
  window.__game = G;
}

// ---- the frame ----

function updateMouseWorld() {
  const rect = canvas.getBoundingClientRect();
  const sx = CONFIG.canvasW / rect.width;
  const sy = CONFIG.canvasH / rect.height;
  G.input.mouse.wx = G.camera.x + G.input.mouse.x * sx;
  G.input.mouse.wy = G.camera.y + G.input.mouse.y * sy;
}

function updatePlay(dt) {
  const input = G.input;
  const p = G.player;

  updateDay(dt);
  if (G.state !== 'play') return;
  updateBody(dt);
  if (G.state !== 'play') return;

  // Keys that act once per press.
  if (input.wasPressed('KeyM')) G.audio.toggleMute();
  if (input.wasPressed('KeyP') || input.wasPressed('Escape')) {
    G.state = 'pause';
    G.buildMenu = false;
    G.placing = null;
    return;
  }
  if (input.wasPressed('Digit1')) eat('berry');
  if (input.wasPressed('Digit2')) eat('cooked');

  // The build menu: B opens it, 1-3 pick a building, click places it.
  if (input.wasPressed('KeyB')) {
    G.buildMenu = !G.buildMenu;
    if (!G.buildMenu) G.placing = null;
    G.audio.click();
  }
  if (G.buildMenu) {
    for (const def of BUILD_DEFS) {
      if (input.wasPressed(def.key) && canAfford(def)) {
        G.placing = def.name;
        G.audio.click();
      }
    }
    if (G.placing) {
      const m = input.mouse;
      const dx = m.wx - p.x;
      const dy = m.wy - p.y;
      G.placingOk = spotIsFree(G.world, m.wx, m.wy) && dx * dx + dy * dy < 520 * 520;
      if (input.mouse.clicked && G.placingOk) {
        const def = BUILD_DEFS.find((d) => d.name === G.placing);
        placeStructure(def, Math.round(m.wx), Math.round(m.wy));
        G.buildMenu = false;
      }
    }
  }

  // The axe: click or Space swings. E swings too, when something is near —
  // and cooks a berry when standing by a fire with berries to cook.
  const wantSwing = input.mouse.clicked || input.wasPressed('Space');
  if (wantSwing) trySwing(p);
  if (input.wasPressed('KeyE')) {
    if (p.nearFire && G.inventory.berry > 0) {
      G.inventory.berry -= 1;
      G.inventory.cooked += 1;
      G.audio.cook();
      addFloater(G.world, p.x, p.y - 34, '+1 roast', '#ffb14e');
      toast('A berry roasted on the fire. It will fill you far more than raw.');
    } else if (G.nearest) {
      trySwing(p);
    }
  }

  // The hit lands mid-swing.
  if (p.swingT > 0 && !p.swingHitDone && swingProgress(p) >= 0.5) {
    p.swingHitDone = true;
    resolveSwing();
  }

  updatePlayer(p, input, dt);

  // What is the axe pointing at? The nearest living node inside gathering reach.
  G.nearest = nearestNode(G.world, p.x, p.y, 96);

  // Bushes bear again after their regrow time.
  for (const b of G.world.bushes) {
    if (b.regrowT > 0) {
      b.regrowT -= dt;
      if (b.regrowT <= 0) {
        b.hp = 1;
        b.regrowT = 0;
      }
    }
  }

  // The wolves: hunt, bite, die, flee at dawn.
  for (const w of G.wolves) {
    w.targetX = p.x;
    w.targetY = p.y;
    const result = updateWolf(w, p, G.world, dt);
    if (result === 'bite') {
      // takeHit honours the post-bite guard, so a pack cannot land twice at once.
      if (takeHit(p, CONFIG.wolfBite)) {
        G.audio.hurt();
        const dx = p.x - w.x;
        const dy = p.y - w.y;
        const d = Math.hypot(dx, dy) || 1;
        p.x += (dx / d) * 20;
        p.y += (dy / d) * 20;
        addFloater(G.world, p.x, p.y - 34, `-${CONFIG.wolfBite}`, '#ff6b6b');
        if (p.hp <= 0) {
          endGame(false);
          return;
        }
      }
    }
  }
  G.wolves = G.wolves.filter((w) => w.hp > 0 && w.fade > 0);

  // Floating labels and toasts age out.
  for (const fl of G.world.floaters) fl.t += dt;
  G.world.floaters = G.world.floaters.filter((fl) => fl.t < fl.life);
  for (const t of G.toasts) t.life -= dt;
  G.toasts = G.toasts.filter((t) => t.life > 0);

  // Clouds drift; the fire's flame flickers.
  for (const c of G.world.clouds) {
    c.x += c.v * dt;
    if (c.x > CONFIG.worldW + 260) c.x = -260;
  }

  // The camera follows the player and leans toward the mouse, so danger walks
  // into view before it reaches the player.
  const lookX = input.mouse.moved ? Math.cos(p.face) * CONFIG.aimLookahead : 0;
  const lookY = input.mouse.moved ? Math.sin(p.face) * CONFIG.aimLookahead : 0;
  const tx = Math.max(0, Math.min(CONFIG.worldW - CONFIG.canvasW, p.x + lookX - CONFIG.canvasW / 2));
  const ty = Math.max(0, Math.min(CONFIG.worldH - CONFIG.canvasH, p.y + lookY - CONFIG.canvasH / 2));
  const k = 1 - Math.exp(-8 * dt);
  G.camera.x += (tx - G.camera.x) * k;
  G.camera.y += (ty - G.camera.y) * k;

  const frac = G.clock / CONFIG.dayLength;
  const night = frac >= CONFIG.nightStart && frac < CONFIG.nightEnd;
  G.audio.update(dt, night, G.world.rain.on);
}

function frame(t) {
  requestAnimationFrame(frame);

  // A staged screenshot is a pose, not live play: render the frozen scene and
  // tell the screenshot tool it is settled, without letting the swing finish,
  // the floaters fade or the wolves close in before the picture is taken.
  if (G.staged) {
    render(ctx, G);
    window.__shotReady = true;
    return;
  }

  const now = t / 1000;
  let dt = Math.min(0.05, now - (G.lastT || now));
  G.lastT = now;
  G.time += dt;

  if (G.state === 'title') {
    // The title screen pans slowly over the clearing behind the text.
    const s = G.world.spawn;
    G.camera.x = s.x - CONFIG.canvasW / 2 + Math.sin(G.time * 0.07) * 130;
    G.camera.y = s.y - CONFIG.canvasH / 2 + Math.cos(G.time * 0.05) * 80;
    G.camera.x = Math.max(0, Math.min(CONFIG.worldW - CONFIG.canvasW, G.camera.x));
    G.camera.y = Math.max(0, Math.min(CONFIG.worldH - CONFIG.canvasH, G.camera.y));
    if (G.input.mouse.clicked || G.input.wasPressed('Space') || G.input.wasPressed('Enter')) {
      G.audio.unlock();
      G.audio.click();
      G.input.reset();
      G.state = 'play';
      G.clock = 0;
      G.prevFrac = 0;
      planWeather(Math.random);
      toast('Day 1 — gather wood and stone before dark.', 5);
    }
  } else if (G.state === 'play') {
    updateMouseWorld();
    updatePlay(dt);
  } else if (G.state === 'pause') {
    if (G.input.wasPressed('KeyP') || G.input.wasPressed('Escape') || G.input.mouse.clicked) {
      G.state = 'play';
    }
  } else if (G.state === 'win' || G.state === 'lose') {
    if (G.input.wasPressed('KeyR') || G.input.mouse.clicked) restart();
  }

  render(ctx, G);
  G.input.endFrame();

  if (G.staged && !window.__shotReady) window.__shotReady = true;
}

// ---- boot ----

window.__game = G;
const params = shotParams();
if (params.shot) {
  G.seed = params.seed;
  const fresh = newGame(params.seed);
  fresh.input = G.input;
  fresh.audio = G.audio;
  G = fresh;
  window.__game = G;
  applyShot(G, params.shot);
  G.staged = true;
}
requestAnimationFrame(frame);
