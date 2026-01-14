/**
 * In-Memory Cache with TTL
 * Caches LLM responses to avoid redundant API calls
 */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export class ResponseCache<T = string> {
  private readonly cache = new Map<string, CacheEntry<T>>();
  private readonly defaultTtlMs: number;

  constructor(defaultTtlMs: number = 5 * 60 * 1000) {
    // Default: 5 minutes
    this.defaultTtlMs = defaultTtlMs;
  }

  /**
   * Generate a cache key from prompt and model
   */
  static generateKey(prompt: string, model: string): string {
    // Simple hash-like key generation
    const normalized = `${model}:${prompt.trim().toLowerCase()}`;
    let hash = 0;
    for (let i = 0; i < normalized.length; i++) {
      const char = normalized.codePointAt(i) ?? 0;
      hash = (hash << 5) - hash + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return `cache_${hash.toString(36)}`;
  }

  get(key: string): T | undefined {
    const entry = this.cache.get(key);
    if (!entry) {
      return undefined;
    }

    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return undefined;
    }

    return entry.value;
  }

  set(key: string, value: T, ttlMs?: number): void {
    const expiresAt = Date.now() + (ttlMs ?? this.defaultTtlMs);
    this.cache.set(key, { value, expiresAt });
  }

  has(key: string): boolean {
    return this.get(key) !== undefined;
  }

  delete(key: string): boolean {
    return this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
  }

  /**
   * Remove all expired entries
   */
  prune(): number {
    const now = Date.now();
    let pruned = 0;

    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.expiresAt) {
        this.cache.delete(key);
        pruned++;
      }
    }

    return pruned;
  }

  get size(): number {
    return this.cache.size;
  }
}
