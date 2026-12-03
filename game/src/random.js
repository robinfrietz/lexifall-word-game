// Seeded deterministic RNG (mulberry32) so screenshot scenes and replays
// always reproduce the same tile sequence for a given seed.

export function createRng(seed) {
  let state = (seed >>> 0) || 1;
  return {
    next() {
      state |= 0;
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(maxExclusive) {
      return Math.floor(this.next() * maxExclusive);
    },
    pick(list) {
      return list[this.int(list.length)];
    },
  };
}

export function parseSeedFromLocation(locationLike) {
  const params = new URLSearchParams(locationLike.search || '');
  const raw = params.get('seed');
  const n = raw === null ? NaN : Number(raw);
  if (Number.isFinite(n)) return Math.floor(n) >>> 0;
  return (Math.random() * 0xffffffff) >>> 0;
}
