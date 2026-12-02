import type { ComponentPropsWithRef } from 'react';
import type { Ids } from '../core/ids';
import type { MessageKey } from '../core/messages';
import type { SuggestionGroup } from '../core/types';
import type { DataAttrs } from './getters-context';

/** What the group getters read from the result of `useTagsInput`. */
export interface GroupApi {
  ids: Ids;
  t: (key: MessageKey, params?: Record<string, string | number>) => string;
}

export interface GroupPropsOptions {
  /** The heading is rendered (default). Pass false for a window that starts inside the group. */
  heading?: boolean;
  /** The count element is rendered and becomes part of the group's name. */
  count?: boolean;
}

/**
 * `role="group"` named by its heading, as in the APG listbox with grouped options.
 * Without a rendered heading the name comes from `aria-label`, so it is never missing.
 */
export function getGroupProps(
  api: GroupApi,
  group: SuggestionGroup,
  o: GroupPropsOptions = {},
): ComponentPropsWithRef<'ul'> & DataAttrs {
  const named = o.heading !== false;
  const refs = [
    api.ids.groupLabel(group.id),
    ...(o.count === true ? [api.ids.groupCount(group.id)] : []),
  ];
  return {
    role: 'group',
    'aria-labelledby': named ? refs.join(' ') : undefined,
    'aria-label': named ? undefined : group.label,
    'data-ti-group': '',
  };
}

/** The heading row. Presentational: it only lends its text to the group as the name. */
export function getGroupHeadingProps(): ComponentPropsWithRef<'li'> & DataAttrs {
  return { role: 'presentation', 'data-ti-group-heading': '' };
}

export function getGroupLabelProps(
  api: GroupApi,
  group: SuggestionGroup,
): ComponentPropsWithRef<'span'> & DataAttrs {
  return { id: api.ids.groupLabel(group.id), 'data-ti-group-label': '' };
}

export function getGroupCountProps(
  api: GroupApi,
  group: SuggestionGroup,
): ComponentPropsWithRef<'span'> & DataAttrs {
  return { id: api.ids.groupCount(group.id), 'data-ti-group-count': '' };
}

/** "3 suggestions", or "3 of 12" when a limit cut the group. */
export function groupCountText(api: GroupApi, group: SuggestionGroup): string {
  const params = { count: group.count, total: group.total };
  return api.t(group.count < group.total ? 'groupCountLimited' : 'groupCount', params);
}
