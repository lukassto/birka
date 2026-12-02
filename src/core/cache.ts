/** Small LRU cache. A capacity of 0 disables caching. */
export class LruCache<V> {
  readonly #map = new Map<string, V>();
  readonly #capacity: number;

  constructor(capacity: number) {
    this.#capacity = capacity;
  }

  get(key: string): V | undefined {
    const value = this.#map.get(key);
    if (value === undefined) return undefined;
    this.#map.delete(key);
    this.#map.set(key, value);
    return value;
  }

  set(key: string, value: V): void {
    if (this.#capacity <= 0) return;
    this.#map.delete(key);
    this.#map.set(key, value);
    const oldest = this.#map.keys().next();
    if (this.#map.size > this.#capacity && oldest.done !== true) this.#map.delete(oldest.value);
  }

  clear(): void {
    this.#map.clear();
  }
}

/** Monotonic request ids: only the latest issued id is current. */
export interface RequestGate {
  next(): number;
  isCurrent(id: number): boolean;
  invalidate(): void;
}

export function createRequestGate(): RequestGate {
  let latest = 0;
  return {
    next: () => (latest += 1),
    isCurrent: (id) => id === latest,
    invalidate: () => {
      latest += 1;
    },
  };
}
