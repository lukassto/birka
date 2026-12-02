import { warn } from './dev';
import type { MessageRef } from './messages';
import type { KeyFn } from './tags';
import { graphemeLength, toTag, uniqueId } from './tags';
import type { RejectReason, Tag, TagLike } from './types';

type ValidateResult = true | string;

/**
 * An asynchronous verdict, produced by `birka/async-validate`. The promise settles with the final
 * verdict, `abort` cancels the check.
 */
export interface PendingRun {
  promise: Promise<ValidateResult>;
  abort: () => void;
}
export interface PendingVerdict {
  pending: PendingRun;
}
export interface ValidateContext {
  tags: readonly Tag[];
  /** Aborted when the check is no longer wanted. Never aborted for synchronous validators. */
  signal: AbortSignal;
}
export type Validate = (
  tag: Tag,
  ctx: ValidateContext,
) => ValidateResult | PendingVerdict | Promise<ValidateResult>;
export type Transform = (raw: string) => TagLike;

export interface PipelineConfig {
  transform: Transform;
  getKey: KeyFn;
  minLength: number;
  maxLength: number | undefined;
  allowDuplicates: boolean;
  maxTags: number;
  validate: Validate | undefined;
  /** Marks tags as created from free text. */
  created: boolean;
  /**
   * When set, free text is only accepted if it resolves to a known suggestion (allowCreate false).
   * Tag objects always pass.
   */
  lookup: ((candidate: Tag) => Tag | undefined) | undefined;
  /** Tags being validated asynchronously: reserved for duplicate and limit checks. */
  reserved?: readonly Tag[] | undefined;
}

export interface Rejection {
  raw: string;
  reason: RejectReason;
  message: MessageRef | null;
  tag: Tag | null;
  existing: Tag | null;
}

export interface PipelineResult {
  added: Tag[];
  /** Pieces whose asynchronous validation started. They count towards duplicates and `maxTags`. */
  pending: { tag: Tag; raw: string; run: PendingRun }[];
  rejected: Rejection[];
}

function reject(raw: string, reason: RejectReason, extra: Partial<Rejection> = {}): Rejection {
  return { raw, reason, message: null, tag: null, existing: null, ...extra };
}

/**
 * Fixed order per piece: transform, empty, length, duplicate, max, validate, commit.
 * A rejected piece never aborts the others.
 */
export function runPipeline(
  pieces: readonly TagLike[],
  existing: readonly Tag[],
  cfg: PipelineConfig,
): PipelineResult {
  const reserved = cfg.reserved ?? [];
  const keys = new Map<string, Tag>([...existing, ...reserved].map((t) => [cfg.getKey(t), t]));
  const ids = new Set([...existing, ...reserved].map((t) => t.id));
  const added: Tag[] = [];
  const pending: PipelineResult['pending'] = [];
  const rejected: Rejection[] = [];
  for (const piece of pieces) {
    const raw = typeof piece === 'string' ? piece : piece.label;
    const made = typeof piece === 'string' ? cfg.transform(piece) : piece;
    const candidate = toTag(made, ids);
    const label = candidate.label;
    let matched: Tag | undefined;
    if (label.trim() === '') {
      rejected.push(reject(raw, 'empty'));
      continue;
    }
    if (cfg.lookup && typeof piece === 'string') {
      matched = cfg.lookup(candidate);
      if (!matched) {
        rejected.push(
          reject(raw, 'not-allowed', { message: { key: 'notAllowed', params: { label } } }),
        );
        continue;
      }
    }
    const size = graphemeLength(label);
    if (size < cfg.minLength) {
      rejected.push(
        reject(raw, 'length', { message: { key: 'tooShort', params: { min: cfg.minLength } } }),
      );
      continue;
    }
    if (cfg.maxLength !== undefined && size > cfg.maxLength) {
      rejected.push(
        reject(raw, 'length', { message: { key: 'tooLong', params: { max: cfg.maxLength } } }),
      );
      continue;
    }
    const key = cfg.getKey(matched ?? candidate);
    const dupe = keys.get(key);
    if (!cfg.allowDuplicates && dupe) {
      rejected.push(
        reject(raw, 'duplicate', {
          tag: candidate,
          existing: dupe,
          message: { key: 'duplicate', params: { label } },
        }),
      );
      continue;
    }
    if (existing.length + reserved.length + pending.length + added.length >= cfg.maxTags) {
      rejected.push(
        reject(raw, 'max', { message: { key: 'maxReached', params: { max: cfg.maxTags } } }),
      );
      continue;
    }
    const verdict =
      cfg.validate?.(candidate, {
        tags: [...existing, ...added],
        signal: new AbortController().signal,
      }) ?? true;
    if (typeof verdict === 'object' && 'pending' in verdict) {
      const base = matched ?? candidate;
      const tag: Tag = { ...base, id: uniqueId(base.id, ids) };
      if (cfg.created && !matched) tag.created = true;
      ids.add(tag.id);
      keys.set(key, tag);
      pending.push({ tag, raw, run: verdict.pending });
      continue;
    }
    if (typeof verdict === 'object') {
      // Nothing waits for this verdict, so the tag is not accepted unchecked.
      warn('`validate` returned a Promise. Register `asyncValidate` from `birka/async-validate`.');
      void Promise.resolve(verdict).catch(() => undefined);
      rejected.push(
        reject(raw, 'invalid', {
          tag: candidate,
          message: { key: 'notValidated', params: { label } },
        }),
      );
      continue;
    }
    if (verdict !== true) {
      rejected.push(
        reject(raw, 'invalid', {
          tag: candidate,
          message: { key: 'invalid', params: { reason: verdict } },
        }),
      );
      continue;
    }
    const base = matched ?? candidate;
    const tag: Tag = { ...base, id: uniqueId(base.id, ids) };
    if (cfg.created && !matched) tag.created = true;
    ids.add(tag.id);
    keys.set(key, tag);
    added.push(tag);
  }
  return { added, pending, rejected };
}
