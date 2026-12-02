/**
 * Whether text runs right to left at the element. The `dir` option decides when it names a
 * direction. Otherwise the nearest `dir` attribute and the computed direction do, which covers
 * `dir="auto"` and a direction set in CSS.
 */
export function isRtl(el: HTMLElement, dir: 'ltr' | 'rtl' | 'auto' | undefined): boolean {
  if (dir === 'rtl') return true;
  if (dir === 'ltr') return false;
  return (
    el.closest('[dir]')?.getAttribute('dir') === 'rtl' || getComputedStyle(el).direction === 'rtl'
  );
}

/** The document or shadow root that contains the element, for `getElementById`. */
export function rootOf(element: Element | null): Document | ShadowRoot {
  // Duck typing: a node of an iframe is not an instance of this window's classes.
  const root = element?.getRootNode() as Partial<Document | ShadowRoot> | undefined;
  return root && typeof root.getElementById === 'function' ? (root as Document) : document;
}
