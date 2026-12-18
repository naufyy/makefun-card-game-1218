// The Warden of Embers telegraphs every move one turn ahead, so each of
// your turns is a reading problem: guard the big hit, race the guard,
// or spend the quiet turn setting up a combo.
export const INTENTS = {
  attack:  { label: (n) => `⚔ Attack ${n}`,        hint: 'shield or weaken it' },
  heavy:   { label: (n) => `💥 Heavy blow ${n}`,    hint: 'guard hard, or finish first' },
  guard:   { label: (n) => `🛡 Guard +${n}`,        hint: 'pierce it, or build your hand' },
  stoke:   { label: (n) => `🔥 Stoke: burn ${n}`,   hint: 'it will burn you each turn' },
  drain:   { label: (n) => `🌙 Drain ${n}`,         hint: 'damage that heals the warden' },
  recover: { label: (n) => `✚ Recover ${n}`,        hint: 'a free turn — strike now' },
};

// The pattern escalates as the duel goes on and reacts to low life.
export function chooseIntent(state, rng) {
  const turn = state.turn;
  const hpFrac = state.enemy.hp / state.enemy.maxHp;
  if (hpFrac < 0.3 && turn % 3 === 0) return { kind: 'recover', amount: 6 };
  const cycle = [
    { kind: 'attack', amount: 7 + Math.floor(turn / 3) },
    { kind: 'guard', amount: 8 },
    { kind: 'attack', amount: 8 + Math.floor(turn / 3) },
    { kind: 'stoke', amount: 3 },
    { kind: 'heavy', amount: 12 + Math.floor(turn / 2) },
    { kind: 'attack', amount: 9 + Math.floor(turn / 3) },
    { kind: 'drain', amount: 6 + Math.floor(turn / 3) },
    { kind: 'guard', amount: 10 },
  ];
  const pick = cycle[(turn - 1) % cycle.length];
  // A little jitter keeps repeat duels from feeling memorised.
  if (pick.kind === 'attack' && rng() < 0.25) pick.amount += 1;
  return pick;
}

export function intentText(intent) {
  if (!intent) return '—';
  return INTENTS[intent.kind].label(Math.max(0, intent.amount));
}

export function intentHint(intent) {
  if (!intent) return '';
  return INTENTS[intent.kind].hint;
}
