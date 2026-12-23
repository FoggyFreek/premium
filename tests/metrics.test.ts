import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { Metrics } from "../src/components/Metrics";

test("metrics keep the exact value when the visual share reaches its limit", () => {
  const fragment = JSDOM.fragment(
    renderToStaticMarkup(
      createElement(Metrics, {
        items: [
          ["Closed", "1 / 4", 0.25],
          false,
          ["Load", "120%", 1.2],
          ["Remaining", "−10%", -0.1],
          ["No reports", 0, 0 / 0],
        ],
      }),
    ),
  );
  assert.deepEqual(
    Array.from(fragment.querySelectorAll("dt"), (label) => [
      label.textContent,
      label.nextElementSibling?.textContent,
    ]),
    [
      ["Closed", "1 / 4"],
      ["Load", "120%"],
      ["Remaining", "−10%"],
      ["No reports", "0"],
    ],
  );
  assert.deepEqual(
    Array.from(
      fragment.querySelectorAll<HTMLElement>('[aria-hidden="true"] > span'),
      (bar) => bar.style.width,
    ),
    ["25%", "100%", "0%"],
  );
  assert.equal(
    renderToStaticMarkup(createElement(Metrics, { items: [false] })),
    "",
  );
});
