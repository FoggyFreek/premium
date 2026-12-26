import { JSDOM } from "jsdom";

// Install DOM globals before importing React Testing Library or the browser store.
export function createChartWindow() {
  const dom = new JSDOM("<!doctype html><body></body>", {
    url: "http://localhost/",
    pretendToBeVisual: true,
  });
  const { window } = dom;
  // The desktop workspace always mounts Country. Keep WebGL off in jsdom.
  Object.assign(window.document, {
    fonts: { load: () => new Promise(() => {}) },
  });
  Object.assign(window, { matchMedia: () => new window.EventTarget() });
  // jsdom supports the open attribute but does not implement modal dialogs.
  window.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  window.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  Object.assign(globalThis, {
    window,
    document: window.document,
    HTMLElement: window.HTMLElement,
    SVGElement: window.SVGElement,
    Element: window.Element,
    localStorage: window.localStorage,
    sessionStorage: window.sessionStorage,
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
