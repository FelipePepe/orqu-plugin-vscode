/**
 * Mixture of Experts (MoE) Pattern
 * Router → [Expert A | Expert B | Expert C] → Synthesizer
 */

import type { ModelId, RoleId, OrchestrationStep } from '../types';
import type { LLMProvider, LLMMessage } from '../../providers/base';

export type ExpertDomain = 'code' | 'architecture' | 'testing' | 'documentation' | 'general';

export interface MoEConfig {
  task: string;
  models: Record<'router' | 'executor' | 'synthesizer', ModelId>;
  availableExperts?: ExpertDomain[];
  onProgress?: (step: string, content: string) => void;
}

export interface MoEResult {
  routing: {
    selectedExperts: ExpertDomain[];
    reasoning: string;
  };
  expertResponses: Array<{
    domain: ExpertDomain;
    response: string;
  }>;
  synthesis: string;
  finalResponse: string;
  steps: OrchestrationStep[];
  totalTokens: number;
}

const ROUTER_SYSTEM = `Eres un router experto que clasifica tareas y determina qué expertos deben manejarlas.
Expertos disponibles:
- code: Implementación de código, algoritmos, funciones
- architecture: Diseño de sistemas, patrones, estructura
- testing: Tests unitarios, integración, QA
- documentation: Documentación, comentarios, README
- general: Tareas generales que no encajan en otras categorías

Responde en formato JSON:
{
  "experts": ["expert1", "expert2"],
  "reasoning": "Explicación breve de por qué estos expertos"
}

Selecciona entre 1 y 3 expertos más relevantes.`;

const EXPERT_SYSTEMS: Record<ExpertDomain, string> = {
  code: `Eres un experto en programación. Genera código limpio, eficiente y bien documentado.
Sigue las mejores prácticas del lenguaje y usa patrones apropiados.`,

  architecture: `Eres un arquitecto de software experto. Diseña soluciones escalables, mantenibles y robustas.
Considera patrones de diseño, separación de responsabilidades y extensibilidad.`,

  testing: `Eres un experto en testing y QA. Genera tests exhaustivos que cubran casos normales y edge cases.
Usa frameworks de testing apropiados y sigue prácticas de TDD.`,

  documentation: `Eres un experto en documentación técnica. Genera documentación clara, completa y bien estructurada.
Incluye ejemplos de uso, parámetros, valores de retorno y casos de error.`,

  general: `Eres un asistente experto. Proporciona respuestas claras, precisas y útiles.
Adapta tu respuesta al contexto y necesidades específicas de la tarea.`,
};

const SYNTHESIZER_SYSTEM = `Eres un sintetizador experto. Recibirás respuestas de múltiples expertos especializados.
Tu trabajo es:
1. Combinar las respuestas en una solución coherente
2. Resolver conflictos o redundancias
3. Asegurar que la respuesta final es completa y consistente
Genera una respuesta unificada de alta calidad.`;

export async function executeMoE(
  config: MoEConfig,
  getProvider: (model: ModelId) => LLMProvider
): Promise<MoEResult> {
  const steps: OrchestrationStep[] = [];
  let totalTokens = 0;
  const availableExperts = config.availableExperts ?? [
    'code',
    'architecture',
    'testing',
    'documentation',
    'general',
  ];

  // Step 1: Routing
  config.onProgress?.('router', '🔀 Clasificando tarea...');

  const routerProvider = getProvider(config.models.router);
  const routerMessages: LLMMessage[] = [
    { role: 'system', content: ROUTER_SYSTEM },
    { role: 'user', content: `Tarea a clasificar:\n${config.task}` },
  ];

  const routerResponse = await routerProvider.complete({
    model: config.models.router,
    messages: routerMessages,
  });

  steps.push({
    role: 'router' as RoleId,
    model: config.models.router,
    prompt: config.task,
    response: routerResponse,
  });
  totalTokens += routerResponse.tokensUsed ?? 0;

  // Parse router response
  let selectedExperts: ExpertDomain[] = ['general'];
  let reasoning = 'Default routing';

  try {
    const parsed = JSON.parse(routerResponse.content) as {
      experts?: string[];
      reasoning?: string;
    };
    if (Array.isArray(parsed.experts)) {
      selectedExperts = parsed.experts.filter((e): e is ExpertDomain =>
        availableExperts.includes(e as ExpertDomain)
      );
      if (selectedExperts.length === 0) {
        selectedExperts = ['general'];
      }
    }
    if (typeof parsed.reasoning === 'string') {
      reasoning = parsed.reasoning;
    }
  } catch {
    // Use defaults if parsing fails
    config.onProgress?.(
      'router',
      '⚠️ No se pudo parsear la respuesta del router, usando experto general'
    );
  }

  config.onProgress?.(
    'router',
    `Expertos seleccionados: ${selectedExperts.join(', ')}\nRazón: ${reasoning}`
  );

  // Step 2: Expert Execution
  const expertResponses: Array<{ domain: ExpertDomain; response: string }> = [];
  const executorProvider = getProvider(config.models.executor);

  for (const expert of selectedExperts) {
    config.onProgress?.('executor', `🧠 Consultando experto: ${expert}...`);

    const expertMessages: LLMMessage[] = [
      { role: 'system', content: EXPERT_SYSTEMS[expert] },
      { role: 'user', content: `Tarea:\n${config.task}` },
    ];

    const expertResponse = await executorProvider.complete({
      model: config.models.executor,
      messages: expertMessages,
    });

    steps.push({
      role: 'executor' as RoleId,
      model: config.models.executor,
      prompt: `[${expert}] ${config.task}`,
      response: expertResponse,
    });
    totalTokens += expertResponse.tokensUsed ?? 0;

    expertResponses.push({
      domain: expert,
      response: expertResponse.content,
    });
    config.onProgress?.('executor', expertResponse.content);
  }

  // Step 3: Synthesis (only if multiple experts)
  let finalResponse: string;

  if (expertResponses.length === 1) {
    finalResponse = expertResponses[0].response;
  } else {
    config.onProgress?.('synthesizer', '🔄 Sintetizando respuestas de expertos...');

    const synthesizerProvider = getProvider(config.models.synthesizer);
    const expertSummary = expertResponses
      .map((e) => `## Experto: ${e.domain}\n${e.response}`)
      .join('\n\n---\n\n');

    const synthesisMessages: LLMMessage[] = [
      { role: 'system', content: SYNTHESIZER_SYSTEM },
      {
        role: 'user',
        content: `Tarea original:\n${config.task}\n\nRespuestas de expertos:\n${expertSummary}`,
      },
    ];

    const synthesisResponse = await synthesizerProvider.complete({
      model: config.models.synthesizer,
      messages: synthesisMessages,
    });

    steps.push({
      role: 'synthesizer' as RoleId,
      model: config.models.synthesizer,
      prompt: expertSummary,
      response: synthesisResponse,
    });
    totalTokens += synthesisResponse.tokensUsed ?? 0;
    finalResponse = synthesisResponse.content;
    config.onProgress?.('synthesizer', synthesisResponse.content);
  }

  return {
    routing: {
      selectedExperts,
      reasoning,
    },
    expertResponses,
    synthesis: finalResponse,
    finalResponse,
    steps,
    totalTokens,
  };
}
