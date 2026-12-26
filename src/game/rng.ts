export interface SeededRng {
  /** Next floating-point value in [0, 1). */
  next(): number;
  /** Current 32-bit unsigned PRNG state (for snapshots / replay). */
  getState(): number;
  /** Restore PRNG state from a previous getState() call. */
  setState(state: number): void;
  /** Uniform float in [min, max). */
  range(min: number, max: number): number;
  /** Uniform integer in [min, max] inclusive. */
  int(min: number, max: number): number;
  /** Returns true with probability p in [0, 1]. */
  chance(p: number): boolean;
}

/**
 * Deterministic 32-bit Mulberry32 PRNG.
 * Suitable for simulation determinism and repeatable tests.
 */
export function createRng(seed = 1): SeededRng {
  let state = seed >>> 0;

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return {
    next,
    getState: () => state >>> 0,
    setState: (nextState: number) => {
      state = nextState >>> 0;
    },
    range: (min: number, max: number) => min + next() * (max - min),
    int: (min: number, max: number) => {
      const lo = Math.ceil(min);
      const hi = Math.floor(max);
      if (hi <= lo) return lo;
      return lo + Math.floor(next() * (hi - lo + 1));
    },
    chance: (p: number) => {
      if (p <= 0) return false;
      if (p >= 1) return true;
      return next() < p;
    },
  };
}
