import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatMessage, resolveRef } from '../../src/core/announce';
import { defaultMessages, mergeMessages } from '../../src/core/messages';
import type { MessageKey, Messages } from '../../src/core/messages';
import { de } from '../../src/locales/de';
import { en } from '../../src/locales/en';
import { ru } from '../../src/locales/ru';

const params = {
  label: 'React',
  count: 3,
  total: 5,
  text: 'x',
  added: 2,
  skipped: 1,
  max: 5,
  reason: 'bad',
  min: 2,
  position: 2,
};

describe('catalogues', () => {
  it.each([
    ['en', en],
    ['de', de],
    ['ru', ru],
  ] as const)('%s has every key and renders without leftovers', (locale, messages) => {
    expect(Object.keys(messages).sort()).toEqual(Object.keys(en).sort());
    for (const key of Object.keys(en) as MessageKey[]) {
      const out = formatMessage(messages, key, params, locale);
      expect(out).not.toMatch(/[{}]/);
      expect(out.length).toBeGreaterThan(0);
    }
  });

  it('renders known strings', () => {
    expect(formatMessage(en, 'removeTag', { label: 'React' })).toBe('Remove React');
    expect(formatMessage(de, 'removeTag', { label: 'React' })).toBe('React entfernen');
    expect(formatMessage(ru, 'removeTag', { label: 'React' })).toBe('Удалить React');
    expect(formatMessage(de, 'maxReached', { max: 5 })).toBe('Maximal 5 Tags erreicht.');
    expect(formatMessage(ru, 'createOption', { text: 'x' }, 'ru')).toBe('Добавить «x»');
  });
});

describe('plurals', () => {
  it.each([
    [1, 'подсказка.'],
    [2, 'подсказки.'],
    [5, 'подсказок.'],
    [11, 'подсказок.'],
    [21, 'подсказка.'],
    [22, 'подсказки.'],
    [25, 'подсказок.'],
  ])('ru %i', (count, word) => {
    expect(formatMessage(ru, 'resultsCount', { count }, 'ru')).toContain(
      `${String(count)} ${word}`,
    );
  });

  it.each([
    [0, 'suggestions'],
    [1, 'suggestion'],
    [2, 'suggestions'],
  ])('en %i', (count, word) => {
    expect(formatMessage(en, 'resultsCount', { count }, 'en')).toContain(
      `${String(count)} ${word} available`,
    );
  });

  it.each([
    [0, 'Vorschläge'],
    [1, 'Vorschlag'],
    [2, 'Vorschläge'],
  ])('de %i', (count, word) => {
    expect(formatMessage(de, 'resultsCount', { count }, 'de')).toContain(
      `${String(count)} ${word} verfügbar`,
    );
  });
});

describe('merge and fallbacks', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('merges overrides deeply, per plural form', () => {
    const merged = mergeMessages(defaultMessages, {
      removeTag: 'Drop {label}',
      resultsCount: { one: 'One!' },
    });
    expect(merged.removeTag).toBe('Drop {label}');
    expect(merged.resultsCount.one).toBe('One!');
    expect(merged.resultsCount.other).toBe(en.resultsCount.other);
    expect(mergeMessages(defaultMessages)).toBe(defaultMessages);
  });

  it('leaves unknown placeholders visible and warns', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const custom: Messages = { ...en, duplicate: '{nope} twice' };
    expect(formatMessage(custom, 'duplicate', {})).toBe('{nope} twice');
    expect(warn).toHaveBeenCalled();
  });

  it('resolves refs and falls back to other for non numeric counts', () => {
    expect(resolveRef({ key: 'removeTag', params: { label: 'a' } }, en)).toBe('Remove a');
    expect(formatMessage(en, 'resultsCount', { count: 'many' })).toContain('suggestions available');
  });
});
