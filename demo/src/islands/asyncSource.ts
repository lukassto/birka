export interface AsyncSourceOptions {
  /** Extra simulated latency on top of the real request, in ms. */
  latencyMs: number;
  fail: boolean;
}

const FAILURE_MESSAGE = 'Simulated network failure';
const SEARCH_URL = `${import.meta.env.BASE_URL}languages.json`;

/** Resolves after `ms`, rejects with an AbortError as soon as the signal aborts. */
function delay(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * A fake search endpoint backed by a real request to languages.json, plus simulated latency.
 * The query travels as ?q= so tests can delay individual queries and provoke races.
 */
export function createAsyncSource({ latencyMs, fail }: AsyncSourceOptions) {
  return async (query: string, ctx: { signal: AbortSignal }): Promise<string[]> => {
    await delay(latencyMs, ctx.signal);
    if (fail) throw new Error(FAILURE_MESSAGE);
    const response = await fetch(`${SEARCH_URL}?q=${encodeURIComponent(query)}`, { signal: ctx.signal });
    if (!response.ok) throw new Error(`Search failed with ${response.status}`);
    const all = (await response.json()) as string[];
    const needle = query.trim().toLowerCase();
    return all.filter((name) => name.toLowerCase().includes(needle));
  };
}
