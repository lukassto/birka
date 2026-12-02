import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(__dirname, '../../src/ui/styles.css'), 'utf8');
const ruleFor = (selector: string): string => {
  const start = css.indexOf(`${selector} {`);
  return start === -1 ? '' : css.slice(start, css.indexOf('}', start));
};

describe('styles.css', () => {
  it('does not pin color-scheme on the root, so an ancestor can force a theme', () => {
    expect(ruleFor('[data-ti-root]')).not.toMatch(/color-scheme/);
    expect(css.replace(/\/\*[\s\S]*?\*\//g, '')).not.toMatch(/color-scheme: light dark/);
  });

  it('supports forcing a theme with [data-theme] and documents ancestor color-scheme', () => {
    expect(css).toMatch(/\[data-theme='dark'\]/);
    expect(css).toMatch(/\[data-theme='light'\]/);
  });

  it('has a forced-colors block that distinguishes the active option and selected chip', () => {
    const block = css.slice(css.indexOf('@media (forced-colors: active)'));
    expect(block).toMatch(/\[data-option\]\[data-active\]/);
    expect(block).toMatch(/\[data-tag\]\[data-selected\]/);
    expect(block).toMatch(/Highlight/);
  });

  it('positions the popup against the input box wrapper, not the whole root', () => {
    expect(ruleFor('[data-ti-box]')).toMatch(/position: relative/);
  });

  it('only animates when the user has no reduced-motion preference', () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: no-preference\)[\s\S]*transition/);
    expect(css.replace(/@media \(prefers-reduced-motion: no-preference\)[\s\S]*$/, '')).not.toMatch(
      /transition/,
    );
  });
});

describe('dev.ts', () => {
  it('uses the statically replaceable NODE_ENV form', () => {
    const source = readFileSync(resolve(__dirname, '../../src/core/dev.ts'), 'utf8');
    expect(source).toMatch(/return process\.env\.NODE_ENV !== 'production'/);
    expect(source).not.toMatch(/process\?\./);
  });
});

describe('styles.css fallbacks', () => {
  it('repeats every light-dark() colour as plain values for browsers without the function', () => {
    const plain = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const start = plain.indexOf('@supports not (color: light-dark(#000, #fff))');
    expect(start).toBeGreaterThan(-1);
    const main = plain.slice(0, start);
    const fallback = plain.slice(start, plain.indexOf('[data-theme=', start));
    expect(fallback).not.toMatch(/light-dark\([^#]/);
    const [light = '', dark = ''] = fallback.split('@media (prefers-color-scheme: dark)');
    const names = [...main.matchAll(/(--_[\w-]+):[^;]*light-dark\(/g)].map((m) => m[1] ?? '');
    expect(names.length).toBeGreaterThan(15);
    for (const name of names) {
      expect(light, name).toContain(`${name}: `);
      expect(dark, name).toContain(`${name}: `);
    }
    // No rule outside of the variable block uses the function, so the fallback covers them all.
    expect(main.slice(main.indexOf('}'))).not.toMatch(/light-dark\(/);
    // Spot check: light and dark of one variable are the two halves of its light-dark().
    expect(light).toContain('--_bg: var(--ti-bg, oklch(1 0 0));');
    expect(dark).toContain('--_bg: var(--ti-bg, oklch(0.2 0.007 286));');
  });

  it('marks an invalid field and a flashing duplicate without colour in forced colours', () => {
    const block = css.slice(css.indexOf('@media (forced-colors: active)'));
    expect(block).toMatch(
      /\[data-invalid\] \[data-ti-field\]:not\(:focus-within\) \{\s+outline: 2px dashed CanvasText/,
    );
    expect(block).toMatch(/\[data-tag\]\[data-flash\] \{\s+outline: 2px dashed Highlight/);
  });

  it('sets the font with longhands, because inherit is not valid inside the font shorthand', () => {
    const shorthands = [...css.matchAll(/\bfont:\s*([^;]+);/g)].map((m) => m[1]);
    expect(shorthands.filter((value) => value !== 'inherit')).toEqual([]);
    expect(ruleFor('[data-ti-portal],\n[data-ti-root]')).toMatch(
      /font-size: var\(--ti-font-size, 0\.875rem\)/,
    );
  });
});
