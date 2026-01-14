/**
 * Base LLM Provider Interface
 * Defines the contract for all LLM provider implementations
 */

import type { ModelId, LLMResponse } from '../orchestrator/types';

export interface LLMMessage {
  readonly role: 'system' | 'user' | 'assistant';
  readonly content: string;
}

export interface LLMRequestOptions {
  readonly model: ModelId;
  readonly messages: readonly LLMMessage[];
  readonly maxTokens?: number;
  readonly temperature?: number;
  readonly onStream?: (chunk: string) => void;
}

export interface LLMProvider {
  readonly providerId: string;
  readonly supportedModels: readonly ModelId[];

  /**
   * Check if the provider is configured with valid credentials
   */
  isConfigured(): Promise<boolean>;

  /**
   * Send a completion request to the LLM
   */
  complete(options: LLMRequestOptions): Promise<LLMResponse>;

  /**
   * Send a streaming completion request to the LLM
   */
  completeStream(options: LLMRequestOptions): Promise<LLMResponse>;
}

export class LLMProviderError extends Error {
  constructor(
    message: string,
    public readonly provider: string,
    public readonly code?: string
  ) {
    super(message);
    this.name = 'LLMProviderError';
  }
}

export class LLMRateLimitError extends LLMProviderError {
  constructor(
    provider: string,
    public readonly retryAfterMs?: number
  ) {
    super('Rate limit exceeded', provider, 'RATE_LIMIT');
    this.name = 'LLMRateLimitError';
  }
}

export class LLMAuthenticationError extends LLMProviderError {
  constructor(provider: string) {
    super('Authentication failed - check your API key', provider, 'AUTH_ERROR');
    this.name = 'LLMAuthenticationError';
  }
}
