import { useLayoutEffect, useRef } from "react";
import type { Step } from "../../lib/tutorial/lessons";
import { Screen } from "../../lib/screens";
import { screen } from "../../stores/game";

function resolve(step: Step, retry: boolean) {
  const away = step.screen !== undefined && screen !== step.screen;
  const target = away
    ? step.screen === Screen.Country
      ? ".pageTools button:last-child, [data-screen='0']"
      : `[data-screen="${step.screen}"]`
    : step.target;
  const selectors = Array.isArray(target) ? target : target ? [target] : [];
  for (const selector of selectors) {
    if (retry && selector.includes(".sliderReset + .tariffSubmit")) continue;
    const matches = [
      ...document.querySelectorAll<HTMLElement>(selector),
    ].filter(
      (el) => !el.closest("[inert], [hidden]") && el.getClientRects().length,
    );
    if (!matches.length) continue;
    // Claims are paginated. Pick the best example on the visible page.
    const choice = matches[0].dataset.choice;
    if (choice) {
      const sign = choice === "Pay" ? 1 : -1;
      matches.sort(
        (a, b) => sign * (Number(a.dataset.risk) - Number(b.dataset.risk)),
      );
    }
    return matches[0];
  }
}

const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(n, max));

// Product edits expose a Save button while the original input is still in
// use. Reserve space for both, including the full width of the slider track.
function protectedArea(next: HTMLElement | undefined, step: Step) {
  if (!next) return;
  const anchor =
    next.closest(
      ".partnerDeal, .portfolioActivity, .sliderRow, .count, .uwChoices, .viewSwitch, .claimsDesk tr, .pvLaunch .actions, .shortTicket .actions, #financials",
    ) ?? next;
  const rect = anchor.getBoundingClientRect();
  const editor = next.closest(".tariff");
  if (!editor || !Array.isArray(step.target)) return rect;
  const field = editor.querySelector(step.target.at(-1)!);
  // Distant toggles and the Save button can have a large empty gap
  // between them. Place the card in that gap using the controls below.
  const row = field?.closest(".tariffTerms, .regionalPrices");
  if (!row) return rect;
  const save = editor.querySelector(".tariffActions");
  const boxes = [row, save].flatMap((control) => {
    const box = control?.getBoundingClientRect();
    return box && box.width && box.bottom > 0 && box.top < window.innerHeight
      ? [box]
      : [];
  });
  if (!boxes.length) return rect;
  boxes.push(rect);
  const x = Math.min(...boxes.map((b) => b.left)),
    y = Math.min(...boxes.map((b) => b.top));
  return new DOMRect(
    x,
    y,
    Math.max(...boxes.map((b) => b.right)) - x,
    Math.max(...boxes.map((b) => b.bottom)) - y,
  );
}

// Place the balloon in the space beside the control, including when a page
// scrolls under it. A large table can leave only the space above or below.
export function position(
  box: DOMRect | undefined,
  width: number,
  height: number,
  vw: number,
  vh: number,
  controls: DOMRect[] = [],
) {
  const pad = 14,
    gap = 22;
  const right = vw - width - pad,
    bottom = vh - height - pad;
  if (
    !box ||
    box.bottom <= 0 ||
    box.top >= vh ||
    box.right <= 0 ||
    box.left >= vw
  )
    return { x: right, y: bottom, side: "", tip: 0 };
  const cx = (box.left + box.right) / 2,
    cy = (box.top + box.bottom) / 2;
  const y = clamp(cy - height / 2, pad, bottom);
  const x = clamp(cx - width / 2, pad, right);
  const horizontal = clamp(cy - y, 22, height - 22);
  const vertical = clamp(cx - x, 22, width - 22);
  // Among placements that clear the target, prefer one clear of adjacent
  // settings too. A form may have controls on either side of the button.
  const choices = [];
  if (box.right + gap <= right)
    choices.push({ x: box.right + gap, y, side: "left", tip: horizontal });
  if (box.left - gap >= width + pad)
    choices.push({
      x: box.left - gap - width,
      y,
      side: "right",
      tip: horizontal,
    });
  if (box.bottom + gap <= bottom)
    choices.push({ x, y: box.bottom + gap, side: "top", tip: vertical });
  if (box.top - gap >= height + pad)
    choices.push({
      x,
      y: box.top - gap - height,
      side: "bottom",
      tip: vertical,
    });
  if (choices.length) {
    // Slide along the edge when the centred placement would cover another
    // input. Keep the arrow on the target, including for wide slider rows.
    for (const choice of choices.slice()) {
      if (choice.side === "top" || choice.side === "bottom") {
        for (const offset of [
          clamp(cx - width + 22, pad, right),
          clamp(cx - 22, pad, right),
        ])
          choices.push({
            ...choice,
            x: offset,
            tip: clamp(cx - offset, 22, width - 22),
          });
      } else {
        for (const offset of [
          clamp(cy - height + 22, pad, bottom),
          clamp(cy - 22, pad, bottom),
        ])
          choices.push({
            ...choice,
            y: offset,
            tip: clamp(cy - offset, 22, height - 22),
          });
      }
    }
    const overlaps = (at: { x: number; y: number }) =>
      controls.filter(
        (r) =>
          r.right > at.x &&
          r.left < at.x + width &&
          r.bottom > at.y &&
          r.top < at.y + height,
      ).length;
    return choices.sort((a, b) => overlaps(a) - overlaps(b))[0];
  }
  // A wide row near the middle of a short window can leave no full-size
  // slot. Keep the card scrollable in the larger gap instead of hiding it.
  const above = box.top > vh - box.bottom;
  const room = (above ? box.top : vh - box.bottom) - pad - gap;
  if (room >= 120)
    return {
      x,
      y: above ? pad : box.bottom + gap,
      side: above ? "bottom" : "top",
      tip: vertical,
      maxHeight: room,
    };
  return {
    x: cx < vw / 2 ? right : pad,
    y: cy < vh / 2 ? bottom : pad,
    side: "",
    tip: 0,
  };
}

