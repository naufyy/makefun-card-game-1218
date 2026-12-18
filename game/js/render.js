// DOM rendering for Lantern Duel. Cards are real DOM so values, suits and
// costs stay crisp at thumbnail size; CSS gives them their slide and lift.
import { SUITS, effectText, bigNumber } from './cards.js';
import { intentText, intentHint } from './ai.js';
import { canPlay, COMBO_BONUS } from './battle.js';

const $ = (id) => document.getElementById(id);

export function buildLanterns() {
  const wrap = $('lanterns');
  const spots = [
    [4, 7, 0], [13, 3, 1.2], [30, 6, 0.5], [52, 2, 1.8], [71, 5, 0.9],
    [86, 3, 1.5], [95, 8, 0.3], [8, 34, 2.1], [93, 36, 1.1], [63, 12, 2.6],
  ];
  for (const [x, y, delay] of spots) {
    const el = document.createElement('div');
    el.className = 'lantern';
    el.style.left = `${x}%`;
    el.style.top = `${y}%`;
    el.style.animationDelay = `${delay}s`;
    wrap.appendChild(el);
  }
}

function cardElement(card, index, state, selected) {
  const suit = SUITS[card.suit];
  const el = document.createElement('button');
  el.type = 'button';
  el.className = `hand-card suit-${card.suit}` + (canPlay(state, card) ? '' : ' unaffordable') + (selected ? ' selected' : '');
  el.style.animationDelay = `${index * 0.06}s`;
  el.dataset.index = index;
  el.setAttribute('aria-label', `${card.name}, cost ${card.cost}. ${effectText(card)}`);
  el.innerHTML = `
    <span class="cost">${card.cost}</span>
    <span class="hotkey">${index + 1}</span>
    <div class="suit-glyph">${suit.glyph}</div>
    <div class="suit-name">${suit.name} · ${suit.job}</div>
    <div class="card-name">${card.name}</div>
    <div class="card-effect">${effectText(card)}</div>
    <div class="card-big">${bigNumber(card)}</div>`;
  return el;
}

export function render(state, selectedIndex = -1) {
  $('enemy-hp-fill').style.width = `${(state.enemy.hp / state.enemy.maxHp) * 100}%`;
  $('enemy-hp-text').textContent = `${state.enemy.hp} / ${state.enemy.maxHp}`;
  $('enemy-shield').textContent = `🛡 ${state.enemy.shield}`;
  $('enemy-burn').textContent = state.enemy.burn > 0 ? `🔥 burn ${state.enemy.burn}` : '';
  $('player-hp-fill').style.width = `${(state.player.hp / state.player.maxHp) * 100}%`;
  $('player-hp-text').textContent = `${state.player.hp} / ${state.player.maxHp}`;
  $('player-shield').textContent = `🛡 ${state.player.shield}`;

  $('intent-text').textContent = intentText(state.intent);
  $('intent-hint').textContent = intentHint(state.intent);

  const enemyHand = $('enemy-hand');
  enemyHand.innerHTML = '';
  for (let i = 0; i < state.enemy.handSize; i++) {
    const back = document.createElement('div');
    back.className = 'card-back';
    back.textContent = '✦';
    enemyHand.appendChild(back);
  }

  $('deck-count').textContent = `DECK ${state.deck.length}`;
  $('discard-count').textContent = `DISCARD ${state.discard.length}`;
  $('turn-banner').textContent =
    state.phase === 'won' ? 'VICTORY' :
    state.phase === 'lost' ? 'DEFEAT' :
    state.phase === 'enemy' ? 'WARDEN’S MOVE' : `YOUR TURN · ${state.turn}`;

  const played = $('played-row');
  played.innerHTML = '';
  for (const card of state.playedThisTurn) {
    const el = document.createElement('div');
    el.className = `played-card suit-${card.suit}`;
    el.innerHTML = `<div class="pc-suit">${SUITS[card.suit].glyph}</div>
      <div class="pc-name">${card.name}</div>
      <div class="pc-num">${bigNumber(card)}</div>`;
    played.appendChild(el);
  }
  if (state.playedThisTurn.length === 0) {
    played.innerHTML = '<div style="align-self:center;font-size:20px;font-style:italic;color:#cdbfe8">— play a card onto the table —</div>';
  }

  const suits = state.suitsThisTurn;
  const comboCount = suits.length - new Set(suits).size;
  $('combo-text').textContent = comboCount > 0
    ? `🔥 COMBO ×${comboCount + 1} — same-suit cards gain +${COMBO_BONUS}`
    : 'Combo: play 2 cards of one suit for +2';
  $('combo-pips').textContent = suits.map((s) => SUITS[s].glyph).join('');

  $('log-line').textContent = state.log;

  const orbs = $('energy-orbs');
  orbs.innerHTML = '';
  for (let i = 0; i < state.energyMax; i++) {
    const orb = document.createElement('span');
    orb.textContent = '🏮';
    if (i >= state.energy) orb.className = 'spent';
    orbs.appendChild(orb);
  }
  $('energy-text').textContent = `${state.energy} / ${state.energyMax} light`;
  $('end-turn').disabled = state.phase !== 'player';

  const hand = $('hand');
  hand.innerHTML = '';
  state.hand.forEach((card, i) => hand.appendChild(cardElement(card, i, state, i === selectedIndex)));
}

