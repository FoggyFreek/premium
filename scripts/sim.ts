import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fork } from "node:child_process";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import {
  create,
  defaults,
  world,
  standard,
  required,
  market,
  type Params,
  type Game,
} from "../src/engine/model";
import {lineResults} from "../src/engine/performance";
import { act } from "../src/engine/actions";
import {
  openAlerts,
  runningStudies,
  monthOf,
  blank,
} from "../src/engine/analytics";
import { measureById } from "../src/engine/risk";
import { tick, report } from "../src/engine/tick";

const arg = (key: string, fallback = "") => {
  const i = process.argv.indexOf("--" + key);
  return i < 0 ? fallback : process.argv[i + 1];
};
const config = JSON.parse(
  readFileSync(arg("config", "balance.json"), "utf8").replace(/^\uFEFF/, ""),
);
const params = {
  ...defaults,
  ...Object.fromEntries(
    Object.entries<any>(config.values ?? config).map(([k, v]) => [
      k,
      v.start ?? v,
    ]),
  ),
};
const strategies = [
  "passive",
  "fair",
  "cheap",
  "greedy",
  "criminal",
  "balanced",
  "unchecked",
];
const seed = Number(arg("seed", "1")),
  years = Number(arg("years", String(params.years)));
const selected = arg("strategy", "balanced"),
  all = selected === "all";
