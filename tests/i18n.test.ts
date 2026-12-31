import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import ts from "typescript";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { challenges } from "../src/config/challenges";
import { bills, extras, surveys } from "../src/config/invoices";
import { RankedGoal } from "../src/features/company/RankedGoal";
import { createChartWindow } from "./chartWindow";
import { nl } from "../src/lib/locales/nl";
import { translator, setLanguage, getLanguage } from "../src/lib/i18n";
import {
  money,
  scoreMoney,
  grouped,
  pct,
  date,
  goalPercent,
} from "../src/lib/format";
import { screenNames } from "../src/lib/screens";
import { achievements } from "../src/lib/achievements";
import { expansion, lessons } from "../src/features/learning/lessons";
import { world } from "../src/engine/model";
import {
  chapters,
  lessons as tutorialLessons,
} from "../src/lib/tutorial/lessons";
import { metrics } from "../src/lib/tutorial/metrics";

test("Dutch catalogs preserve placeholders and cover the game's static copy", () => {
  const keys = new Set<string>();
  const slots = (text: string) => [...new Set(text.match(/\{\w+\}/g))].sort();
  for (const [module, catalog] of Object.entries(nl)) {
    for (const [source, target] of Object.entries(catalog)) {
      assert.ok(target.trim(), module + " " + source);
      assert.deepEqual(slots(target), slots(source), module + " " + source);
      keys.add(source);
    }
  }
  const required = [
    ...bills
      .flat()
      .flatMap(
        (bill) =>
          bill?.rows.flatMap(([name, , , , pair]) => [name, ...(pair ?? [])]) ??
          [],
      ),
    ...Object.values(extras).flatMap(({ name, needed, chosen }) => [
      name,
      needed,
      chosen,
    ]),
    ...Object.values(surveys).flatMap((survey) => Object.values(survey)),
    ...challenges.flatMap(({ title, subtitle, brief }) => [
      title,
      subtitle,
      brief,
    ]),
    ...Object.values(screenNames),
    ...world.lines,
    ...Object.values(achievements).flatMap((b) => [
      b.name,
      b.group,
      b.rule,
      b.hint,
    ]),
    ...chapters.map((c) => c.title),
    ...Object.values(metrics).map((m) => m.label),
    ...tutorialLessons.flatMap((l) => [
      l.title,
      l.goal,
      ...(l.problem ? [l.problem] : []),
      ...(l.consideration ? [l.consideration] : []),
      l.consequence,
      ...(l.compare ? [l.compare.without, l.compare.with] : []),
      ...l.steps.flatMap((s) => [s.title, s.text, ...(s.hint ? [s.hint] : [])]),
    ]),
    ...[...Object.values(lessons), expansion].flatMap((l) => [
      l.title,
      l.intro,
      ...l.steps.flatMap(([label, hint]) => [label, hint]),
    ]),
  ];
  for (const path of readdirSync("src", {
    recursive: true,
    encoding: "utf8",
  })) {
    if (!/\.tsx?$/.test(path)) continue;
    const source = readFileSync("src/" + path, "utf8");
    const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest);
    function collect(value: ts.Expression) {
      if (ts.isStringLiteralLike(value)) required.push(value.text.trim());
      else if (ts.isConditionalExpression(value)) {
        collect(value.whenTrue);
        collect(value.whenFalse);
      } else if (
        ts.isBinaryExpression(value) &&
        value.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken
      )
        collect(value.right);
    }
    function check(node: ts.Node) {
      if (ts.isJsxText(node) && !path.endsWith("LanguageSelect.tsx")) {
        const copy = node.text.replaceAll("&nbsp;", "").trim();
        assert.ok(
          !/[a-zA-Z]{2}/.test(copy),
          path + " has unlocalized JSX text " + copy,
        );
      }
      if (
        ts.isCallExpression(node) &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === "tr" &&
        node.arguments.length
      )
        collect(node.arguments[0]);
      ts.forEachChild(node, check);
    }
    check(file);
  }
  assert.deepEqual(
    [
      ...new Set(
        required.filter((key) => /[a-zA-Z]{2}/.test(key) && !keys.has(key)),
      ),
    ],
    [],
  );
});

