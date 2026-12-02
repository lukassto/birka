import { describe, expect, it } from 'vitest';
import { readReport, RUN_ERROR_TITLE } from '../../scripts/flake/records.ts';
import { firstErrorLine, summarize, toMarkdown } from '../../scripts/flake/summarize.ts';

const playwright = (status: string, message?: string): unknown => ({
  suites: [
    {
      title: 'popup.spec.ts',
      file: 'popup.spec.ts',
      specs: [
        {
          title: 'opens',
          file: 'popup.spec.ts',
          tests: [
            {
              projectName: 'webkit',
              status,
              results: [
                { status: 'failed', ...(message === undefined ? {} : { error: { message } }) },
              ],
            },
            { projectName: 'firefox', status: 'skipped', results: [] },
          ],
        },
      ],
      suites: [
        {
          title: 'group',
          specs: [
            {
              title: 'inner',
              file: 'popup.spec.ts',
              tests: [
                { projectName: 'webkit', status: 'expected', results: [{ status: 'passed' }] },
              ],
            },
          ],
        },
      ],
    },
  ],
});

const vitest = (status: string, failure?: string): unknown => ({
  testResults: [
    {
      name: '/home/runner/work/birka/tests/core/match.test.ts',
      status,
      assertionResults: [
        {
          fullName: 'match finds a prefix',
          status,
          failureMessages: failure === undefined ? [] : [failure],
        },
      ],
    },
  ],
});

describe('flake report: reading', () => {
  it('reads Playwright tests with their file, title path and browser', () => {
    const records = readReport(playwright('unexpected', 'boom')) ?? [];
    expect(records).toEqual([
      { title: 'popup.spec.ts > opens', browser: 'webkit', outcome: 'failed', error: 'boom' },
      { title: 'popup.spec.ts > opens', browser: 'firefox', outcome: 'skipped', error: '' },
      { title: 'popup.spec.ts > group > inner', browser: 'webkit', outcome: 'passed', error: '' },
    ]);
  });

  it('counts a test that passed on a retry as failed', () => {
    expect(readReport(playwright('flaky', 'first try'))?.[0]?.outcome).toBe('failed');
  });

  it('reports a timeout without an error message', () => {
    const report = {
      suites: [
        {
          title: 'a.spec.ts',
          file: 'a.spec.ts',
          specs: [
            {
              title: 't',
              tests: [
                {
                  projectName: 'chromium',
                  status: 'unexpected',
                  results: [{ status: 'timedOut' }],
                },
              ],
            },
          ],
        },
      ],
    };
    expect(readReport(report)?.[0]?.error).toBe('Test timed out.');
  });

  it('keeps an error of the run that belongs to no test', () => {
    const records = readReport({ suites: [], errors: [{ message: 'web server did not start' }] });
    expect(records).toEqual([
      { title: RUN_ERROR_TITLE, browser: '', outcome: 'failed', error: 'web server did not start' },
    ]);
  });

  it('reads Vitest tests with a path that does not depend on the machine', () => {
    expect(readReport(vitest('failed', 'Error: no'))).toEqual([
      {
        title: 'tests/core/match.test.ts > match finds a prefix',
        browser: 'node',
        outcome: 'failed',
        error: 'Error: no',
      },
    ]);
  });

  it('reports a Vitest file that could not be loaded', () => {
    const report = {
      testResults: [
        {
          name: '/x/tests/a.test.ts',
          status: 'failed',
          message: 'SyntaxError',
          assertionResults: [],
        },
      ],
    };
    expect(readReport(report)?.[0]).toMatchObject({
      title: 'tests/a.test.ts > (file)',
      outcome: 'failed',
    });
  });

  it('returns null for other JSON', () => {
    expect(readReport({ name: 'birka' })).toBeNull();
    expect(readReport(null)).toBeNull();
  });
});

describe('flake report: counting', () => {
  it('counts failures over the runs in which a test ran', () => {
    const runs = [
      { suite: 'e2e', records: readReport(playwright('unexpected', 'Error: late\n  at x')) ?? [] },
      { suite: 'e2e', records: readReport(playwright('expected')) ?? [] },
      { suite: 'e2e', records: readReport(playwright('unexpected', 'Error: other')) ?? [] },
      { suite: 'unit', records: readReport(vitest('passed')) ?? [] },
    ];
    const summary = summarize(runs);
    expect([...summary.reports]).toEqual([
      ['e2e', 3],
      ['unit', 1],
    ]);
    expect(summary.tests).toBe(3);
    expect(summary.rows).toEqual([
      {
        suite: 'e2e',
        title: 'popup.spec.ts > opens',
        browser: 'webkit',
        failed: 2,
        runs: 3,
        firstError: 'Error: late',
      },
    ]);
  });

  it('strips colors, shortens long lines and adds the fast-check seed', () => {
    expect(firstErrorLine('\n\u001b[31mError: red\u001b[39m\nmore')).toBe('Error: red');
    expect(firstErrorLine('x'.repeat(300))).toHaveLength(203);
    expect(
      firstErrorLine(
        'Error: Property failed after 7 tests\n{ seed: -42, path: "6:1", endOnFailure: true }',
      ),
    ).toBe('Error: Property failed after 7 tests (fast-check seed -42, path "6:1")');
  });

  it('adds the expected and the received value of an assertion', () => {
    const error =
      'Error: expect(received).toBe(expected) // Object.is equality\n\nExpected: 0\nReceived: 0.0318\n\n  36 |';
    expect(firstErrorLine(error)).toBe(
      'Error: expect(received).toBe(expected) // Object.is equality (expected 0, received 0.0318)',
    );
    const locator =
      'Error: expect(locator).toHaveText(expected) failed\n\nLocator: x\nExpected string: "a"\nReceived string: ""\nTimeout: 5000ms';
    expect(firstErrorLine(locator)).toBe(
      'Error: expect(locator).toHaveText(expected) failed (expected "a", received "")',
    );
  });

  it('renders a markdown table and escapes the column separator', () => {
    const summary = summarize([
      { suite: 'e2e', records: readReport(playwright('unexpected', 'a | b')) ?? [] },
    ]);
    const text = toMarkdown(summary, 'Census');
    expect(text).toContain('## Census');
    expect(text).toContain('| e2e | popup.spec.ts > opens | webkit | 1 / 1 | a \\| b |');
  });

  it('says so when nothing failed', () => {
    const summary = summarize([{ suite: 'unit', records: readReport(vitest('passed')) ?? [] }]);
    expect(toMarkdown(summary, 'Census')).toContain('No test failed in any run.');
  });
});
