import type { Tag, TagsInputProps } from 'birka';
import { asyncValidate } from 'birka/async-validate';
import { groups } from 'birka/groups';
import { history } from 'birka/history';
import { portal } from 'birka/portal';
import { reorder } from 'birka/reorder';
import { stateReducer } from 'birka/state-reducer';
import { VirtualListbox } from 'birka/virtual';
import { useCallback, useMemo, useState } from 'react';
import { VALIDATE_ERROR, VALIDATE_MS } from '../data/playground.ts';
import { LANGUAGES } from '../data/suggestions.ts';
import { RECENT_SEED, TECH, TECH_GROUPED, TECH_GROUPS, hugeList, techOf } from '../data/tech.ts';
import { featureNames, isRich } from './propsCode.ts';
import { STATE_REDUCERS } from './stateReducers.ts';
import { renderTechIcon } from './TechIcon.tsx';
import type { PlaygroundState } from './types.ts';

type Props = TagsInputProps<string | Tag>;

const FEATURES = { reorder, history, asyncValidate, groups, portal, stateReducer } as const;
const RECENT_LIMIT = 10;

/** A simulated server check: resolves after a moment, and at once when the check is cancelled. */
const checkTag: NonNullable<Props['validate']> = (tag, { signal }) =>
  new Promise((resolve) => {
    const verdict = /\d/.test(tag.label) ? VALIDATE_ERROR : true;
    const timer = setTimeout(() => { resolve(verdict); }, VALIDATE_MS);
    signal.addEventListener('abort', () => { clearTimeout(timer); resolve(verdict); }, { once: true });
  });

/** The props of the optional features that the playground controls switch on. */
export function useFeatureProps(state: PlaygroundState, container: () => HTMLElement | null) {
  const [recent, setRecent] = useState<readonly string[]>(RECENT_SEED);
  const remember = useCallback((tag: Tag) => {
    setRecent((list) => [tag.label, ...list.filter((label) => label !== tag.label)].slice(0, RECENT_LIMIT));
  }, []);

  const names = featureNames(state).join();
  const features = useMemo(
    () => (names === '' ? [] : names.split(',').map((name) => FEATURES[name as keyof typeof FEATURES])),
    [names],
  );
  // Descriptions belong to the "Icons and descriptions" control, groups to the `groups` control.
  const list = !isRich(state) ? null : state.rich ? TECH : TECH_GROUPED;
  const recentTags = useMemo(() => (list ? recent.map((label) => techOf(list, label)) : recent), [list, recent]);
  const staticList = state.source === 'huge' ? hugeList() : (list ?? LANGUAGES);

  const props: Partial<Props> = {
    features,
    reorderable: state.reorderable,
    moveButtons: state.reorderable && state.moveButtons,
    history: state.history,
    pasteQuote: state.pasteQuote,
    showOnFocus: state.showOnFocus,
    // The value stays a list of strings, also while the suggestions are tag objects.
    valueType: 'string',
  };
  if (state.asyncValidate) props.validate = checkTag;
  if (state.source === 'static' && state.groups) props.groups = TECH_GROUPS;
  if (state.source === 'static' && state.rich) props.renderIcon = renderTechIcon;
  if (state.recent) props.recent = recentTags;
  if (state.portal === 'top-layer') props.portal = true;
  if (state.portal === 'container') props.portal = container;
  if (state.source === 'huge') {
    props.listbox = VirtualListbox;
    props.maxSuggestions = Infinity;
  }
  if (state.reducer !== 'none') {
    props.stateReducer = STATE_REDUCERS[state.reducer].fn;
    props.allowDuplicates = state.reducer === 'block-duplicates';
  }
  return { props, remember, staticList };
}