test("ranked cards introduce the goal in plain language before COR and market share", (t) => {
  t.after(() => setLanguage("en"));
  assert.deepEqual(
    challenges.map((c) => c.title),
    ["The Founder", "The Challenger", "The Guardian"],
  );
  assert.equal(new Set(challenges.map((c) => c.subtitle)).size, 3);
  for (const language of ["en", "nl"] as const) {
    setLanguage(language);
    for (const [years, share, count] of [
      [3, "0.025", 1050],
      [7, "1.0", 42000],
      [15, "1.5", 63000],
    ] as const) {
      const card = renderToStaticMarkup(createElement(RankedGoal, { years }));
      const headline = translator("company")(
        challenges.find((c) => c.years === years)!.subtitle,
      );
      assert.ok(card.startsWith(`<b class="targetValue">${headline}</b>`));
      const profit =
        language === "nl"
          ? `Winstgevend over ${years} jaar`
          : `Profitable over ${years} years`;
      assert.ok(card.includes(`${profit} (COR &lt; 100%)`));
      assert.doesNotMatch(card, /cumulati/i);
      const shareText =
        (language === "nl" ? share.replace(".", ",") : share) + "%";
      assert.ok(card.indexOf(shareText) > card.indexOf("COR"));
      assert.ok(card.indexOf(grouped(count)) > card.indexOf(shareText));
    }
  }
});

test("Dutch uses local insurance vocabulary, units and nested saved text", (t) => {
  t.after(() => setLanguage("en"));
  const insurance = translator("products"),
    trading = translator("investments");
  const claims = translator("claims");
  const company = translator("company");
  assert.equal(insurance("Cover"), "Cover");
  assert.equal(goalPercent(0.025, 0.025), "0.025%");
  assert.equal(goalPercent((100 * 1049) / 4200000, 0.025), "< 0.025%");
  assert.equal(goalPercent(99.999, 100), "< 100.00%");
  assert.equal(goalPercent(100, 100), "100.00%");
  setLanguage("nl");
  assert.equal(insurance("Cover"), "Dekking");
  assert.equal(goalPercent(0.025, 0.025), "0,025%");
  assert.equal(goalPercent(1.49998, 1.5), "< 1,50%");
  assert.equal(goalPercent(1.5, 1.5), "1,50%");
  assert.equal(
    company("Claim frequency was 65% higher in Aurel than in Brennick."),
    "Claimfrequentie lag in Aurel 65% hoger dan in Brennick.",
  );
  assert.equal(
    company("Market share below target at finish"),
    "Marktaandeel bij afloop onder het doel",
  );
  assert.equal(
    company("Cumulative COR must be below 100%"),
    "De cumulatieve COR moet onder 100% liggen",
  );
  assert.equal(
    company("Fewer than 501 active policies at finish"),
    "Minder dan 501 actieve polissen aan het einde",
  );
  assert.equal(
    company(
      "Below 1,000 active policies, underwriting profit must exceed €750,000",
    ),
    "Bij minder dan 1.000 actieve polissen moet de verzekeringstechnische winst hoger zijn dan €750.000",
  );
  assert.equal(
    company("Fewer than 10,000 active policies at finish"),
    "Minder dan 10.000 actieve polissen aan het einde",
  );
  assert.equal(
    insurance("Regulator approves up to 3 direct products"),
    "Toezichthouder geeft toestemming voor maximaal 3 directe producten",
  );
  assert.equal(
    company(
      "Over the last three published years, travel risk in this province was 18% above its historical average. Review your regional prices.",
    ),
    "In de laatste drie gepubliceerde jaren lag het risico voor reis in deze provincie 18% boven het historische gemiddelde. Bekijk je regionale tarieven.",
  );
  assert.equal(
    company("Accept with conditions · application #12"),
    "Accepteren onder voorwaarden · aanvraag #12",
  );
  assert.equal(trading("Cover"), "Terugkopen");
  assert.equal(insurance("Combined ratio"), "COR");
  assert.equal(claims("Claim"), "Claim");
  assert.equal(company("Headquarters · Aurel"), "Hoofdkantoor · Aurel");
  assert.equal(
    company("Outside specialists · Breaches and ransomware"),
    "Externe specialisten · Datalekken en ransomware",
  );
  assert.equal(
    company("Outside specialists skipped to protect required cash."),
    "Geen externe specialisten ingeschakeld om voldoende kasgeld aan te houden.",
  );
  assert.equal(
    company(
      "Data room · Car · Rising costs. Review average claims and partner books.",
    ),
    "Dataroom · Auto · Stijgende kosten. Onderzoek het gemiddelde claimbedrag en beoordeel partnerportefeuilles.",
  );
  assert.equal(
    company(
      "LexAid · Counterbid · Purchase price −2% · Distribution −1% · Acceptance −3% · Claims handling −4%",
    ),
    "LexAid · Tegenbod · Aankoopprijs −2% · Distributie −1% · Acceptatie −3% · Claimafhandeling −4%",
  );
  assert.equal(
    company("LexAid · Counterbid · 12% off"),
    "LexAid · Tegenbod · 12% korting",
  );
  assert.equal(
    company("LexAid · Counterbid accepted · Signature required"),
    "LexAid · Tegenbod aanvaard · Nog ondertekenen",
  );
  assert.equal(
    company("LexAid · Renew agreement · Required measures 2"),
    "LexAid · Overeenkomst verlengen · Verplichte maatregelen 2",
  );
  assert.equal(
    company("LexAid · Partnership renewal due"),
    "LexAid · Tijd om de samenwerking te verlengen",
  );
  assert.equal(
    company("LexAid · Renewal missed · Partner moved its book elsewhere"),
    "LexAid · Verlenging gemist · Partner heeft de portefeuille elders ondergebracht",
  );
  assert.equal(company("Buy Bonds · €1,300"), "Obligaties kopen · €1.300");
  assert.equal(
    claims("Matching stock. Repair for €1,300."),
    "Bijpassende dakpannen op voorraad. Herstel voor € 1.300.",
  );
  assert.equal(
    claims("The insured plate was issued a X42 pass."),
    "Bij het verzekerde kenteken hoort een pas in de kleur X42.",
  );
  assert.equal(
    company("Practice {0}y challenge", 3),
    "Oefen de uitdaging van 3 jaar",
  );
  assert.equal(company("  Test BV  "), "  Test BV  ");
  assert.equal(company(undefined), undefined);
  assert.equal(money(25000), "€ 25.000");
  assert.equal(money(0, true), "€ 0");
  assert.equal(scoreMoney(1010.25), "€ 1.010,25");
  assert.equal(pct(93.7), "93,7%");
  assert.equal(grouped(7654), "7.654");
  assert.equal(date(365), "01 jan 2026");
  setLanguage("en");
  assert.equal(
    claims("Matching stock. Repair for €1,300."),
    "Matching stock. Repair for €1,300.",
  );
  assert.equal(pct(93.7), "93.7%");
  assert.equal(money(100000, true), "€100K");
  assert.equal(money(479810, true), "€479.81K");
});