export function floatText(text, x, y, color = '#ffd24d') {
  const el = document.createElement('div');
  el.className = 'floater';
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.style.color = color;
  $('floaters').appendChild(el);
  setTimeout(() => el.remove(), 1300);
}

export function shake(id) {
  const el = $(id);
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
}

const RULE_CHIPS = `
  <div class="rules-row">
    <div class="rule-chip"><b>🏮 Spend light</b>Each turn your lanterns refill. Cards cost 0–3 light.</div>
    <div class="rule-chip"><b>▲●◆■ Chain a suit</b>A second Flame, Wave, Gale or Stone card gains +2.</div>
    <div class="rule-chip"><b>⚠ Read the intent</b>The warden shows its next move. Guard, weaken, or race it.</div>
  </div>`;

export function showTitle(onStart) {
  const overlay = $('overlay');
  overlay.classList.remove('hidden');
  overlay.innerHTML = `
    <div class="overlay-card">
      <div class="overlay-kicker">A CARD DUEL BY LANTERN LIGHT</div>
      <div class="overlay-title">LANTERN<br>DUEL</div>
      <p class="overlay-sub">Thirty life against the Warden of Embers. Out-read it, out-chain it.</p>
      ${RULE_CHIPS}
      <button class="big-button" id="start-button" type="button">▶ START THE DUEL</button>
      <div class="overlay-note">Mouse or keyboard · 1–7 select a card · Enter plays · Space ends turn</div>
    </div>`;
  $('start-button').addEventListener('click', onStart);
}

export function showEnd(state, onRestart) {
  const won = state.phase === 'won';
  const overlay = $('overlay');
  overlay.classList.remove('hidden');
  overlay.innerHTML = `
    <div class="overlay-card">
      <div class="overlay-kicker">${won ? 'THE FESTIVAL LIGHTS BURN ON' : 'THE LANTERNS GO DARK'}</div>
      <div class="overlay-title">${won ? '🏆 VICTORY!' : '💀 DEFEAT'}</div>
      <p class="overlay-sub">${won
        ? 'The Warden of Embers bows and scatters into sparks. You win the duel!'
        : 'The warden’s embers swallow the last of your light. You lose — this time.'}</p>
      <div class="stats-row">
        <div class="stat"><b>${state.stats.turnsTaken}</b><span>turns</span></div>
        <div class="stat"><b>${state.stats.cardsPlayed}</b><span>cards played</span></div>
        <div class="stat"><b>${state.stats.combos}</b><span>combos</span></div>
        <div class="stat"><b>${state.stats.damageDealt}</b><span>damage dealt</span></div>
        <div class="stat"><b>${state.player.hp} / ${state.player.maxHp}</b><span>your life</span></div>
      </div>
      <button class="big-button" id="restart-button" type="button">↻ ${won ? 'DUEL AGAIN' : 'TRY AGAIN'}</button>
      <div class="overlay-note">Press R to restart · chain suits and guard the heavy blow</div>
    </div>`;
  $('restart-button').addEventListener('click', onRestart);
}

export function hideOverlay() {
  $('overlay').classList.add('hidden');
}
