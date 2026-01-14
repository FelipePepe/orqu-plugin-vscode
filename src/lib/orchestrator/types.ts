/**
 * Multi-LLM Orchestration Types
 * Shared types, model configurations, and role affinities
 */

export type ModelId =
  | 'gpt-5.2'
  | 'claude-sonnet-4-20250514';

export type ProviderId = 'openai' | 'anthropic';

export type RoleId =
  | 'planner'
  | 'executor'
  | 'reviewer'
  | 'critic'
  | 'synthesizer'
  | 'router';

export type CostTier = 'low' | 'medium' | 'high';

export interface ModelConfig {
  readonly id: ModelId;
  readonly provider: ProviderId;
  readonly displayName: string;
  readonly strengths: readonly string[];
  readonly costTier: CostTier;
}

export interface RoleAffinity {
  readonly role: RoleId;
  readonly displayName: string;
  readonly description: string;
  readonly ratings: Readonly<Record<ModelId, number>>;
  readonly recommended: ModelId;
}

export interface LLMResponse {
  readonly content: string;
  readonly model: ModelId;
  readonly tokensUsed?: number;
}

export interface OrchestrationStep {
  readonly role: RoleId;
  readonly model: ModelId;
  readonly prompt: string;
  readonly response?: LLMResponse;
}

export interface OrchestrationResult {
  readonly pattern: PatternId;
  readonly steps: readonly OrchestrationStep[];
  readonly finalResponse: string;
  readonly totalTokens: number;
}

export type PatternId = 'chain' | 'debate' | 'moe' | 'refine';

export interface PatternConfig {
  readonly id: PatternId;
  readonly displayName: string;
  readonly description: string;
  readonly roles: readonly RoleId[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

export const AVAILABLE_MODELS: readonly ModelConfig[] = [
  {
    id: 'gpt-5.2',
    provider: 'openai',
    displayName: 'GPT-5.2',
    strengths: ['routing', 'classification', 'speed', 'reasoning'],
    costTier: 'medium',
  },
  {
    id: 'claude-sonnet-4-20250514',
    provider: 'anthropic',
    displayName: 'Claude Sonnet 4.5',
    strengths: ['code', 'execution', 'analysis', 'planning'],
    costTier: 'low',
  },
] as const;

export const ROLE_AFFINITIES: readonly RoleAffinity[] = [
  {
    role: 'planner',
    displayName: 'Planificador',
    description: 'Descompone tareas complejas en pasos',
    ratings: {
      'gpt-5.2': 4,
      'claude-sonnet-4-20250514': 5,
    },
    recommended: 'claude-sonnet-4-20250514',
  },
  {
    role: 'executor',
    displayName: 'Ejecutor',
    description: 'Implementa el plan generando código/contenido',
    ratings: {
      'gpt-5.2': 4,
      'claude-sonnet-4-20250514': 5,
    },
    recommended: 'claude-sonnet-4-20250514',
  },
  {
    role: 'reviewer',
    displayName: 'Revisor',
    description: 'Verifica calidad y sugiere mejoras',
    ratings: {
      'gpt-5.2': 5,
      'claude-sonnet-4-20250514': 4,
    },
    recommended: 'gpt-5.2',
  },
  {
    role: 'critic',
    displayName: 'Crítico',
    description: 'Encuentra fallos y contraargumenta',
    ratings: {
      'gpt-5.2': 5,
      'claude-sonnet-4-20250514': 4,
    },
    recommended: 'gpt-5.2',
  },
  {
    role: 'synthesizer',
    displayName: 'Sintetizador',
    description: 'Combina múltiples respuestas en una coherente',
    ratings: {
      'gpt-5.2': 4,
      'claude-sonnet-4-20250514': 5,
    },
    recommended: 'claude-sonnet-4-20250514',
  },
  {
    role: 'router',
    displayName: 'Router',
    description: 'Clasifica y dirige tareas al experto adecuado',
    ratings: {
      'gpt-5.2': 5,
      'claude-sonnet-4-20250514': 4,
    },
    recommended: 'gpt-5.2',
  },
] as const;

export const PATTERNS: readonly PatternConfig[] = [
  {
    id: 'chain',
    displayName: 'Chain of Thought',
    description: 'Planificar → Ejecutar → Revisar',
    roles: ['planner', 'executor', 'reviewer'],
  },
  {
    id: 'debate',
    displayName: 'Debate/Adversarial',
    description: 'Proponer ↔ Criticar → Sintetizar',
    roles: ['executor', 'critic', 'synthesizer'],
  },
  {
    id: 'moe',
    displayName: 'Mixture of Experts',
    description: 'Router → Expertos → Agregador',
    roles: ['router', 'executor', 'synthesizer'],
  },
  {
    id: 'refine',
    displayName: 'Self-Refinement',
    description: 'Generar → Revisar → Iterar',
    roles: ['executor', 'reviewer'],
  },
] as const;

// ─────────────────────────────────────────────────────────────────────────────
// Helper Functions
// ─────────────────────────────────────────────────────────────────────────────

export function getModelById(id: ModelId): ModelConfig | undefined {
  return AVAILABLE_MODELS.find((m) => m.id === id);
}

export function getRoleAffinity(role: RoleId): RoleAffinity | undefined {
  return ROLE_AFFINITIES.find((r) => r.role === role);
}

export function getPatternConfig(pattern: PatternId): PatternConfig | undefined {
  return PATTERNS.find((p) => p.id === pattern);
}

export function getRecommendedModel(role: RoleId): ModelId {
  const affinity = getRoleAffinity(role);
  return affinity?.recommended ?? 'claude-sonnet-4-20250514';
}

export function getRecommendedModelsForPattern(
  patternId: PatternId
): Record<RoleId, ModelId> {
  const pattern = getPatternConfig(patternId);
  if (!pattern) {
    return {} as Record<RoleId, ModelId>;
  }
  const result: Partial<Record<RoleId, ModelId>> = {};
  for (const role of pattern.roles) {
    result[role] = getRecommendedModel(role);
  }
  return result as Record<RoleId, ModelId>;
}

export function formatStarsRating(rating: number): string {
  return '⭐'.repeat(Math.min(Math.max(rating, 0), 5));
}

export function formatCostTier(tier: CostTier): string {
  switch (tier) {
    case 'low':
      return '💰';
    case 'medium':
      return '💰💰';
    case 'high':
      return '💰💰💰';
  }
}
