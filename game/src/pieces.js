// Tile generation: weighted English letters plus rare special tiles.
import { LETTER_VALUE, LETTER_WEIGHT, WILD_CHANCE, BOMB_CHANCE, GOLD_CHANCE, WILD_VALUE } from './config.js';

const LETTERS = Object.keys(LETTER_WEIGHT);
const TOTAL_WEIGHT = LETTERS.reduce((sum, ch) => sum + LETTER_WEIGHT[ch], 0);

export function weightedLetter(rng) {
  let roll = rng.next() * TOTAL_WEIGHT;
  for (const ch of LETTERS) {
    roll -= LETTER_WEIGHT[ch];
    if (roll < 0) return ch;
  }
  return 'E';
}

export function letterTile(letter, kind) {
  return { letter, kind: kind || 'letter', value: LETTER_VALUE[letter] || 1 };
}

export function nextTile(rng) {
  const roll = rng.next();
  if (roll < WILD_CHANCE) {
    return { letter: null, kind: 'wild', value: WILD_VALUE };
  }
  if (roll < WILD_CHANCE + BOMB_CHANCE) {
    return { letter: null, kind: 'bomb', value: 0 };
  }
  const letter = weightedLetter(rng);
  if (roll < WILD_CHANCE + BOMB_CHANCE + GOLD_CHANCE) {
    return letterTile(letter, 'gold');
  }
  return letterTile(letter, 'letter');
}

export function tileLabel(tile) {
  if (!tile) return '';
  if (tile.kind === 'wild') return '★';
  if (tile.kind === 'bomb') return '✹';
  return tile.letter || '';
}
