// Summarises JSON reports of repeated test runs: per test and browser, how many runs failed.
//
//   pnpm flake:report <file or directory>...     reads every *.json below the given paths
//   options: --title <heading>   --expect <n>    exit 1 unless every suite has n reports
//
// Make the reports with the Playwright or the Vitest JSON reporter, one file per run:
//   PLAYWRIGHT_JSON_OUTPUT_FILE=reports/flake/run-1/e2e.json pnpm e2e --reporter=json,list
//   pnpm exec vitest run --reporter=default --reporter=json --outputFile.json=reports/flake/run-1/unit.json
// Reports with the same file name are one suite: `run-1/e2e.json` and `run-2/e2e.json` are two
// runs of `e2e`. The exit code is 0 when tests failed: this is a report, not a check.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { readReport } from './flake/records.ts';
import { summarize, toMarkdown, type Run } from './flake/summarize.ts';

const DEFAULT_TITLE = 'Flake report';

function jsonFiles(path: string): string[] {
  if (!statSync(path).isDirectory()) return [path];
  return readdirSync(path)
    .sort()
    .flatMap((name) => {
      const child = join(path, name);
      if (statSync(child).isDirectory()) return jsonFiles(child);
      return extname(name) === '.json' ? [child] : [];
    });
}

function main(args: string[]): number {
  const paths: string[] = [];
  let title = DEFAULT_TITLE;
  let expect: number | null = null;
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i] ?? '';
    if (arg === '--title') title = args[(i += 1)] ?? title;
    else if (arg === '--expect') expect = Number(args[(i += 1)]);
    else paths.push(arg);
  }
  if (paths.length === 0) {
    console.error('usage: pnpm flake:report <file or directory>... [--title <heading>] [--expect <n>]');
    return 2;
  }
  const runs: Run[] = [];
  for (const file of paths.flatMap(jsonFiles)) {
    const records = readReport(JSON.parse(readFileSync(file, 'utf8')) as unknown);
    if (records === null) console.error(`skipped, not a test report: ${file}`);
    else runs.push({ suite: basename(file, '.json'), records });
  }
  const summary = summarize(runs);
  process.stdout.write(toMarkdown(summary, title));
  if (expect === null) return 0;
  const short = [...summary.reports].filter(([, count]) => count !== expect);
  for (const [suite, count] of short) console.error(`${suite}: ${count} of ${expect} reports`);
  return short.length > 0 || summary.reports.size === 0 ? 1 : 0;
}

process.exitCode = main(process.argv.slice(2));
