// Card catalogue for Lantern Duel: four suits, each with its own job.
// Flame burns, Wave restores, Gale draws and bends fate, Stone guards.
export const SUITS = {
  flame: { glyph: '▲', name: 'Flame', job: 'burn the warden' },
  wave:  { glyph: '●', name: 'Wave',  job: 'mend and flow' },
  gale:  { glyph: '◆', name: 'Gale',  job: 'draw and weaken' },
  stone: { glyph: '■', name: 'Stone', job: 'raise your guard' },
};

// kind: damage | burn | shield | heal | draw | energy | weaken | pierce
export const CARD_TYPES = [
  { id: 'ember-jab',    suit: 'flame', name: 'Ember Jab',    cost: 1, kind: 'damage', amount: 5,  copies: 3 },
  { id: 'lantern-flare',suit: 'flame', name: 'Lantern Flare',cost: 2, kind: 'damage', amount: 8,  copies: 2 },
  { id: 'kindling',     suit: 'flame', name: 'Kindling',     cost: 1, kind: 'burn',   amount: 3,  copies: 2 },
  { id: 'paper-sun',    suit: 'flame', name: 'Paper Sun',    cost: 3, kind: 'damage', amount: 13, copies: 1 },
  { id: 'spark-skip',   suit: 'flame', name: 'Spark Skip',   cost: 0, kind: 'damage', amount: 2,  copies: 2 },
  { id: 'cool-spring',  suit: 'wave',  name: 'Cool Spring',  cost: 1, kind: 'heal',   amount: 5,  copies: 2 },
  { id: 'tide-step',    suit: 'wave',  name: 'Tide Step',    cost: 1, kind: 'draw',   amount: 2,  copies: 2 },
  { id: 'moonlit-cup',  suit: 'wave',  name: 'Moonlit Cup',  cost: 2, kind: 'heal',   amount: 9,  copies: 1 },
  { id: 'undertow',     suit: 'wave',  name: 'Undertow',     cost: 2, kind: 'pierce', amount: 7,  copies: 2 },
  { id: 'gust-read',    suit: 'gale',  name: 'Gust Read',    cost: 0, kind: 'draw',   amount: 1,  copies: 2 },
  { id: 'crosswind',    suit: 'gale',  name: 'Crosswind',    cost: 1, kind: 'weaken', amount: 4,  copies: 2 },
  { id: 'kite-dance',   suit: 'gale',  name: 'Kite Dance',   cost: 2, kind: 'damage', amount: 6,  copies: 2 },
  { id: 'second-wind',  suit: 'gale',  name: 'Second Wind',  cost: 1, kind: 'energy', amount: 2,  copies: 1 },
  { id: 'river-stone',  suit: 'stone', name: 'River Stone',  cost: 1, kind: 'shield', amount: 6,  copies: 3 },
  { id: 'gate-brace',   suit: 'stone', name: 'Gate Brace',   cost: 2, kind: 'shield', amount: 11, copies: 2 },
  { id: 'stone-rain',   suit: 'stone', name: 'Stone Rain',   cost: 2, kind: 'damage', amount: 7,  copies: 2 },
  { id: 'bell-toll',    suit: 'stone', name: 'Bell Toll',    cost: 3, kind: 'pierce', amount: 11, copies: 1 },
  { id: 'festival-drum',suit: 'stone', name: 'Festival Drum',cost: 1, kind: 'energy', amount: 1,  copies: 2 },
];

const EFFECT_TEXT = {
  damage: (n) => `Deal ${n} damage to the warden.`,
  pierce: (n) => `Deal ${n} damage through shield.`,
  burn:   (n) => `Set burn ${n}: the warden takes ${n} each turn.`,
  shield: (n) => `Gain ${n} shield against the next hit.`,
  heal:   (n) => `Restore ${n} life.`,
  draw:   (n) => `Draw ${n} card${n > 1 ? 's' : ''}.`,
  energy: (n) => `Gain ${n} lantern light now.`,
  weaken: (n) => `Weaken the warden's next move by ${n}.`,
};

export function effectText(card) {
  return EFFECT_TEXT[card.kind](card.amount);
}

export function bigNumber(card) {
  const sign = { damage: '⚔', pierce: '⚔', burn: '🔥', shield: '🛡', heal: '✚', draw: '🂠', energy: '🏮', weaken: '💨' }[card.kind];
  return `${sign}${card.amount}`;
}

// A seeded shuffle keeps screenshot scenes and replays deterministic.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildDeck(rng) {
  const deck = [];
  let uid = 0;
  for (const type of CARD_TYPES) {
    for (let i = 0; i < type.copies; i++) deck.push({ ...type, uid: uid++ });
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function cardById(id) {
  return { ...CARD_TYPES.find((c) => c.id === id), uid: -1 };
}
