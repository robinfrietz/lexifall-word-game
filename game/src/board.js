// Board state: grid, gravity, word detection (horizontal + vertical, wild-aware),
// clearing, chain combos and scoring.
import { COLS, ROWS, LONG_WORD_MIN, LONG_WORD_MULT } from './config.js';
import { isWord, matchWord } from './words.js';

export function createBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

export function cloneGrid(grid) {
  return grid.map((row) => row.slice());
}

export function inBounds(r, c) {
  return r >= 0 && r < ROWS && c >= 0 && c < COLS;
}

export function dropRow(grid, col) {
  for (let r = ROWS - 1; r >= 0; r--) {
    if (!grid[r][col]) return r;
  }
  return -1;
}

export function placeTile(grid, col, tile) {
  const r = dropRow(grid, col);
  if (r < 0) return -1;
  grid[r][col] = tile;
  return r;
}

export function applyGravity(grid) {
  for (let c = 0; c < COLS; c++) {
    let write = ROWS - 1;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (grid[r][c]) {
        const t = grid[r][c];
        grid[r][c] = null;
        grid[write][c] = t;
        write--;
      }
    }
  }
}

export function stackHeight(grid) {
  let max = 0;
  for (let c = 0; c < COLS; c++) {
    let h = 0;
    for (let r = 0; r < ROWS; r++) if (grid[r][c]) h++;
    if (h > max) max = h;
  }
  return max;
}

export function countTiles(grid) {
  let n = 0;
  for (const row of grid) for (const t of row) if (t) n++;
  return n;
}

function patternFor(cells) {
  return cells.map(({ tile }) => (tile.kind === 'wild' ? '?' : tile.letter || '?')).join('');
}

function scanSegment(segment, out) {
  // segment: [{r,c,tile}] contiguous, length >= 3
  let i = 0;
  while (i <= segment.length - 3) {
    let found = null;
    const maxLen = Math.min(8, segment.length - i);
    for (let len = maxLen; len >= 3; len--) {
      const cells = segment.slice(i, i + len);
      const pat = patternFor(cells);
      let word = null;
      if (!pat.includes('?')) {
        if (isWord(pat)) word = pat;
      } else {
        word = matchWord(pat);
      }
      if (word) { found = { word, cells, len }; break; }
    }
    if (found) {
      const gold = found.cells.some(({ tile }) => tile.kind === 'gold');
      const base = found.cells.reduce((s, { tile }) => s + (tile.value || 0), 0);
      out.push({
        word: found.word,
        cells: found.cells.map(({ r, c }) => ({ r, c })),
        gold,
        base,
      });
      i += found.len;
    } else {
      i += 1;
    }
  }
}

export function findWords(grid) {
  const out = [];
  // horizontal
  for (let r = 0; r < ROWS; r++) {
    let seg = [];
    for (let c = 0; c <= COLS; c++) {
      const t = c < COLS ? grid[r][c] : null;
      if (t && t.kind !== 'bomb') seg.push({ r, c, tile: t });
      else {
        if (seg.length >= 3) scanSegment(seg, out);
        seg = [];
      }
    }
  }
  // vertical
  for (let c = 0; c < COLS; c++) {
    let seg = [];
    for (let r = 0; r <= ROWS; r++) {
      const t = r < ROWS ? grid[r][c] : null;
      if (t && t.kind !== 'bomb') seg.push({ r, c, tile: t });
      else {
        if (seg.length >= 3) scanSegment(seg, out);
        seg = [];
      }
    }
  }
  return out;
}

export function scoreWord(wordObj, combo) {
  const mult = combo || 1;
  const goldMult = wordObj.gold ? 2 : 1;
  const longMult = wordObj.word.length >= LONG_WORD_MIN ? LONG_WORD_MULT : 1;
  return Math.floor(wordObj.base * wordObj.word.length * mult * goldMult * longMult);
}

export function isLongWord(wordObj) {
  return wordObj.word.length >= LONG_WORD_MIN;
}

export function clearCells(grid, cells) {
  for (const { r, c } of cells) {
    if (inBounds(r, c)) grid[r][c] = null;
  }
}

export function explodeRow(grid, row) {
  const cells = [];
  if (row < 0 || row >= ROWS) return cells;
  for (let c = 0; c < COLS; c++) {
    if (grid[row][c]) cells.push({ r: row, c });
    grid[row][c] = null;
  }
  applyGravity(grid);
  return cells;
}

// Instant full resolution (used by the screenshot autopilot).
export function resolveBoard(grid) {
  let combo = 1;
  let totalScore = 0;
  const words = [];
  for (;;) {
    const found = findWords(grid);
    if (!found.length) break;
    const allCells = [];
    for (const w of found) {
      const score = scoreWord(w, combo);
      totalScore += score;
      words.push({ word: w.word, score, combo, gold: w.gold, long: isLongWord(w) });
      allCells.push(...w.cells);
    }
    clearCells(grid, allCells);
    applyGravity(grid);
    combo++;
    if (combo > 20) break;
  }
  return { totalScore, words, chains: Math.max(0, combo - 1) };
}
