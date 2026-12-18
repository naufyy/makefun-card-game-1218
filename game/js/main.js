// Lantern Duel entry point: input, scene routing and turn pacing.
// Screenshot scenes are real game states: ?scene=title|battle|win|lose
import { newDuel, playCard, endTurn, coverTableau, endTableau, canPlay } from './battle.js';
import { buildLanterns, render, showTitle, showEnd, hideOverlay, floatText, shake } from './render.js';
import { sfx } from './audio.js';

const params = new URLSearchParams(location.search);
const scene = params.get('scene') || 'title';
const seed = Number(params.get('seed') || 1);

let state;
let selected = -1;
let busy = false;

buildLanterns();

function startDuel() {
  state = newDuel(seed + Math.floor(Math.random() * 100000));
  selected = -1;
  busy = false;
  hideOverlay();
  render(state, selected);
  sfx.deal();
}

function refresh() {
  render(state, selected);
}

function tryPlay(index) {
  if (busy || !state || state.phase !== 'player') return;
  const card = state.hand[index];
  if (!card) return;
  if (!canPlay(state, card)) {
    state.log = `Not enough lantern light for ${card.name} (cost ${card.cost}).`;
    shake('energy-box');
    refresh();
    return;
  }
  const event = playCard(state, index);
  selected = -1;
  sfx.play();
  if (event) {
    if (event.type === 'damage' || event.type === 'pierce' || event.type === 'burn') {
      sfx.hit();
      shake('enemy-card');
      floatText(event.combo ? 'COMBO +2!' : `-${event.card.amount}`, 330, 120, '#ff9a7a');
    } else if (event.type === 'shield') {
      sfx.shield();
      floatText(`🛡 +${event.card.amount}`, 300, 470, '#9fd0ff');
    } else if (event.type === 'heal') {
      sfx.heal();
      floatText(`✚ +${event.card.amount}`, 300, 470, '#8ef0a8');
    } else if (event.combo) {
      sfx.combo();
      floatText('COMBO +2!', 560, 300);
    }
  }
  refresh();
  if (state.phase === 'won') {
    busy = true;
    setTimeout(() => { sfx.win(); showEnd(state, startDuel); }, 750);
  }
}

function finishTurn() {
  if (busy || !state || state.phase !== 'player') return;
  busy = true;
  selected = -1;
  const events = endTurn(state);
  const hurt = events && events.some((e) => e.type === 'hurt' && e.amount > 0);
  if (hurt) { sfx.hurt(); shake('player-card'); floatText('💥', 320, 470, '#ff8a7a'); }
  refresh();
  setTimeout(() => {
    busy = false;
    if (state.phase === 'won') { sfx.win(); showEnd(state, startDuel); }
    else if (state.phase === 'lost') { sfx.lose(); showEnd(state, startDuel); }
    else { sfx.turn(); refresh(); }
  }, 650);
}

document.getElementById('hand').addEventListener('click', (ev) => {
  const el = ev.target.closest('.hand-card');
  if (el) tryPlay(Number(el.dataset.index));
});
document.getElementById('end-turn').addEventListener('click', finishTurn);

window.addEventListener('keydown', (ev) => {
  if (ev.key === 'r' || ev.key === 'R') { startDuel(); return; }
  if (!state || state.phase !== 'player') {
    if (ev.key === 'Enter' || ev.key === ' ') {
      const btn = document.querySelector('.big-button');
      if (btn) { ev.preventDefault(); btn.click(); }
    }
    return;
  }
  if (/^[1-7]$/.test(ev.key)) {
    const index = Number(ev.key) - 1;
    if (index < state.hand.length) { selected = index; sfx.deal(); refresh(); }
  } else if (ev.key === 'Enter') {
    if (selected >= 0) tryPlay(selected);
  } else if (ev.key === ' ') {
    ev.preventDefault();
    finishTurn();
  } else if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
    const dir = ev.key === 'ArrowRight' ? 1 : -1;
    selected = Math.max(0, Math.min(state.hand.length - 1, (selected < 0 ? 0 : selected + dir)));
    refresh();
  }
});

// Scene routing: title first for humans, tableaux for screenshots.
if (scene === 'battle' || scene === 'combo') {
  state = coverTableau();
  hideOverlay();
  refresh();
} else if (scene === 'win' || scene === 'lose') {
  state = endTableau(scene === 'win');
  refresh();
  showEnd(state, startDuel);
} else if (scene === 'play') {
  state = newDuel(seed);
  hideOverlay();
  refresh();
} else {
  state = coverTableau();
  refresh();
  showTitle(startDuel);
}
