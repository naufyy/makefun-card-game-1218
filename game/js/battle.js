// Duel state and rules. Rendering lives in render.js; this file only
// decides what happens when a card is played or a turn ends.
import { buildDeck, cardById, makeRng } from './cards.js';
import { chooseIntent } from './ai.js';

export const MAX_LIFE = 30;
export const WARDEN_LIFE = 46; // the warden is tougher: reading intent matters
export const HAND_LIMIT = 7;
export const COMBO_BONUS = 2;

export function newDuel(seed = 1) {
  const rng = makeRng(seed);
  const state = {
    rng,
    turn: 1,
    phase: 'player', // player | enemy | won | lost
    player: { hp: MAX_LIFE, maxHp: MAX_LIFE, shield: 0 },
    enemy: { hp: WARDEN_LIFE, maxHp: WARDEN_LIFE, shield: 0, burn: 0, handSize: 4 },
    energy: 3,
    energyMax: 3,
    deck: buildDeck(rng),
    discard: [],
    hand: [],
    playedThisTurn: [],
    suitsThisTurn: [],
    intent: null,
    log: 'Spend lantern light, chain one suit, and read the warden’s intent.',
    stats: { cardsPlayed: 0, combos: 0, damageDealt: 0, turnsTaken: 1 },
    lastEvent: null,
  };
  drawCards(state, 5);
  state.intent = chooseIntent(state, rng);
  return state;
}

export function drawCards(state, count) {
  let drawn = 0;
  while (drawn < count && state.hand.length < HAND_LIMIT) {
    if (state.deck.length === 0) {
      if (state.discard.length === 0) break;
      state.deck = state.discard.splice(0);
      for (let i = state.deck.length - 1; i > 0; i--) {
        const j = Math.floor(state.rng() * (i + 1));
        [state.deck[i], state.deck[j]] = [state.deck[j], state.deck[i]];
      }
      state.log = 'The discard pile is shuffled back into the deck.';
    }
    state.hand.push(state.deck.pop());
    drawn++;
  }
  return drawn;
}

function damageEnemy(state, amount, pierce) {
  let left = amount;
  if (!pierce && state.enemy.shield > 0) {
    const blocked = Math.min(state.enemy.shield, left);
    state.enemy.shield -= blocked;
    left -= blocked;
  }
  state.enemy.hp = Math.max(0, state.enemy.hp - left);
  state.stats.damageDealt += left;
  return left;
}

function damagePlayer(state, amount) {
  let left = amount;
  if (state.player.shield > 0) {
    const blocked = Math.min(state.player.shield, left);
    state.player.shield -= blocked;
    left -= blocked;
  }
  state.player.hp = Math.max(0, state.player.hp - left);
  return left;
}

export function canPlay(state, card) {
  return state.phase === 'player' && card.cost <= state.energy;
}

// Plays hand[index]. Returns an event describing the result for the UI.
export function playCard(state, index) {
  const card = state.hand[index];
  if (!card || !canPlay(state, card)) return null;
  state.hand.splice(index, 1);
  state.energy -= card.cost;
  state.stats.cardsPlayed++;

  const isCombo = state.suitsThisTurn.includes(card.suit);
  const bonus = isCombo ? COMBO_BONUS : 0;
  if (isCombo) state.stats.combos++;
  state.suitsThisTurn.push(card.suit);
  state.playedThisTurn.push(card);
  state.discard.push(card);

  const n = card.amount + bonus;
  let headline = '';
  switch (card.kind) {
    case 'damage': {
      const dealt = damageEnemy(state, n, false);
      headline = `${card.name} hits for ${dealt}!`;
      break;
    }
    case 'pierce': {
      const dealt = damageEnemy(state, n, true);
      headline = `${card.name} pierces for ${dealt}!`;
      break;
    }
    case 'burn':
      state.enemy.burn += n;
      headline = `${card.name}: the warden burns for ${state.enemy.burn} a turn.`;
      break;
    case 'shield':
      state.player.shield += n;
      headline = `${card.name}: +${n} shield.`;
      break;
    case 'heal':
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + n);
      headline = `${card.name}: restored ${n} life.`;
      break;
    case 'draw': {
      const got = drawCards(state, n);
      headline = `${card.name}: drew ${got} card${got === 1 ? '' : 's'}.`;
      break;
    }
    case 'energy':
      state.energy += n;
      headline = `${card.name}: +${n} lantern light.`;
      break;
    case 'weaken':
      if (state.intent) state.intent.amount = Math.max(0, state.intent.amount - n);
      headline = `${card.name}: the warden’s next move weakens by ${n}.`;
      break;
  }
  if (isCombo) headline += `  COMBO +${COMBO_BONUS}!`;
  state.log = headline;
  if (state.enemy.hp <= 0) state.phase = 'won';
  state.lastEvent = { type: card.kind, combo: isCombo, card };
  return state.lastEvent;
}

