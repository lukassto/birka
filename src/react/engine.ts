import { COMMAND_DELIMITERS } from '../core/config';
import * as DEFAULTS from '../core/defaults';
import type { KeyFn } from '../core/tags';
import { createKeyFn, defaultTransform } from '../core/tags';
import type { ReducerConfig } from '../core/state';
import type { Option, Tag, TagLike } from '../core/types';
import type { TagsInputOptions } from './types';

/** Fold settings shared by matching, keys and suggestions. */
export function foldSettings<T extends TagLike>(o: TagsInputOptions<T>) {
  return {
    caseSensitive: o.caseSensitive ?? DEFAULTS.caseSensitive,
    ignoreDiacritics: o.ignoreDiacritics ?? DEFAULTS.ignoreDiacritics,
    locale: o.locale,
  };
}

/** Builds the pure reducer configuration from hook options and the current option list. */
export function buildReducerConfig<T extends TagLike>(
  o: TagsInputOptions<T>,
  options: readonly Option[],
  known: ReadonlyMap<string, Tag>,
): ReducerConfig {
  const delimiters = o.delimiters ?? DEFAULTS.delimiters;
  const getKey: KeyFn = createKeyFn(foldSettings(o), o.getKey);
  const allowCreate = o.allowCreate ?? DEFAULTS.allowCreate;
  return {
    options,
    pipeline: {
      transform: o.transform ?? defaultTransform,
      getKey,
      minLength: o.minLength ?? DEFAULTS.minLength,
      maxLength: o.maxLength,
      allowDuplicates: o.allowDuplicates ?? DEFAULTS.allowDuplicates,
      maxTags: o.maxTags ?? DEFAULTS.maxTags,
      validate: o.validate,
      created: true,
      lookup: allowCreate ? undefined : (candidate) => known.get(getKey(candidate)),
    },
    delimiters: delimiters.filter((d) => !COMMAND_DELIMITERS.includes(d)),
    maxPasteItems: o.maxPasteItems ?? DEFAULTS.maxPasteItems,
    copyJoin: o.copyJoin ?? DEFAULTS.copyJoin,
    allowCreate,
    openOnType: o.openOnType ?? DEFAULTS.openOnType,
    closeOnSelect: o.closeOnSelect ?? DEFAULTS.closeOnSelect,
    loop: o.loop ?? DEFAULTS.loop,
    pageSize: DEFAULTS.pageSize,
    backspaceRemovesImmediately:
      o.backspaceRemovesImmediately ?? DEFAULTS.backspaceRemovesImmediately,
    addOnBlur: o.addOnBlur ?? DEFAULTS.addOnBlur,
    maxTagsBehavior: o.maxTagsBehavior ?? DEFAULTS.maxTagsBehavior,
    editable: o.editable ?? DEFAULTS.editable,
    removeOnEmptyEdit: o.removeOnEmptyEdit ?? DEFAULTS.removeOnEmptyEdit,
    readOnly: o.readOnly ?? DEFAULTS.readOnly,
    disabled: o.disabled ?? DEFAULTS.disabled,
    strategy: o.matchStrategy,
    reorderable: o.reorderable === true,
    historyLimit: o.history === true ? (o.historyLimit ?? DEFAULTS.historyLimit) : 0,
    stateReducer: o.stateReducer,
  };
}
