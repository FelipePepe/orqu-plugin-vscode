export type OrquCommand = 'default' | 'help' | 'version';

export interface ParsedArgs {
  command: OrquCommand;
  raw: string;
  tokens: string[];
}

const HELP_TOKENS = new Set(['/help', 'help', '-h', '--help']);
const VERSION_TOKENS = new Set(['/version', 'version', '-v', '--version']);

export function parseArgs(input: string): ParsedArgs {
  const raw = input;
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    return { command: 'default', raw, tokens: [] };
  }

  const tokens = trimmed.split(/\s+/g).filter((token) => token.length > 0);
  const first = tokens[0]?.toLowerCase() ?? '';

  if (HELP_TOKENS.has(first)) {
    return { command: 'help', raw, tokens };
  }

  if (VERSION_TOKENS.has(first)) {
    return { command: 'version', raw, tokens };
  }

  return { command: 'default', raw, tokens };
}

export function formatHelp(): string {
  return [
    '**ORQU Chat Participant**',
    '',
    'Multi-LLM orchestration for enhanced AI responses.',
    '',
    '**Commands:**',
    '- `/help` — Show this message',
    '- `/version` — Show the extension version',
    '- `/config` — Configure API keys (OpenAI, Anthropic)',
    '- `/models` — View available models and role recommendations',
    '- `/chain` — Chain of Thought: Plan → Execute → Review',
    '- `/debate` — Debate: Propose ↔ Critique → Synthesize',
    '- `/moe` — Mixture of Experts: Route → Experts → Aggregate',
    '- `/refine` — Self-Refinement: Generate → Review → Iterate',
    '',
    '**Example:**',
    '```',
    '@orqu /chain',
    '```',
    'Then follow the wizard to describe your task and select models.',
  ].join('\n');
}

export function formatVersion(version: string): string {
  const safeVersion = version.replaceAll(/[^0-9A-Za-z.+-]/g, '');
  const display = safeVersion.length > 0 ? safeVersion : '0.0.0';
  return `ORQU version ${display}`;
}
