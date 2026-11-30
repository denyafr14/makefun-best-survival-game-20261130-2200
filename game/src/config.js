// WILDHOLLOW — tuning numbers. Every balance value the game uses lives in this one file,
// so a tweak never means hunting through the draw code or the AI.
export const CONFIG = {
  canvasW: 1280,
  canvasH: 720,
  worldW: 2600,
  worldH: 1800,

  // One in-game day, in real seconds. 3 days survived wins the game.
  dayLength: 100,
  duskStart: 0.62, // fraction of the day when the light starts to fall
  nightStart: 0.70, // fraction when it is fully night and the wolves come
  nightEnd: 0.95, // fraction when dawn starts to break
  daysToWin: 3,

  playerSpeed: 215,
  playerRadius: 16,
  playerMaxHp: 100,
  playerMaxHunger: 100,
  hungerDrainDay: 0.34, // hunger lost per second in daylight
  hungerDrainNight: 0.5, // hunger lost per second at night (a little gentler than day
  // would suggest, so a first-time player is not starved out by night two)
  starveDrain: 3, // hp lost per second while hunger sits at 0

  // The axe: one swing, one arc, one moment the hit lands.
  axeRange: 84,
  axeArc: 1.9, // radians of the swing arc
  axeDamage: 16,
  axeCooldown: 0.38, // seconds between swings
  swingTime: 0.28, // seconds the swing animation lasts

  // Gathering: how many hits a node takes and what each hit pays.
  treeHits: 3,
  treeWood: 2,
  rockHits: 4,
  rockStone: 2,
  bushBerries: 3,
  bushRegrow: 60, // seconds before a picked bush bears again

  berryHunger: 18,
  cookedHunger: 42,
  cookedHeal: 4,

  // Building costs. A campfire answers the night, a shelter answers wounds,
  // a spike trap answers the wolves.
  campfireCost: { wood: 5, stone: 3 },
  shelterCost: { wood: 8, stone: 4 },
  trapCost: { wood: 4, stone: 2 },
  campfireLight: 280, // radius the fire lights at night
  campfireWolfKeepOut: 205, // wolves will not step inside this radius
  shelterRadius: 78,
  shelterHeal: 2.5, // hp per second while resting by the shelter
  trapRadius: 44,
  trapDamage: 12,
  trapCharges: 3,

  wolfHp: 30,
  wolfSpeed: 150, // a touch slower than the player, so a sprint to the fire is a real escape
  wolfBite: 10,
  wolfBiteCooldown: 1.0,
  wolfAttackRange: 38,
  wolvesPerNight: (day) => 2 + day, // night 1 brings 3 wolves, night 3 brings 5

  // How far the camera leans toward the mouse, so danger walks into view early.
  aimLookahead: 46,
};

// What a daylight value means, from a fraction of the day. 1 is noon sun,
// 0.22 is the darkest hour of the night.
export function daylightAt(frac) {
  const c = CONFIG;
  if (frac < c.duskStart) return 1;
  if (frac < c.nightStart) {
    const t = (frac - c.duskStart) / (c.nightStart - c.duskStart);
    return 1 - 0.78 * t;
  }
  if (frac < c.nightEnd) return 0.22;
  const t = (frac - c.nightEnd) / (1 - c.nightEnd);
  return 0.22 + 0.78 * t;
}

export const PALETTE = {
  grassA: '#5d8a46',
  grassB: '#527d3d',
  grassC: '#6b9a4f',
  dirt: '#8a6b46',
  trunk: '#6b4a2b',
  trunkDark: '#54371f',
  leaf: '#3e7a2e',
  leafLight: '#57a03c',
  leafDark: '#2f6123',
  rock: '#8d8d94',
  rockDark: '#6f6f77',
  berry: '#c73e4e',
  berryBush: '#2f6b2a',
  playerTunic: '#3f7d4e',
  playerSkin: '#e8b98a',
  playerHair: '#5a3a1e',
  wolfFur: '#7a7d84',
  wolfDark: '#565963',
  wolfEye: '#ff5a3c',
  fireCore: '#ffd23e',
  fireMid: '#ff8a2a',
  fireEdge: '#e5481f',
  shelterWood: '#7a5230',
  hudBg: 'rgba(12, 18, 10, 0.72)',
  hudBorder: 'rgba(255, 244, 214, 0.35)',
  hudText: '#fff4d6',
  hpBar: '#e5484d',
  hpBarBack: '#3a1518',
  hungerBar: '#f5a623',
  hungerBarBack: '#3a2a10',
};