const count = Number(arg("runs", all ? "200" : "1"));
const dir = arg("out", "reports");
const followed = new WeakMap<Game, Set<number>>();
function research(g: Game) {
  const to = monthOf(g.day),
    from = Math.max(0, to - 5),
    seen = followed.get(g) ?? new Set<number>();
  followed.set(g, seen);
  for (const s of g.studies) {
    if (!s.done || seen.has(s.id)) continue;
    seen.add(s.id);
    const r = s.result!,
      product = g.products[s.focus.line];
    if (r.kind === "deeper" && r.next)
      act(g, { kind: "study", focus: r.next, metric: s.metric, from, to });
    const m = r.measures.find(
      (id) => !measureById.get(id)!.exclude && !product?.measures?.includes(id),
    );
    if (r.kind === "cause" && m && product)
      act(g, {
        kind: "product",
        line: s.focus.line,
        value: { ...product, measures: [...(product.measures ?? []), m] },
      });
  }
  for (const a of openAlerts(g))
    if (!runningStudies(g).some((s) => s.focus.line === a.line))
      act(g, { kind: "study", focus: blank(a.line), metric: a.metric, from, to });
}
function bot(g: Game, s: string) {
  const p = g.p,
    fair = s === "fair" || s === "unchecked",
    passive = s === "passive",
    greedy = s === "greedy",
    crime = s === "criminal";
  if (g.office < 0) {
    act(g, { kind: "office", city: passive ? 2 : 1 });
    if (passive) return;
    for (let i = 0; i < 8; i++) {
      const x = standard(p, i);
      x.base *= s === "cheap" ? 1 - p.cheap : greedy ? 1.23 : 1.13;
      act(g, { kind: "product", line: i, value: x });
    }
    if (s !== "unchecked")
      for (let i = 0; i < 3; i++) act(g, { kind: "system" });
    if (greedy || crime)
      for (const [key] of greedy ? world.traits : world.illegal.slice(2, 3))
        act(g, { kind: "rule", key, value: 1 });
  }
  if (passive) return;
  for (const c of [...g.cards])
    act(g, {
      kind: "respond",
      id: c.id,
      choice: fair || s === "balanced" ? 0 : greedy ? 2 : 1,
    });
  if (g.day % 14 !== 0) return;
  const staff = [
    1,
    Math.max(
      1,
      Math.ceil((g.exposure * 1.85) / 365 / p.capacity + g.queue.length / 100),
    ),
    s === "unchecked" ? 0 : 1,
    1,
    fair ? 2 : 1,
    1,
    0,
  ];
  for (const [team, n] of staff.entries())
    if (g.teams[team].count !== n)
      act(g, { kind: "staff", team, delta: n - g.teams[team].count });
  if (fair || s === "balanced") {
    // Study analyst alerts, follow leads and adopt the first non-exclusion measure found.
    if (g.teams[3].count && !process.env.NO_MEASURES) research(g);
    const spare = g.cash - required(g) * (p.buffer + 0.35);
    if (Math.abs(spare) > p.investUnit)
      act(g, { kind: "trade", sector: 0, amount: spare * 0.5 });
  }
  if (g.day === 1092 && (fair || s === "balanced")) {
    g.products.forEach((x, line) => {
      if (x)
        act(g, {
          kind: "product",
          line,
          value: { ...x, base: x.base * 0.849 },
        });
    });
  }
  if (crime && g.step >= 3 && g.rules.mislead)
    act(g, { kind: "rule", key: "mislead", value: 0 });
  if (crime && g.step >= 3 && g.day % 154 === 0)
    act(g, { kind: "rule", key: "mislead", value: 1 });
  if (
    s === "balanced" &&
    g.day >= 1820 &&
    g.day % 364 === 0 &&
    g.reports.length
  ) {
    const ratio = g.reports.at(-1)!.combined;
    if (ratio === null) return;
    g.products.forEach((x, line) => {
      if (x)
        act(g, {
          kind: "product",
          line,
          value: {
            ...x,
            base: Math.min(
              p["rate" + line] * 1.3,
              Math.max(
                market(g, line) * 0.94,
                x.base * (ratio > 98 ? 1.015 : ratio < 92 ? 0.98 : 1),
              ),
            ),
          },
        });
    });
  }
}
function run(seed: number, strategy: string, p: Params) {
  const g = create(seed, p);
  bot(g, strategy);
  while (!g.ending && g.day < years * 365) {
    tick(g);
    bot(g, strategy);
  }
  return {
    seed,
    strategy,
    ending: g.ending || "In progress",
    day: g.day,
    buffered: g.buffered,
    shocks: g.shockYears,
    ethics: g.ethics,
    rows: g.reports,
    productsY5: g.lineHistory[4] ? lineResults(g,g.lineHistory[4]).map(({earned,incurred,costs})=>({earned,incurred,costs})) : [],
    final: g.reports.at(-1) ?? report(g),
  };
}
type Result = ReturnType<typeof run>;
const mean = (a: number[]) => a.reduce((s, n) => s + n, 0) / (a.length || 1);
const median = (a: number[]) => {
 if (!a.length) return 0;
 a.sort((a,b)=>a-b);
 return (a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2;
};
function assess(results: Result[], p: Params) {
  const group = (s: string) => results.filter((r) => r.strategy === s);
  const pct = (rows: Result[], f: (r: Result) => boolean) =>
    100 * mean(rows.map((r) => Number(f(r))));
  const checks: {
    target: string;
    value: number | null;
    range: number[];
    pass: boolean | null;
  }[] = [];
  function check(
    target: string,
    value: number,
    min: number,
    max: number,
    eligible: boolean,
  ) {
    checks.push({
      target,
      value: eligible ? value : null,
      range: [min, max],
      pass: eligible ? value >= min && value <= max : null,
    });
  }
  const fair = group("fair"),
    greedy = group("greedy"),
    cheap = group("cheap"),
    crime = group("criminal"),
    passive = group("passive");
  for (const s of ["fair", "balanced"]) {
    const set = group(s);
    check(
      s + " median Y5 combined %",
      median(
        set.flatMap((x) =>
          x.rows[4]?.combined != null ? [x.rows[4].combined] : [],
        ),
      ),
      92,
      98,
      years >= 5 && !!set.length,
    );
    check(
      s + " profitable Y5 %",
      pct(set, (x) => x.rows[4]?.profit > 0),
      70,
      100,
      years >= 5 && !!set.length,
    );
  }
  const avg = (
    rows: Result[],
    key: "reputation" | "complaints" | "share",
    i: number,
  ) => mean(rows.map((x) => (x.rows[i] || x.final)[key]));
  check(
    "Cheap above 110% by Y3 (%)",
    pct(cheap, (x) =>
      x.rows.slice(0, 3).some((y) => y.combined != null && y.combined > 110),
    ),
    60,
    100,
    years >= 3 && !!cheap.length,
  );
  check(
    "Cheap Y1 share lead vs fair (pp)",
    avg(cheap, "share", 0) - avg(fair, "share", 0),
    0.00001,
    100,
    !!(cheap.length && fair.length),
  );
  const early = (set: Result[]) =>
    mean(set.map((x) => x.rows.slice(0, 4).reduce((s, y) => s + y.profit, 0)));
  const compare = !!(greedy.length && fair.length);
  check(
    "Greedy early profit lift %",
    (100 * (early(greedy) - early(fair))) / Math.abs(early(fair)),
    30,
    50,
    compare && years >= 4,
  );
  check(
    "Greedy reputation gap Y7",
    avg(greedy, "reputation", 6) - avg(fair, "reputation", 6),
    -100,
    -0.001,
    compare && years >= 7,
  );
  check(
    "Greedy extra complaints Y7",
    avg(greedy, "complaints", 6) - avg(fair, "complaints", 6),
    0.001,
    1e9,
    compare && years >= 7,
  );
  check(
    "Criminal step 3 by Y10 (%)",
    pct(crime, (x) => x.rows.slice(0, 10).some((y) => y.step >= 3)),
    60,
    100,
    !!crime.length && years >= 10,
  );
  check(
    "Criminal revoked %",
    pct(crime, (x) => x.ending === "Licence revoked"),
    25,
    45,
    !!crime.length && years >= p.years,
  );
  check(
    "Passive insolvency or acquisition in Y8–15 (%)",
    pct(
      passive,
      (x) =>
        ["Bankrupt", "Taken over"].includes(x.ending) &&
        x.day > 7 * 365 &&
        x.day <= 15 * 365,
    ),
    80,
    100,
    !!passive.length && years >= 15,
  );
  const loss = (set: Result[]) =>
    mean(
      set.map(
        (x) =>
          (100 * x.rows.reduce((s, y) => s + y.claims, 0)) /
          Math.max(
            1,
            x.rows.reduce((s, y) => s + y.premium, 0),
          ),
      ),
    );
  check(
    "Unchecked fraud loss ratio lift (pp)",
    loss(group("unchecked")) - loss(fair),
    10,
    15,
    !!(fair.length && group("unchecked").length),
  );
  const safe = fair.filter((x) => x.shocks && x.buffered);
  check(
    "Buffered shock survival %",
    pct(safe, (x) => x.ending !== "Bankrupt"),
    95,
    100,
    !!safe.length,
  );
  const scores = strategies
    .slice(0, 6)
    .map((s) =>
      ["profit", "capital", "reputation", "ethics"].map((k) =>
        mean(
          group(s).map((x) =>
            k === "ethics"
              ? x.ethics
              : k === "profit"
                ? x.rows.reduce((s, y) => s + y.profit, 0)
                : Number(x.final[k as keyof typeof x.final]),
          ),
        ),
      ),
    );
  check(
    "Dominant strategies",
    scores.filter((a) =>
      scores.every((b) => a === b || a.every((n, i) => n > b[i])),
    ).length,
    0,
    0,
    all,
  );
  check("Duration at 1× (hours)", (p.minutes * p.years) / 60, 5, 8, true);
  return checks;
}
function output(path: string, results: Result[], p: Params) {
  mkdirSync(path, { recursive: true });
  const checks = assess(results, p);
  let html =
    "<meta charset=utf-8><title>PREMIUM simulations</title><style>body{background:#121826;color:white;font:16px system-ui;margin:4%}b,h1{color:#f2b33d}meter{width:300px}div{margin:8px}table{border-spacing:16px 3px;text-align:left}</style><h1>PREMIUM / " +
    years +
    " years</h1>";
  for (const s of new Set(results.map((x) => x.strategy))) {
    const set = results
      .filter((r) => r.strategy === s)
      .sort((a, b) => a.seed - b.seed);
    writeFileSync(path + "/" + s + ".json", JSON.stringify(set));
    const rows = set.flatMap((r) =>
      r.rows.map((y) => ({ seed: r.seed, strategy: r.strategy, ...y })),
    );
    writeFileSync(
      path + "/" + s + ".csv",
      [
        Object.keys(rows[0]).join(","),
        ...rows.map((r) => Object.values(r).join(",")),
      ].join("\n"),
    );
    html += "<h2>" + s + "</h2>";
    const complete=set.filter(r=>r.productsY5.length);
    if(complete.length&&s!=="passive"){
      html+="<h3>Year five by product · "+complete.length+" complete runs</h3><p>Ratios use total earned premiums across completed years. Combined ratio includes allocated expenses.</p><table><tr><th>Product</th><th>Base</th><th>Loss ratio</th><th>Combined ratio</th><th>Profitable runs</th></tr>";
      world.lines.forEach((name,i)=>{
       const lines=complete.map(r=>r.productsY5[i]).filter(l=>l.earned>0);
       if(!lines.length)return;
       const total=(key:"earned"|"incurred"|"costs")=>lines.reduce((sum,l)=>sum+l[key],0);
       const ratio=(n:number)=>(100*n/total("earned")).toFixed(1)+"%";
       const wins=lines.filter(l=>l.earned>l.incurred+l.costs).length;
       html+="<tr><td>"+name+"</td><td>€"+p["rate"+i]+"</td><td>"+ratio(total("incurred"))+"</td><td>"+ratio(total("incurred")+total("costs"))+"</td><td>"+wins+" / "+lines.length+"</td></tr>";
      });
      html+="</table>";
    }
    const histogram = (label: string, keys: string[]) => {
      html += "<b>" + label + "</b>";
      for (const k of [...new Set(keys)].sort()) {
        const n = keys.filter((x) => x === k).length;
        html +=
          '<div><meter value="' +
          n +
          '" max="' +
          keys.length +
          '"></meter> ' +
          k +
          " · " +
          n +
          "</div>";
      }
    };
    histogram(
      "Outcomes",
      set.map((r) => r.ending),
    );
    histogram(
      "Year five combined ratio",
      set.map((r) =>
        r.rows[4]
          ? r.rows[4].combined === null
            ? "No earned premium"
            : Math.floor(r.rows[4].combined / 5) * 5 +
              "–" +
              (Math.floor(r.rows[4].combined / 5) * 5 + 5) +
              "%"
          : "Ended earlier",
      ),
    );
  }
  writeFileSync(path + "/checks.json", JSON.stringify(checks, null, 2));
  writeFileSync(
    path + "/index.html",
    html +
      "<h2>Targets</h2><table>" +
      checks
        .map(
          (c) =>
            "<tr><td>" +
            c.target +
            "</td><td>" +
            (c.value?.toFixed(3) ?? "—") +
            "</td><td>" +
            c.range.join(" to ") +
            "</td><td>" +
            (c.pass === null ? "Insufficient data" : c.pass ? "Pass" : "Miss") +
            "</td></tr>",
        )
        .join("") +
      "</table>",
  );
  console.table(checks.filter((c) => c.pass !== null));
  if (results.length === 1)
    console.table(
      results[0].rows.map((r) =>
        Object.fromEntries(
          Object.entries(r).map(([k, v]) => [
            k,
            typeof v === "number" ? +v.toFixed(2) : v,
          ]),
        ),
      ),
    );
  return checks;
}
async function batch(p: Params) {
  const jobs = (all ? strategies : [selected]).flatMap((strategy) =>
    // Spread nearby runs across the full xorshift32 state space. Adjacent small
    // seeds otherwise have strongly correlated first draws for market penetration.
    Array.from({ length: count }, (_, i) => ({
      seed: (seed + Math.imul(i, 0x9e3779b1)) >>> 0,
      strategy,
    })),
  );
  if (jobs.length === 1) return [run(seed, selected, p)];
  const results: Result[] = [];
  await Promise.all(
    Array.from(
      {
        length: Math.min(
          jobs.length,
          Math.max(1, availableParallelism() - 2),
          8,
        ),
      },
      () =>
        new Promise<void>((resolve, reject) => {
          const child = fork(
            fileURLToPath(import.meta.url),
            process.argv.slice(2),
            { execArgv: ["--import", "tsx"] },
          );
          const next = () => {
            const job = jobs.shift();
            if (job) child.send({ ...job, p });
            else child.disconnect();
          };
          child.on("message", (r: Result) => {
            results.push(r);
            next();
          });
          child.on("exit", (code) =>
            code
              ? reject(Error("Simulation worker exited " + code))
              : resolve(),
          );
          next();
        }),
    ),
  );
  return results;
}
async function main() {
  if (!all && !strategies.includes(selected))
    throw Error("Use all or " + strategies.join(", "));
  const keys = arg("sweep").split(",").filter(Boolean);
  if (keys.length > 2 || keys.some((k) => !config.values[k]))
    throw Error("Sweep one or two balance keys");
  let variants = [{} as Params];
  for (const k of keys) {
    const v = config.values[k];
    variants = variants.flatMap((o) =>
      [v.min, v.start, v.max].map((n) => ({ ...o, [k]: n })),
    );
  }
  const summary = [];
  for (const v of variants) {
    const p = { ...params, ...v },
      path = keys.length ? dir + "/" + Object.entries(v).flat().join("-") : dir;
    const checks = output(path, await batch(p), p);
    summary.push({ settings: v, checks });
    if (keys.length)
      writeFileSync(dir + "/sweep.json", JSON.stringify(summary, null, 2));
  }
}
if (process.send)
  process.on("message", ({ seed, strategy, p }) =>
    process.send!(run(seed, strategy, p)),
  );
else
  main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
