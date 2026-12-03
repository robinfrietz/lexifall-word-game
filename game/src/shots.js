// Deterministic screenshot staging: an autopilot plays the real rules
// (try every column, pick the best) so ?shot= frames look like real play.
import { COLS, ROWS, WORDS_PER_LEVEL } from './config.js';
import { createRng } from './random.js';
import { nextTile } from './pieces.js';
import {
  createBoard, cloneGrid, dropRow, placeTile, findWords, resolveBoard,
  explodeRow, stackHeight, countTiles, scoreWord,
} from './board.js';

const SPAWN_COL = 3;

function runLengthBonus(grid, r, c) {
  let bonus = 0;
  let n = 1;
  for (let cc = c - 1; cc >= 0 && grid[r][cc]; cc--) n++;
  for (let cc = c + 1; cc < COLS && grid[r][cc]; cc++) n++;
  bonus += n * 2;
  n = 1;
  for (let rr = r - 1; rr >= 0 && grid[rr][c]; rr--) n++;
  for (let rr = r + 1; rr < ROWS && grid[rr][c]; rr++) n++;
  bonus += n * 2;
  return bonus;
}

function chooseColumn(grid, tile) {
  let bestCol = -1;
  let bestScore = -Infinity;
  for (let col = 0; col < COLS; col++) {
    const land = dropRow(grid, col);
    if (land < 0) continue;
    const sim = cloneGrid(grid);
    let score = 0;
    if (tile.kind === 'bomb') {
      const cleared = explodeRow(sim, land);
      score = cleared.length * 30 - stackHeight(sim) * 2;
    } else {
      placeTile(sim, col, tile);
      const resolved = resolveBoard(sim);
      score = resolved.totalScore * 10 - stackHeight(sim) * 3 - countTiles(sim);
      score += runLengthBonus(grid, land, col);
      if (resolved.words.length) score += 500;
    }
    // prefer lower landing (higher row index) slightly
    score += land;
    if (score > bestScore) { bestScore = score; bestCol = col; }
  }
  return bestCol;
}

function levelFor(wordsFound) {
  return 1 + Math.floor(wordsFound / WORDS_PER_LEVEL);
}

function baseState(seed) {
  return {
    screen: 'playing',
    grid: createBoard(),
    falling: null,
    nextTile: null,
    score: 0,
    best: 0,
    level: 1,
    wordsFound: 0,
    lastWord: null,
    bestWord: null,
    foundWords: [],
    highlight: [],
    popups: [],
    combo: 1,
    shake: 0,
    time: 1200,
    seed,
  };
}

function applyResolved(state, resolved) {
  state.score += resolved.totalScore;
  for (const w of resolved.words) {
    state.wordsFound++;
    state.foundWords.push(w.word);
    state.lastWord = { word: w.word, score: w.score };
    if (!state.bestWord || w.score > state.bestWord.score) {
      state.bestWord = { word: w.word, score: w.score };
    }
  }
  state.level = levelFor(state.wordsFound);
  state.combo = resolved.chains > 1 ? resolved.chains : 1;
}

export function buildShotScene(name, seed) {
  const rng = createRng(seed);
  const state = baseState(seed);

  if (name === 'start') {
    state.screen = 'title';
    state.nextTile = nextTile(rng);
    return state;
  }

  const maxTiles = name === 'end' ? 320 : 90;
  let tilesPlayed = 0;

  while (tilesPlayed < maxTiles) {
    if (dropRow(state.grid, SPAWN_COL) < 0) break;
    const tile = nextTile(rng);
    const col = chooseColumn(state.grid, tile);
    if (col < 0) break;
    const land = dropRow(state.grid, col);
    if (tile.kind === 'bomb') {
      const cleared = explodeRow(state.grid, land);
      state.score += cleared.length * 5;
      const resolved = resolveBoard(state.grid);
      applyResolved(state, resolved);
    } else {
      placeTile(state.grid, col, tile);
      const resolved = resolveBoard(state.grid);
      applyResolved(state, resolved);
    }
    tilesPlayed++;
    if (name === 'play' && state.wordsFound >= 3 && countTiles(state.grid) >= 16) break;
  }

  if (name === 'end') {
    state.screen = 'over';
    state.best = state.score;
    state.falling = null;
    state.nextTile = nextTile(rng);
    return state;
  }

  // play scene: try to leave a freshly formed word highlighted
  let highlighted = false;
  for (let attempt = 0; attempt < 24 && !highlighted; attempt++) {
    if (dropRow(state.grid, SPAWN_COL) < 0) break;
    const tile = nextTile(rng);
    if (tile.kind === 'bomb') {
      const col = chooseColumn(state.grid, tile);
      if (col >= 0) explodeRow(state.grid, dropRow(state.grid, col));
      continue;
    }
    let placed = false;
    for (let col = 0; col < COLS; col++) {
      const sim = cloneGrid(state.grid);
      if (placeTile(sim, col, tile) < 0) continue;
      const found = findWords(sim);
      if (found.length) {
        state.grid = sim;
        state.highlight = found.flatMap((w) => w.cells);
        const w0 = found[0];
        const score = scoreWord(w0, 1);
        state.lastWord = { word: w0.word, score };
        state.combo = 1;
        highlighted = true;
        placed = true;
        break;
      }
    }
    if (!placed) {
      const col = chooseColumn(state.grid, tile);
      if (col < 0) break;
      placeTile(state.grid, col, tile);
      const resolved = resolveBoard(state.grid);
      applyResolved(state, resolved);
    }
  }

  state.screen = 'playing';
  state.nextTile = nextTile(rng);
  const fallingTile = nextTile(rng);
  const land = dropRow(state.grid, SPAWN_COL);
  state.falling = {
    tile: fallingTile,
    col: SPAWN_COL,
    row: Math.max(0, Math.min(2, land < 0 ? 0 : land)),
  };
  state.best = Math.max(state.best, state.score);
  return state;
}
