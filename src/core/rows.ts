import type { Option, SuggestionGroup } from './types';

/** A group heading in the flat row list. Never selectable and never the active descendant. */
export interface HeadingRow {
  kind: 'heading';
  key: string;
  group: SuggestionGroup;
}

/** An option in the flat row list. `index` is its position in `options`, which the keyboard uses. */
export interface OptionRow {
  kind: 'option';
  key: string;
  option: Option;
  index: number;
  group: SuggestionGroup | null;
}

/**
 * One visual row of the popup. The list is flat so a virtualiser can window it by index,
 * headings included. Option rows carry their group, so a window that starts in the middle of a
 * group still knows the group's name.
 */
export type SuggestionRow = HeadingRow | OptionRow;

/** Flattens options into rows and puts a heading before the first option of each group. */
export function toRows(options: readonly Option[]): SuggestionRow[] {
  const rows: SuggestionRow[] = [];
  let current: string | null = null;
  options.forEach((option, index) => {
    const group = option.group ?? null;
    if (group && group.id !== current) {
      rows.push({ kind: 'heading', key: `g:${group.id}`, group });
    }
    current = group?.id ?? null;
    rows.push({ kind: 'option', key: option.key, option, index, group });
  });
  return rows;
}

/** A run of rows that render inside one `role="group"` element, or directly in the listbox. */
export interface RowSection {
  key: string;
  group: SuggestionGroup | null;
  /** The heading row is part of this run. False when a window starts inside the group. */
  heading: boolean;
  options: OptionRow[];
}

/** Splits consecutive rows (all of them or a window) into sections for nested rendering. */
export function toSections(rows: readonly SuggestionRow[]): RowSection[] {
  const sections: RowSection[] = [];
  for (const row of rows) {
    const last = sections.at(-1);
    const id = row.group?.id ?? null;
    if (row.kind === 'heading' || !last || (last.group?.id ?? null) !== id) {
      // The first row is part of the key: a pinned row outside a window may repeat a group.
      const key = `${id === null ? 'loose' : `g:${id}`}:${row.key}`;
      sections.push({ key, group: row.group, heading: row.kind === 'heading', options: [] });
    }
    if (row.kind === 'option') sections.at(-1)?.options.push(row);
  }
  return sections;
}
