// Screen changes and company decisions are deliberately outside the preview.
// The live components still provide local drill-downs, tabs and selections.
export function dispatch() {
  window.dispatchEvent(new Event("preview-action"));
  return false;
}
export const openPrevention = dispatch,
  go = dispatch,
  reviewProject = dispatch,
  reviewProduct = dispatch;
