// Streams own their state. The signed market state and unsigned simulation
// state are persisted, so the two generators are deliberately distinct.
export type Rng = { rng: number };

export function random(state: Rng) {
  let x = state.rng | 0;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  state.rng = x >>> 0;
  return state.rng / 4294967296;
}

export function normal(state: Rng) {
  return (
    Math.sqrt(-2 * Math.log(random(state))) *
    Math.cos(2 * Math.PI * random(state))
  );
}

export function marketDraw(state: Rng) {
  state.rng = (state.rng + 0x6d2b79f5) | 0;
  let x = Math.imul(state.rng ^ (state.rng >>> 15), 1 | state.rng);
  x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
}

// Keep this signed. Callers choose whether a zero seed needs a fallback.
export function mix32(x: number) {
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return x ^ (x >>> 16);
}

export const sample01 = (key: number) => (mix32(key) >>> 0) / 4294967296;
