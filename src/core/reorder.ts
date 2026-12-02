import type { KeyExtension } from './keymap';
import type { Enhancer, MoveTagTarget, Result, TagsState } from './state';
import { result } from './state';
import type { Tag } from './types';
import type { FeatureMessages } from './messages';

export interface Move {
  tags: Tag[];
  from: number;
  to: number;
}

/** Resolves a move target to a clamped index. */
export function resolveTarget(from: number, count: number, target: MoveTagTarget): number {
  const raw =
    typeof target === 'object'
      ? target.index
      : { first: 0, last: count - 1, prev: from - 1, next: from + 1 }[target];
  return Math.min(Math.max(raw, 0), count - 1);
}

/** Moves one tag. Returns null when the id is unknown or the position does not change. */
export function moveTag(tags: readonly Tag[], id: string, target: MoveTagTarget): Move | null {
  const from = tags.findIndex((t) => t.id === id);
  if (from === -1) return null;
  const to = resolveTarget(from, tags.length, target);
  if (to === from) return null;
  const next = [...tags];
  const [tag] = next.splice(from, 1);
  if (!tag) return null;
  next.splice(to, 0, tag);
  return { tags: next, from, to };
}

function edge(state: TagsState, id: string, target: MoveTagTarget): Result {
  const tag = state.tags.find((t) => t.id === id);
  const first = target === 'first' || target === 'prev';
  const relative = typeof target === 'string';
  if (!tag || !relative) return result(state);
  return result(state, [
    {
      type: 'announce',
      ref: { key: first ? 'tagAtStart' : 'tagAtEnd', params: { label: tag.label } },
    },
  ]);
}

/** Adds the `MOVE_TAG` action. The tag keeps focus, the order change is one `reorder` change. */
export const withReorder: Enhancer = (next) => (state, action, cfg) => {
  if (action.type !== 'MOVE_TAG') return next(state, action, cfg);
  if (cfg.reorderable !== true || cfg.disabled || cfg.readOnly) return result(state);
  const move = moveTag(state.tags, action.id, action.to);
  if (!move) return edge(state, action.id, action.to);
  const tag = move.tags[move.to];
  if (!tag) return result(state);
  return result({ ...state, tags: move.tags, focus: { zone: 'chip', id: tag.id } }, [
    { type: 'reorder', tag, from: move.from, to: move.to, tags: move.tags },
    { type: 'change', tags: move.tags, detail: { reason: 'reorder' } },
    {
      type: 'announce',
      ref: {
        key: 'tagMoved',
        params: { label: tag.label, position: move.to + 1, count: move.tags.length },
      },
    },
    { type: 'focus', target: { chip: tag.id } },
  ]);
};

const MOVE_HOME_END = { Home: 'first', End: 'last' } as const;

/** Alt with an arrow key moves the focused tag, Alt with Home or End moves it to an end. */
export const reorderKeys: KeyExtension = (k, c) => {
  if (c.reorderable !== true || c.zone !== 'chip' || c.locked || c.chipId === undefined)
    return null;
  if (!k.altKey || k.ctrlKey || k.metaKey || k.shiftKey) return null;
  const rtl = c.dir === 'rtl';
  const to =
    k.key === 'ArrowLeft'
      ? rtl
        ? 'next'
        : 'prev'
      : k.key === 'ArrowRight'
        ? rtl
          ? 'prev'
          : 'next'
        : k.key === 'Home' || k.key === 'End'
          ? MOVE_HOME_END[k.key]
          : undefined;
  return to === undefined
    ? null
    : { action: { type: 'MOVE_TAG', id: c.chipId, to }, preventDefault: true };
};

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

function distance(r: Rect, x: number, y: number): number {
  const dx = Math.max(r.left - x, 0, x - r.right);
  const dy = Math.max(r.top - y, 0, y - r.bottom);
  return Math.hypot(dx, dy);
}

/**
 * The index of the box closest to the pointer. It works for wrapped rows and for right-to-left
 * text alike, because it never assumes a reading direction. Ties go to the nearer centre.
 */
export function nearestIndex(rects: readonly Rect[], x: number, y: number): number {
  let best = -1;
  let bestScore = Infinity;
  rects.forEach((r, i) => {
    const score =
      distance(r, x, y) * 1e6 + Math.hypot((r.left + r.right) / 2 - x, (r.top + r.bottom) / 2 - y);
    if (score < bestScore) {
      best = i;
      bestScore = score;
    }
  });
  return best;
}

/** English texts of `birka/reorder`. */
export const reorderMessages: Pick<
  FeatureMessages,
  'tagMoved' | 'tagAtStart' | 'tagAtEnd' | 'moveTagEarlier' | 'moveTagLater' | 'reorderHint'
> = {
  tagMoved: '{label} moved to position {position} of {count}.',
  tagAtStart: '{label} is already first.',
  tagAtEnd: '{label} is already last.',
  moveTagEarlier: 'Move {label} earlier',
  moveTagLater: 'Move {label} later',
  reorderHint:
    'Press Alt and an arrow key to move this tag. Alt and Home or End moves it to the start or end.',
};