// Resolves burn, then the telegraphed intent, then starts your next turn.
export function endTurn(state) {
  if (state.phase !== 'player') return null;
  const events = [];
  state.phase = 'enemy';

  if (state.enemy.burn > 0) {
    const dealt = damageEnemy(state, state.enemy.burn, true);
    events.push({ type: 'burn', amount: dealt, text: `Burn scorches the warden for ${dealt}.` });
    if (state.enemy.hp <= 0) { state.phase = 'won'; return events; }
  }

  const intent = state.intent;
  if (intent) {
    if (intent.kind === 'attack' || intent.kind === 'heavy') {
      const dealt = damagePlayer(state, intent.amount);
      events.push({ type: 'hurt', amount: dealt, text: `The warden strikes for ${intent.amount}${dealt < intent.amount ? ` (${intent.amount - dealt} blocked)` : ''}.` });
    } else if (intent.kind === 'guard') {
      state.enemy.shield += intent.amount;
      events.push({ type: 'guard', amount: intent.amount, text: `The warden raises +${intent.amount} shield.` });
    } else if (intent.kind === 'stoke') {
      const dealt = damagePlayer(state, intent.amount);
      events.push({ type: 'hurt', amount: dealt, text: `Embers rain down for ${intent.amount}.` });
    } else if (intent.kind === 'drain') {
      const dealt = damagePlayer(state, intent.amount);
      state.enemy.hp = Math.min(state.enemy.maxHp, state.enemy.hp + dealt);
      events.push({ type: 'hurt', amount: dealt, text: `The warden drains ${dealt} life.` });
    } else if (intent.kind === 'recover') {
      state.enemy.hp = Math.min(state.enemy.maxHp, state.enemy.hp + intent.amount);
      events.push({ type: 'guard', amount: intent.amount, text: `The warden recovers ${intent.amount} life.` });
    }
  }
  if (state.player.hp <= 0) { state.phase = 'lost'; return events; }

  state.turn++;
  state.stats.turnsTaken = state.turn;
  state.energyMax = Math.min(5, state.energyMax + (state.turn % 2 === 1 ? 1 : 0));
  state.energy = state.energyMax;
  state.playedThisTurn = [];
  state.suitsThisTurn = [];
  state.enemy.handSize = 3 + (state.turn % 3);
  drawCards(state, 2);
  state.intent = chooseIntent(state, state.rng);
  state.phase = 'player';
  state.log = events.length ? events[events.length - 1].text : 'Your turn.';
  return events;
}

// Deterministic mid-duel tableau for the cover screenshot: a combo has
// just landed, the warden telegraphs a heavy blow, both hands are full.
export function coverTableau() {
  const state = newDuel(7);
  state.turn = 4;
  state.stats = { cardsPlayed: 9, combos: 2, damageDealt: 21, turnsTaken: 4 };
  state.player.hp = 24;
  state.player.shield = 6;
  state.enemy.hp = 17;
  state.enemy.shield = 4;
  state.enemy.burn = 3;
  state.enemy.handSize = 4;
  state.energy = 2;
  state.energyMax = 4;
  state.intent = { kind: 'heavy', amount: 12 };
  state.hand = ['lantern-flare', 'river-stone', 'cool-spring', 'crosswind', 'paper-sun']
    .map((id, i) => ({ ...cardById(id), uid: 100 + i }));
  state.playedThisTurn = ['ember-jab', 'kindling']
    .map((id, i) => ({ ...cardById(id), uid: 200 + i }));
  state.suitsThisTurn = ['flame', 'flame'];
  state.log = 'Kindling lands — COMBO +2! The warden burns, and a heavy blow is coming.';
  return state;
}

export function endTableau(won) {
  const state = coverTableau();
  state.phase = won ? 'won' : 'lost';
  if (won) { state.enemy.hp = 0; state.player.hp = 18; }
  else { state.player.hp = 0; state.enemy.hp = 9; }
  state.stats = { cardsPlayed: 23, combos: 6, damageDealt: 52, turnsTaken: 8 };
  state.turn = 8;
  return state;
}
