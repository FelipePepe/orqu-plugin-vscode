/**
 * Configuration Wizard
 * Manages API keys and preferences via VS Code UI
 */

import * as vscode from 'vscode';
import type { SecretManager } from '../../providers/secrets';
import { AVAILABLE_MODELS, type ModelId } from '../types';

export type ConfigAction =
  | 'openai-key'
  | 'anthropic-key'
  | 'default-model'
  | 'clear-keys'
  | 'status';

interface ConfigQuickPickItem extends vscode.QuickPickItem {
  action: ConfigAction;
}

export async function runConfigWizard(
  secretManager: SecretManager
): Promise<void> {
  const hasOpenAI = await secretManager.hasOpenAIKey();
  const hasAnthropic = await secretManager.hasAnthropicKey();

  const items: ConfigQuickPickItem[] = [
    {
      label: `$(key) Configurar API Key de OpenAI`,
      description: hasOpenAI ? '✅ Configurada' : '❌ No configurada',
      action: 'openai-key',
    },
    {
      label: `$(key) Configurar API Key de Anthropic`,
      description: hasAnthropic ? '✅ Configurada' : '❌ No configurada',
      action: 'anthropic-key',
    },
    {
      label: `$(info) Ver estado de configuración`,
      description: 'Muestra qué proveedores están configurados',
      action: 'status',
    },
    {
      label: `$(trash) Eliminar todas las API Keys`,
      description: 'Elimina las credenciales almacenadas',
      action: 'clear-keys',
    },
  ];

  const selected = await vscode.window.showQuickPick(items, {
    placeHolder: '¿Qué deseas configurar?',
    title: 'Configuración de Orqu',
  });

  if (!selected) {
    return;
  }

  switch (selected.action) {
    case 'openai-key':
      await configureOpenAIKey(secretManager);
      break;
    case 'anthropic-key':
      await configureAnthropicKey(secretManager);
      break;
    case 'status':
      await showConfigStatus(secretManager);
      break;
    case 'clear-keys':
      await clearAllKeys(secretManager);
      break;
  }
}

async function configureOpenAIKey(secretManager: SecretManager): Promise<void> {
  const key = await vscode.window.showInputBox({
    prompt: 'Introduce tu API Key de OpenAI',
    placeHolder: 'sk-...',
    password: true,
    ignoreFocusOut: true,
    validateInput: (value) => {
      if (!value || value.trim().length === 0) {
        return 'La API Key no puede estar vacía';
      }
      if (!value.startsWith('sk-')) {
        return 'La API Key de OpenAI debe comenzar con "sk-"';
      }
      return undefined;
    },
  });

  if (key) {
    await secretManager.setOpenAIKey(key.trim());
    await vscode.window.showInformationMessage(
      '✅ API Key de OpenAI configurada correctamente'
    );
  }
}

async function configureAnthropicKey(secretManager: SecretManager): Promise<void> {
  const key = await vscode.window.showInputBox({
    prompt: 'Introduce tu API Key de Anthropic',
    placeHolder: 'sk-ant-...',
    password: true,
    ignoreFocusOut: true,
    validateInput: (value) => {
      if (!value || value.trim().length === 0) {
        return 'La API Key no puede estar vacía';
      }
      return undefined;
    },
  });

  if (key) {
    await secretManager.setAnthropicKey(key.trim());
    await vscode.window.showInformationMessage(
      '✅ API Key de Anthropic configurada correctamente'
    );
  }
}

async function showConfigStatus(secretManager: SecretManager): Promise<void> {
  const hasOpenAI = await secretManager.hasOpenAIKey();
  const hasAnthropic = await secretManager.hasAnthropicKey();

  const status = [
    '📊 **Estado de configuración**',
    '',
    `OpenAI: ${hasOpenAI ? '✅ Configurada' : '❌ No configurada'}`,
    `Anthropic: ${hasAnthropic ? '✅ Configurada' : '❌ No configurada'}`,
    '',
    hasOpenAI || hasAnthropic
      ? '✨ Puedes usar los patrones de orquestación'
      : '⚠️ Configura al menos una API Key para usar la orquestación',
  ].join('\n');

  await vscode.window.showInformationMessage(status, { modal: true });
}

async function clearAllKeys(secretManager: SecretManager): Promise<void> {
  const confirm = await vscode.window.showWarningMessage(
    '¿Estás seguro de que deseas eliminar todas las API Keys?',
    { modal: true },
    'Sí, eliminar'
  );

  if (confirm === 'Sí, eliminar') {
    await secretManager.deleteAll();
    await vscode.window.showInformationMessage(
      '🗑️ Todas las API Keys han sido eliminadas'
    );
  }
}

export async function selectDefaultModel(): Promise<ModelId | undefined> {
  const items = AVAILABLE_MODELS.map((model) => ({
    label: model.displayName,
    description: `${model.provider} - ${model.strengths.join(', ')}`,
    value: model.id,
  }));

  const selected = await vscode.window.showQuickPick(items, {
    placeHolder: 'Selecciona el modelo por defecto',
    title: 'Modelo por defecto',
  });

  return selected?.value;
}
