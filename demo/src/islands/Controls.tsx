import { DELIMITER_CHOICES, LATENCY, LOCALE_CHOICES, MATCH_CHOICES, MAX_TAGS_OPTIONS, PLAYGROUND_COPY, SOURCE_CHOICES } from '../data/playground.ts';
import { PRESETS } from '../data/presets.ts';
import { ListControls, TagControls } from './FeatureControls.tsx';
import type { DelimiterKey, LocaleCode, MatchStrategyName, PlaygroundState, SourceKind } from './types.ts';

interface Props {
  state: PlaygroundState;
  onChange: (patch: Partial<PlaygroundState>) => void;
}

export function Controls({ state, onChange }: Props) {
  const toggleDelimiter = (key: DelimiterKey) => {
    const has = state.delimiters.includes(key);
    const next = has ? state.delimiters.filter((k) => k !== key) : [...state.delimiters, key];
    onChange({ delimiters: next });
  };

  return (
    <form className="controls" onSubmit={(e) => { e.preventDefault(); }} aria-label="Playground controls">
      <div className="control">
        <label htmlFor="ctl-max">maxTags</label>
        <input
          id="ctl-max"
          type="number"
          min={MAX_TAGS_OPTIONS.min}
          max={MAX_TAGS_OPTIONS.max}
          value={state.maxTags}
          aria-describedby="ctl-max-help"
          onChange={(e) => { onChange({ maxTags: Math.max(0, Number(e.target.value) || 0) }); }}
        />
        <small id="ctl-max-help">{PLAYGROUND_COPY.maxTagsHelp}</small>
      </div>

      <fieldset className="control">
        <legend>delimiters</legend>
        <div className="checks">
          {DELIMITER_CHOICES.map((d) => (
            <label key={d.key}>
              <input type="checkbox" checked={state.delimiters.includes(d.key)} onChange={() => { toggleDelimiter(d.key); }} />
              {d.label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="control">
        <label htmlFor="ctl-match">matchStrategy</label>
        <select id="ctl-match" value={state.matchStrategy} onChange={(e) => { onChange({ matchStrategy: e.target.value as MatchStrategyName }); }}>
          {MATCH_CHOICES.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      </div>

      <div className="control">
        <label htmlFor="ctl-source">suggestions</label>
        <select id="ctl-source" value={state.source} aria-describedby="ctl-source-help" onChange={(e) => { onChange({ source: e.target.value as SourceKind }); }}>
          {SOURCE_CHOICES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <small id="ctl-source-help" hidden={state.source !== 'huge'}>{PLAYGROUND_COPY.hugeHelp}</small>
      </div>

      <div className="control">
        <label htmlFor="ctl-latency">
          Latency <output htmlFor="ctl-latency">{state.latencyMs} ms</output>
        </label>
        <input
          id="ctl-latency"
          type="range"
          min={LATENCY.min}
          max={LATENCY.max}
          step={LATENCY.step}
          value={state.latencyMs}
          disabled={state.source !== 'async'}
          aria-describedby="ctl-latency-help"
          onChange={(e) => { onChange({ latencyMs: Number(e.target.value) }); }}
        />
        <small id="ctl-latency-help">{PLAYGROUND_COPY.latencyHelp}</small>
      </div>

      <div className="control">
        <label className="check">
          <input type="checkbox" checked={state.failRequests} disabled={state.source !== 'async'} aria-describedby="ctl-fail-help" onChange={(e) => { onChange({ failRequests: e.target.checked }); }} />
          Fail requests
        </label>
        <small id="ctl-fail-help">{PLAYGROUND_COPY.failHelp}</small>
      </div>

      <ListControls state={state} onChange={onChange} />
      <TagControls state={state} onChange={onChange} />

      <div className="control">
        <label htmlFor="ctl-locale">locale</label>
        <select id="ctl-locale" value={state.locale} onChange={(e) => { onChange({ locale: e.target.value as LocaleCode }); }}>
          {LOCALE_CHOICES.map((l) => (
            <option key={l.value} value={l.value}>
              {l.label}
            </option>
          ))}
        </select>
      </div>

      <div className="control">
        <label htmlFor="ctl-preset">Theme preset</label>
        <select id="ctl-preset" value={state.preset} onChange={(e) => { onChange({ preset: e.target.value }); }}>
          {PRESETS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </div>

      <fieldset className="control">
        <legend>State</legend>
        <div className="checks">
          <label>
            <input type="checkbox" checked={state.rtl} onChange={(e) => { onChange({ rtl: e.target.checked }); }} />
            RTL
          </label>
          <label>
            <input type="checkbox" checked={state.disabled} onChange={(e) => { onChange({ disabled: e.target.checked }); }} />
            disabled
          </label>
          <label>
            <input type="checkbox" checked={state.readOnly} onChange={(e) => { onChange({ readOnly: e.target.checked }); }} />
            readOnly
          </label>
        </div>
      </fieldset>
    </form>
  );
}
