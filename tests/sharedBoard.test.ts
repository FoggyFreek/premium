import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import "fake-indexeddb/auto";
import { createChartWindow } from "./chartWindow";
import { result, rankedSeed, startCompany } from "../src/engine/campaign";
import { report } from "../src/engine/tick";
import { archive } from "../src/stores/archive";
import { localScores, sqlite } from "../scripts/localScores";
import { onRequest } from "../functions/api/scores";

test(
  "sharing is opt-in, persists across sessions and leaves local results usable offline",
  { skip: !sqlite },
  async (t) => {
    const window = createChartWindow();
    t.after(() => window.close());
    const { render, fireEvent, cleanup } =
      await import("@testing-library/react");
    t.after(cleanup);
    const { Results } = await import("../src/features/company/Results");
    const { ShareScore } = await import("../src/features/company/SharedScores");
    const g = startCompany(
      { name: "Atlas", years: 3, mode: "ranked" },
      rankedSeed(3),
      crypto.randomUUID(),
    );
    g.day = 1095;
    g.ethics = 29.7;
    g.rep = 23.2;
    g.ending = "The quiet survivor";
    g.period = 3;
    g.reports = Array.from({ length: 3 }, () => ({
      ...report(g),
      premium: 20,
    }));
    g.lineHistory = g.reports.map(({ premium }, i) => ({
      year: i + 1,
      premium,
      costs: 0,
      lines: g.lines,
    }));
    g.policies = 10_000;
    await archive(g, [[0, { kind: "office", city: 0 }]]);
    const db = localScores(":memory:");
    t.after(() => db.close());
    let offline = false;
    let writes = 0;
    t.mock.method(
      globalThis,
      "fetch",
      async (path: string, init?: RequestInit) => {
        if (offline) throw Error("offline");
        const request = new Request(new URL(path, "https://example.org"), init);
        if (request.method === "POST") writes++;
        return onRequest({ request, env: { SCORES: db } });
      },
    );
    const ui = render(createElement(Results, { history: false }));
    const nickname = await ui.findByLabelText("Nickname");
    const share = ui.getByRole("button", { name: "Share score" });
    assert.equal(share.hasAttribute("disabled"), true);
    assert.equal(writes, 0);
    fireEvent.change(nickname, { target: { value: "Sam" } });
    offline = true;
    fireEvent.click(share);
    await ui.findByRole("alert");
    offline = false;
    fireEvent.click(share);
    await ui.findByText("You");
    assert.ok(ui.getByText("Sam"));
    assert.ok(ui.getByText("Not checked yet"));
    const ratings = (view: typeof ui) => {
      assert.equal(
        view.getByText("Ethics").nextElementSibling!.textContent,
        "30",
      );
      assert.equal(
        view.getByText("Reputation").nextElementSibling!.textContent,
        "23",
      );
      assert.equal(view.getByText("/200").parentElement!.textContent, "53/200");
    };
    ratings(ui);
    assert.equal(ui.queryByText("#1"), null);
    assert.equal(writes, 1);
    ui.unmount();
    const finish = render(createElement(ShareScore, { row: result(g) }));
    assert.match(finish.getByRole("status").textContent!, /shared/);
    finish.unmount();
    const next = render(
      createElement(ShareScore, {
        row: { ...result(g), id: crypto.randomUUID() },
      }),
    );
    assert.ok(next.getByDisplayValue("Sam"));
    // Without its decisions a result cannot be checked, so nothing is sent.
    fireEvent.click(next.getByRole("button", { name: "Share score" }));
    assert.match(
      (await next.findByRole("alert")).textContent!,
      /without its decisions/,
    );
    assert.equal(writes, 1);
    next.unmount();
    const other = render(createElement(Results, { history: false }));
    await other.findByText("Sam");
    offline = true;
    fireEvent.click(other.getByRole("button", { name: "Refresh" }));
    await other.findByRole("alert");
    fireEvent.click(other.getByRole("button", { name: "Local" }));
    await other.findByText("Atlas");
    ratings(other);
    assert.ok(other.getByText("#1"));
    assert.equal(other.queryByText("Sam"), null);
  },
);
