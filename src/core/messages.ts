import { en } from './en';

export interface PluralMessage {
  zero?: string;
  one?: string;
  two?: string;
  few?: string;
  many?: string;
  other: string;
}

export type MessageValue = string | PluralMessage;

/** Texts every component needs. The default catalogue holds exactly these. */
export interface BaseMessages {
  tagsLabel: string;
  suggestionsLabel: string;
  removeTag: string;
  createOption: string;
  noResults: string;
  loading: string;
  error: string;
  resultsCount: PluralMessage;
  recentCount: PluralMessage;
  tagAdded: PluralMessage;
  tagRemoved: PluralMessage;
  tagsAddedBulk: string;
  tagSelectedForDelete: string;
  tagsSelected: PluralMessage;
  duplicate: string;
  maxReached: string;
  invalid: string;
  notValidated: string;
  tooShort: string;
  tooLong: string;
  notAllowed: string;
  created: string;
  editStart: string;
  editCommit: string;
  editCancel: string;
  cleared: string;
  required: string;
}

/** Texts of the optional features. Each feature brings its English texts when it is registered. */
export interface FeatureMessages {
  groupCount: PluralMessage;
  groupCountLimited: string;
  tagMoved: string;
  tagAtStart: string;
  tagAtEnd: string;
  moveTagEarlier: string;
  moveTagLater: string;
  reorderHint: string;
  undone: PluralMessage;
  redone: PluralMessage;
  nothingToUndo: string;
  nothingToRedo: string;
  validating: string;
  cancelValidation: string;
  tagRejected: string;
  editRejected: string;
}

/** A complete catalogue, as the entry points under `birka/locales` export it. */
export interface Messages extends BaseMessages, FeatureMessages {}

/** What a component reads at run time: the base texts plus those of its registered features. */
export type Catalog = BaseMessages & Partial<FeatureMessages>;

export type MessageKey = keyof Messages;
export type MessageParams = Readonly<Record<string, string | number>>;
export interface MessageRef {
  key: MessageKey;
  params: MessageParams;
}

export type PartialMessages = {
  [K in MessageKey]?: Messages[K] extends string ? string : Partial<PluralMessage>;
};

export const defaultMessages: BaseMessages = en;

/** Merges overrides over a base catalogue. Plural objects merge per form. */
export function mergeMessages<M extends Catalog>(base: M, override?: PartialMessages): M {
  if (!override) return base;
  const out: Record<string, MessageValue | undefined> = { ...(base as Catalog) };
  for (const [key, value] of Object.entries(override)) {
    const current = out[key];
    if (typeof value === 'string') out[key] = value;
    else if (typeof current === 'object') out[key] = { ...current, ...value };
  }
  return out as unknown as M;
}
