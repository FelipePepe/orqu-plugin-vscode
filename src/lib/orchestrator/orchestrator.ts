/**
 * Main Orchestrator
 * Coordinates multi-LLM workflows with rate limiting, caching, and fallback
 */

import { 
  AVAILABLE_MODELS, 
  PATTERNS, 
  ROLE_AFFINITIES,
  type ModelId, 
  type RoleId,
} from './types';
import { RateLimiter } from './rate-limiter';
import { ResponseCache } from './cache';
import type { LLMProvider } from '../providers/base';
import { OpenAIProvider } from '../providers/openai';
import { AnthropicProvider } from '../providers/anthropic';
import type { SecretManager } from '../providers/secrets';
import {
  executeChain,
  executeDebate,
  executeMoE,
  executeRefinement,
  type ChainResult,
  type DebateResult,
  type MoEResult,
  type RefinementResult,
} from './patterns';

export type OrchestrationProgress = (step: string, content: string) => void;

export interface OrchestratorConfig {
  maxConcurrent?: number;
  cacheTtlMs?: number;
  enableCache?: boolean;
}

export class Orchestrator {
  private readonly rateLimiter: RateLimiter;
  private readonly cache: ResponseCache;
  private readonly enableCache: boolean;

  private readonly openaiProvider: OpenAIProvider;
  private readonly anthropicProvider: AnthropicProvider;

  constructor(
    secretManager: SecretManager,
    config: OrchestratorConfig = {}
  ) {
    this.rateLimiter = new RateLimiter(config.maxConcurrent ?? 3);
    this.cache = new ResponseCache(config.cacheTtlMs ?? 5 * 60 * 1000);
    this.enableCache = config.enableCache ?? true;

    this.openaiProvider = new OpenAIProvider(secretManager);
    this.anthropicProvider = new AnthropicProvider(secretManager);
  }

  /**
   * Get the appropriate provider for a model
   */
  getProviderForModel(modelId: ModelId): LLMProvider {
    const model = AVAILABLE_MODELS.find((m) => m.id === modelId);
    if (!model) {
      throw new Error(`Unknown model: ${modelId}`);
    }

    switch (model.provider) {
      case 'openai':
        return this.openaiProvider;
      case 'anthropic':
        return this.anthropicProvider;
      default:
        throw new Error(`Unknown provider for model: ${modelId}`);
    }
  }

  /**
   * Check if a provider is configured
   */
  async isProviderConfigured(provider: 'openai' | 'anthropic'): Promise<boolean> {
    switch (provider) {
      case 'openai':
        return this.openaiProvider.isConfigured();
      case 'anthropic':
        return this.anthropicProvider.isConfigured();
    }
  }

  /**
   * Check if all required models for a pattern are available
   */
  async validateModelsForPattern(
    models: Record<RoleId, ModelId>
  ): Promise<{ valid: boolean; missingProviders: string[] }> {
    const missingProviders = new Set<string>();

    for (const modelId of Object.values(models)) {
      const model = AVAILABLE_MODELS.find((m) => m.id === modelId);
      if (model) {
        const isConfigured = await this.isProviderConfigured(model.provider);
        if (!isConfigured) {
          missingProviders.add(model.provider);
        }
      }
    }

    return {
      valid: missingProviders.size === 0,
      missingProviders: Array.from(missingProviders),
    };
  }

  /**
   * Execute Chain of Thought pattern
   */
  async executeChain(
    task: string,
    models: Record<'planner' | 'executor' | 'reviewer', ModelId>,
    onProgress?: OrchestrationProgress
  ): Promise<ChainResult> {
    return this.rateLimiter.run(() =>
      executeChain(
        { task, models, onProgress },
        (model) => this.getProviderForModel(model)
      )
    );
  }

  /**
   * Execute Debate/Adversarial pattern
   */
  async executeDebate(
    task: string,
    models: Record<'executor' | 'critic' | 'synthesizer', ModelId>,
    rounds: number = 1,
    onProgress?: OrchestrationProgress
  ): Promise<DebateResult> {
    return this.rateLimiter.run(() =>
      executeDebate(
        { task, models, rounds, onProgress },
        (model) => this.getProviderForModel(model)
      )
    );
  }

  /**
   * Execute Mixture of Experts pattern
   */
  async executeMoE(
    task: string,
    models: Record<'router' | 'executor' | 'synthesizer', ModelId>,
    onProgress?: OrchestrationProgress
  ): Promise<MoEResult> {
    return this.rateLimiter.run(() =>
      executeMoE(
        { task, models, onProgress },
        (model) => this.getProviderForModel(model)
      )
    );
  }

  /**
   * Execute Self-Refinement pattern
   */
  async executeRefinement(
    task: string,
    models: Record<'executor' | 'reviewer', ModelId>,
    maxIterations: number = 3,
    onProgress?: OrchestrationProgress
  ): Promise<RefinementResult> {
    return this.rateLimiter.run(() =>
      executeRefinement(
        { task, models, maxIterations, onProgress },
        (model) => this.getProviderForModel(model)
      )
    );
  }

  /**
   * Get cache stats
   */
  getCacheStats(): { size: number; enabled: boolean } {
    return {
      size: this.cache.size,
      enabled: this.enableCache,
    };
  }

  /**
   * Clear the response cache
   */
  clearCache(): void {
    this.cache.clear();
  }

  /**
   * Reset provider clients (useful after API key changes)
   */
  resetProviders(): void {
    this.openaiProvider.resetClient();
    this.anthropicProvider.resetClient();
  }
}

/**
 * Format models information for display
 */
export function formatModelsInfo(): string {
  const lines: string[] = [
    '## 📊 Modelos disponibles',
    '',
    '| Modelo | Provider | Coste | Fortalezas |',
    '|--------|----------|-------|------------|',
  ];

  for (const model of AVAILABLE_MODELS) {
    let cost = '💰';
    if (model.costTier === 'medium') {
      cost = '💰💰';
    } else if (model.costTier === 'high') {
      cost = '💰💰💰';
    }
    lines.push(
      `| ${model.displayName} | ${model.provider} | ${cost} | ${model.strengths.join(', ')} |`
    );
  }

  lines.push('', '## 🎯 Recomendaciones por rol', '');

  for (const affinity of ROLE_AFFINITIES) {
    const ratings = Object.entries(affinity.ratings)
      .map(([modelId, rating]) => {
        const model = AVAILABLE_MODELS.find((m) => m.id === modelId);
        const stars = '⭐'.repeat(rating);
        const rec = modelId === affinity.recommended ? ' ✓' : '';
        return `${model?.displayName ?? modelId}: ${stars}${rec}`;
      })
      .join(' | ');

    lines.push(
      `**${affinity.displayName}** (${affinity.description})`,
      `  ${ratings}`,
      ''
    );
  }

  lines.push('## 🔄 Patrones disponibles', '');

  for (const pattern of PATTERNS) {
    lines.push(`- **/${pattern.id}**: ${pattern.displayName} - ${pattern.description}`);
  }

  return lines.join('\n');
}

export { getPatternConfig } from './types';
