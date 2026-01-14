import { describe, it, expect, beforeEach } from 'vitest';
import { ResponseCache } from '../src/lib/orchestrator/cache';

describe('ResponseCache', () => {
  let cache: ResponseCache<string>;

  beforeEach(() => {
    cache = new ResponseCache<string>(1000); // 1 second TTL
  });

  describe('basic operations', () => {
    it('should store and retrieve values', () => {
      cache.set('key1', 'value1');
      expect(cache.get('key1')).toBe('value1');
    });

    it('should return undefined for missing keys', () => {
      expect(cache.get('nonexistent')).toBeUndefined();
    });

    it('should check if key exists', () => {
      cache.set('key1', 'value1');
      expect(cache.has('key1')).toBe(true);
      expect(cache.has('nonexistent')).toBe(false);
    });

    it('should delete keys', () => {
      cache.set('key1', 'value1');
      expect(cache.delete('key1')).toBe(true);
      expect(cache.get('key1')).toBeUndefined();
    });

    it('should clear all entries', () => {
      cache.set('key1', 'value1');
      cache.set('key2', 'value2');
      cache.clear();
      expect(cache.size).toBe(0);
    });

    it('should track size', () => {
      expect(cache.size).toBe(0);
      cache.set('key1', 'value1');
      expect(cache.size).toBe(1);
      cache.set('key2', 'value2');
      expect(cache.size).toBe(2);
    });
  });

  describe('TTL expiration', () => {
    it('should expire entries after TTL', async () => {
      const shortCache = new ResponseCache<string>(50); // 50ms TTL
      shortCache.set('key1', 'value1');
      
      expect(shortCache.get('key1')).toBe('value1');
      
      await delay(100);
      
      expect(shortCache.get('key1')).toBeUndefined();
    });

    it('should allow custom TTL per entry', async () => {
      cache.set('short', 'value', 50);
      cache.set('long', 'value', 200);
      
      await delay(100);
      
      expect(cache.get('short')).toBeUndefined();
      expect(cache.get('long')).toBe('value');
    });

    it('should prune expired entries', async () => {
      const shortCache = new ResponseCache<string>(50);
      shortCache.set('key1', 'value1');
      shortCache.set('key2', 'value2');
      
      await delay(100);
      
      const pruned = shortCache.prune();
      expect(pruned).toBe(2);
      expect(shortCache.size).toBe(0);
    });
  });

  describe('generateKey', () => {
    it('should generate consistent keys for same input', () => {
      const key1 = ResponseCache.generateKey('hello world', 'gpt-5.2');
      const key2 = ResponseCache.generateKey('hello world', 'gpt-5.2');
      expect(key1).toBe(key2);
    });

    it('should generate different keys for different prompts', () => {
      const key1 = ResponseCache.generateKey('hello', 'gpt-5.2');
      const key2 = ResponseCache.generateKey('world', 'gpt-5.2');
      expect(key1).not.toBe(key2);
    });

    it('should generate different keys for different models', () => {
      const key1 = ResponseCache.generateKey('hello', 'gpt-5.2');
      const key2 = ResponseCache.generateKey('hello', 'claude-opus-4-20250514');
      expect(key1).not.toBe(key2);
    });

    it('should normalize whitespace and case', () => {
      const key1 = ResponseCache.generateKey('Hello World', 'gpt-5.2');
      const key2 = ResponseCache.generateKey('  hello world  ', 'gpt-5.2');
      expect(key1).toBe(key2);
    });
  });
});

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
