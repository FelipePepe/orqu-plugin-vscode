/**
 * SecretStorage Manager for API Keys
 * Securely stores OpenAI and Anthropic API keys using VS Code SecretStorage
 */

import type * as vscode from 'vscode';

const OPENAI_KEY = 'orqu.openaiApiKey';
const ANTHROPIC_KEY = 'orqu.anthropicApiKey';

export class SecretManager {
  constructor(private readonly secrets: vscode.SecretStorage) {}

  async getOpenAIKey(): Promise<string | undefined> {
    return this.secrets.get(OPENAI_KEY);
  }

  async setOpenAIKey(key: string): Promise<void> {
    await this.secrets.store(OPENAI_KEY, key);
  }

  async deleteOpenAIKey(): Promise<void> {
    await this.secrets.delete(OPENAI_KEY);
  }

  async getAnthropicKey(): Promise<string | undefined> {
    return this.secrets.get(ANTHROPIC_KEY);
  }

  async setAnthropicKey(key: string): Promise<void> {
    await this.secrets.store(ANTHROPIC_KEY, key);
  }

  async deleteAnthropicKey(): Promise<void> {
    await this.secrets.delete(ANTHROPIC_KEY);
  }

  async deleteAll(): Promise<void> {
    await this.secrets.delete(OPENAI_KEY);
    await this.secrets.delete(ANTHROPIC_KEY);
  }

  async hasOpenAIKey(): Promise<boolean> {
    const key = await this.getOpenAIKey();
    return key !== undefined && key.length > 0;
  }

  async hasAnthropicKey(): Promise<boolean> {
    const key = await this.getAnthropicKey();
    return key !== undefined && key.length > 0;
  }

  async getConfiguredProviders(): Promise<string[]> {
    const providers: string[] = [];
    if (await this.hasOpenAIKey()) {
      providers.push('openai');
    }
    if (await this.hasAnthropicKey()) {
      providers.push('anthropic');
    }
    return providers;
  }
}
