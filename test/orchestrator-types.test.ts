import { describe, it, expect } from 'vitest';
import {
  AVAILABLE_MODELS,
  ROLE_AFFINITIES,
  PATTERNS,
  getModelById,
  getRoleAffinity,
  getPatternConfig,
  getRecommendedModel,
  getRecommendedModelsForPattern,
  formatStarsRating,
  formatCostTier,
} from '../src/lib/orchestrator/types';

describe('Orchestrator Types', () => {
  describe('AVAILABLE_MODELS', () => {
    it('should have 2 models defined', () => {
      expect(AVAILABLE_MODELS).toHaveLength(2);
    });

    it('should have GPT-5.2', () => {
      const gpt = AVAILABLE_MODELS.find((m) => m.id === 'gpt-5.2');
      expect(gpt).toBeDefined();
      expect(gpt?.provider).toBe('openai');
    });

    it('should have Claude Sonnet 4.5', () => {
      const sonnet = AVAILABLE_MODELS.find((m) => m.id === 'claude-sonnet-4-20250514');
      expect(sonnet).toBeDefined();
      expect(sonnet?.provider).toBe('anthropic');
    });
  });

  describe('ROLE_AFFINITIES', () => {
    it('should have 6 roles defined', () => {
      expect(ROLE_AFFINITIES).toHaveLength(6);
    });

    it('should have ratings for all models in each role', () => {
      for (const affinity of ROLE_AFFINITIES) {
        for (const model of AVAILABLE_MODELS) {
          expect(affinity.ratings[model.id]).toBeDefined();
          expect(affinity.ratings[model.id]).toBeGreaterThanOrEqual(1);
          expect(affinity.ratings[model.id]).toBeLessThanOrEqual(5);
        }
      }
    });

    it('should have valid recommended model for each role', () => {
      for (const affinity of ROLE_AFFINITIES) {
        const model = AVAILABLE_MODELS.find((m) => m.id === affinity.recommended);
        expect(model).toBeDefined();
      }
    });
  });

  describe('PATTERNS', () => {
    it('should have 4 patterns defined', () => {
      expect(PATTERNS).toHaveLength(4);
    });

    it('should have chain pattern with correct roles', () => {
      const chain = PATTERNS.find((p) => p.id === 'chain');
      expect(chain).toBeDefined();
      expect(chain?.roles).toContain('planner');
      expect(chain?.roles).toContain('executor');
      expect(chain?.roles).toContain('reviewer');
    });

    it('should have debate pattern with correct roles', () => {
      const debate = PATTERNS.find((p) => p.id === 'debate');
      expect(debate).toBeDefined();
      expect(debate?.roles).toContain('executor');
      expect(debate?.roles).toContain('critic');
      expect(debate?.roles).toContain('synthesizer');
    });
  });

  describe('getModelById', () => {
    it('should return model for valid ID', () => {
      const model = getModelById('gpt-5.2');
      expect(model).toBeDefined();
      expect(model?.displayName).toBe('GPT-5.2');
    });

    it('should return undefined for invalid ID', () => {
      const model = getModelById('invalid-model' as never);
      expect(model).toBeUndefined();
    });
  });

  describe('getRoleAffinity', () => {
    it('should return affinity for valid role', () => {
      const affinity = getRoleAffinity('planner');
      expect(affinity).toBeDefined();
      expect(affinity?.displayName).toBe('Planificador');
    });

    it('should return undefined for invalid role', () => {
      const affinity = getRoleAffinity('invalid-role' as never);
      expect(affinity).toBeUndefined();
    });
  });

  describe('getPatternConfig', () => {
    it('should return config for valid pattern', () => {
      const config = getPatternConfig('chain');
      expect(config).toBeDefined();
      expect(config?.displayName).toBe('Chain of Thought');
    });

    it('should return undefined for invalid pattern', () => {
      const config = getPatternConfig('invalid-pattern' as never);
      expect(config).toBeUndefined();
    });
  });

  describe('getRecommendedModel', () => {
    it('should return Sonnet for planner role', () => {
      const model = getRecommendedModel('planner');
      expect(model).toBe('claude-sonnet-4-20250514');
    });

    it('should return Sonnet for executor role', () => {
      const model = getRecommendedModel('executor');
      expect(model).toBe('claude-sonnet-4-20250514');
    });

    it('should return GPT-5.2 for router role', () => {
      const model = getRecommendedModel('router');
      expect(model).toBe('gpt-5.2');
    });

    it('should return GPT-5.2 for reviewer role', () => {
      const model = getRecommendedModel('reviewer');
      expect(model).toBe('gpt-5.2');
    });
  });

  describe('getRecommendedModelsForPattern', () => {
    it('should return models for all roles in chain pattern', () => {
      const models = getRecommendedModelsForPattern('chain');
      expect(models.planner).toBeDefined();
      expect(models.executor).toBeDefined();
      expect(models.reviewer).toBeDefined();
    });

    it('should return recommended models', () => {
      const models = getRecommendedModelsForPattern('chain');
      expect(models.planner).toBe('claude-sonnet-4-20250514');
      expect(models.executor).toBe('claude-sonnet-4-20250514');
      expect(models.reviewer).toBe('gpt-5.2');
    });
  });

  describe('formatStarsRating', () => {
    it('should return correct number of stars', () => {
      expect(formatStarsRating(1)).toBe('⭐');
      expect(formatStarsRating(3)).toBe('⭐⭐⭐');
      expect(formatStarsRating(5)).toBe('⭐⭐⭐⭐⭐');
    });

    it('should clamp to 0-5 range', () => {
      expect(formatStarsRating(0)).toBe('');
      expect(formatStarsRating(-1)).toBe('');
      expect(formatStarsRating(10)).toBe('⭐⭐⭐⭐⭐');
    });
  });

  describe('formatCostTier', () => {
    it('should return correct emoji for each tier', () => {
      expect(formatCostTier('low')).toBe('💰');
      expect(formatCostTier('medium')).toBe('💰💰');
      expect(formatCostTier('high')).toBe('💰💰💰');
    });
  });
});
