// LEXIFALL tuning: grid size, fall speed, scoring and letter data.

// Well dimensions in tiles.
export const COLS = 8;
export const ROWS = 12;

// Canvas layout (logical pixels; the page scales the canvas responsively).
export const CANVAS_W = 640;
export const CANVAS_H = 800;
export const CELL = 46;
export const WELL_X = 36;
export const WELL_Y = 84;
export const SIDE_X = WELL_X + COLS * CELL + 18;

// Fall timing: milliseconds per row at level 1, shrinking as levels rise.
export const BASE_FALL_MS = 760;
export const FALL_STEP_MS = 62;
export const MIN_FALL_MS = 150;
export const SOFT_DROP_MS = 34;
export const LOCK_DELAY_MS = 280;
export const CLEAR_FLASH_MS = 260;
export const WORDS_PER_LEVEL = 10;

// Special tile chances per generated tile.
export const WILD_CHANCE = 0.035;
export const BOMB_CHANCE = 0.028;
export const GOLD_CHANCE = 0.07;

// Vowel guarantee: after this many consecutive non-vowel tiles, the next
// generated tile is forced to a vowel so the well never starves of vowels.
export const VOWEL_DROUGHT_LIMIT = 6;
export const VOWELS = ['A', 'E', 'I', 'O', 'U'];

// Long-word bonus: words of at least this length score ×1.5.
export const LONG_WORD_MIN = 6;
export const LONG_WORD_MULT = 1.5;

// Scrabble-style letter values shown in each tile's corner.
export const LETTER_VALUE = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1,
  M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8,
  Y: 4, Z: 10,
};
export const WILD_VALUE = 0;

// English letter frequencies (percent-ish weights) driving tile generation.
export const LETTER_WEIGHT = {
  E: 127, T: 91, A: 82, O: 75, I: 70, N: 67, S: 63, H: 61, R: 60, D: 43,
  L: 40, C: 28, U: 28, M: 24, W: 24, F: 22, G: 20, Y: 20, P: 19, B: 15,
  V: 10, K: 8, J: 2, X: 2, Q: 1, Z: 1,
};

// Bright, high-contrast tile palette. One colour family per letter group.
export const LETTER_COLORS = {
  A: '#ef476f', B: '#f78c6b', C: '#ffd166', D: '#06d6a0', E: '#118ab2',
  F: '#9b5de5', G: '#f15bb5', H: '#00bbf9', I: '#00f5d4', J: '#fee440',
  K: '#ff7b00', L: '#80ed99', M: '#4cc9f0', N: '#b388ff', O: '#ff8fab',
  P: '#ffd60a', Q: '#ff006e', R: '#3a86ff', S: '#8338ec', T: '#fb5607',
  U: '#2ec4b6', V: '#e0aaff', W: '#90e0a8', X: '#ffbe0b', Y: '#6a4c93',
  Z: '#ef233c',
};
export const WILD_COLOR = '#f8f7ff';
export const BOMB_COLOR = '#3a3a3a';
export const GOLD_COLOR = '#ffcf3f';

export function fallMsForLevel(level) {
  return Math.max(MIN_FALL_MS, BASE_FALL_MS - (level - 1) * FALL_STEP_MS);
}