function inspectionReady(step: Step) {
  if (!step.requires) return true;
  const field = document.querySelector<HTMLInputElement>(step.requires);
  return !!field && (!step.checkValue || step.checkValue(field.valueAsNumber));
}

export function useSpotlight(
  step?: Step,
  retry = false,
  clearWarning?: (missing: boolean) => void,
) {
  const card = useRef<HTMLElement>(null);
  const target = useRef<HTMLElement | undefined>(undefined);
  useLayoutEffect(() => {
    const el = card.current;
    if (!el || !step) return;
    let frame = 0;
    let dragging: HTMLElement | undefined;
    const layout = () => {
      if (!dragging && clearWarning && inspectionReady(step))
        clearWarning(false);
      const next = dragging?.isConnected ? dragging : resolve(step, retry);
      if (next !== target.current) {
        if (target.current) {
          resize.unobserve(target.current);
          target.current.removeAttribute("data-spotlight");
        }
        target.current = next;
        if (next) {
          next.setAttribute("data-spotlight", "");
          resize.observe(next);
          if (
            !dragging &&
            !next.closest(".mapMarkers") &&
            !(
              next.matches(".tariffSubmit") &&
              document.activeElement?.matches("input[type=range]")
            )
          )
            (
              next.closest(".tariffTerms")?.parentElement ?? next
            ).scrollIntoView?.({
              block: "nearest",
              inline: "nearest",
              behavior: "instant",
            });
        }
      }
      const scroll = el.querySelector<HTMLElement>(".coachScroll")!;
      const page = next?.closest(".page");
      const controls = page
        ? Array.from(
            page.querySelectorAll(
              "input,select,.ruleRow,.pvChoices,.tariffSubmit,.shortTicket button,.marketTable td .actions,.pickerOptions,.viewSwitch",
            ),
            (item) => item.getBoundingClientRect(),
          ).filter((r) => r.width && r.height)
        : [];
      const { x, y, side, tip, maxHeight } = position(
        protectedArea(next, step),
        el.offsetWidth,
        Math.min(scroll.scrollHeight + 2, window.innerHeight - 30),
        window.innerWidth,
        window.innerHeight,
        controls,
      );
      scroll.style.maxHeight = maxHeight ? maxHeight + "px" : "";
      el.style.left = x + "px";
      el.style.top = y + "px";
      el.dataset.side = side;
      el.style.setProperty("--tip", tip + "px");
    };
    function schedule() {
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          layout();
        });
    }
    const resize = new ResizeObserver(schedule);
    resize.observe(el);
    function hold(e: PointerEvent) {
      if (
        !(e.target instanceof HTMLInputElement) ||
        e.target.type !== "range" ||
        !e.target.closest("#root")
      )
        return;
      dragging = e.target.closest<HTMLElement>(".sliderRow") ?? e.target;
      schedule();
    }
    function release() {
      if (!dragging) return;
      dragging = undefined;
      schedule();
    }
    document.addEventListener("pointerdown", hold, true);
    window.addEventListener("pointerup", release, true);
    window.addEventListener("pointercancel", release, true);
    window.addEventListener("blur", release);
    document.addEventListener("toggle", schedule, true);
    document.addEventListener("input", schedule, true);
    // Menus, tabs and draft changes can expose the next control without a
    // store update. The balloon lives outside #root so it cannot observe itself.
    const observer = new window.MutationObserver(schedule);
    const root = document.getElementById("root");
    if (
      root &&
      (step.target || (step.screen !== screen && step.screen !== undefined))
    )
      observer.observe(root, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: [
          "open",
          "hidden",
          "aria-pressed",
          "aria-expanded",
          "disabled",
          "data-line",
          "data-report",
          "data-product",
          "data-split",
          "class",
          "style",
        ],
      });
    layout();
    window.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      resize.disconnect();
      document.removeEventListener("pointerdown", hold, true);
      window.removeEventListener("pointerup", release, true);
      window.removeEventListener("pointercancel", release, true);
      window.removeEventListener("blur", release);
      document.removeEventListener("toggle", schedule, true);
      document.removeEventListener("input", schedule, true);
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      target.current?.removeAttribute("data-spotlight");
      target.current = undefined;
    };
  }, [step, screen, retry, clearWarning]);
  function point() {
    const el = target.current;
    if (!el) return;
    if (!el.closest(".mapMarkers"))
      el.scrollIntoView?.({ block: "center", inline: "nearest" });
    if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
      el.animate?.([{ outlineOffset: "12px" }, { outlineOffset: "4px" }], {
        duration: 500,
      });
    const control = "button, input, summary, select, [tabindex]";
    const focus =
      el.closest<HTMLElement>(control) ??
      el.querySelector<HTMLElement>("input") ??
      el.querySelector<HTMLElement>(control);
    focus?.focus({ preventScroll: true });
  }
  return { card, point, ready: () => !!step && inspectionReady(step) };
}
