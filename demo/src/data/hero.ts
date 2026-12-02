/** Content of the landing page demos. */
export const HERO = {
  fieldLabel: 'Technologies',
  placeholder: 'Add a technology',
  /** Suggestions shown in the hero list. The reserved space below the field fits exactly this many. */
  visibleOptions: 6,
} as const;

export const PASTE_DEMO = {
  fieldLabel: 'Topics',
  placeholder: 'Paste or type',
  starter: ['accessibility'],
  sampleLabel: 'Copy sample',
  sampleText: 'design, testing, performance',
  sampleWhat: 'Sample',
} as const;

export interface ShortcutHint {
  /** Keys pressed one after another. Each entry is one keycap or a combination. */
  steps: readonly (readonly string[])[];
  text: string;
}

/** Every hint works in the field next to it. Key names resolve per platform, see lib/keys.ts. */
export const SHORTCUT_HINTS: readonly ShortcutHint[] = [
  { steps: [['ArrowDown'], ['Enter']], text: 'Pick a suggestion' },
  { steps: [[',']], text: 'Commit what you typed' },
  { steps: [['Mod', 'V']], text: 'Paste a list, get one tag per item' },
  { steps: [['Backspace'], ['Backspace']], text: 'Select the last tag, then remove it' },
  { steps: [['Mod', 'A']], text: 'Select all tags' },
  { steps: [['Escape']], text: 'Close the list, then clear the draft' },
];
