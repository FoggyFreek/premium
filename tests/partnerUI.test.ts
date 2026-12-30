import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { JSDOM } from "jsdom";
import { act } from "../src/engine/actions";
import { create, market } from "../src/engine/model";
import { partnerOutlook } from "../src/engine/partners";
import { tick } from "../src/engine/tick";
import { grouped, pct } from "../src/lib/format";

test("the partner desk lets an insurer review and change future terms without a direct product", async (t) => {
  const { window } = new JSDOM("<!doctype html><body></body>", {
    url: "http://localhost/",
  });
  Object.assign(globalThis, {
    window,
    document: window.document,
    HTMLElement: window.HTMLElement,
    localStorage: window.localStorage,
    sessionStorage: window.sessionStorage,
  });
  t.after(() => window.close());
  const { render, fireEvent, cleanup } = await import("@testing-library/react");
  t.after(cleanup);
  const { Partners } = await import("../src/features/partners/Partners");
  const { game } = await import("../src/stores/game");
  Object.assign(game, create(23));
  act(game, { kind: "office", city: 0 });
  act(game, { kind: "staff", team: 3, delta: 1 });
  act(game, { kind: "staff", team: 1, delta: 2 });
  game.offers[0].arrives = 1;
  tick(game);
  // An offer above the market, whatever this seller usually charges.
  game.offers[0].base = 1.15 * market(game, game.offers[0].line);
  const ui = render(createElement(Partners));
  assert.equal(ui.queryByText("Effects on solvency"), null);
  assert.equal(ui.queryByText(/have your analysts grade these services/), null);
  assert.equal(ui.queryByText(/solvency minimum after purchase/), null);
  const services = ui.getByRole("tab", {
    name: "Services & commission",
    selected: true,
  });
  assert.equal(ui.getAllByRole("tab").length, 2);
  const records = ui.getByRole("tab", { name: "Track records" });
  const acceptance = () => ui.getByRole("checkbox", { name: /acceptance/ });
  const claims = () => ui.getByRole("checkbox", { name: /claims handling/ });
  const rows = ui.container.querySelector(".services")!;
  assert.doesNotMatch(rows.textContent!, /€|·|retention|annual growth/i);
  const outlook = partnerOutlook(game, 0);
  assert.ok(
    outlook.ratio > 1 && outlook.retention! < 0.9 && outlook.acquisition < 0.24,
  );
  const tariff = ui.getByRole("button", { name: "About Tariff / market" });
  fireEvent.click(tariff);
  assert.match(ui.getByRole("tooltip").textContent!, /150% or more/);
  fireEvent.click(tariff);
  const renewals = ui.getByRole("button", {
    name: "About Renewals " + pct(100 * outlook.retention!),
  });
  const sales = ui.getByRole("button", {
    name: "About Annual applications " + pct(100 * outlook.acquisition),
  });
  fireEvent.click(renewals);
  assert.match(ui.getByRole("tooltip").textContent!, /90 in 100 renew/);
  fireEvent.keyDown(document, { key: "Escape" });
  assert.equal(ui.queryByRole("tooltip"), null);
  fireEvent.click(sales);
  assert.match(ui.getByRole("tooltip").textContent!, /24 per 100 policies/);
  fireEvent.click(sales);
  const claimsHelp = ui.getByRole("button", { name: "About Claims handling" });
  assert.equal(
    ui.queryByText(
      /After purchase|Extra capital required|Extra claims \/ month/,
    ),
    null,
  );
  const price = ui.getByRole("button", { name: "About Purchase price" });
  fireEvent.click(price);
  assert.match(
    ui.getByRole("tooltip").textContent!,
    /Collection fees add .*capital requirement/,
  );
  fireEvent.click(price);
  const premium = ui.getByRole("button", { name: "About Opening premium" });
  fireEvent.click(premium);
  assert.match(
    ui.getByRole("tooltip").textContent!,
    /Liability would account for 100.0%/,
  );
  fireEvent.click(premium);
  fireEvent.click(claimsHelp);
  assert.match(ui.getByRole("tooltip").textContent!, /You pay the claims/);
  assert.match(ui.getByRole("tooltip").textContent!, /legal units a year/);
  assert.match(
    ui.getByRole("tooltip").textContent!,
    /rules out the shared case discount/,
  );
  assert.equal((claims() as HTMLInputElement).checked, false);
  fireEvent.click(claimsHelp);
  assert.equal(ui.queryByRole("table"), null);
  assert.ok(ui.getByText("of earned premium"));
  assert.ok(ui.getByText(/No referrals for your team/));
  assert.ok(ui.getByText(/fewer claims to handle per year/));
  assert.ok(ui.getByText("8.0%", { selector: ".commission strong" }));
  assert.ok(ui.getByText("+3.0%"));
  assert.ok(ui.getByText("+5.0%"));
  fireEvent.click(acceptance());
  assert.equal(ui.getAllByRole("tabpanel").length, 1);
  assert.ok(ui.getByText("11.0%"));
  fireEvent.click(claims());
  assert.ok(ui.getByText("16.0%"));
  assert.equal(ui.queryByText(/legal units a year/), null);
  assert.deepEqual(game.offers[0].services, { accept: false, claims: false });
  fireEvent.click(claims());
  assert.ok(ui.getByText("11.0%"));
  fireEvent.keyDown(services, { key: "ArrowRight" });
  assert.equal(document.activeElement, records);
  assert.ok(ui.getByRole("tabpanel", { name: "Track records" }));
  assert.ok(ui.getByRole("columnheader", { name: "Loss ratio" }));
  assert.ok(ui.getByRole("columnheader", { name: "Policies" }));
  const last = game.offers[0].history.at(-1)!;
  const cells = ui.getByText(String(last.year)).closest("tr")!.cells;
  assert.equal(cells[1].textContent, grouped(game.offers[0].policies));
  assert.equal(cells[2].textContent, pct(100 * last.tariffRatio));
  const seller = ui.getByRole("button", { name: "About Seller’s tariff" });
  fireEvent.click(seller);
  assert.match(ui.getByRole("tooltip").textContent!, /buy or renew/);
  fireEvent.click(seller);
  fireEvent.keyDown(records, { key: "Home" });
  assert.equal(document.activeElement, services);
  assert.ok((acceptance() as HTMLInputElement).checked);
  fireEvent.click(records);
  fireEvent.click(ui.getByRole("button", { name: "Negotiate purchase" }));
  assert.ok(ui.getByText(/At renewal, ask for up to 20% off distribution/));
  const cut = (name: string, value: number) =>
    fireEvent.change(ui.getByRole("slider", { name: "Reduce " + name }), {
      target: { value: String(value) },
    });
  assert.equal(ui.getAllByRole("slider").length, 3);
  assert.equal(ui.queryByRole("slider", { name: /Claims handling/ }), null);
  assert.ok(
    (ui.getByRole("button", { name: "Send counterbid" }) as HTMLButtonElement)
      .disabled,
  );
  cut("Acceptance", 60);
  assert.equal(ui.queryByRole("alert"), null);
  assert.ok(ui.getByText("Partner happiness · 75/100"));
  assert.equal(ui.getByRole("status").textContent, "");
  assert.ok(ui.getByText("1.20%"));
  cut("Acceptance", 1);
  cut("Distribution", 1);
  cut("Purchase price", 3);
  fireEvent.click(ui.getByRole("button", { name: "Send counterbid" }));
  assert.equal(game.offers[0].state, "pending");
  assert.ok(ui.getByText(/Counterbid accepted/));
  const quote = () => ui.getByRole("status").querySelector("q")!.textContent;
  const accepted = quote();
  assert.ok(accepted);
  fireEvent.click(ui.getByRole("button", { name: /Buy portfolio/ }));
  assert.equal(game.offers[0].state, "signed");
  assert.match(ui.getByRole("status").textContent!, /Portfolio purchased/);
  const signed = quote();
  assert.ok(signed && signed !== accepted);
  assert.deepEqual(game.offers[0].services, { accept: true, claims: false });
  assert.ok(ui.getByText(/Your book with LexAid/));
  for (let i = 0; i < 90; i++) tick(game);
  ui.rerender(createElement(Partners));
  assert.equal(quote(), signed);
  fireEvent.click(ui.getByRole("button", { name: /^LexAid/, pressed: true }));
  fireEvent.click(ui.getByRole("button", { name: /Review performance/ }));
  assert.ok(game.offers[0].analysis);
  for (let i = 0; i < 130 && game.offers[0].analysis; i++) tick(game);
  ui.rerender(createElement(Partners));
  const repair = ui.getByRole("button", { name: /Restore margin/ });
  const offer = partnerOutlook(game, 0, "repair");
  assert.ok(repair.textContent!.includes(pct(100 * offer.ratio)));
  assert.ok(repair.textContent!.includes(pct(100 * offer.retention!)));
  assert.ok(repair.textContent!.includes(pct(100 * offer.acquisition)));
  assert.ok(
    ui
      .getByRole("button", { name: /Grow the book/ })
      .textContent!.includes("100.0%"),
  );
  fireEvent.click(repair);
  assert.equal(game.offers[0].plan, "repair");
  fireEvent.click(ui.getByRole("tab", { name: "Services & commission" }));
  assert.ok(
    ui.getByRole("button", {
      name: "About Renewals " + pct(100 * offer.retention!),
    }),
  );
  assert.equal(ui.queryByRole("button", { name: /Grow the book/ }), null);
  fireEvent.click(ui.getByRole("tab", { name: "Track records" }));
  assert.ok(ui.getByText(/Review history/));
  assert.ok(game.products.every((p) => !p));
  game.unlocked.push("proof-7");
  while (game.day < 365 && !game.ending) tick(game);
  game.rep = 90;
  tick(game);
  ui.rerender(createElement(Partners));
  assert.ok(ui.getByText("Reported claims"));
  assert.equal(ui.getByRole("status").textContent, "");
  const measures = ui.getByRole("table", { name: "Risk measures" });
  assert.doesNotMatch(measures.textContent!, /·/);
  assert.ok(ui.getByText("0/1"));
  const proof = ui.getByRole("checkbox", { name: "Proof of purchase" });
  const row = proof.closest("tr")!;
  assert.equal(row.cells[1].textContent, "−8%");
  const fraud = ui.getByRole("columnheader", { name: "Fraud share" });
  assert.equal(
    row.cells[(fraud as HTMLTableCellElement).cellIndex].textContent,
    "−30%",
  );
  assert.equal(
    ui.queryByRole("columnheader", { name: "Per policy / yr" }),
    null,
  );
  fireEvent.click(proof);
  assert.ok(ui.getByText("1/1"));
  assert.ok(!game.offers[0].deal.measures.includes("proof-7"));
  assert.equal(ui.queryByRole("slider", { name: /Purchase price/ }), null);
  cut("Distribution", 3);
  cut("Acceptance", 1);
  fireEvent.click(ui.getByRole("button", { name: "Send counterbid" }));
  assert.ok(ui.getByText(/Counterbid accepted/));
  fireEvent.click(ui.getByRole("button", { name: /Renew at/ }));
  const fee = (game.offers[0].commission * 100).toFixed(2) + "%";
  assert.ok(ui.getByText(fee));
  assert.ok(game.offers[0].deal.measures.includes("proof-7"));
  assert.equal(game.offers[0].deal.renewal, null);
  assert.match(ui.getByRole("status").textContent!, /Agreement renewed/);
  assert.ok(quote() && quote() !== signed);

  Object.assign(game, create(23));
  act(game, { kind: "office", city: 0 });
  game.offers[0].arrives = 1;
  tick(game);
  game.offers[0].reputation = 20;
  ui.rerender(createElement(Partners));
  if (!ui.queryByRole("button", { name: "Send counterbid" }))
    fireEvent.click(ui.getByRole("button", { name: "Negotiate purchase" }));
  cut("Distribution", 1);
  fireEvent.click(ui.getByRole("button", { name: "Send counterbid" }));
  assert.match(ui.getByRole("status").textContent!, /Counterbid refused/);
  const refusal = quote();
  cut("Distribution", 60);
  assert.equal(quote(), refusal);
  fireEvent.click(ui.getByRole("button", { name: "Send final counterbid" }));
  assert.match(ui.getByRole("status").textContent!, /Offer withdrawn/);
  assert.ok(quote() && quote() !== refusal);
});
