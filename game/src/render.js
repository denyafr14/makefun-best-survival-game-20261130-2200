// WILDHOLLOW — everything the eye sees: the ground, the trees, the player, the wolves,
// the firelight, the HUD and the title and end screens. The game state lives in main.js;
// this file only turns it into pictures, one frame at a time.
import { CONFIG, PALETTE, daylightAt } from './config.js';

// A rounded rectangle path, for HUD panels and bars.
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Text with a dark outline, so it stays legible over grass, firelight and night.
function label(ctx, str, x, y, size, color, align, weight) {
  ctx.font = `${weight || 700} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(10, 14, 8, 0.85)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color || PALETTE.hudText;
  ctx.fillText(str, x, y);
}

// A bar with a dark backing, a coloured fill and a white value on top.
function bar(ctx, x, y, w, h, frac, fill, back, text) {
  frac = Math.max(0, Math.min(1, frac));
  rr(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = back;
  ctx.fill();
  if (frac > 0) {
    rr(ctx, x + 2, y + 2, (w - 4) * frac, h - 4, (h - 4) / 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,244,214,0.5)';
  ctx.lineWidth = 1.5;
  rr(ctx, x, y, w, h, h / 2);
  ctx.stroke();
  if (text) label(ctx, text, x + w / 2, y + h / 2 + 0.5, 13, '#ffffff', 'center');
}

// ---- world drawing ----

function drawTree(ctx, n, time) {
  const sway = Math.sin(time * 0.9 + n.sway) * 2.5 * n.size;
  const x = n.x;
  const y = n.y;
  const s = n.size;
  // Soft shadow on the grass.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(x + 4, y + 6, 26 * s, 9 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // Trunk.
  ctx.fillStyle = PALETTE.trunk;
  ctx.fillRect(x - 5 * s, y - 26 * s, 10 * s, 30 * s);
  ctx.fillStyle = PALETTE.trunkDark;
  ctx.fillRect(x + 1 * s, y - 26 * s, 4 * s, 30 * s);
  // Canopy: three overlapping crowns, the top one catching the light.
  ctx.fillStyle = n.tint > 0.5 ? PALETTE.leafDark : PALETTE.leaf;
  ctx.beginPath();
  ctx.arc(x + sway - 16 * s, y - 30 * s, 17 * s, 0, Math.PI * 2);
  ctx.arc(x + sway + 16 * s, y - 30 * s, 17 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = n.tint > 0.5 ? PALETTE.leaf : PALETTE.leafLight;
  ctx.beginPath();
  ctx.arc(x + sway, y - 44 * s, 21 * s, 0, Math.PI * 2);
  ctx.fill();
  // A chopped tree leans: its remaining hits show as pale axe marks.
  if (n.hp < n.maxHp) {
    ctx.fillStyle = 'rgba(255, 240, 200, 0.9)';
    for (let i = 0; i < n.maxHp - n.hp; i++) {
      ctx.fillRect(x - 8 * s + i * 6 * s, y - 12 * s, 3 * s, 8 * s);
    }
  }
}

function drawRock(ctx, n) {
  const x = n.x;
  const y = n.y;
  const s = n.size;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(x + 3, y + 8, 24 * s, 8 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.rockDark;
  ctx.beginPath();
  ctx.moveTo(x - 24 * s, y + 8 * s);
  ctx.lineTo(x - 12 * s, y - 18 * s);
  ctx.lineTo(x + 10 * s, y - 22 * s);
  ctx.lineTo(x + 24 * s, y + 8 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = n.tint > 0.5 ? PALETTE.rock : '#9a9aa2';
  ctx.beginPath();
  ctx.moveTo(x - 20 * s, y + 6 * s);
  ctx.lineTo(x - 10 * s, y - 16 * s);
  ctx.lineTo(x + 8 * s, y - 18 * s);
  ctx.lineTo(x + 18 * s, y + 6 * s);
  ctx.closePath();
  ctx.fill();
  if (n.hp < n.maxHp) {
    ctx.fillStyle = 'rgba(255, 240, 200, 0.9)';
    for (let i = 0; i < n.maxHp - n.hp; i++) {
      ctx.fillRect(x - 12 * s + i * 8 * s, y - 8 * s, 3 * s, 6 * s);
    }
  }
}

function drawBush(ctx, n, time) {
  const x = n.x;
  const y = n.y;
  const s = n.size;
  const sway = Math.sin(time * 1.1 + n.sway) * 1.5;
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath();
  ctx.ellipse(x + 3, y + 5, 20 * s, 7 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.berryBush;
  ctx.beginPath();
  ctx.arc(x + sway - 10 * s, y - 6 * s, 11 * s, 0, Math.PI * 2);
  ctx.arc(x + sway + 10 * s, y - 6 * s, 11 * s, 0, Math.PI * 2);
  ctx.arc(x + sway, y - 13 * s, 13 * s, 0, Math.PI * 2);
  ctx.fill();
  // Berries show while the bush bears, and vanish when it has been picked.
  if (n.hp > 0 && n.regrowT <= 0) {
    ctx.fillStyle = PALETTE.berry;
    const spots = [[-8, -12], [6, -16], [12, -6], [-2, -4], [0, -20]];
    for (const [bx, by] of spots) {
      ctx.beginPath();
      ctx.arc(x + sway + bx * s, y + by * s, 3.4 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawFire(ctx, f, time) {
  const x = f.x;
  const y = f.y;
  // Stone ring.
  ctx.fillStyle = PALETTE.rockDark;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 20, y + Math.sin(a) * 12, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Logs.
  ctx.strokeStyle = PALETTE.trunkDark;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 12, y + 4);
  ctx.lineTo(x + 12, y - 4);
  ctx.moveTo(x - 12, y - 4);
  ctx.lineTo(x + 12, y + 4);
  ctx.stroke();
  // Flames: three tongues that flicker on their own phases.
  const flick = (p, h, w) => {
    const t = time * 7 + p;
    const hh = h * (0.85 + 0.3 * Math.sin(t * 1.7) * Math.sin(t * 0.6 + 1));
    ctx.beginPath();
    ctx.moveTo(x - w, y - 2);
    ctx.quadraticCurveTo(x - w * 0.4, y - hh * 0.6, x + Math.sin(t) * 3, y - hh);
    ctx.quadraticCurveTo(x + w * 0.4, y - hh * 0.6, x + w, y - 2);
    ctx.closePath();
    ctx.fill();
  };
  ctx.fillStyle = PALETTE.fireEdge;
  flick(0, 34, 13);
  ctx.fillStyle = PALETTE.fireMid;
  flick(2, 26, 9);
  ctx.fillStyle = PALETTE.fireCore;
  flick(4, 17, 5);
  // Embers rising.
  ctx.fillStyle = 'rgba(255, 190, 80, 0.8)';
  for (let i = 0; i < 4; i++) {
    const p = (time * 0.5 + i * 0.25) % 1;
    ctx.beginPath();
    ctx.arc(x + Math.sin(i * 7 + time) * 8, y - 10 - p * 46, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawShelter(ctx, s) {
  const x = s.x;
  const y = s.y;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(x, y + 10, 40, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // A lean-to: slanted log roof over a bed of leaves.
  ctx.fillStyle = '#4c7a35';
  ctx.beginPath();
  ctx.ellipse(x, y + 6, 30, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.shelterWood;
  ctx.beginPath();
  ctx.moveTo(x - 38, y + 4);
  ctx.lineTo(x + 38, y + 4);
  ctx.lineTo(x + 26, y - 26);
  ctx.lineTo(x - 26, y - 26);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8f6238';
  for (let i = -2; i <= 2; i++) {
    ctx.fillRect(x + i * 14 - 3, y - 24, 6, 26);
  }
  ctx.strokeStyle = '#5d3d1e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 38, y + 4);
  ctx.lineTo(x + 38, y + 4);
  ctx.stroke();
}

function drawTrap(ctx, t) {
  const x = t.x;
  const y = t.y;
  ctx.strokeStyle = '#c9c9c9';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6);
    ctx.lineTo(x + Math.cos(a) * 20, y + Math.sin(a) * 20);
    ctx.stroke();
  }
  ctx.fillStyle = '#8a6b46';
  ctx.beginPath();
  ctx.arc(x, y, 6, 0, Math.PI * 2);
  ctx.fill();
  // Spent charges show as snapped, darkened spikes.
  if (t.charges < CONFIG.trapCharges) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.arc(x, y, 20, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, p, time) {
  const x = p.x;
  const y = p.y;
  const bob = p.moving ? Math.sin(p.stepT) * 2 : Math.sin(time * 2) * 0.8;
  const flash = p.hurtT > 0 && Math.floor(time * 16) % 2 === 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x, y + 14, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y + bob * 0.4);
  if (flash) ctx.globalAlpha = 0.45;
  // Legs.
  ctx.fillStyle = '#4a3626';
  const legSwing = p.moving ? Math.sin(p.stepT) * 4 : 0;
  ctx.fillRect(-7, 6 + legSwing * 0.4, 6, 9);
  ctx.fillRect(1, 6 - legSwing * 0.4, 6, 9);
  // Tunic.
  ctx.fillStyle = PALETTE.playerTunic;
  rr(ctx, -11, -8, 22, 18, 7);
  ctx.fill();
  ctx.fillStyle = '#356b42';
  ctx.fillRect(-11, 4, 22, 4);
  // Head and hair.
  ctx.fillStyle = PALETTE.playerSkin;
  ctx.beginPath();
  ctx.arc(0, -16, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.playerHair;
  ctx.beginPath();
  ctx.arc(0, -18, 9, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-9, -19, 18, 3);
  // The axe, swung around the facing angle. Mid-swing it sweeps forward.
  const prog = p.swingT > 0 ? 1 - p.swingT / CONFIG.swingTime : 0;
  const swingArc = p.swingT > 0 ? -1.1 + prog * 2.2 : 0;
  const ang = p.face + swingArc;
  ctx.save();
  ctx.rotate(ang);
  ctx.translate(14, 0);
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-8, 0);
  ctx.lineTo(10, 0);
  ctx.stroke();
  ctx.fillStyle = '#c9ced6';
  ctx.beginPath();
  ctx.moveTo(10, -7);
  ctx.lineTo(19, 0);
  ctx.lineTo(10, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

function drawWolf(ctx, w, time) {
  const x = w.x;
  const y = w.y;
  const bob = Math.sin(time * 10 + w.paceT * 5) * 1.5;
  const flash = w.hurtT > 0;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(x, y + 10, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.globalAlpha = w.fade;
  if (flash) ctx.globalAlpha *= 0.6;
  const face = Math.atan2(w.targetY - y, w.targetX - x);
  ctx.translate(x, y + bob * 0.3);
  ctx.rotate(face);
  // Tail.
  ctx.strokeStyle = PALETTE.wolfDark;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-20, 0);
  ctx.quadraticCurveTo(-30, -6 + Math.sin(time * 4 + w.paceT) * 4, -34, 2);
  ctx.stroke();
  // Body: a touch larger than life, so the threat reads at a glance even shrunk.
  ctx.fillStyle = flash ? '#a8adb8' : PALETTE.wolfFur;
  ctx.beginPath();
  ctx.ellipse(0, 0, 24, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head, ears, snout.
  ctx.beginPath();
  ctx.arc(20, 0, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.wolfDark;
  ctx.beginPath();
  ctx.moveTo(14, -8);
  ctx.lineTo(18, -17);
  ctx.lineTo(22, -8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.wolfFur;
  ctx.beginPath();
  ctx.ellipse(30, 0, 6, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // The eyes glow red at night, so the threat reads in the dark.
  ctx.fillStyle = PALETTE.wolfEye;
  ctx.beginPath();
  ctx.arc(22, -4, 2.4, 0, Math.PI * 2);
  ctx.arc(22, 4, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Health bar, only while wounded.
  if (w.hp < w.maxHp && w.fade > 0.5) {
    const bw = 36;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x - bw / 2, y - 30, bw, 5);
    ctx.fillStyle = '#e5484d';
    ctx.fillRect(x - bw / 2 + 1, y - 29, (bw - 2) * (w.hp / w.maxHp), 3);
  }
}

// ---- HUD ----

function drawHud(ctx, G) {
  const W = CONFIG.canvasW;
  const p = G.player;
  const inv = G.inventory;

  // Top-left: health and hunger.
  rr(ctx, 14, 12, 250, 64, 10);
  ctx.fillStyle = PALETTE.hudBg;
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 1.5;
  rr(ctx, 14, 12, 250, 64, 10);
  ctx.stroke();
  label(ctx, 'HP', 20, 30, 12, '#ff8a8a');
  bar(ctx, 52, 22, 192, 16, p.hp / CONFIG.playerMaxHp, PALETTE.hpBar, PALETTE.hpBarBack, `${Math.ceil(p.hp)}`);
  label(ctx, 'FOOD', 20, 56, 12, '#f5c86b');
  bar(ctx, 52, 48, 192, 16, p.hunger / CONFIG.playerMaxHunger, PALETTE.hungerBar, PALETTE.hungerBarBack, `${Math.ceil(p.hunger)}`);
  if (p.hunger < 25) {
    const pulse = 0.5 + 0.5 * Math.sin(G.time * 6);
    label(ctx, 'HUNGRY — eat! (press 1)', 270, 58, 14, `rgba(255, 200, 90, ${0.6 + 0.4 * pulse})`);
  }

  // Top-center: the day and a sun/moon dial that shows where the day stands.
  const frac = G.clock / CONFIG.dayLength;
  rr(ctx, W / 2 - 130, 12, 260, 52, 10);
  ctx.fillStyle = PALETTE.hudBg;
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudBorder;
  rr(ctx, W / 2 - 130, 12, 260, 52, 10);
  ctx.stroke();
  label(ctx, `DAY ${G.day} / ${CONFIG.daysToWin}`, W / 2, 30, 17, PALETTE.hudText, 'center');
  // The dial: an arc, with a sun by day and a moon by night riding along it.
  ctx.strokeStyle = 'rgba(255,244,214,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(W / 2, 66, 26, Math.PI, 0);
  ctx.stroke();
  const dialA = Math.PI * (1 - frac);
  const dx = W / 2 + Math.cos(dialA) * 26;
  const dy = 66 - Math.sin(dialA) * 26;
  const night = frac >= CONFIG.nightStart && frac < CONFIG.nightEnd;
  ctx.fillStyle = night ? '#e8e8f2' : '#ffd23e';
  ctx.beginPath();
  ctx.arc(dx, dy, 7, 0, Math.PI * 2);
  ctx.fill();
  if (night) {
    ctx.fillStyle = PALETTE.hudBg;
    ctx.beginPath();
    ctx.arc(dx + 3, dy - 2, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Top-right: weather and sound.
  rr(ctx, W - 164, 12, 150, 40, 10);
  ctx.fillStyle = PALETTE.hudBg;
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudBorder;
  rr(ctx, W - 164, 12, 150, 40, 10);
  ctx.stroke();
  const weather = G.world.rain.on ? 'Rain' : night ? 'Night' : 'Clear';
  label(ctx, weather, W - 152, 32, 14, PALETTE.hudText);
  label(ctx, G.audio.muted ? 'MUTED' : 'SOUND', W - 66, 32, 11, 'rgba(255,244,214,0.7)', 'center');

  // Objective line under the bars.
  label(ctx, G.objective, 16, 92, 15, 'rgba(255, 244, 214, 0.95)');

  // Toasts: short messages that fade below the objective.
  let ty = 116;
  for (const t of G.toasts) {
    const a = Math.min(1, t.life * 2);
    label(ctx, t.text, 16, ty, 15, `rgba(255, 220, 130, ${a})`);
    ty += 22;
  }

  // Bottom: the inventory bar — four slots with drawn icons and counts.
  // The icons are drawn, never emoji, so they read the same in every browser.
  const drawSlotIcon = (kind, cx, cy) => {
    if (kind === 'wood') {
      ctx.fillStyle = '#7a5230';
      ctx.fillRect(cx - 9, cy - 4, 18, 8);
      ctx.fillStyle = '#a9804f';
      ctx.beginPath();
      ctx.arc(cx + 9, cy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#5d3d1e';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx + 9, cy, 2, 0, Math.PI * 2);
      ctx.stroke();
    } else if (kind === 'stone') {
      ctx.fillStyle = '#8d8d94';
      ctx.beginPath();
      ctx.moveTo(cx - 9, cy + 6);
      ctx.lineTo(cx - 3, cy - 7);
      ctx.lineTo(cx + 8, cy - 4);
      ctx.lineTo(cx + 9, cy + 6);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'berry') {
      ctx.fillStyle = '#c73e4e';
      for (const [bx, by] of [[-5, 2], [4, -3], [5, 5]]) {
        ctx.beginPath();
        ctx.arc(cx + bx, cy + by, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Roast: a brown drumstick with its bone.
      ctx.fillStyle = '#8a5a30';
      ctx.beginPath();
      ctx.ellipse(cx - 1, cy + 1, 8, 6, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e8dcc8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx + 5, cy - 3);
      ctx.lineTo(cx + 11, cy - 8);
      ctx.stroke();
      ctx.fillStyle = '#e8dcc8';
      ctx.beginPath();
      ctx.arc(cx + 12, cy - 9, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  const slots = [
    { kind: 'wood', n: inv.wood, name: 'Wood' },
    { kind: 'stone', n: inv.stone, name: 'Stone' },
    { kind: 'berry', n: inv.berry, name: 'Berry' },
    { kind: 'cooked', n: inv.cooked, name: 'Roast' },
  ];
  const bw = 74;
  const gap = 8;
  const total = slots.length * bw + (slots.length - 1) * gap;
  let sx = (W - total) / 2;
  const sy = CONFIG.canvasH - 70;
  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    rr(ctx, sx, sy, bw, 50, 9);
    ctx.fillStyle = PALETTE.hudBg;
    ctx.fill();
    ctx.strokeStyle = i === 2 && inv.berry > 0 ? 'rgba(255, 200, 90, 0.8)' : PALETTE.hudBorder;
    rr(ctx, sx, sy, bw, 50, 9);
    ctx.stroke();
    drawSlotIcon(s.kind, sx + 18, sy + 17);
    label(ctx, `${s.n}`, sx + 48, sy + 17, 17, PALETTE.hudText, 'center');
    label(ctx, s.name, sx + bw / 2, sy + 38, 11, 'rgba(255,244,214,0.75)', 'center');
    sx += bw + gap;
  }
  label(ctx, '[1] eat berry  [2] eat roast  [B] build  [E] gather / cook  [P] pause', W / 2, CONFIG.canvasH - 14, 12, 'rgba(255,244,214,0.6)', 'center');

  // Build menu: a panel on the right while B is held open.
  if (G.buildMenu) {
    const bx = W - 300;
    const by = 84;
    rr(ctx, bx, by, 286, 218, 12);
    ctx.fillStyle = 'rgba(12, 18, 10, 0.88)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.hudBorder;
    ctx.lineWidth = 1.5;
    rr(ctx, bx, by, 286, 218, 12);
    ctx.stroke();
    label(ctx, 'BUILD  (click or press 1-3)', bx + 16, by + 22, 15, PALETTE.hudText);
    const opts = [
      { n: '1', kind: 'fire', name: 'Campfire', cost: '5 wood + 3 stone', can: inv.wood >= 5 && inv.stone >= 3, desc: 'Lights the night, cooks berries, keeps wolves out' },
      { n: '2', kind: 'shelter', name: 'Shelter', cost: '8 wood + 4 stone', can: inv.wood >= 8 && inv.stone >= 4, desc: 'Rest beside it to heal and slow hunger' },
      { n: '3', kind: 'trap', name: 'Spike trap', cost: '4 wood + 2 stone', can: inv.wood >= 4 && inv.stone >= 2, desc: 'Hurts wolves that step on it (3 charges)' },
    ];
    const drawBuildIcon = (kind, cx, cy) => {
      if (kind === 'fire') {
        ctx.fillStyle = '#ff8a2a';
        ctx.beginPath();
        ctx.moveTo(cx - 7, cy + 6);
        ctx.quadraticCurveTo(cx - 7, cy - 6, cx, cy - 10);
        ctx.quadraticCurveTo(cx + 7, cy - 6, cx + 7, cy + 6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffd23e';
        ctx.beginPath();
        ctx.moveTo(cx - 3.5, cy + 6);
        ctx.quadraticCurveTo(cx - 3.5, cy - 2, cx, cy - 5);
        ctx.quadraticCurveTo(cx + 3.5, cy - 2, cx + 3.5, cy + 6);
        ctx.closePath();
        ctx.fill();
      } else if (kind === 'shelter') {
        ctx.fillStyle = '#7a5230';
        ctx.beginPath();
        ctx.moveTo(cx - 10, cy + 7);
        ctx.lineTo(cx + 10, cy + 7);
        ctx.lineTo(cx, cy - 9);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.strokeStyle = '#c9c9c9';
        ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + 0.4;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * 3, cy + Math.sin(a) * 3);
          ctx.lineTo(cx + Math.cos(a) * 9, cy + Math.sin(a) * 9);
          ctx.stroke();
        }
      }
    };
    let oy = by + 52;
    for (const o of opts) {
      drawBuildIcon(o.kind, bx + 18, oy);
      label(ctx, `${o.n}. ${o.name}`, bx + 38, oy - 6, 15, o.can ? PALETTE.hudText : 'rgba(255,244,214,0.45)');
      label(ctx, o.cost, bx + 38, oy + 12, 12, o.can ? '#ffd23e' : 'rgba(255,244,214,0.4)');
      label(ctx, o.desc, bx + 16, oy + 32, 11.5, 'rgba(255,244,214,0.65)');
      oy += 56;
    }
    label(ctx, 'Move the mouse to place, click to build, B to close', bx + 16, by + 202, 11.5, 'rgba(255,244,214,0.6)');
  }

  // Build ghost: the outline that follows the mouse while placing.
  if (G.placing) {
    const m = G.input.mouse;
    const wx = m.wx;
    const wy = m.wy;
    const ok = G.placingOk;
    ctx.save();
    ctx.globalAlpha = 0.75;
    ctx.strokeStyle = ok ? '#7dff8a' : '#ff6b6b';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(wx, wy, 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    label(ctx, ok ? G.placing : 'Too close to something', wx, wy - 42, 13, ok ? '#7dff8a' : '#ff6b6b', 'center');
  }
}

// ---- screens ----

function drawTitle(ctx, G) {
  const W = CONFIG.canvasW;
  const H = CONFIG.canvasH;
  ctx.fillStyle = 'rgba(8, 14, 8, 0.55)';
  ctx.fillRect(0, 0, W, H);
  label(ctx, 'WILDHOLLOW', W / 2, 168, 74, '#ffe9a8', 'center', 800);
  label(ctx, 'Survive three days in the hollow.', W / 2, 224, 22, PALETTE.hudText, 'center');
  label(ctx, 'Gather wood and stone. Build a fire before dark. The wolves come at night.', W / 2, 256, 17, 'rgba(255,244,214,0.85)', 'center');
  rr(ctx, W / 2 - 150, 300, 300, 56, 12);
  ctx.fillStyle = '#3f7d4e';
  ctx.fill();
  ctx.strokeStyle = '#ffe9a8';
  ctx.lineWidth = 2;
  rr(ctx, W / 2 - 150, 300, 300, 56, 12);
  ctx.stroke();
  const pulse = 0.75 + 0.25 * Math.sin(G.time * 3);
  label(ctx, '▶  CLICK TO BEGIN', W / 2, 329, 22, `rgba(255, 244, 214, ${pulse})`, 'center');
  const lines = [
    'WASD / arrows — move      Mouse — aim      Click / Space — swing axe',
    'E — gather, cook at a fire      B — build (fire, shelter, trap)',
    '1 — eat a berry      2 — eat a roast      P — pause      M — sound',
    'Eat before hunger empties. A shelter heals. A fire keeps the wolves out.',
  ];
  let y = 400;
  for (const l of lines) {
    label(ctx, l, W / 2, y, 15, 'rgba(255,244,214,0.9)', 'center');
    y += 28;
  }
  label(ctx, 'A game about the trade every survivor makes: spend the day to live the night.', W / 2, H - 30, 13, 'rgba(255,244,214,0.55)', 'center');
}

function drawEnd(ctx, G, won) {
  const W = CONFIG.canvasW;
  const H = CONFIG.canvasH;
  ctx.fillStyle = won ? 'rgba(10, 24, 10, 0.6)' : 'rgba(24, 8, 8, 0.62)';
  ctx.fillRect(0, 0, W, H);
  label(ctx, won ? 'YOU SURVIVED' : 'THE HOLLOW KEEPS YOU', W / 2, 190, 56, won ? '#ffe9a8' : '#ff9a8a', 'center', 800);
  label(
    ctx,
    won
      ? 'Three dawns, and you are still standing. The hollow is yours now.'
      : G.player.hp <= 0
        ? 'The wolves had the last word — or the cold did.'
        : 'Hunger emptied you before the third dawn.',
    W / 2,
    246,
    18,
    PALETTE.hudText,
    'center',
  );
  const s = G.stats;
  const rows = [
    `Days survived: ${s.daysSurvived} / ${CONFIG.daysToWin}`,
    `Wood gathered: ${s.wood}      Stone gathered: ${s.stone}      Berries picked: ${s.berries}`,
    `Wolves driven off: ${s.wolves}      Fires built: ${s.fires}      Shelters built: ${s.shelters}`,
  ];
  let y = 310;
  for (const r of rows) {
    label(ctx, r, W / 2, y, 17, PALETTE.hudText, 'center');
    y += 30;
  }
  label(ctx, 'Press R to play again', W / 2, 440, 18, '#ffd23e', 'center');
}

// ---- the frame ----

export function render(ctx, G) {
  const W = CONFIG.canvasW;
  const H = CONFIG.canvasH;
  const cam = G.camera;
  const frac = G.clock / CONFIG.dayLength;
  const light = daylightAt(frac);
  const night = frac >= CONFIG.nightStart && frac < CONFIG.nightEnd;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = PALETTE.grassA;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.translate(-Math.round(cam.x), -Math.round(cam.y));

  // Ground patches and dirt clearings.
  for (const p of G.world.patches) {
    ctx.fillStyle = p.c;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const d of G.world.dirtSpots) {
    ctx.fillStyle = 'rgba(138, 107, 70, 0.35)';
    ctx.beginPath();
    ctx.ellipse(d.x, d.y, d.r, d.r * 0.7, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Old stumps: flat-topped, ringed, half sunk into the grass.
  for (const s of G.world.stumps) {
    if (s.x < cam.x - 20 || s.x > cam.x + W + 20 || s.y < cam.y - 20 || s.y > cam.y + H + 20) continue;
    ctx.fillStyle = '#5d3d1e';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, s.r, s.r * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a9804f';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y - 2, s.r * 0.7, s.r * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(93, 61, 30, 0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y - 2, s.r * 0.4, s.r * 0.28, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Grass tufts and flowers.
  ctx.strokeStyle = 'rgba(40, 90, 30, 0.55)';
  ctx.lineWidth = 1.5;
  for (const t of G.world.tufts) {
    if (t.x < cam.x - 20 || t.x > cam.x + W + 20 || t.y < cam.y - 20 || t.y > cam.y + H + 20) continue;
    ctx.beginPath();
    ctx.moveTo(t.x - 4 * t.s, t.y);
    ctx.lineTo(t.x - 2 * t.s, t.y - 7 * t.s);
    ctx.moveTo(t.x, t.y);
    ctx.lineTo(t.x, t.y - 8 * t.s);
    ctx.moveTo(t.x + 4 * t.s, t.y);
    ctx.lineTo(t.x + 2 * t.s, t.y - 7 * t.s);
    ctx.stroke();
  }
  for (const f of G.world.flowers) {
    if (f.x < cam.x - 10 || f.x > cam.x + W + 10 || f.y < cam.y - 10 || f.y > cam.y + H + 10) continue;
    ctx.fillStyle = f.c;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Everything that stands, drawn back to front by its feet.
  const drawables = [];
  for (const n of G.world.trees) if (n.hp > 0) drawables.push({ y: n.y, f: () => drawTree(ctx, n, G.time) });
  for (const n of G.world.rocks) if (n.hp > 0) drawables.push({ y: n.y, f: () => drawRock(ctx, n) });
  for (const n of G.world.bushes) drawables.push({ y: n.y, f: () => drawBush(ctx, n, G.time) });
  for (const t of G.world.traps) drawables.push({ y: t.y, f: () => drawTrap(ctx, t) });
  for (const s of G.world.shelters) drawables.push({ y: s.y, f: () => drawShelter(ctx, s) });
  for (const f of G.world.fires) drawables.push({ y: f.y, f: () => drawFire(ctx, f, G.time) });
  for (const w of G.wolves) drawables.push({ y: w.y, f: () => drawWolf(ctx, w, G.time) });
  drawables.push({ y: G.player.y, f: () => drawPlayer(ctx, G.player, G.time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.f();

  // Floating +2 wood / +1 berry labels, fading as they rise.
  for (const fl of G.world.floaters) {
    const a = Math.max(0, 1 - fl.t / fl.life);
    ctx.save();
    ctx.globalAlpha = a;
    label(ctx, fl.text, fl.x, fl.y - fl.t * 34, 15, fl.color, 'center');
    ctx.restore();
  }

  // The nearest node gets a soft ring, so the player always knows what E will hit.
  if (G.state === 'play' && G.nearest) {
    const n = G.nearest;
    ctx.strokeStyle = 'rgba(255, 244, 214, 0.65)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(n.x, n.y, 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.restore();

  // Drifting clouds, brighter by day.
  ctx.save();
  ctx.globalAlpha = 0.16 * light + 0.05;
  ctx.fillStyle = '#ffffff';
  for (const c of G.world.clouds) {
    const sx = ((c.x - cam.x * 0.4) % (W + 300) + W + 300) % (W + 300) - 150;
    const sy = ((c.y - cam.y * 0.4) % (H + 200) + H + 200) % (H + 200) - 100;
    ctx.beginPath();
    ctx.ellipse(sx, sy, c.s, c.s * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Night: a dark wash with holes of light around the player and every fire.
  if (light < 0.98) {
    const dark = document.createElement('canvas');
    dark.width = W;
    dark.height = H;
    const dctx = dark.getContext('2d');
    dctx.fillStyle = `rgba(8, 12, 34, ${0.62 * (1 - light)})`;
    dctx.fillRect(0, 0, W, H);
    dctx.globalCompositeOperation = 'destination-out';
    const hole = (sx, sy, r, strength) => {
      const g = dctx.createRadialGradient(sx, sy, r * 0.15, sx, sy, r);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      dctx.fillStyle = g;
      dctx.beginPath();
      dctx.arc(sx, sy, r, 0, Math.PI * 2);
      dctx.fill();
    };
    hole(G.player.x - cam.x, G.player.y - cam.y, 170, 0.9);
    for (const f of G.world.fires) {
      hole(f.x - cam.x, f.y - cam.y, CONFIG.campfireLight, 0.95);
    }
    ctx.drawImage(dark, 0, 0);
    // Fireflies, only when it is dark enough to see them.
    if (light < 0.5) {
      for (const ff of G.world.fireflies) {
        const sx = ff.x - cam.x;
        const sy = ff.y - cam.y;
        if (sx < -10 || sx > W + 10 || sy < -10 || sy > H + 10) continue;
        const glow = 0.35 + 0.65 * Math.abs(Math.sin(G.time * 1.4 * ff.s + ff.p));
        ctx.fillStyle = `rgba(220, 255, 130, ${glow * 0.9})`;
        ctx.beginPath();
        ctx.arc(sx + Math.sin(G.time * 0.7 + ff.p) * 12, sy + Math.cos(G.time * 0.9 + ff.p) * 8, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Rain streaks over everything.
  if (G.world.rain.on) {
    ctx.strokeStyle = 'rgba(180, 200, 230, 0.35)';
    ctx.lineWidth = 1.5;
    const drops = 90;
    for (let i = 0; i < drops; i++) {
      const rx = ((i * 137.5 + G.time * 320) % (W + 40)) - 20;
      const ry = ((i * 89.3 + G.time * 520) % (H + 40)) - 20;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 4, ry + 13);
      ctx.stroke();
    }
  }

  // A soft vignette, and a red flash while hurt.
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
  if (G.player.hurtT > 0.12) {
    ctx.fillStyle = `rgba(200, 30, 30, ${Math.min(0.3, G.player.hurtT * 0.5)})`;
    ctx.fillRect(0, 0, W, H);
  }

  if (G.state === 'play' || G.state === 'pause') drawHud(ctx, G);
  if (G.state === 'title') drawTitle(ctx, G);
  if (G.state === 'pause') {
    ctx.fillStyle = 'rgba(8, 14, 8, 0.55)';
    ctx.fillRect(0, 0, W, H);
    label(ctx, 'PAUSED', W / 2, H / 2 - 20, 48, PALETTE.hudText, 'center', 800);
    label(ctx, 'Press P to keep playing', W / 2, H / 2 + 30, 17, 'rgba(255,244,214,0.85)', 'center');
  }
  if (G.state === 'win') drawEnd(ctx, G, true);
  if (G.state === 'lose') drawEnd(ctx, G, false);
}
