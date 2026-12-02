import { KEYS, keyHtml, shortcutHtml } from './keys.ts';

/**
 * Turns shortcut notation in Markdown prose into keycap markup. The repository docs keep their
 * plain text ("Ctrl or Cmd+V"), the site shows the modifier of the visitor's platform.
 */
const MODIFIER = '(?:Ctrl or Cmd|Cmd or Ctrl|Ctrl|Cmd|Alt|Option|Shift)';
const NAMED = Object.keys(KEYS)
  .filter((name) => name !== 'Mod')
  .sort((a, b) => b.length - a.length)
  .join('|');
const COMBO_SOURCE = `\\b((?:${MODIFIER}\\+)+)(${NAMED}|[A-Z]\\b|click)`;
const COMBO = new RegExp(COMBO_SOURCE, 'g');
/** One pass for both, so the text inside a rendered combination is never matched again. */
const COMBO_OR_KEY = new RegExp(`${COMBO_SOURCE}|\\b(${NAMED})\\b`, 'g');

const MODIFIER_NAMES: Readonly<Record<string, string>> = {
  'Ctrl or Cmd': 'Mod',
  'Cmd or Ctrl': 'Mod',
  Cmd: 'Mod',
  Option: 'Alt',
};

function comboHtml(modifiers: string, key: string): string {
  const mods = modifiers
    .split('+')
    .filter(Boolean)
    .map((m) => MODIFIER_NAMES[m] ?? m);
  if (key === 'click') return `${shortcutHtml(mods)} click`;
  return shortcutHtml([...mods, key]);
}

/** Applies `fn` to the parts of a line that are neither inline code nor link targets nor HTML. */
function outsideCode(line: string, fn: (text: string) => string): string {
  return line
    .split(/(`[^`]*`|\]\([^)]*\)|<[^>]+>)/g)
    .map((part, index) => (index % 2 === 1 ? part : fn(part)))
    .join('');
}

const isFence = (line: string): boolean => /^\s*(```|~~~)/.test(line);
const isTableRow = (line: string): boolean => /^\s*\|.*\|\s*$/.test(line);
const isDivider = (line: string): boolean => /^\s*\|[\s:|-]+\|\s*$/.test(line);

/** Leading pipe, first cell, rest of the row. */
const CELLS = /^(\s*\|)((?:\\\||[^|])*)(\|.*)$/;

const combos = (line: string): string =>
  outsideCode(line, (text) => text.replace(COMBO, (_all, mods: string, key: string) => comboHtml(mods, key)));

const combosAndKeys = (cell: string): string =>
  outsideCode(cell, (text) =>
    text.replace(COMBO_OR_KEY, (_all, mods: string | undefined, key: string | undefined, single: string | undefined) =>
      mods && key ? comboHtml(mods, key) : keyHtml(single ?? ''),
    ),
  );

export interface KeyOptions {
  /** Also turn single key names in the first table column into keycaps. */
  keyTables: boolean;
}

export function markKeys(markdown: string, { keyTables }: KeyOptions): string {
  let fenced = false;
  let headerSeen = false;
  return markdown
    .split('\n')
    .map((line) => {
      if (isFence(line)) {
        fenced = !fenced;
        return line;
      }
      if (fenced || line.startsWith('#')) return line;
      if (!isTableRow(line)) {
        headerSeen = false;
        return combos(line);
      }
      if (isDivider(line) || !headerSeen) {
        headerSeen = true;
        return line;
      }
      if (!keyTables) return combos(line);
      const match = CELLS.exec(line);
      if (!match) return combos(line);
      const [, lead = '', cell = '', rest = ''] = match;
      return `${lead}${combosAndKeys(cell)}${combos(rest)}`;
    })
    .join('\n');
}
