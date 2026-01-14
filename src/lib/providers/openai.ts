/**
 * OpenAI Provider Implementation
 * Integrates with OpenAI GPT-5.2 API
 */

import OpenAI from 'openai';
import type { LLMResponse, ModelId } from '../orchestrator/types';
import type { LLMProvider, LLMRequestOptions } from './base';
import { LLMProviderError, LLMAuthenticationError, LLMRateLimitError } from './base';
import type { SecretManager } from './secrets';

const SUPPORTED_MODELS: readonly ModelId[] = ['gpt-5.2'] as const;

export class OpenAIProvider implements LLMProvider {
  readonly providerId = 'openai';
  readonly supportedModels = SUPPORTED_MODELS;

  private client: OpenAI | undefined;

  constructor(private readonly secretManager: SecretManager) {}

  async isConfigured(): Promise<boolean> {
    return this.secretManager.hasOpenAIKey();
  }

  private async getClient(): Promise<OpenAI> {
    if (this.client) {
      return this.client;
    }

    const apiKey = await this.secretManager.getOpenAIKey();
    if (!apiKey) {
      throw new LLMAuthenticationError(this.providerId);
    }

    this.client = new OpenAI({ apiKey });
    return this.client;
  }

  async complete(options: LLMRequestOptions): Promise<LLMResponse> {
    const client = await this.getClient();

    try {
      const response = await client.chat.completions.create({
        model: options.model,
        messages: options.messages.map((m) => ({
          role: m.role,
          content: m.content,
        })),
        max_tokens: options.maxTokens ?? 4096,
        temperature: options.temperature ?? 0.7,
      });

      const content = response.choices[0]?.message?.content ?? '';
      const tokensUsed = response.usage?.total_tokens;

      return {
        content,
        model: options.model,
        tokensUsed,
      };
    } catch (error) {
      throw this.handleError(error);
    }
  }

  async completeStream(options: LLMRequestOptions): Promise<LLMResponse> {
    const client = await this.getClient();

    try {
      const stream = await client.chat.completions.create({
        model: options.model,
        messages: options.messages.map((m) => ({
          role: m.role,
          content: m.content,
        })),
        max_tokens: options.maxTokens ?? 4096,
        temperature: options.temperature ?? 0.7,
        stream: true,
      });

      let content = '';

      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta?.content ?? '';
        content += delta;
        if (options.onStream && delta) {
          options.onStream(delta);
        }
      }

      return {
        content,
        model: options.model,
      };
    } catch (error) {
      throw this.handleError(error);
    }
  }

  private handleError(error: unknown): LLMProviderError {
    if (error instanceof OpenAI.APIError) {
      if (error.status === 401) {
        return new LLMAuthenticationError(this.providerId);
      }
      if (error.status === 429) {
        const retryAfter = error.headers?.['retry-after'];
        const retryAfterMs = retryAfter ? parseInt(retryAfter, 10) * 1000 : undefined;
        return new LLMRateLimitError(this.providerId, retryAfterMs);
      }
      return new LLMProviderError(
        error.message,
        this.providerId,
        String(error.status)
      );
    }

    if (error instanceof Error) {
      return new LLMProviderError(error.message, this.providerId);
    }

    return new LLMProviderError('Unknown error occurred', this.providerId);
  }

  /**
   * Reset the client (useful after API key change)
   */
  resetClient(): void {
    this.client = undefined;
  }
}
