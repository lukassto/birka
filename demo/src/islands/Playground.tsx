import { TagsInput } from 'birka';
import { useCallback, useMemo, useRef, useState } from 'react';
import { PLAYGROUND_COPY } from '../data/playground.ts';
import { PRESETS } from '../data/presets.ts';
import { STARTER_TAGS } from '../data/suggestions.ts';
import { copyText, notify } from '../lib/toast.ts';
import { createAsyncSource } from './asyncSource.ts';
import { LABEL_CLASS } from './classNames.ts';
import { CodeView } from './CodeView.tsx';
import { Controls } from './Controls.tsx';
import { EventLog, type LogEntry } from './EventLog.tsx';
import { MESSAGES } from './locales.ts';
import { DEFAULT_PLAYGROUND, propsToCode } from './propsCode.ts';
import { Kbd, Shortcut } from './Shortcut.tsx';
import type { PlaygroundState } from './types.ts';
import { strict } from './strict.tsx';
import { useFeatureProps } from './useFeatureProps.ts';

const LOG_LIMIT = 8;
const maxReached = (max: number): string => `Maximum of ${max} tags reached`;

function PlaygroundView() {
  const [state, setState] = useState<PlaygroundState>(DEFAULT_PLAYGROUND);
  const [log, setLog] = useState<readonly LogEntry[]>([]);
  const counter = useRef(0);

  const patch = useCallback((next: Partial<PlaygroundState>) => {
    setState((s) => ({ ...s, ...next }));
  }, []);

  const record = useCallback((text: string) => {
    counter.current += 1;
    const entry = { id: counter.current, text };
    setLog((prev) => [entry, ...prev].slice(0, LOG_LIMIT));
  }, []);

  /** A new function identity does nothing on its own. `suggestionsKey` below clears the cache and refetches. */
  const asyncSource = useMemo(
    () => createAsyncSource({ latencyMs: state.latencyMs, fail: state.failRequests }),
    [state.latencyMs, state.failRequests],
  );

  const style = useMemo(() => {
    const preset = PRESETS.find((p) => p.id === state.preset);
    return (preset?.vars ?? {});
  }, [state.preset]);

  const code = propsToCode(state);
  const portalHost = useRef<HTMLDivElement>(null);
  const feature = useFeatureProps(state, () => portalHost.current);

  return (
    <div className="playground" id="playground">
      <div className="playground-main">
        <div className="stage">
          <TagsInput
            id="pg-input"
            label={PLAYGROUND_COPY.fieldLabel}
            classNames={LABEL_CLASS}
            style={style}
            defaultValue={[...STARTER_TAGS]}
            // Inline on purpose: a new function identity per render is safe, only suggestionsKey refetches.
            suggestions={
              state.source === 'async'
                ? (query: string, ctx: { signal: AbortSignal }) => asyncSource(query, ctx)
                : feature.staticList
            }
            suggestionsKey={`${state.latencyMs}-${state.failRequests}`}
            matchStrategy={state.matchStrategy}
            {...(state.maxTags > 0 ? { maxTags: state.maxTags } : {})}
            delimiters={[...state.delimiters]}
            locale={state.locale}
            messages={MESSAGES[state.locale]}
            dir={state.rtl ? 'rtl' : 'ltr'}
            disabled={state.disabled}
            readOnly={state.readOnly}
            placeholder={PLAYGROUND_COPY.placeholder}
            {...feature.props}
            onAdd={feature.remember}
            onReorder={(tag, { from, to }) => {
              record(`onReorder ${tag.label} ${from + 1} to ${to + 1}`);
            }}
            onChange={(next, detail) => {
              if (state.maxTags > 0 && next.length >= state.maxTags) notify(maxReached(state.maxTags));
              const added = detail.added?.map((t) => t.label).join(', ');
              const removed = detail.removed?.map((t) => t.label).join(', ');
              record(`onChange ${detail.reason}${added ? ` +${added}` : ''}${removed ? ` -${removed}` : ''}`);
            }}
            onReject={(raw: string, reason: string) => {
              record(`onReject "${raw}" ${reason}`);
              if (reason === 'max') notify(maxReached(state.maxTags));
            }}
            onSuggestionsError={(error: unknown) => {
              record(`onSuggestionsError ${error instanceof Error ? error.message : String(error)}`);
            }}
          />
          <p className="stage-hints">
            <span>
              <Kbd name="ArrowDown" />
              <Kbd name="Enter" /> pick
            </span>
            <span>
              <Shortcut keys={['Mod', 'V']} /> paste a list
            </span>
            <span>
              <Shortcut keys={['Mod', 'A']} /> select all
            </span>
            <span>
              <Kbd name="Backspace" />
              <Kbd name="Backspace" /> remove
            </span>
          </p>
        </div>
        <div className="playground-panels">
          <section className="panel" aria-labelledby="pg-code-title">
            <header className="panel-head">
              <h2 id="pg-code-title">{PLAYGROUND_COPY.codeTitle}</h2>
              <button
                type="button"
                className="button"
                data-variant="ghost"
                data-size="sm"
                onClick={() => void copyText(code, 'Props')}
              >
                {PLAYGROUND_COPY.codeCopy}
              </button>
            </header>
            <CodeView code={code} label={PLAYGROUND_COPY.codeTitle} />
          </section>
          <EventLog
            entries={log}
            onClear={() => {
              setLog([]);
            }}
          />
        </div>
      </div>
      <Controls state={state} onChange={patch} />
      <div className="portal-host" ref={portalHost} />
    </div>
  );
}

export const Playground = strict(PlaygroundView);
