// Turns one JSON report of a test run into flat records, one per test and browser.
// Two shapes are read: the Playwright JSON reporter and the Vitest JSON reporter.

type Outcome = 'passed' | 'failed' | 'skipped';

export interface TestRecord {
  /** File and title path of the test, the same in every run. */
  readonly title: string;
  /** Playwright project (browser), or `node` for Vitest. */
  readonly browser: string;
  readonly outcome: Outcome;
  /** Full text of the first error, empty for a pass. */
  readonly error: string;
}

interface PlaywrightError {
  message?: string;
}
interface PlaywrightResult {
  status?: string;
  error?: PlaywrightError;
  errors?: PlaywrightError[];
}
interface PlaywrightTest {
  projectName?: string;
  status?: string;
  results?: PlaywrightResult[];
}
interface PlaywrightSpec {
  title: string;
  file?: string;
  tests?: PlaywrightTest[];
}
interface PlaywrightSuite {
  title: string;
  file?: string;
  specs?: PlaywrightSpec[];
  suites?: PlaywrightSuite[];
}
interface PlaywrightReport {
  suites: PlaywrightSuite[];
  errors?: PlaywrightError[];
}
interface VitestAssertion {
  fullName: string;
  status: string;
  failureMessages?: string[];
}
interface VitestFile {
  name: string;
  status?: string;
  message?: string;
  assertionResults?: VitestAssertion[];
}
interface VitestReport {
  testResults: VitestFile[];
}

/** Title of the row for an error that belongs to the run and not to one test. */
export const RUN_ERROR_TITLE = '(run) error outside of a test';
const VITEST_BROWSER = 'node';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

function playwrightOutcome(test: PlaywrightTest): Outcome {
  if (test.status === 'skipped') return 'skipped';
  // `flaky` is a test that failed and then passed on a retry: it did fail in this run.
  return test.status === 'expected' ? 'passed' : 'failed';
}

function firstError(test: PlaywrightTest): string {
  for (const result of test.results ?? []) {
    const message = result.error?.message ?? result.errors?.[0]?.message;
    if (message !== undefined && message !== '') return message;
    if (result.status === 'timedOut') return 'Test timed out.';
  }
  return '';
}

function walk(suite: PlaywrightSuite, path: string[], out: TestRecord[]): void {
  // The top suite is the file, its title repeats the file name.
  const here = suite.title === suite.file || suite.title === '' ? path : [...path, suite.title];
  for (const spec of suite.specs ?? []) {
    const title = [spec.file ?? suite.file ?? '', ...here, spec.title].join(' > ');
    for (const test of spec.tests ?? []) {
      const outcome = playwrightOutcome(test);
      const error = outcome === 'failed' ? firstError(test) : '';
      out.push({ title, browser: test.projectName ?? '', outcome, error });
    }
  }
  for (const child of suite.suites ?? []) walk(child, here, out);
}

function fromPlaywright(report: PlaywrightReport): TestRecord[] {
  const out: TestRecord[] = [];
  for (const suite of report.suites) walk(suite, [], out);
  for (const error of report.errors ?? []) {
    out.push({
      title: RUN_ERROR_TITLE,
      browser: '',
      outcome: 'failed',
      error: error.message ?? '',
    });
  }
  return out;
}

function vitestOutcome(status: string): Outcome {
  if (status === 'passed') return 'passed';
  return status === 'failed' ? 'failed' : 'skipped';
}

function fromVitest(report: VitestReport, root: string): TestRecord[] {
  const out: TestRecord[] = [];
  for (const file of report.testResults) {
    const name = file.name.startsWith(root) ? file.name.slice(root.length) : file.name;
    const tests = file.assertionResults ?? [];
    for (const test of tests) {
      out.push({
        title: `${name} > ${test.fullName}`,
        browser: VITEST_BROWSER,
        outcome: vitestOutcome(test.status),
        error: test.failureMessages?.[0] ?? '',
      });
    }
    // A file that could not be loaded has no tests, only a message.
    if (tests.length === 0 && file.status === 'failed') {
      out.push({
        title: `${name} > (file)`,
        browser: VITEST_BROWSER,
        outcome: 'failed',
        error: file.message ?? '',
      });
    }
  }
  return out;
}

/** The path that all test files of a Vitest report share, so titles do not depend on the machine. */
function sharedRoot(report: VitestReport): string {
  const marker = '/tests/';
  const first = report.testResults[0]?.name ?? '';
  const at = first.indexOf(marker);
  return at < 0 ? '' : first.slice(0, at + 1);
}

/** Reads a parsed report. Returns null for JSON that is neither a Playwright nor a Vitest report. */
export function readReport(json: unknown): TestRecord[] | null {
  if (!isRecord(json)) return null;
  if (Array.isArray(json.suites)) return fromPlaywright(json as unknown as PlaywrightReport);
  if (Array.isArray(json.testResults)) {
    const report = json as unknown as VitestReport;
    return fromVitest(report, sharedRoot(report));
  }
  return null;
}
