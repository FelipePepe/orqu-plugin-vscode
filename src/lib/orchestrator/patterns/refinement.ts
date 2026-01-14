/**
 * Self-Refinement Loop Pattern
 * Executor → Reviewer → Feedback → Executor (retry)
 */

import type { ModelId, RoleId, OrchestrationStep } from '../types';
import type { LLMProvider, LLMMessage } from '../../providers/base';

export interface RefinementConfig {
  task: string;
  models: Record<'executor' | 'reviewer', ModelId>;
  maxIterations?: number;
  qualityThreshold?: number;
  onProgress?: (step: string, content: string) => void;
}

export interface RefinementIteration {
  attempt: number;
  response: string;
  review: string;
  score: number;
  approved: boolean;
}

export interface RefinementResult {
  iterations: RefinementIteration[];
  finalResponse: string;
  totalIterations: number;
  steps: OrchestrationStep[];
  totalTokens: number;
}

const EXECUTOR_SYSTEM = `Eres un ejecutor experto. Genera una solución completa y de alta calidad para la tarea proporcionada.
Sé preciso, sigue mejores prácticas y documenta tu trabajo cuando sea apropiado.`;

const EXECUTOR_REFINE_SYSTEM = `Eres un ejecutor experto. Recibiste feedback sobre tu intento anterior.
Genera una versión mejorada que aborde las críticas y mejore la calidad.
Mantén lo que funcionaba bien y mejora lo que fue criticado.`;

const REVIEWER_SYSTEM = `Eres un revisor experto y estricto. Evalúa la calidad de la respuesta proporcionada.
Responde en formato JSON:
{
  "score": <número entre 1 y 10>,
  "approved": <true si score >= 7>,
  "feedback": "Feedback detallado con mejoras específicas",
  "strengths": ["punto fuerte 1", "punto fuerte 2"],
  "weaknesses": ["debilidad 1", "debilidad 2"]
}

Criterios de evaluación:
- Corrección técnica (40%)
- Completitud (25%)
- Claridad y legibilidad (20%)
- Mejores prácticas (15%)`;

export async function executeRefinement(
  config: RefinementConfig,
  getProvider: (model: ModelId) => LLMProvider
): Promise<RefinementResult> {
  const steps: OrchestrationStep[] = [];
  const iterations: RefinementIteration[] = [];
  let totalTokens = 0;

  const maxIterations = config.maxIterations ?? 3;
  const qualityThreshold = config.qualityThreshold ?? 7;

  let currentResponse = '';
  let previousFeedback = '';

  for (let attempt = 1; attempt <= maxIterations; attempt++) {
    // Generate or refine response
    const isFirstAttempt = attempt === 1;
    config.onProgress?.(
      'executor',
      isFirstAttempt
        ? '⚡ Generando respuesta inicial...'
        : `🔄 Refinando (intento ${attempt}/${maxIterations})...`
    );

    const executorProvider = getProvider(config.models.executor);
    const executorMessages: LLMMessage[] = isFirstAttempt
      ? [
          { role: 'system', content: EXECUTOR_SYSTEM },
          { role: 'user', content: `Tarea:\n${config.task}` },
        ]
      : [
          { role: 'system', content: EXECUTOR_REFINE_SYSTEM },
          {
            role: 'user',
            content: `Tarea original:\n${config.task}\n\nTu respuesta anterior:\n${currentResponse}\n\nFeedback recibido:\n${previousFeedback}\n\nGenera una versión mejorada.`,
          },
        ];

    const executorResponse = await executorProvider.complete({
      model: config.models.executor,
      messages: executorMessages,
    });

    steps.push({
      role: 'executor' as RoleId,
      model: config.models.executor,
      prompt: isFirstAttempt ? config.task : `Refine: ${previousFeedback}`,
      response: executorResponse,
    });
    totalTokens += executorResponse.tokensUsed ?? 0;
    currentResponse = executorResponse.content;
    config.onProgress?.('executor', currentResponse);

    // Review the response
    config.onProgress?.('reviewer', '🔍 Evaluando calidad...');

    const reviewerProvider = getProvider(config.models.reviewer);
    const reviewerMessages: LLMMessage[] = [
      { role: 'system', content: REVIEWER_SYSTEM },
      {
        role: 'user',
        content: `Tarea original:\n${config.task}\n\nRespuesta a evaluar:\n${currentResponse}`,
      },
    ];

    const reviewerResponse = await reviewerProvider.complete({
      model: config.models.reviewer,
      messages: reviewerMessages,
    });

    steps.push({
      role: 'reviewer' as RoleId,
      model: config.models.reviewer,
      prompt: currentResponse,
      response: reviewerResponse,
    });
    totalTokens += reviewerResponse.tokensUsed ?? 0;

    // Parse review
    let score = 5;
    let approved = false;
    let feedback = reviewerResponse.content;

    try {
      const parsed = JSON.parse(reviewerResponse.content) as {
        score?: number;
        approved?: boolean;
        feedback?: string;
      };
      if (typeof parsed.score === 'number') {
        score = Math.min(10, Math.max(1, parsed.score));
      }
      if (typeof parsed.approved === 'boolean') {
        approved = parsed.approved;
      } else {
        approved = score >= qualityThreshold;
      }
      if (typeof parsed.feedback === 'string') {
        feedback = parsed.feedback;
      }
    } catch {
      // If parsing fails, use heuristics
      approved = reviewerResponse.content.toLowerCase().includes('aprobado');
      score = approved ? 8 : 5;
    }

    previousFeedback = feedback;

    const iteration: RefinementIteration = {
      attempt,
      response: currentResponse,
      review: reviewerResponse.content,
      score,
      approved,
    };
    iterations.push(iteration);

    config.onProgress?.(
      'reviewer',
      `Puntuación: ${score}/10 ${approved ? '✅ Aprobado' : '⚠️ Requiere mejoras'}\n${feedback}`
    );

    // Check if we should stop
    if (approved) {
      config.onProgress?.(
        'executor',
        `✨ Respuesta aprobada en el intento ${attempt}`
      );
      break;
    }

    if (attempt === maxIterations) {
      config.onProgress?.(
        'executor',
        `⚠️ Máximo de iteraciones alcanzado (${maxIterations})`
      );
    }
  }

  return {
    iterations,
    finalResponse: currentResponse,
    totalIterations: iterations.length,
    steps,
    totalTokens,
  };
}
