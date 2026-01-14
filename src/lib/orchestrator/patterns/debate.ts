/**
 * Debate/Adversarial Pattern
 * Executor (proposes) ↔ Critic (critiques) → Synthesizer (combines)
 */

import type { ModelId, RoleId, OrchestrationStep } from '../types';
import type { LLMProvider, LLMMessage } from '../../providers/base';

export interface DebateConfig {
  task: string;
  models: Record<'executor' | 'critic' | 'synthesizer', ModelId>;
  rounds?: number;
  onProgress?: (step: string, content: string) => void;
}

export interface DebateResult {
  proposal: string;
  critiques: string[];
  synthesis: string;
  finalResponse: string;
  steps: OrchestrationStep[];
  totalTokens: number;
}

const EXECUTOR_SYSTEM = `Eres un experto que propone soluciones. Genera una propuesta completa y bien fundamentada para la tarea.
Sé específico y proporciona detalles de implementación cuando sea necesario.`;

const CRITIC_SYSTEM = `Eres un crítico experto. Tu trabajo es encontrar debilidades, errores potenciales y áreas de mejora en las propuestas.
Sé constructivo pero exhaustivo. Identifica:
1. Errores lógicos o técnicos
2. Casos edge no considerados
3. Posibles optimizaciones
4. Riesgos de seguridad o mantenibilidad`;

const SYNTHESIZER_SYSTEM = `Eres un sintetizador experto. Recibirás una propuesta original y críticas/mejoras sugeridas.
Tu trabajo es crear una versión mejorada que:
1. Incorpore las críticas válidas
2. Mantenga los puntos fuertes de la propuesta original
3. Resuelva los conflictos de manera equilibrada
Genera la solución final mejorada.`;

export async function executeDebate(
  config: DebateConfig,
  getProvider: (model: ModelId) => LLMProvider
): Promise<DebateResult> {
  const steps: OrchestrationStep[] = [];
  const critiques: string[] = [];
  let totalTokens = 0;
  const rounds = config.rounds ?? 1;

  // Step 1: Initial Proposal
  config.onProgress?.('executor', '💡 Generando propuesta inicial...');

  const executorProvider = getProvider(config.models.executor);
  const proposalMessages: LLMMessage[] = [
    { role: 'system', content: EXECUTOR_SYSTEM },
    { role: 'user', content: `Tarea:\n${config.task}` },
  ];

  const proposalResponse = await executorProvider.complete({
    model: config.models.executor,
    messages: proposalMessages,
  });

  steps.push({
    role: 'executor' as RoleId,
    model: config.models.executor,
    prompt: config.task,
    response: proposalResponse,
  });
  totalTokens += proposalResponse.tokensUsed ?? 0;
  config.onProgress?.('executor', proposalResponse.content);

  const currentProposal = proposalResponse.content;

  // Step 2: Critique rounds
  for (let round = 0; round < rounds; round++) {
    config.onProgress?.('critic', `🔬 Ronda de crítica ${round + 1}/${rounds}...`);

    const criticProvider = getProvider(config.models.critic);
    const critiqueMessages: LLMMessage[] = [
      { role: 'system', content: CRITIC_SYSTEM },
      {
        role: 'user',
        content: `Tarea original:\n${config.task}\n\nPropuesta a criticar:\n${currentProposal}`,
      },
    ];

    const critiqueResponse = await criticProvider.complete({
      model: config.models.critic,
      messages: critiqueMessages,
    });

    steps.push({
      role: 'critic' as RoleId,
      model: config.models.critic,
      prompt: currentProposal,
      response: critiqueResponse,
    });
    totalTokens += critiqueResponse.tokensUsed ?? 0;
    critiques.push(critiqueResponse.content);
    config.onProgress?.('critic', critiqueResponse.content);
  }

  // Step 3: Synthesis
  config.onProgress?.('synthesizer', '🔄 Sintetizando respuesta final...');

  const synthesizerProvider = getProvider(config.models.synthesizer);
  const synthesisMessages: LLMMessage[] = [
    { role: 'system', content: SYNTHESIZER_SYSTEM },
    {
      role: 'user',
      content: `Tarea original:\n${config.task}\n\nPropuesta inicial:\n${proposalResponse.content}\n\nCríticas recibidas:\n${critiques.join('\n\n---\n\n')}`,
    },
  ];

  const synthesisResponse = await synthesizerProvider.complete({
    model: config.models.synthesizer,
    messages: synthesisMessages,
  });

  steps.push({
    role: 'synthesizer' as RoleId,
    model: config.models.synthesizer,
    prompt: critiques.join('\n'),
    response: synthesisResponse,
  });
  totalTokens += synthesisResponse.tokensUsed ?? 0;
  config.onProgress?.('synthesizer', synthesisResponse.content);

  return {
    proposal: proposalResponse.content,
    critiques,
    synthesis: synthesisResponse.content,
    finalResponse: synthesisResponse.content,
    steps,
    totalTokens,
  };
}
