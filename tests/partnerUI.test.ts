import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { JSDOM } from "jsdom";
import { act } from "../src/engine/actions";
import { create } from "../src/engine/model";
import { tick } from "../src/engine/tick";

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
  tick(game);
  const ui = render(createElement(Partners));
  assert.equal(ui.queryByText("Effects on solvency"), null);
  assert.equal(ui.queryByText(/have your analysts grade these services/), null);
  assert.equal(ui.queryByText(/solvency minimum after purchase/), null);
  const services = ui.getByRole("tab", { name: "Services", selected: true });
  const commission = ui.getByRole("tab", { name: "Commission" });
  const records = ui.getByRole("tab", { name: "Track records" });
  const acceptance = () => ui.getByRole("checkbox", { name: /acceptance/ });
  fireEvent.click(acceptance());
  fireEvent.click(commission);
  assert.ok(ui.getByText("Extra legal units / year"));
  assert.ok(ui.getByText("LexAid / year"));
  assert.equal(ui.getAllByRole("tabpanel").length, 1);
  assert.match(
    ui.getByRole("tabpanel", { name: "Commission" }).textContent!,
    /Acceptance.*3\.0%/,
  );
  assert.ok(ui.getByText("11.0%"));
  fireEvent.keyDown(commission, { key: "ArrowRight" });
  assert.equal(document.activeElement, records);
  assert.ok(ui.getByRole("tabpanel", { name: "Track records" }));
  assert.ok(ui.getByRole("columnheader", { name: "Loss ratio" }));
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
  fireEvent.click(ui.getByRole("button", { name: /Restore margin/ }));
  assert.equal(game.offers[0].plan, "repair");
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
  fireEvent.click(ui.getByRole("checkbox", { name: "Proof of purchase" }));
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
