// Counts, per test and browser, in how many of the given runs the test failed.
import type { TestRecord } from './records.ts';

export interface Run {
  /** Name of the report, for example `e2e` for `run-3/e2e.json`. */
  readonly suite: string;
  readonly records: readonly TestRecord[];
}

interface Row {
  readonly suite: string;
  readonly title: string;
  readonly browser: string;
  readonly failed: number;
  /** Runs in which the test ran: skipped runs do not count. */
  readonly runs: number;
  readonly firstError: string;
}

export interface Summary {
  /** Number of reports per suite name. */
  readonly reports: ReadonlyMap<string, number>;
  /** Tests that failed at least once, most failures first. */
  readonly rows: readonly Row[];
  /** Number of distinct tests and browsers that ran. */
  readonly tests: number;
}

const ERROR_LINE_MAX = 200;
// eslint-disable-next-line no-control-regex -- terminal colors in error messages
const ANSI = /\u001b\[[0-9;]*m/g;
const SEED = /seed:\s*(-?\d+),\s*path:\s*"([^"]*)"/;
const EXPECTED = /^\s*Expected[^:\n]*:\s*(.+)$/m;
const RECEIVED = /^\s*Received[^:\n]*:\s*(.+)$/m;

const shorten = (text: string): string =>
  text.length > ERROR_LINE_MAX ? `${text.slice(0, ERROR_LINE_MAX)}...` : text;

/**
 * First line of an error that says something, without colors. The expected and the received value
 * of an assertion and the seed of a fast-check property are added, because the first line of
 * those errors names neither.
 */
export function firstErrorLine(error: string): string {
  const clean = error.replace(ANSI, '');
  const line =
    clean
      .split('\n')
      .map((part) => part.trim())
      .find((part) => part !== '') ?? '';
  const expected = EXPECTED.exec(clean)?.[1]?.trim();
  const received = RECEIVED.exec(clean)?.[1]?.trim();
  const seed = SEED.exec(clean);
  const parts = [shorten(line)];
  if (expected !== undefined && received !== undefined) {
    parts.push(`(expected ${shorten(expected)}, received ${shorten(received)})`);
  }
  if (seed !== null) parts.push(`(fast-check seed ${seed[1]}, path "${seed[2]}")`);
  return parts.join(' ');
}

export function summarize(runs: readonly Run[]): Summary {
  const reports = new Map<string, number>();
  const rows = new Map<string, Row>();
  for (const run of runs) {
    reports.set(run.suite, (reports.get(run.suite) ?? 0) + 1);
    // A test counts once per run, also when a report lists it more than once.
    const seen = new Map<string, TestRecord>();
    for (const record of run.records) {
      if (record.outcome === 'skipped') continue;
      const key = JSON.stringify([run.suite, record.title, record.browser]);
      const before = seen.get(key);
      if (before === undefined || before.outcome === 'passed') seen.set(key, record);
    }
    for (const [key, record] of seen) {
      const row = rows.get(key);
      const failed = record.outcome === 'failed';
      rows.set(key, {
        suite: run.suite,
        title: record.title,
        browser: record.browser,
        failed: (row?.failed ?? 0) + (failed ? 1 : 0),
        runs: (row?.runs ?? 0) + 1,
        firstError:
          row?.firstError !== undefined && row.firstError !== ''
            ? row.firstError
            : firstErrorLine(record.error),
      });
    }
  }
  const failing = [...rows.values()]
    .filter((row) => row.failed > 0)
    .sort(
      (a, b) =>
        b.failed / b.runs - a.failed / a.runs ||
        a.title.localeCompare(b.title) ||
        a.browser.localeCompare(b.browser),
    );
  return { reports, rows: failing, tests: rows.size };
}

const cell = (text: string): string => text.replaceAll('|', '\\|').replaceAll('\n', ' ');

export function toMarkdown(summary: Summary, heading: string): string {
  const counts = [...summary.reports].map(([suite, count]) => `${suite}: ${count}`).join(', ');
  const lines = [
    `## ${heading}`,
    '',
    `Reports read: ${counts === '' ? 'none' : counts}. Tests and browsers that ran: ${summary.tests}.`,
    '',
  ];
  if (summary.rows.length === 0) {
    lines.push('No test failed in any run.');
    return `${lines.join('\n')}\n`;
  }
  lines.push(
    '| Suite | Test | Browser | Failed / runs | First error line |',
    '|---|---|---|---|---|',
  );
  for (const row of summary.rows) {
    lines.push(
      `| ${cell(row.suite)} | ${cell(row.title)} | ${cell(row.browser)} | ${row.failed} / ${row.runs} | ${cell(row.firstError)} |`,
    );
  }
  return `${lines.join('\n')}\n`;
}
