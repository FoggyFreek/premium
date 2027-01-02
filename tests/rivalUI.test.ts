import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { create, standard } from "../src/engine/model";
import { act } from "../src/engine/actions";
import { repriceRivals, rivalHeadline } from "../src/engine/rivalReview";
import { tick } from "../src/engine/tick";
import { saleHeadline } from "../src/engine/rivalSales";
import { setLanguage, translator } from "../src/lib/i18n";
import { Screen } from "../src/lib/screens";
import { createChartWindow } from "./chartWindow";
import { NewsArchive } from "../src/features/news/NewsArchive";

test("the archive keeps both carriers in a rate announcement and marks each by name", () => {
  const game = create(23);
  const headline = "Veritas and Harbour Mutual publish new rates";
  game.newsArchive = [{ day: 1, headline }];
  const view = JSDOM.fragment(
    renderToStaticMarkup(createElement(NewsArchive, { game })),
  );
  assert.ok(view.textContent?.includes(headline));
  assert.deepEqual(
    Array.from(view.querySelectorAll("img"), (img) => img.getAttribute("src")),
    ["/partners/veritas.svg", "/partners/harbour-mutual.svg"],
  );
});

test("the Dutch archive translates every type of rival decision, including the product", (t) => {
  setLanguage("nl");
  t.after(() => setLanguage("en"));
  const tr = translator("news");
  assert.equal(
    tr("StudyGo offers a portfolio for sale"),
    "StudyGo biedt een portefeuille te koop aan",
  );
  const moves = {
    enterProfit:
      "Veritas biedt nu Inboedel aan na twee winstgevende kwartalen voor jou",
    enterPrice: "Veritas biedt nu Inboedel aan na aanhoudend hoge premies",
    enterShare: "Veritas daagt de marktleider uit met Inboedel",
    challenge:
      "Veritas verlaagt de premies voor Inboedel om marktaandeel terug te winnen",
    watch: "Veritas gaat mee met kortingen voor Inboedel",
    war: "Prijzenoorlog bij Inboedel door Veritas",
    raise: "Veritas verhoogt de premies voor Inboedel",
    cut: "Veritas verlaagt de premies voor Inboedel",
    repeat: "Veritas weigert klanten met meerdere claims voor Inboedel",
    proof:
      "Veritas eist een aankoopbewijs bij hoge verzekerde waarden voor Inboedel",
  };
  for (const kind of Object.keys(moves) as (keyof typeof moves)[])
    assert.equal(
      tr(rivalHeadline({ kind, line: 6, rival: 1, before: 150, after: 120 })),
      moves[kind],
    );
  assert.equal(
    tr("Veritas suspends quotes and puts the Brennick motor book up for sale"),
    "Veritas stopt tijdelijk met offertes en zet de Autoportefeuille Brennick te koop",
  );
  assert.equal(
    tr(
      "Harbour Mutual suspends quotes and puts the Home contents book up for sale",
    ),
    "Harbour Mutual stopt tijdelijk met offertes en zet de Inboedelportefeuille te koop",
  );
});

test("a rival edition respects muting, opens the affected product and discloses only learned traits", async (t) => {
  const window = createChartWindow();
  const { render, fireEvent, cleanup } = await import("@testing-library/react");
  const store = await import("../src/stores/game");
  const { DailyPaper } = await import("../src/features/news/DailyPaper");
  const { Advice } = await import("../src/features/dataRoom/Advice");
  const { blank } = await import("../src/engine/analytics");
  t.after(() => {
    cleanup();
    window.close();
  });
  const g = create(42);
  act(g, { kind: "office", city: 0 });
  act(g, { kind: "staff", team: 3, delta: 1 });
  const line = 3;
  g.products[line] = { ...standard(g.p, line), base: g.p.rate3 * 0.65 };
  g.lines[line].active = 30000;
  g.day = 90;
  repriceRivals(g);
  store.visitCompany(g, new Set(["market"]));
  assert.equal(store.newsDue(g), false);
  store.visitCompany(g, new Set());
  assert.ok(store.newsDue(g));
  const ui = render(createElement(DailyPaper));
  ui.getByRole("heading", { name: /Price war .*Travel/ });
  fireEvent.click(ui.getByRole("button", { name: "Review product" }));
  assert.equal(store.screen, Screen.Products);
  assert.equal(store.productFocus.line, line);
  assert.equal(store.speed, 0);
  assert.equal(store.newsDue(g), false);
  ui.unmount();
  const desk = render(
    createElement(Advice, {
      g,
      months: [],
      focus: blank(line),
      regions: [],
      open: () => {},
    }),
  );
  assert.equal(desk.getAllByLabelText("Unknown").length, 6);
  desk.getByText("Medium");
  desk.getByText("High");
  desk.unmount();

  const seller = create(6);
  act(seller, { kind: "office", city: 1 });
  while (seller.day < 180) tick(seller);
  store.visitCompany(seller, new Set(["offer"]));
  assert.deepEqual(store.paperContent(seller).sales, []);
  store.visitCompany(seller, new Set());
  assert.deepEqual(store.paperContent(seller).sales, [3]);
  const paper = render(createElement(DailyPaper));
  paper.getByText(/You have first refusal/);
  fireEvent.click(paper.getByRole("button", { name: "View offer" }));
  assert.equal(store.screen, Screen.Partners);
  assert.equal(store.partnerFocus, 3);
  assert.ok(!store.newsDue(seller));
  paper.unmount();
  const { Partners } = await import("../src/features/partners/Partners");
  const offers = render(createElement(Partners));
  assert.ok(offers.container.textContent?.includes("Home buildings"));
  assert.ok(!offers.container.textContent?.includes("Brennick motor book"));
  offers.unmount();
  store.dispatch({ kind: "decline", id: 3 });
  assert.ok(store.newsDue(seller));
  const result = render(createElement(DailyPaper));
  result.getByText(/has stopped quoting here/);
  fireEvent.click(result.getByRole("button", { name: "Review product" }));
  assert.equal(store.productFocus.line, 5);
  assert.equal(store.productFocus.area, 0);
  assert.ok(!store.newsDue(seller));
});

test("sale reports translate the product, seller and actual region and announce the new insurer", (t) => {
  const g = create(6);
  act(g, { kind: "office", city: 1 });
  while (g.day < 180) tick(g);
  setLanguage("nl");
  t.after(() => setLanguage("en"));
  const tr = translator("news");
  const headline = () => tr(saleHeadline(g, 3));
  assert.match(headline(), /Veritas.*Opstal.*Aurel/);
  const sale = g.offers[3].sale!;
  sale.retry = { price: 10000, policies: 1000 };
  assert.match(headline(), /verlaagt de vraagprijs.*Opstal.*Aurel/);
  sale.outcome = "unsold";
  assert.match(headline(), /houdt.*Opstal.*Aurel/);
  sale.outcome = "player";
  assert.match(headline(), /Je bedrijf koopt.*Opstal.*Veritas.*Aurel/);
  sale.outcome = "rival";
  assert.match(headline(), /Harbour Mutual koopt.*Opstal.*Veritas.*Aurel/);
  sale.entry = true;
  assert.match(headline(), /Harbour Mutual stapt in Opstal.*Veritas.*Aurel/);
  assert.match(
    tr("Veritas suspends Home buildings quotes in Aurel"),
    /tijdelijk.*Opstal.*Aurel/,
  );
});
