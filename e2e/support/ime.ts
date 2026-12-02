/* eslint-disable @typescript-eslint/no-deprecated, @typescript-eslint/unbound-method -- keyCode 229 is the point of this driver; the native value setter is called with .call */
import type { Locator } from '@playwright/test';

/**
 * Synthetic IME driver for engines without a protocol-level IME API (Firefox, WebKit),
 * and, as a cross-check against the real thing, for Chromium too.
 *
 * Every step is one DOM event, dispatched in the order the engine documents:
 *   Chromium/Firefox: keydown(229, isComposing) -> compositionstart -> compositionupdate -> input(isComposing)
 *                     ... -> keydown(Enter, 229, isComposing) -> input -> compositionend -> keyup
 *   Safari/WebKit:    the committing Enter arrives AFTER compositionend, as keydown(keyCode 229, isComposing false)
 *                     or, on some versions, keyCode 13 with isComposing false.
 */
export type ImeStep =
  | { op: 'key'; type: 'keydown' | 'keyup'; key: string; keyCode: number; isComposing: boolean }
  | { op: 'start'; data?: string }
  | { op: 'update'; text: string }
  | { op: 'end'; text: string }
  | { op: 'wait'; ms: number };

export const key = (
  type: 'keydown' | 'keyup',
  k: string,
  keyCode: number,
  isComposing: boolean,
): ImeStep => ({ op: 'key', type, key: k, keyCode, isComposing });
export const start = (): ImeStep => ({ op: 'start' });
export const update = (text: string): ImeStep => ({ op: 'update', text });
export const end = (text: string): ImeStep => ({ op: 'end', text });
export const wait = (ms: number): ImeStep => ({ op: 'wait', ms });

/** Keys as an IME reports them while composing. */
export const processKey = (type: 'keydown' | 'keyup' = 'keydown'): ImeStep => key(type, 'Process', 229, true);
export const enterComposing = (): ImeStep => key('keydown', 'Enter', 229, true);
export const enterAfterEnd229 = (): ImeStep => key('keydown', 'Enter', 229, false);
export const enterPlain = (): ImeStep => key('keydown', 'Enter', 13, false);

export interface ImeResult {
  /** Event names in dispatch order, with the defaultPrevented flag of keydown. */
  events: string[];
}

/** Runs the steps inside the page, one synchronous task unless a `wait` step says otherwise. */
export async function runIme(input: Locator, steps: ImeStep[]): Promise<ImeResult> {
  await input.focus();
  return input.evaluate(async (el, plan) => {
    const events: string[] = [];
    const node = el as HTMLInputElement;
    // The caret position where the composition began; composed text replaces what follows it.
    let base = node.value;
    const setValue = (v: string) => {
      // The native setter bypasses React's value tracker, like a browser editing the field does.
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(node, v);
      node.setSelectionRange(v.length, v.length);
    };
    for (const step of plan) {
      if (step.op === 'wait') {
        await new Promise((r) => setTimeout(r, step.ms));
      } else if (step.op === 'key') {
        const e = new KeyboardEvent(step.type, {
          key: step.key,
          keyCode: step.keyCode,
          isComposing: step.isComposing,
          bubbles: true,
          cancelable: true,
        });
        node.dispatchEvent(e);
        events.push(`${step.type}:${step.key}:${String(e.keyCode)}:${String(e.isComposing)}${e.defaultPrevented ? ':prevented' : ''}`);
      } else if (step.op === 'start') {
        base = node.value;
        node.dispatchEvent(new CompositionEvent('compositionstart', { data: '', bubbles: true }));
        events.push('compositionstart');
      } else if (step.op === 'update') {
        node.dispatchEvent(new CompositionEvent('compositionupdate', { data: step.text, bubbles: true }));
        setValue(base + step.text);
        node.dispatchEvent(
          new InputEvent('input', { data: step.text, inputType: 'insertCompositionText', isComposing: true, bubbles: true }),
        );
        events.push(`update:${step.text}`);
      } else {
        node.dispatchEvent(new CompositionEvent('compositionupdate', { data: step.text, bubbles: true }));
        setValue(base + step.text);
        node.dispatchEvent(
          new InputEvent('input', { data: step.text, inputType: 'insertCompositionText', isComposing: true, bubbles: true }),
        );
        node.dispatchEvent(new CompositionEvent('compositionend', { data: step.text, bubbles: true }));
        events.push(`end:${step.text}`);
      }
    }
    return { events };
  }, steps);
}
