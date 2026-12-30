import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { JSDOM } from "jsdom";
import { create } from "../src/engine/model";
import { tracer } from "../scripts/timeline/trace";

test("the offline benchmark pairs both charts, filters runs and groups events by actual month", (t) => {
  const game = create(23);
  const trace = tracer(game);
  game.measureLog.push(
    { day: 0, line: 2, id: "bike-frame", on: true },
    { day: 30, line: 2, id: "bike-frame", on: false },
  );
  game.rd.done.tickets = 31;
  for (let day = 1; day <= 366; day++) {
    game.day = day;
    trace.day();
  }
  const timeline = trace.done();
  assert.ok(timeline.economy);
  assert.equal(timeline.economy.length, 2);
  assert.ok(timeline.economy[1].index > 1);
  assert.deepEqual(
    timeline.events.map(({ day, type }) => [day, type]),
    [
      [0, "measure"],
      [30, "measure"],
      [31, "ict"],
    ],
  );
  timeline.events.push(
    ...[331, 365, 366].map((day) => ({
      day,
      type: "partner" as const,
      label: "Partner signed: LexAid",
    })),
  );
  const rows = ["HQ only", "Car + Liability"].map((name, i) => ({
    name,
    openingPair: i === 1 ? "07" : undefined,
    seed: 23,
    version: "fixture",
    timeline:
      name === "HQ only" ? timeline : { ...timeline, economy: undefined },
  }));
  mkdirSync("reports", { recursive: true });
  const dir = mkdtempSync("reports/timeline-test-");
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "runs.jsonl");
  const out = join(dir, "report.html");
  writeFileSync(file, rows.map((r) => JSON.stringify(r)).join("\n"));
  execFileSync(process.execPath, [
    "--import",
    "tsx",
    "scripts/timeline.ts",
    file,
    "--out",
    out,
  ]);
  const html = readFileSync(out, "utf8");
  for (const lang of ["en", "nl"]) {
    const { window } = new JSDOM(html, {
      url: "file:///report.html?lang=" + lang,
      runScripts: "dangerously",
    });
    t.after(() => window.close());
    window.scrollTo = () => {};
    const doc = window.document;
    assert.match(
      doc.getElementById("about")!.textContent!,
      /Seed 23 · vfixture/,
    );
    assert.equal(doc.querySelectorAll("section svg").length, 4);
    assert.ok(
      doc
        .querySelector("section table")
        ?.textContent?.includes(lang === "nl" ? "Loonindex" : "Wage index"),
    );
    assert.doesNotMatch(
      doc.querySelector("section")!.innerHTML,
      /NaN|Infinity/,
    );
    const picker = doc.querySelector<HTMLSelectElement>("#strategy")!;
    const pair = lang === "en" ? "Car + Liability" : "Auto + Aansprakelijkheid";
    assert.equal(picker.options[2].text, pair);
    assert.ok(doc.querySelector("#summary")!.textContent!.includes(pair));
    picker.value = "1";
    picker.dispatchEvent(new window.Event("change"));
    assert.equal(doc.querySelectorAll("section svg").length, 2);
    assert.equal(doc.querySelector("h2")?.textContent, pair);
    assert.doesNotMatch(
      doc.querySelector("section table")!.textContent!,
      /Wage index|Loonindex/,
    );
    const events = doc.querySelectorAll("svg title");
    assert.equal(events.length, 4);
    const measure =
      lang === "en" ? "Register frame numbers" : "Framenummers registreren";
    assert.equal(events[2].textContent!.split(measure).length, 3);
    assert.match(
      events[2].textContent!,
      lang === "en" ? /added.*\n.*removed/ : /voegde.*\n.*verwijderde/,
    );
    assert.equal(
      events[3].textContent,
      lang === "en" ? "Completed Ticket system" : "Ticketsysteem voltooid",
    );
    const mark = events[2].parentElement!;
    assert.equal(mark.getAttribute("data-day"), "30");
    for (const event of ["focusin", "click"]) {
      mark.dispatchEvent(new window.Event(event, { bubbles: true }));
      const tip = doc.getElementById("tip")!;
      assert.equal(tip.style.display, "block");
      assert.ok(tip.textContent!.includes(measure));
      mark.dispatchEvent(
        new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
      assert.equal(tip.style.display, "none");
    }
    const label =
      lang === "en"
        ? "Partner signed: LexAid"
        : "Overeenkomst met LexAid gesloten";
    assert.equal(events[0].textContent, label + "\n" + label);
    assert.equal(events[1].textContent, label);
  }
});
