import type { PendingRun, Validate } from './pipeline';
import type {
  Action,
  Effect,
  PendingEdit,
  Reducer,
  ReducerConfig,
  Result,
  TagsState,
} from './state';
import { result } from './state';
import { wrapValidate } from './validate-async-run';

/** Prefix of the run id of an edit, so its verdict is told apart from the one of a new tag. */
export const EDIT_RUN = 'edit:';

/** Drops pending edits that `keep` rejects and cancels their checks. */
export function dropEdits(out: Result, keep: (edit: PendingEdit) => boolean): Result {
  const edits = out.state.pendingEdits ?? [];
  const gone = edits.filter((e) => !keep(e));
  if (gone.length === 0) return out;
  return result({ ...out.state, pendingEdits: edits.filter(keep) }, [
    ...out.effects,
    ...gone.map((e): Effect => ({ type: 'cancelValidate', id: EDIT_RUN + e.id })),
  ]);
}

/**
 * Commits an edit. With a Promise verdict the tag keeps its old label and is marked as pending
 * until the verdict arrives. A second edit of the same tag replaces the running check.
 */
export function commitEdit(
  state: TagsState,
  action: Action,
  cfg: ReducerConfig,
  next: Reducer,
): Result {
  const editing = state.editing;
  const validate = wrapValidate(cfg.pipeline.validate);
  let run: PendingRun | undefined;
  // The pipeline asks once, for the edited tag. A pending verdict is caught here and the
  // optimistic result below is thrown away.
  const probe: Validate = (tag, ctx) => {
    const verdict = validate?.(tag, ctx) ?? true;
    if (typeof verdict !== 'object' || !('pending' in verdict)) return verdict;
    run = verdict.pending;
    return true;
  };
  const out = next(state, action, { ...cfg, pipeline: { ...cfg.pipeline, validate: probe } });
  if (!run || !editing) return out;
  const label = editing.text.trim();
  const replaced = dropEdits(result(state), (e) => e.id !== editing.id);
  const refocus = action.type === 'EDIT_COMMIT' && action.refocus;
  return result(
    {
      ...replaced.state,
      editing: null,
      error: null,
      pendingEdits: [
        ...(replaced.state.pendingEdits ?? []),
        { id: editing.id, text: editing.text },
      ],
    },
    [
      ...replaced.effects,
      { type: 'validate', tag: { id: EDIT_RUN + editing.id, label }, raw: editing.text, run },
      { type: 'announce', ref: { key: 'validating', params: { label } } },
      ...(refocus ? [{ type: 'focus', target: { chip: editing.id } } satisfies Effect] : []),
    ],
  );
}

/** The verdict of an edit: apply it through the plain reducer, or keep the old label and say why. */
export function settleEdit(
  state: TagsState,
  edit: PendingEdit,
  verdict: true | string,
  cfg: ReducerConfig,
  next: Reducer,
): Result {
  const base: TagsState = {
    ...state,
    pendingEdits: (state.pendingEdits ?? []).filter((e) => e !== edit),
  };
  if (verdict !== true) {
    const ref = {
      key: 'editRejected',
      params: { label: edit.text.trim(), reason: verdict },
    } as const;
    return result({ ...base, error: ref }, [
      { type: 'reject', raw: edit.text, reason: 'invalid', count: 1 },
      { type: 'announce', ref },
    ]);
  }
  const plain = { ...cfg, pipeline: { ...cfg.pipeline, validate: undefined } };
  const out = next(
    { ...base, editing: { id: edit.id, text: edit.text } },
    { type: 'EDIT_COMMIT', refocus: false },
    plain,
  );
  // The user may be editing another tag by now: that editor stays as it is.
  return result({ ...out.state, editing: state.editing }, out.effects);
}
