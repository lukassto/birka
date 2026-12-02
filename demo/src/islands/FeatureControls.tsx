import { PLAYGROUND_COPY, PORTAL_CHOICES, REDUCER_CHOICES } from '../data/playground.ts';
import type { PlaygroundState, PortalChoice, ReducerChoice } from './types.ts';

interface Props {
  state: PlaygroundState;
  onChange: (patch: Partial<PlaygroundState>) => void;
}

type Flag = { [K in keyof PlaygroundState]: PlaygroundState[K] extends boolean ? K : never }[keyof PlaygroundState];

interface Check {
  flag: Flag;
  label: string;
  disabled?: boolean;
}

function Checks({ state, onChange, items }: Props & { items: readonly Check[] }) {
  return (
    <div className="checks">
      {items.map(({ flag, label, disabled }) => (
        <label key={flag}>
          <input
            type="checkbox"
            checked={state[flag]}
            disabled={disabled ?? false}
            onChange={(e) => { onChange({ [flag]: e.target.checked }); }}
          />
          {label}
        </label>
      ))}
    </div>
  );
}

/** Controls of the suggestion list: what it shows and where it is rendered. */
export function ListControls({ state, onChange }: Props) {
  const flat = state.source !== 'static';
  return (
    <>
      <fieldset className="control">
        <legend>List</legend>
        <Checks
          state={state}
          onChange={onChange}
          items={[
            { flag: 'groups', label: 'groups', disabled: flat },
            { flag: 'rich', label: 'Icons and descriptions', disabled: flat },
            { flag: 'recent', label: 'recent' },
            { flag: 'showOnFocus', label: 'showOnFocus' },
          ]}
        />
        <small>{PLAYGROUND_COPY.recentHelp}</small>
      </fieldset>

      <div className="control">
        <label htmlFor="ctl-portal">portal</label>
        <select id="ctl-portal" value={state.portal} aria-describedby="ctl-portal-help" onChange={(e) => { onChange({ portal: e.target.value as PortalChoice }); }}>
          {PORTAL_CHOICES.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>
        <small id="ctl-portal-help">{PLAYGROUND_COPY.portalHelp}</small>
      </div>
    </>
  );
}

/** Controls of the optional tag features. */
export function TagControls({ state, onChange }: Props) {
  return (
    <>
      <fieldset className="control">
        <legend>Tags</legend>
        <Checks
          state={state}
          onChange={onChange}
          items={[
            { flag: 'reorderable', label: 'reorderable' },
            { flag: 'moveButtons', label: 'moveButtons', disabled: !state.reorderable },
            { flag: 'history', label: 'history' },
            { flag: 'pasteQuote', label: 'pasteQuote' },
            { flag: 'asyncValidate', label: 'validate (async)' },
          ]}
        />
        <small>{PLAYGROUND_COPY.validateHelp}</small>
      </fieldset>

      <div className="control">
        <label htmlFor="ctl-reducer">stateReducer</label>
        <select id="ctl-reducer" value={state.reducer} aria-describedby="ctl-reducer-help" onChange={(e) => { onChange({ reducer: e.target.value as ReducerChoice }); }}>
          {REDUCER_CHOICES.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
        <small id="ctl-reducer-help">{PLAYGROUND_COPY.reducerHelp}</small>
      </div>
    </>
  );
}
