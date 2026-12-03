// Tile generation: weighted English letters plus rare special tiles.
// Vowel guarantee: after VOWEL_DROUGHT_LIMIT consecutive non-vowel tiles
// (wild counts as a vowel substitute; bomb does not), the next tile is a
// forced vowel so play never stalls on consonant-only drops.
import { LETTER_VALUE, LETTER_WEIGHT, WILD_CHANCE, BOMB_CHANCE, GOLD_CHANCE, WILD_VALUE, VOWEL_DROUGHT_LIMIT, VOWELS } from './config.js';

const LETTERS = Object.keys(LETTER_WEIGHT);
const TOTAL_WEIGHT = LETTERS.reduce((sum, ch) => sum + LETTER_WEIGHT[ch], 0);
const VOWEL_SET = new Set(VOWELS);
const VOWEL_TOTAL = VOWELS.reduce((sum, ch) => sum + (LETTER_WEIGHT[ch] || 0), 0);

// Per-RNG-stream drought counter (each seeded stream keeps its own count,
// so screenshot scenes stay deterministic and independent).
const droughtByRng = new WeakMap();

export function weightedLetter(rng) {
  let roll = rng.next() * TOTAL_WEIGHT;
  for (const ch of LETTERS) {
    roll -= LETTER_WEIGHT[ch];
    if (roll < 0) return ch;
  }
  return 'E';
}

export function weightedVowel(rng) {
  let roll = rng.next() * VOWEL_TOTAL;
  for (const ch of VOWELS) {
    roll -= LETTER_WEIGHT[ch] || 0;
    if (roll < 0) return ch;
  }
  return 'E';
}

export function letterTile(letter, kind) {
  return { letter, kind: kind || 'letter', value: LETTER_VALUE[letter] || 1 };
}

function noteTile(rng, tile) {
  const isVowelLike = tile.kind === 'wild' || (tile.letter && VOWEL_SET.has(tile.letter));
  const drought = isVowelLike ? 0 : (droughtByRng.get(rng) || 0) + 1;
  droughtByRng.set(rng, drought);
  return tile;
}

export function nextTile(rng) {
  const drought = droughtByRng.get(rng) || 0;
  if (drought >= VOWEL_DROUGHT_LIMIT) {
    // Force a vowel (still honours the gold roll for a little sparkle).
    const goldRoll = rng.next();
    const letter = weightedVowel(rng);
    return noteTile(rng, letterTile(letter, goldRoll < GOLD_CHANCE ? 'gold' : 'letter'));
  }
  const roll = rng.next();
  if (roll < WILD_CHANCE) {
    return noteTile(rng, { letter: null, kind: 'wild', value: WILD_VALUE });
  }
  if (roll < WILD_CHANCE + BOMB_CHANCE) {
    return noteTile(rng, { letter: null, kind: 'bomb', value: 0 });
  }
  const letter = weightedLetter(rng);
  if (roll < WILD_CHANCE + BOMB_CHANCE + GOLD_CHANCE) {
    return noteTile(rng, letterTile(letter, 'gold'));
  }
  return noteTile(rng, letterTile(letter, 'letter'));
}

export function tileLabel(tile) {
  if (!tile) return '';
  if (tile.kind === 'wild') return '★';
  if (tile.kind === 'bomb') return '✹';
  return tile.letter || '';
}
