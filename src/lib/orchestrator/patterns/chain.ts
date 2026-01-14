/**
 * Chain of Thought Pattern
 * Planner → Executor → Reviewer
 */

import type { ModelId, RoleId, OrchestrationStep } from '../types';
import type { LLMProvider, LLMMessage } from '../../providers/base';

export interface ChainConfig {
  task: string;
  models: Record<'planner' | 'executor' | 'reviewer', ModelId>;
  onProgress?: (step: string, content: string) => void;
}

export interface ChainResult {
  plan: string;
  execution: string;
  review: string;
  finalResponse: string;
  steps: OrchestrationStep[];
  totalTokens: number;
}

const PLANNER_SYSTEM = `Eres un planificador experto. Tu tarea es analizar solicitudes complejas y descomponerlas en pasos claros y accionables.
Responde SOLO con el plan estructurado, sin explicaciones adicionales.
Formato:
1. [Paso 1]
2. [Paso 2]
...`;

const EXECUTOR_SYSTEM = `Eres un ejecutor experto. Recibirás un plan y debes implementarlo paso a paso.
Genera código de alta calidad, documentado y siguiendo mejores prácticas.
Si el plan requiere múltiples archivos, indícalo claramente.`;

const REVIEWER_SYSTEM = `Eres un revisor experto en código y contenido técnico.
Analiza la implementación proporcionada y:
1. Identifica errores o problemas potenciales
2. Sugiere mejoras concretas
3. Valida que cumple con los requisitos originales
Si todo está correcto, indica "APROBADO" y resume los puntos fuertes.`;

export async function executeChain(
  config: ChainConfig,
  getProvider: (model: ModelId) => LLMProvider
): Promise<ChainResult> {
  const steps: OrchestrationStep[] = [];
  let totalTokens = 0;

  // Step 1: Planning
  config.onProgress?.('planner', '🎯 Planificando...');

  const plannerProvider = getProvider(config.models.planner);
  const planMessages: LLMMessage[] = [
    { role: 'system', content: PLANNER_SYSTEM },
    { role: 'user', content: `Tarea a planificar:\n${config.task}` },
  ];

  const planResponse = await plannerProvider.complete({
    model: config.models.planner,
    messages: planMessages,
  });

  steps.push({
    role: 'planner' as RoleId,
    model: config.models.planner,
    prompt: config.task,
    response: planResponse,
  });
  totalTokens += planResponse.tokensUsed ?? 0;
  config.onProgress?.('planner', planResponse.content);

  // Step 2: Execution
  config.onProgress?.('executor', '⚡ Ejecutando...');

  const executorProvider = getProvider(config.models.executor);
  const executorMessages: LLMMessage[] = [
    { role: 'system', content: EXECUTOR_SYSTEM },
    {
      role: 'user',
      content: `Plan a ejecutar:\n${planResponse.content}\n\nTarea original:\n${config.task}`,
    },
  ];

  const executionResponse = await executorProvider.complete({
    model: config.models.executor,
    messages: executorMessages,
  });

  steps.push({
    role: 'executor' as RoleId,
    model: config.models.executor,
    prompt: planResponse.content,
    response: executionResponse,
  });
  totalTokens += executionResponse.tokensUsed ?? 0;
  config.onProgress?.('executor', executionResponse.content);

  // Step 3: Review
  config.onProgress?.('reviewer', '🔍 Revisando...');

  const reviewerProvider = getProvider(config.models.reviewer);
  const reviewerMessages: LLMMessage[] = [
    { role: 'system', content: REVIEWER_SYSTEM },
    {
      role: 'user',
      content: `Tarea original:\n${config.task}\n\nPlan seguido:\n${planResponse.content}\n\nImplementación a revisar:\n${executionResponse.content}`,
    },
  ];

  const reviewResponse = await reviewerProvider.complete({
    model: config.models.reviewer,
    messages: reviewerMessages,
  });

  steps.push({
    role: 'reviewer' as RoleId,
    model: config.models.reviewer,
    prompt: executionResponse.content,
    response: reviewResponse,
  });
  totalTokens += reviewResponse.tokensUsed ?? 0;
  config.onProgress?.('reviewer', reviewResponse.content);

  return {
    plan: planResponse.content,
    execution: executionResponse.content,
    review: reviewResponse.content,
    finalResponse: executionResponse.content,
    steps,
    totalTokens,
  };
}
