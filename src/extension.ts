import * as vscode from 'vscode';
import { formatHelp, formatVersion, parseArgs } from './lib/args';
import { SecretManager } from './lib/providers/secrets';
import {
  Orchestrator,
  formatModelsInfo,
  getPatternConfig,
  runConfigWizard,
  runPatternWizard,
  formatPatternHeader,
  type ModelId,
} from './lib/orchestrator';

const MAX_ECHO_CHARS = 400;

function sanitizeInput(input: string): string {
  let output = '';
  for (const char of input) {
    const code = char.codePointAt(0) ?? 0;
    output += code < 32 || code === 127 ? ' ' : char;
  }
  return output.trim();
}

function truncate(input: string, maxChars: number): string {
  if (input.length <= maxChars) {
    return input;
  }
  return `${input.slice(0, maxChars)}…`;
}

function formatDefaultResponse(message: string): string {
  const cleaned = sanitizeInput(message);
  const snippet = cleaned.length > 0 ? truncate(cleaned, MAX_ECHO_CHARS) : 'No message provided.';
  return [
    '**ORQU is ready.**',
    '',
    'Your request:',
    `> ${snippet}`,
    '',
    'Try `@orqu --help` for usage details.'
  ].join('\n');
}

export function activate(context: vscode.ExtensionContext): void {
  const versionValue = context.extension.packageJSON.version;
  const version = typeof versionValue === 'string' ? versionValue : '0.0.0';

  // Initialize secret manager and orchestrator
  const secretManager = new SecretManager(context.secrets);
  const orchestrator = new Orchestrator(secretManager);

  const participant = vscode.chat.createChatParticipant('orqu', async (request, _context, response, token) => {
    if (token.isCancellationRequested) {
      return;
    }

    // Handle slash commands (including /help and /version)
    if (request.command) {
      await handleSlashCommand(
        request.command,
        version,
        secretManager,
        orchestrator,
        response,
        token
      );
      return;
    }

    // Handle text-based commands (legacy support for help/--help/-h, etc.)
    const parsed = parseArgs(request.prompt ?? '');

    switch (parsed.command) {
      case 'help':
        response.markdown(formatHelp());
        break;
      case 'version':
        response.markdown(formatVersion(version));
        break;
      case 'default':
        response.markdown(formatDefaultResponse(parsed.raw));
        break;
      default:
        response.markdown(formatHelp());
    }
  });

  context.subscriptions.push(participant);
}

async function handleSlashCommand(
  command: string,
  version: string,
  secretManager: SecretManager,
  orchestrator: Orchestrator,
  response: vscode.ChatResponseStream,
  token: vscode.CancellationToken
): Promise<void> {
  switch (command) {
    case 'help':
      response.markdown(formatHelp());
      break;

    case 'version':
      response.markdown(formatVersion(version));
      break;

    case 'config':
      await runConfigWizard(secretManager);
      orchestrator.resetProviders();
      response.markdown('✅ Configuración actualizada. Usa `/models` para ver los modelos disponibles.');
      break;

    case 'models':
      response.markdown(formatModelsInfo());
      break;

    case 'chain':
      await executePattern('chain', orchestrator, response, token);
      break;

    case 'debate':
      await executePattern('debate', orchestrator, response, token);
      break;

    case 'moe':
      await executePattern('moe', orchestrator, response, token);
      break;

    case 'refine':
      await executePattern('refine', orchestrator, response, token);
      break;

    default:
      response.markdown(`Comando desconocido: \`/${command}\`. Usa \`/help\` para ver los comandos disponibles.`);
  }
}

async function executePattern(
  patternId: 'chain' | 'debate' | 'moe' | 'refine',
  orchestrator: Orchestrator,
  response: vscode.ChatResponseStream,
  token: vscode.CancellationToken
): Promise<void> {
  const pattern = getPatternConfig(patternId);
  if (!pattern) {
    response.markdown(`❌ Patrón desconocido: ${patternId}`);
    return;
  }

  // Run wizard to get task and model selection
  const wizardResult = await runPatternWizard(patternId, pattern.roles);
  if (!wizardResult) {
    response.markdown('❌ Operación cancelada.');
    return;
  }

  // Validate that required providers are configured
  const validation = await orchestrator.validateModelsForPattern(wizardResult.models);
  if (!validation.valid) {
    response.markdown(
      `❌ Faltan API keys para: ${validation.missingProviders.join(', ')}\n\nUsa \`/config\` para configurarlas.`
    );
    return;
  }

  if (token.isCancellationRequested) {
    return;
  }

  // Show header
  response.markdown(formatPatternHeader(pattern.displayName, wizardResult.task, wizardResult.models));

  // Progress callback for streaming updates
  const onProgress = (step: string, content: string): void => {
    if (!token.isCancellationRequested) {
      response.markdown(`\n### ${step}\n${content}\n`);
    }
  };

  try {
    const models = wizardResult.models;

    switch (patternId) {
      case 'chain': {
        const result = await orchestrator.executeChain(
          wizardResult.task,
          models as Record<'planner' | 'executor' | 'reviewer', ModelId>,
          onProgress
        );
        response.markdown(`\n---\n\n## ✅ Resultado final\n\n${result.finalResponse}\n\n*Tokens utilizados: ${result.totalTokens}*`);
        break;
      }

      case 'debate': {
        const result = await orchestrator.executeDebate(
          wizardResult.task,
          models as Record<'executor' | 'critic' | 'synthesizer', ModelId>,
          1,
          onProgress
        );
        response.markdown(`\n---\n\n## ✅ Resultado final\n\n${result.finalResponse}\n\n*Tokens utilizados: ${result.totalTokens}*`);
        break;
      }

      case 'moe': {
        const result = await orchestrator.executeMoE(
          wizardResult.task,
          models as Record<'router' | 'executor' | 'synthesizer', ModelId>,
          onProgress
        );
        response.markdown(`\n---\n\n## ✅ Resultado final\n\n${result.finalResponse}\n\n*Tokens utilizados: ${result.totalTokens}*`);
        break;
      }

      case 'refine': {
        const result = await orchestrator.executeRefinement(
          wizardResult.task,
          models as Record<'executor' | 'reviewer', ModelId>,
          3,
          onProgress
        );
        response.markdown(`\n---\n\n## ✅ Resultado final (${result.totalIterations} iteraciones)\n\n${result.finalResponse}\n\n*Tokens utilizados: ${result.totalTokens}*`);
        break;
      }
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    response.markdown(`\n❌ **Error durante la ejecución:**\n\n${errorMessage}`);
  }
}

export function deactivate(): void {
  return;
}
