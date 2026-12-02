import { PLAYGROUND_COPY } from '../data/playground.ts';

export interface LogEntry {
  id: number;
  text: string;
}

interface Props {
  entries: readonly LogEntry[];
  onClear: () => void;
}

export function EventLog({ entries, onClear }: Props) {
  return (
    <section className="panel log" aria-labelledby="pg-log-title">
      <header className="panel-head">
        <h2 id="pg-log-title">{PLAYGROUND_COPY.logTitle}</h2>
        <button
          type="button"
          className="button"
          data-variant="ghost"
          data-size="sm"
          onClick={onClear}
          disabled={entries.length === 0}
        >
          {PLAYGROUND_COPY.logClear}
        </button>
      </header>
      {entries.length === 0 ? (
        <p className="hint">{PLAYGROUND_COPY.logEmpty}</p>
      ) : (
        <ol data-testid="event-log">
          {entries.map((e) => (
            <li key={e.id}>
              <code>{e.text}</code>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
