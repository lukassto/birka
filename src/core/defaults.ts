/**
 * Default values, one export each so a bundler keeps only the ones a build really reads.
 * `DEFAULTS` in `config.ts` is the same set as one object. Nothing else hardcodes limits or timings.
 */
export const maxSuggestions = 8;
/** Options per suggestion group. `maxSuggestions` still caps the whole list. */
export const maxPerGroup = Infinity;
export const showGroupCounts = false;
export const maxPasteItems = 500;
/** Recent tags listed for an empty query. */
export const maxRecent = 5;
/** Assumed block size in pixels of a row of the windowed list before it is measured. */
export const virtualRowSize = 34;
/** Rows the windowed list renders beyond the visible area on each side. */
export const virtualOverscan = 6;
/** Distance in pixels between the field and a popup placed by script. */
export const popupGap = 4;
/** Distance in pixels a popup placed by script keeps to the viewport edges. */
export const popupViewportPadding = 4;
/** Quote character used when `pasteQuote` is `true`. */
export const quoteChar = '"';
/** Undo steps kept when `history` is on. */
export const historyLimit = 100;
/** Pointer travel in pixels before a press on a tag becomes a drag. */
export const dragThresholdPx = 4;
export const minLength = 1;
export const debounceMs = 150;
export const announceDebounceMs = 300;
/**
 * Time in milliseconds the live region stays empty before a text is set. Screen readers need the
 * empty state to speak identical text again. A timer, not a frame: frames stop in a hidden tab and
 * stall on a busy machine.
 */
export const announceGapMs = 100;
export const cacheSize = 20;
export const pageSize = 10;
export const fuzzyMaxCandidates = 2000;
export const minAsyncQueryLength = 1;
export const minStaticQueryLength = 0;
export const delimiters: readonly string[] = ['Enter', ','];
export const matchStrategy = 'word-prefix';
export const copyJoin = ', ';
export const flashMs = 600;
export const imeEnterGuardMs = 30;
export const allowCreate = true;
export const showCreateOption = 'auto';
export const maxTags = Infinity;
export const maxTagsBehavior = 'block';
export const tabBehavior = 'leave';
export const pasteBehavior = 'split';
export const serialize = 'multiple';
export const emptyQueryStatic = 'show-all';
export const emptyQueryAsync = 'show-none';
export const openOnType = true;
export const closeOnSelect = true;
export const loop = true;
export const hideSelected = true;
export const ignoreDiacritics = true;
export const caseSensitive = false;
export const allowDuplicates = false;
export const addOnBlur = false;
export const backspaceRemovesImmediately = false;
export const editable = false;
export const removeOnEmptyEdit = false;
export const disabled = false;
export const readOnly = false;
export const required = false;
export const invalid = false;
export const filterAsyncResults = false;
export const enterKeyHint = 'done';
/** Reject events beyond this many per commit are aggregated per reason. */
export const maxRejectEvents = 20;
