import { describe, it, expect } from 'vitest';
import { RateLimiter } from '../src/lib/orchestrator/rate-limiter';

describe('RateLimiter', () => {
  it('should allow up to maxConcurrent tasks immediately', async () => {
    const limiter = new RateLimiter(2);
    const results: number[] = [];

    const task1 = limiter.run(async () => {
      results.push(1);
      await delay(50);
      return 1;
    });

    const task2 = limiter.run(async () => {
      results.push(2);
      await delay(50);
      return 2;
    });

    // Both should start immediately
    await delay(10);
    expect(results).toContain(1);
    expect(results).toContain(2);

    await Promise.all([task1, task2]);
  });

  it('should queue tasks beyond maxConcurrent', async () => {
    const limiter = new RateLimiter(1);
    const order: number[] = [];

    const task1 = limiter.run(async () => {
      order.push(1);
      await delay(50);
      return 1;
    });

    const task2 = limiter.run(async () => {
      order.push(2);
      return 2;
    });

    // Task 2 should wait for task 1
    await delay(10);
    expect(order).toEqual([1]);

    await Promise.all([task1, task2]);
    expect(order).toEqual([1, 2]);
  });

  it('should track pending and active counts', async () => {
    const limiter = new RateLimiter(1);

    expect(limiter.activeCount).toBe(0);
    expect(limiter.pendingCount).toBe(0);

    const task1 = limiter.run(async () => {
      await delay(100);
    });

    await delay(10);
    expect(limiter.activeCount).toBe(1);

    const task2 = limiter.run(async () => {
      await delay(50);
    });

    await delay(10);
    expect(limiter.pendingCount).toBe(1);

    await Promise.all([task1, task2]);
  });

  it('should release slot even if task throws', async () => {
    const limiter = new RateLimiter(1);

    try {
      await limiter.run(async () => {
        throw new Error('Test error');
      });
    } catch {
      // Expected
    }

    // Should be able to run another task
    const result = await limiter.run(async () => 'success');
    expect(result).toBe('success');
  });
});

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
