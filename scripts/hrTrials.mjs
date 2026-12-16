import fs from "node:fs";
// Generate paired runs, then run node --import tsx scripts/lean.mjs reports/hrTrials.json
const jobs = [];
for (const row of JSON.parse(fs.readFileSync("scripts/leanFinalists.json"))) {
  if (!row[3]) continue;
  for (const interval of [14, 1])
    for (const hr of [0, 1]) {
      const job = [...row, interval];
      job[4] = row[4].slice(0, 6) + hr + row[4].slice(7);
      jobs.push(job);
    }
}
for (const years of [5, 10, 20])
  for (const city of [0, 1, 2, 3])
    for (const price of [105, 110])
      for (const hr of [0, 1, 2, 3])
        jobs.push([
          years,
          "01234567",
          price,
          0,
          "111111" + hr + "02",
          city,
          1.65,
          years === 20 ? 346 : 234,
          price,
          100,
          14,
          true,
        ]);
for (const years of [5, 10, 20])
  for (const city of [0, 1, 2, 3])
    for (const price of [105, 110])
      for (const hr of [0, 1, 2, 3])
        jobs.push([
          years,
          "01234567",
          price,
          0,
          "111111" + hr + "02",
          city,
          0,
          years === 20 ? 346 : 234,
          price,
          100,
          14,
          "fixed",
        ]);
fs.mkdirSync("reports", { recursive: true });
fs.writeFileSync("reports/hrTrials.json", JSON.stringify(jobs));
const prices = jobs
  .filter(job => job[11] === true && job[5] === 3 && job[2] === 105)
  .flatMap(job => [104, 106, 108].map(price => {
    const row = [...job];
    row[2] = row[8] = price;
    return row;
  }));
fs.writeFileSync("reports/hrPrices.json", JSON.stringify(prices));
