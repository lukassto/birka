declare const process: { env: { NODE_ENV?: string } };

/**
 * True outside production. The bare `process.env.NODE_ENV` form is what bundlers (Vite, webpack,
 * esbuild, Rollup) replace statically; a raw browser without `process` throws, which we catch.
 * Optional chaining or a `typeof process` guard would defeat the replacement.
 */
function isDevelopment(): boolean {
  try {
    return process.env.NODE_ENV !== 'production';
  } catch {
    return false;
  }
}

/** Logs a warning in development builds only. */
export function warn(message: string): void {
  if (isDevelopment()) console.warn(`[birka] ${message}`);
}
