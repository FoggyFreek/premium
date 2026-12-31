import { bills, extras, surveys } from "../config/invoices";
import type { Entry } from "./assessment";

export const markings = [
  "Pay as billed",
  "Correct the sum",
  "Like for like only",
  "Strike this line",
];

// Itemise one physical loss. The rows add up to the filed amount. Sums and
// job numbers can be checked for free on the bill itself. Older damage and
// upgrades need a survey, and the extra needs the billing office. One visit
// covers the first two rows and another the rest, so three free turns leave
// one check to skip or pay for.
export function invoice(
  line: number,
  peril: number,
  gross: number,
  roll: (salt: number) => number,
) {
  const bill = bills[line]?.[peril];
  if (!bill) return;
  const index = (salt: number, n: number) => Math.floor(roll(salt) * n);
  const extra = extras[bill.trade],
    survey = surveys[bill.trade];
  const picked = 1 + index(20, 3);
  const slip = roll(21);
  const mistake =
    slip < 0.32 ? "sum" : slip < 0.62 ? "double" : slip < 0.82 ? "split" : "";
  // Two real jobs divide an existing pair. Only a duplicate adds units.
  const small =
    mistake === "split" ? bill.rows.findIndex((row) => row[4]) : picked;
  const pair = mistake === "split" ? bill.rows[small][4] : undefined;
  const fault = roll(22);
  const flaw = fault < 0.38 ? "upgrade" : fault < 0.66 ? "prior" : "";
  // Keep the two problems on separate rows. Older damage never takes the
  // main item, so a genuine loss always leaves something to pay.
  const others = [1, 2, 3].filter((i) => i !== small);
  const flawed =
    flaw === "upgrade" && roll(23) < 0.5 ? 0 : others[index(24, 2)];
  const needed = roll(25) < 0.5;
  const fee = Math.min(extra.cap, Math.max(1, Math.round(gross * 0.074)));
  const total =
    bill.rows.reduce((n, [, weight]) => n + weight, 0) +
    (mistake === "double" ? bill.rows[small][1] : 0);

  const job = 1000 + index(26, 8000);
  const lines: Entry[] = [];
  const findings: string[] = [];
  const add = (
    name: string,
    quantity: number,
    unit: number,
    filed: number,
    number: number,
    answer: number,
    proof: string,
    share: number,
  ) =>
    lines.push({
      name,
      filed,
      quantity,
      unit,
      job: number,
      options: [filed, quantity * unit, Math.round(filed * share), 0].map(
        (value, i) => ({ label: markings[i], value }),
      ),
      answer,
      proof,
    });
  bill.rows.forEach(([name, weight, batch, price = Infinity], i) => {
    const budget = ((gross - fee) * weight) / total;
    const fixed = typeof price === "number";
    const count = fixed
      ? batch
      : batch * Math.max(1, Math.round(budget / price.rate / batch));
    const unit = fixed
      ? Math.min(price, Math.max(1, Math.round(budget / count)))
      : price.rate;
    const split = i === small && pair;
    const quantity = split ? count / 2 : count;
    const padded = mistake === "sum" && i === small;
    const wrong = flaw && i === flawed;
    add(
      split ? split[0] : name,
      quantity,
      unit,
      quantity * unit + (padded ? unit : 0),
      job + i * 7,
      padded ? 1 : wrong ? (flaw === "upgrade" ? 2 : 3) : 0,
      wrong ? (i < 2 ? "value" : "rest") : "form",
      0.55 + 0.2 * roll(27 + i),
    );
    findings.push(survey[wrong ? flaw : "clean"]);
  });
  if (mistake === "double" || pair) {
    const row = lines[small];
    add(
      pair ? pair[1] : row.name,
      row.quantity!,
      row.unit!,
      row.filed,
      pair ? job + 33 : row.job!,
      pair ? 0 : 3,
      "form",
      0.6,
    );
    findings.push(
      pair
        ? survey.clean
        : "The inspection found no additional work or items for this job.",
    );
  }
  add(extra.name, 1, fee, fee, job + 41, needed ? 0 : 3, "billing", 0.6);

  // The main loss absorbs rounding, price caps and the padded unit.
  const rest = gross - lines.reduce((n, row) => n + row.filed, 0);
  const main = lines[0];
  main.filed += rest;
  main.unit = main.filed;
  main.options[0].value = main.options[1].value = main.filed;
  main.options[2].value = Math.round(main.filed * (0.55 + 0.2 * roll(27)));

  const report = findings.map((text, i) => "#" + (i + 1) + " · " + text);
  return {
    lines,
    survey: report.slice(0, 2).join(" "),
    rest: report.slice(2).join(" "),
    billing:
      "#" + lines.length + " · " + (needed ? extra.needed : extra.chosen),
  };
}
