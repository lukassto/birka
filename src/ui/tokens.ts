/** Inherited properties that decide how the variables resolve and how text looks. */
const INHERITED = ['color-scheme', 'direction', 'font-family', 'font-size', 'line-height'];
const PUBLIC_PREFIX = '--ti-';

/**
 * Copies the resolved theme of the component onto the element that holds a portalled popup.
 * The popup sits outside of the component there, so `--ti-*` variables set on the component or
 * on its ancestors would not reach it. Computed styles list custom properties, so the copy
 * needs no list of names and covers variables of future parts too.
 */
export function copyTheme(from: Element, to: HTMLElement): void {
  const view = from.ownerDocument.defaultView;
  if (!view) return;
  const computed = view.getComputedStyle(from);
  const names = [...INHERITED];
  for (let i = 0; i < computed.length; i += 1) {
    const name = computed.item(i);
    if (name.startsWith(PUBLIC_PREFIX)) names.push(name);
  }
  for (const name of names) {
    const value = computed.getPropertyValue(name).trim();
    if (value === '') to.style.removeProperty(name);
    else to.style.setProperty(name, value);
  }
}