test("company setup remembers the language without changing player input or the save", async (t) => {
  const window = createChartWindow();
  t.after(() => {
    setLanguage("en");
    window.close();
  });
  window.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  window.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  const { render, fireEvent, cleanup } = await import("@testing-library/react");
  const { initializeLanguage } =
    await import("../src/components/LanguageSelect");
  const { CampaignCenter } =
    await import("../src/features/company/CampaignCenter");
  const { game } = await import("../src/stores/game");
  const { serializeGame } = await import("../src/stores/save");
  const { useSyncExternalStore } = await import("react");
  const { subscribeLanguage } = await import("../src/lib/i18n");
  function Setup() {
    useSyncExternalStore(subscribeLanguage, getLanguage);
    return createElement(CampaignCenter, {
      initial: "New company",
      close() {},
      onLaunch() {},
    });
  }
  const before = serializeGame(game);
  initializeLanguage();
  const ui = render(createElement(Setup));
  t.after(cleanup);
  assert.equal(document.documentElement.lang, "nl");
  fireEvent.change(ui.getByLabelText("Bedrijfsnaam"), {
    target: { value: "Car" },
  });
  fireEvent.change(ui.getByLabelText("Taal"), { target: { value: "en" } });
  assert.equal(
    ui.getByRole("heading", { level: 2 }).textContent,
    "Found your company",
  );
  assert.equal(
    (ui.getByLabelText("Company name") as HTMLInputElement).value,
    "Car",
  );
  assert.equal(document.documentElement.lang, "en");
  assert.equal(localStorage.getItem("premium:language"), "en");
  fireEvent.change(ui.getByLabelText("Language"), { target: { value: "nl" } });
  assert.equal(
    ui.getByRole("heading", { level: 2 }).textContent,
    "Richt je bedrijf op",
  );
  assert.equal(
    (ui.getByLabelText("Bedrijfsnaam") as HTMLInputElement).value,
    "Car",
  );
  assert.equal(serializeGame(game), before);
});
