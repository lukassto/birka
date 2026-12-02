// Runs a command line tool the same way on every OS. On Windows pnpm and npm are .cmd files, and
// Node starts those only through a shell (a plain spawn fails with ENOENT or EINVAL).
import { execFileSync } from 'node:child_process';

const IS_WINDOWS = process.platform === 'win32';

/** cmd.exe splits on spaces, so an argument with spaces (a temp path) is quoted. */
const quote = (arg) => (/[\s"]/.test(arg) ? `"${arg.replaceAll('"', '\\"')}"` : arg);

/**
 * `execFileSync` for tools that come from the package manager (pnpm, npm). Arguments are passed
 * as an array and never come from user input.
 */
export function runTool(command, args, options = {}) {
  if (!IS_WINDOWS) return execFileSync(command, args, options);
  return execFileSync([command, ...args.map(quote)].join(' '), { ...options, shell: true });
}
