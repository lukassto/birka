import { buildOptions } from '../../src/core/options';
import { defaultTransform, createKeyFn, toTags } from '../../src/core/tags';
import { reduce } from '../../src/core/reducer';
import type { Action, Effect, ReducerConfig, TagsState } from '../../src/core/state';
import { createInitialState } from '../../src/core/state';

const getKey = createKeyFn({});

export function makeConfig(
  over: Partial<ReducerConfig> = {},
  suggestions: string[] = [],
): ReducerConfig {
  return {
    options: [],
    pipeline: {
      transform: defaultTransform,
      getKey,
      minLength: 1,
      maxLength: undefined,
      allowDuplicates: false,
      maxTags: Infinity,
      validate: undefined,
      created: true,
      lookup: undefined,
    },
    delimiters: [','],
    maxPasteItems: 500,
    copyJoin: ', ',
    allowCreate: true,
    openOnType: true,
    closeOnSelect: true,
    loop: true,
    pageSize: 10,
    backspaceRemovesImmediately: false,
    addOnBlur: false,
    maxTagsBehavior: 'block',
    editable: true,
    removeOnEmptyEdit: false,
    readOnly: false,
    disabled: false,
    ...over,
    ...(suggestions.length > 0 && over.options === undefined
      ? { options: optionsFor(suggestions, '') }
      : {}),
  };
}

export function optionsFor(labels: string[], query = '', allowCreate = false) {
  return buildOptions(
    { candidates: toTags(labels), selected: [], query },
    {
      maxSuggestions: 8,
      getKey,
      allowCreate,
      showCreateOption: 'auto',
      hideSelected: true,
      allowDuplicates: false,
      emptyQuery: 'show-all',
      filter: true,
    },
  );
}

export function stateWith(tags: string[], over: Partial<TagsState> = {}): TagsState {
  return { ...createInitialState(toTags(tags)), ...over };
}

/** Runs actions in order and returns the final state plus all effects. */
export function run(state: TagsState, actions: Action[], cfg: ReducerConfig = makeConfig()) {
  let current = state;
  const effects: Effect[] = [];
  for (const action of actions) {
    const out = reduce(current, action, cfg);
    current = out.state;
    effects.push(...out.effects);
  }
  return { state: current, effects };
}

export const ofType = <T extends Effect['type']>(effects: Effect[], type: T) =>
  effects.filter((e): e is Extract<Effect, { type: T }> => e.type === type);
