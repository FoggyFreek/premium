import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { createChartWindow } from "./chartWindow";
import { logos } from "../src/config/logos";
import { startCompany, result } from "../src/engine/campaign";
import { submission } from "../src/lib/scores";
import { nl } from "../src/lib/locales/nl";

test("twelve distinct logos each have a two-color preset and a Dutch name", () => {
  assert.equal(logos.length, 12);
  assert.equal(new Set(logos.map((l) => l.id)).size, 12);
  assert.equal(new Set(logos.map((l) => l.colors.join())).size, 12);
  for (const { name, colors, primary, secondary } of logos) {
    assert.ok(name in nl.company, name);
    for (const color of colors) assert.match(color, /^#[0-9a-f]{6}$/);
    assert.notEqual(colors[0], colors[1]);
    assert.ok(primary && secondary);
  }
});

test("a logo stays cosmetic, reaches local results and is left out of shared scores", () => {
  const setup = { name: "Atlas", years: 5, mode: "sandbox" } as const;
  const logo = { id: "eagle", colors: ["#112233", "#445566"] } as const;
  const plain = startCompany(setup, 91, "a");
  const branded = startCompany({ ...setup, logo }, 91, "a");
  assert.ok(!("logo" in plain.campaign!));
  assert.deepEqual(result(branded).logo, logo);
  assert.ok(
    !JSON.stringify(submission(result(branded), "Me", "")).includes("eagle"),
  );
  assert.deepEqual(
    { ...branded, campaign: null },
    { ...plain, campaign: null },
  );
});

test("founding a company keeps the chosen logo and custom colors through a save", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  const { render, fireEvent, cleanup, waitFor } =
    await import("@testing-library/react");
  const { SetupForm } = await import("../src/features/company/SetupForm");
  const store = await import("../src/stores/game");
  const { deserializeGame, serializeGame } = await import("../src/stores/save");
  let launched = false;
  const ui = render(
    createElement(SetupForm, {
      close() {},
      onLaunch: () => void (launched = true),
    }),
  );
  t.after(cleanup);
  const pick = (name: string) =>
    fireEvent.click(ui.getByRole("button", { name }));
  const color = (name: string) => ui.getByLabelText(name) as HTMLInputElement;
  const paint = (name: string, value: string) =>
    fireEvent.change(color(name), { target: { value } });
  const stag = logos.find((l) => l.id === "stag")!;

  assert.equal(ui.queryByLabelText("Primary color"), null);
  pick("Company logo");
  pick("Stag");
  assert.equal(color("Primary color").value, stag.colors[0]);
  assert.equal(color("Secondary color").value, stag.colors[1]);
  paint("Primary color", "#123456");
  pick("Company logo");
  assert.equal(ui.queryByLabelText("Secondary color"), null);
  pick("Company logo");
  pick("Sun");
  assert.notEqual(color("Primary color").value, "#123456");
  pick("Stag");
  assert.equal(color("Primary color").value, "#123456");
  pick("Use preset colors");
  assert.equal(color("Primary color").value, stag.colors[0]);
  paint("Secondary color", "#abcdef");

  fireEvent.change(ui.getByLabelText("Company name"), {
    target: { value: "North Star" },
  });
  fireEvent.submit(ui.container.querySelector("form")!);
  await waitFor(() => assert.ok(launched));
  const logo = { id: "stag", colors: [stag.colors[0], "#abcdef"] };
  assert.deepEqual(store.game.campaign?.logo, logo);
  assert.deepEqual(
    deserializeGame(serializeGame(store.game)).campaign?.logo,
    logo,
  );
});
