export const filterDims = [
  "product",
  "province",
  "channel",
  "age",
  "partner",
] as const;
export type FilterDim = (typeof filterDims)[number];
export type Filters = Partial<Record<FilterDim, number[]>>;
export type Groups = Record<number, number[]>;

// Stable numeric key. Source is the high part so adding a partner doesn't
// change any saved keys. Slots match the Data Room bucket indices.
export function groupKey(line: number, cells: number[]) {
  const [province, channel, age, , source] = cells;
  return (
    line +
    8 * province +
    32 * (channel - 4) +
    96 * (age - 7) +
    384 * (source - 15)
  );
}
export function unpackKey(key: number) {
  return {
    product: key % 8,
    province: Math.floor(key / 8) % 4,
    channel: Math.floor(key / 32) % 3,
    age: Math.floor(key / 96) % 4,
    partner: Math.floor(key / 384),
  };
}
export function matches(filters: Filters, slots: Record<FilterDim, number>) {
  return filterDims.every(
    (d) => !filters[d]?.length || filters[d]!.includes(slots[d]),
  );
}

// Closed months are kept in localStorage. Encode unsigned integers using
// 14 payload bits per UTF-16 unit, avoiding JSON escapes and surrogates.
// Monetary values in cents, exposure in days, expected counts in millionths.
// The final two stocks are whole euros and policies with a valuation.
const scales = [100, 365, 1, 1, 1, 1, 100, 1e6, 100, 1, 1];
export function packGroups(groups: Groups) {
  let out = "";
  function write(n: number) {
    if (!Number.isSafeInteger(n))
      throw new Error("Invalid monthly group value");
    while (n >= 16384) {
      out += String.fromCharCode(0x4100 + (n % 16384));
      n = Math.floor(n / 16384);
    }
    out += String.fromCharCode(0x100 + n);
  }
  for (const key in groups) {
    write(+key);
    const v = groups[key];
    scales.forEach((scale, i) => write(Math.max(0, Math.round(v[i] * scale))));
  }
  return out;
}
export function visitGroups(
  groups: Groups | string,
  visit: (key: number, v: number[]) => void,
) {
  if (typeof groups !== "string") {
    for (const key in groups) visit(+key, groups[key]);
    return;
  }
  const data = groups;
  let pos = 0;
  function read() {
    let n = 0,
      factor = 1;
    while (pos < data.length) {
      const unit = data.charCodeAt(pos++) - 0x100;
      n += (unit % 16384) * factor;
      if (unit < 16384) return n;
      factor *= 16384;
    }
    throw new Error("Incomplete monthly group");
  }
  while (pos < data.length)
    visit(
      read(),
      scales.map((scale) => read() / scale),
    );
}
