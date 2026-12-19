import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { create } from "../src/engine/model";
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
