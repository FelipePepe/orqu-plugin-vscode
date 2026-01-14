/**
 * Anthropic Provider Implementation
 * Integrates with Claude Sonnet 4.5 API
 */

import Anthropic from '@anthropic-ai/sdk';
import type { LLMResponse, ModelId } from '../orchestrator/types';
import type { LLMProvider, LLMRequestOptions, LLMMessage } from './base';
import { LLMProviderError, LLMAuthenticationError, LLMRateLimitError } from './base';
import type { SecretManager } from './secrets';

const SUPPORTED_MODELS: readonly ModelId[] = [
  'claude-sonnet-4-20250514',
] as const;

export class AnthropicProvider implements LLMProvider {
  readonly providerId = 'anthropic';
  readonly supportedModels = SUPPORTED_MODELS;

  private client: Anthropic | undefined;

  constructor(private readonly secretManager: SecretManager) {}

  async isConfigured(): Promise<boolean> {
    return this.secretManager.hasAnthropicKey();
  }

  private async getClient(): Promise<Anthropic> {
    if (this.client) {
      return this.client;
    }

    const apiKey = await this.secretManager.getAnthropicKey();
    if (!apiKey) {
      throw new LLMAuthenticationError(this.providerId);
    }

    this.client = new Anthropic({ apiKey });
    return this.client;
  }

  async complete(options: LLMRequestOptions): Promise<LLMResponse> {
    const client = await this.getClient();
    const { systemPrompt, messages } = this.prepareMessages(options.messages);

    try {
      const response = await client.messages.create({
        model: options.model,
        max_tokens: options.maxTokens ?? 4096,
        system: systemPrompt,
        messages,
      });

      const content = response.content
        .filter((block): block is Anthropic.TextBlock => block.type === 'text')
        .map((block) => block.text)
        .join('');

      const tokensUsed =
        (response.usage?.input_tokens ?? 0) + (response.usage?.output_tokens ?? 0);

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
    const { systemPrompt, messages } = this.prepareMessages(options.messages);

    try {
      const stream = client.messages.stream({
        model: options.model,
        max_tokens: options.maxTokens ?? 4096,
        system: systemPrompt,
        messages,
      });

      let content = '';

      for await (const event of stream) {
        if (
          event.type === 'content_block_delta' &&
          event.delta.type === 'text_delta'
        ) {
          const delta = event.delta.text;
          content += delta;
          if (options.onStream && delta) {
            options.onStream(delta);
          }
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

  private prepareMessages(messages: readonly LLMMessage[]): {
    systemPrompt: string;
    messages: Anthropic.MessageParam[];
  } {
    let systemPrompt = '';
    const conversationMessages: Anthropic.MessageParam[] = [];

    for (const msg of messages) {
      if (msg.role === 'system') {
        systemPrompt = msg.content;
      } else {
        conversationMessages.push({
          role: msg.role,
          content: msg.content,
        });
      }
    }

    return { systemPrompt, messages: conversationMessages };
  }

  private handleError(error: unknown): LLMProviderError {
    if (error instanceof Anthropic.APIError) {
      if (error.status === 401) {
        return new LLMAuthenticationError(this.providerId);
      }
      if (error.status === 429) {
        const retryAfter = error.headers?.['retry-after'];
        const retryAfterMs = retryAfter ? Number.parseInt(retryAfter, 10) * 1000 : undefined;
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
