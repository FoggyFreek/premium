import { JSDOM } from "jsdom";

// Install DOM globals before importing React Testing Library or the browser store.
export function createTestWindow(pretendToBeVisual = false) {
  const dom = new JSDOM("<!doctype html><body></body>", {
    url: "http://localhost/",
    pretendToBeVisual,
  });
  const { window } = dom;
  Object.assign(globalThis, {
    window,
    document: window.document,
    HTMLElement: window.HTMLElement,
    localStorage: window.localStorage,
    sessionStorage: window.sessionStorage,
  });
  return window;
}

export function createChartWindow() {
  const window = createTestWindow(true);
  Object.assign(globalThis, {
    SVGElement: window.SVGElement,
    Element: window.Element,
    getComputedStyle: window.getComputedStyle.bind(window),
    requestAnimationFrame: window.requestAnimationFrame.bind(window),
    cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
    ResizeObserver: class {
      observe() {}
      disconnect() {}
      unobserve() {}
    },
  });
  // jsdom has no layout. Give the real Recharts container a measurable box.
  Object.defineProperties(window.HTMLElement.prototype, {
    clientWidth: { value: 640 },
    clientHeight: { value: 180 },
    offsetWidth: { value: 640 },
    offsetHeight: { value: 180 },
  });

  return window;
}
