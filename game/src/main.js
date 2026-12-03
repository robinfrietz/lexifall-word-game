// LEXIFALL boot: game loop, screen flow, wiring input/render/board/audio.
import {
  COLS, ROWS, CELL, WELL_X, WELL_Y,
  SOFT_DROP_MS, LOCK_DELAY_MS, CLEAR_FLASH_MS, WORDS_PER_LEVEL,
  fallMsForLevel,
} from './config.js';
import { createRng, parseSeedFromLocation } from './random.js';
import { createSound } from './audio.js';
import { nextTile } from './pieces.js';
import {
  createBoard, dropRow, placeTile, findWords, clearCells,
  applyGravity, explodeRow, scoreWord, isLongWord,
} from './board.js';
import { draw, getButtons } from './render.js';
import { attachInput } from './input.js';
import { buildShotScene } from './shots.js';

const BEST_KEY = 'lexifall-best';
const SPAWN_COL = 3;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sound = createSound();

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = parseSeedFromLocation(window.location);

function loadBest() {
  try {
    const v = Number(window.localStorage.getItem(BEST_KEY));
    return Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
  } catch (_) {
    return 0;
  }
}
function saveBest(v) {
  try { window.localStorage.setItem(BEST_KEY, String(v)); } catch (_) { /* ignore */ }
}

// ---- screenshot mode ----
if (shotName) {
  const scene = buildShotScene(shotName, seed);
  let startTs = null;
  function shotFrame(ts) {
    if (startTs === null) startTs = ts;
    scene.time = 1200 + (ts - startTs);
    draw(ctx, scene);
    window.requestAnimationFrame(shotFrame);
  }
  window.requestAnimationFrame(shotFrame);
} else {
  startGame();
}

