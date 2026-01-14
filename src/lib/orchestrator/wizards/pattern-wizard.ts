/**
 * Pattern Selection Wizard
 * Common wizard for selecting models for each role in a pattern
 */

import * as vscode from 'vscode';
import {
  AVAILABLE_MODELS,
  ROLE_AFFINITIES,
  getRecommendedModelsForPattern,
  formatStarsRating,
  type ModelId,
  type RoleId,
  type PatternId,
} from '../types';

export interface PatternWizardResult {
  task: string;
  models: Record<RoleId, ModelId>;
}

interface ModelQuickPickItem extends vscode.QuickPickItem {
  modelId: ModelId;
}

export async function runPatternWizard(
  patternId: PatternId,
  roles: readonly RoleId[]
): Promise<PatternWizardResult | undefined> {
  // Step 1: Get the task
  const task = await vscode.window.showInputBox({
    prompt: 'Describe la tarea a realizar',
    placeHolder: 'Ej: Crea una función que ordene un array de objetos por fecha',
    ignoreFocusOut: true,
    validateInput: (value) => {
      if (!value || value.trim().length === 0) {
        return 'La tarea no puede estar vacía';
      }
      if (value.trim().length < 10) {
        return 'Describe la tarea con más detalle (mínimo 10 caracteres)';
      }
      return undefined;
    },
  });

  if (!task) {
    return undefined;
  }

  // Step 2: Use recommended or customize?
  const recommended = getRecommendedModelsForPattern(patternId);
  const recommendedSummary = formatRecommendedSummary(recommended, roles);

  const choice = await vscode.window.showQuickPick(
    [
      {
        label: '✨ Usar modelos recomendados',
        description: recommendedSummary,
        value: 'recommended' as const,
      },
      {
        label: '⚙️ Personalizar selección',
        description: 'Elegir modelo para cada rol',
        value: 'custom' as const,
      },
    ],
    {
      placeHolder: 'Selecciona configuración de modelos',
      title: 'Configuración del patrón',
    }
  );

  if (!choice) {
    return undefined;
  }

  let models: Record<RoleId, ModelId>;

  if (choice.value === 'recommended') {
    models = recommended;
  } else {
    const customModels = await selectModelsForRoles(roles);
    if (!customModels) {
      return undefined;
    }
    models = customModels;
  }

  return { task: task.trim(), models };
}

async function selectModelsForRoles(
  roles: readonly RoleId[]
): Promise<Record<RoleId, ModelId> | undefined> {
  const result: Partial<Record<RoleId, ModelId>> = {};

  for (const roleId of roles) {
    const affinity = ROLE_AFFINITIES.find((r) => r.role === roleId);
    if (!affinity) {
      continue;
    }

    const items: ModelQuickPickItem[] = AVAILABLE_MODELS.map((model) => {
      const rating = affinity.ratings[model.id];
      const isRecommended = model.id === affinity.recommended;

      return {
        label: `${formatStarsRating(rating)} ${model.displayName}`,
        description: isRecommended ? '(recomendado)' : undefined,
        detail: model.strengths.join(', '),
        modelId: model.id,
      };
    }).sort((a, b) => {
      // Sort by rating (more stars = higher priority)
      const ratingA = affinity.ratings[a.modelId];
      const ratingB = affinity.ratings[b.modelId];
      return ratingB - ratingA;
    });

    const selected = await vscode.window.showQuickPick(items, {
      placeHolder: `Selecciona modelo para ${affinity.displayName}`,
      title: `${affinity.displayName}: ${affinity.description}`,
    });

    if (!selected) {
      return undefined;
    }

    result[roleId] = selected.modelId;
  }

  return result as Record<RoleId, ModelId>;
}

function formatRecommendedSummary(
  models: Record<RoleId, ModelId>,
  roles: readonly RoleId[]
): string {
  const parts: string[] = [];

  for (const roleId of roles) {
    const affinity = ROLE_AFFINITIES.find((r) => r.role === roleId);
    const model = AVAILABLE_MODELS.find((m) => m.id === models[roleId]);

    if (affinity && model) {
      parts.push(`${affinity.displayName}: ${model.displayName}`);
    }
  }

  return parts.join(' | ');
}

/**
 * Format the result of a pattern execution for display in chat
 */
export function formatPatternHeader(
  patternName: string,
  task: string,
  models: Record<RoleId, ModelId>
): string {
  const modelList = Object.entries(models)
    .map(([roleId, modelId]) => {
      const role = ROLE_AFFINITIES.find((r) => r.role === roleId);
      const model = AVAILABLE_MODELS.find((m) => m.id === modelId);
      return `- **${role?.displayName ?? roleId}**: ${model?.displayName ?? modelId}`;
    })
    .join('\n');

  return [
    `## 🎯 ${patternName}`,
    '',
    `**Tarea:** ${task}`,
    '',
    '**Modelos seleccionados:**',
    modelList,
    '',
    '---',
    '',
  ].join('\n');
}