function startGame() {
  const rng = createRng(seed);
  const state = {
    screen: 'title',
    grid: createBoard(),
    falling: null,
    nextTile: nextTile(rng),
    score: 0,
    best: loadBest(),
    level: 1,
    wordsFound: 0,
    lastWord: null,
    bestWord: null,
    foundWords: [],
    highlight: [],
    popups: [],
    combo: 1,
    shake: 0,
    time: 0,
  };

  let phase = 'fall'; // 'fall' | 'flash'
  let fallTimer = 0;
  let lockTimer = 0;
  let flashTimer = 0;
  let softDrop = false;
  let pendingWords = [];
  let comboStep = 1;
  let lastTs = null;

  const muteBtn = document.getElementById('muteBtn');
  if (muteBtn) {
    muteBtn.addEventListener('click', () => {
      const muted = sound.toggleMute();
      muteBtn.textContent = muted ? 'Sound: off' : 'Sound: on';
    });
  }

  function addPopup(text, cell, color) {
    const x = cell ? WELL_X + cell.c * CELL + CELL / 2 : 200;
    const y = cell ? WELL_Y + cell.r * CELL : 300;
    state.popups.push({ text, x, y, age: 0, ttl: 1100, color: color || '#ffffff' });
  }

  function levelFor(words) {
    return 1 + Math.floor(words / WORDS_PER_LEVEL);
  }

  function spawn() {
    if (dropRow(state.grid, SPAWN_COL) < 0 || state.grid[0][SPAWN_COL]) {
      gameOver();
      return;
    }
    state.falling = { tile: state.nextTile, col: SPAWN_COL, row: 0 };
    state.nextTile = nextTile(rng);
    fallTimer = 0;
    lockTimer = 0;
  }

  function gameOver() {
    state.screen = 'over';
    state.falling = null;
    if (state.score > state.best) {
      state.best = state.score;
      saveBest(state.best);
    }
    sound.gameOver();
  }

  function newGame() {
    state.grid = createBoard();
    state.score = 0;
    state.level = 1;
    state.wordsFound = 0;
    state.lastWord = null;
    state.bestWord = null;
    state.foundWords = [];
    state.highlight = [];
    state.popups = [];
    state.combo = 1;
    state.shake = 0;
    state.screen = 'playing';
    phase = 'fall';
    comboStep = 1;
    pendingWords = [];
    state.nextTile = nextTile(rng);
    spawn();
  }

  function beginResolve() {
    const found = findWords(state.grid);
    if (!found.length) {
      state.combo = 1;
      comboStep = 1;
      phase = 'fall';
      spawn();
      return;
    }
    pendingWords = found;
    state.highlight = found.flatMap((w) => w.cells);
    state.combo = comboStep;
    phase = 'flash';
    flashTimer = 0;
  }

  function finishFlash() {
    const allCells = [];
    for (const w of pendingWords) {
      const score = scoreWord(w, comboStep);
      state.score += score;
      state.wordsFound++;
      state.foundWords.push(w.word);
      state.lastWord = { word: w.word, score };
      if (!state.bestWord || score > state.bestWord.score) {
        state.bestWord = { word: w.word, score };
      }
      addPopup(w.word + ' +' + score, w.cells[0], w.gold ? '#ffcf3f' : '#ffffff');
      if (isLongWord(w)) {
        addPopup('LONG WORD!', { r: Math.max(0, w.cells[0].r - 1), c: w.cells[0].c }, '#ffbe0b');
      }
      allCells.push(...w.cells);
    }
    sound.clear(comboStep);
    clearCells(state.grid, allCells);
    applyGravity(state.grid);
    state.highlight = [];
    pendingWords = [];
    const newLevel = levelFor(state.wordsFound);
    if (newLevel > state.level) {
      state.level = newLevel;
      sound.levelUp();
      addPopup('LEVEL ' + newLevel + '!', { r: 3, c: 3 }, '#ffd23f');
    }
    comboStep++;
    beginResolve();
  }

  function lockFalling() {
    const f = state.falling;
    if (!f) return;
    state.falling = null;
    const land = dropRow(state.grid, f.col);
    if (land < 0) { gameOver(); return; }
    if (f.tile.kind === 'bomb') {
      const cleared = explodeRow(state.grid, land);
      const pts = cleared.length * 5;
      state.score += pts;
      state.shake = 320;
      sound.bomb();
      addPopup('BOOM +' + pts, { r: land, c: f.col }, '#ffbe0b');
      comboStep = 1;
      beginResolve();
      return;
    }
    placeTile(state.grid, f.col, f.tile);
    sound.place();
    comboStep = 1;
    beginResolve();
  }

  function canMove(col, row) {
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return false;
    return !state.grid[row][col];
  }

  function onAction(action) {
    sound.unlock();
    if (action === 'start') {
      if (state.screen === 'title' || state.screen === 'over') newGame();
      else if (state.screen === 'paused') state.screen = 'playing';
      return;
    }
    if (action === 'pause') {
      if (state.screen === 'playing') state.screen = 'paused';
      else if (state.screen === 'paused') state.screen = 'playing';
      return;
    }
    if (state.screen !== 'playing' || phase !== 'fall' || !state.falling) {
      if (action === 'down-on') softDrop = true;
      if (action === 'down-off') softDrop = false;
      return;
    }
    const f = state.falling;
    if (action === 'left') {
      if (canMove(f.col - 1, f.row)) { f.col--; lockTimer = 0; sound.move(); }
    } else if (action === 'right') {
      if (canMove(f.col + 1, f.row)) { f.col++; lockTimer = 0; sound.move(); }
    } else if (action === 'down-on') {
      softDrop = true;
    } else if (action === 'down-off') {
      softDrop = false;
    } else if (action === 'drop') {
      const land = dropRow(state.grid, f.col);
      if (land >= 0) f.row = land;
      lockFalling();
    }
  }

  function onButton(id) {
    sound.unlock();
    if (id === 'start' || id === 'restart') newGame();
    else if (id === 'resume') state.screen = 'playing';
    else if (id === 'pause') state.screen = 'paused';
  }

  attachInput({
    canvas,
    onAction,
    getButtons: () => getButtons(state),
    onButton,
  });

  function update(dt) {
    state.time += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);
    for (const p of state.popups) p.age += dt;
    state.popups = state.popups.filter((p) => p.age < p.ttl);
    if (state.screen !== 'playing') return;

    if (phase === 'flash') {
      flashTimer += dt;
      if (flashTimer >= CLEAR_FLASH_MS) finishFlash();
      return;
    }
    if (!state.falling) return;
    const f = state.falling;
    const land = dropRow(state.grid, f.col);
    if (f.row >= land) {
      lockTimer += dt;
      if (lockTimer >= LOCK_DELAY_MS) lockFalling();
      return;
    }
    lockTimer = 0;
    fallTimer += dt;
    const interval = softDrop ? SOFT_DROP_MS : fallMsForLevel(state.level);
    while (fallTimer >= interval) {
      fallTimer -= interval;
      if (f.row < dropRow(state.grid, f.col)) f.row++;
      else break;
    }
  }

  function frame(ts) {
    if (lastTs === null) lastTs = ts;
    const dt = Math.min(100, ts - lastTs);
    lastTs = ts;
    update(dt);
    draw(ctx, state);
    window.requestAnimationFrame(frame);
  }
  window.requestAnimationFrame(frame);
}
