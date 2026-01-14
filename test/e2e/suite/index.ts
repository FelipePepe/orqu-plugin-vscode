import assert from 'node:assert/strict';
import * as vscode from 'vscode';

type ChatParticipantContribution = {
  id?: string;
  name?: string;
};

type PackageJSON = {
  contributes?: {
    chatParticipants?: ChatParticipantContribution[];
  };
};

export async function run(): Promise<void> {
  const extensionId = 'orqu.orqu-plugin-vscode';
  const extension = vscode.extensions.getExtension(extensionId);

  assert.ok(extension, `Extension not found: ${extensionId}`);

  await extension.activate();

  const packageJSON = extension.packageJSON as PackageJSON;
  const participants = packageJSON.contributes?.chatParticipants ?? [];
  const ids = participants
    .map((participant) => participant.id)
    .filter((id): id is string => typeof id === 'string');

  assert.ok(ids.includes('orqu'), 'Chat participant id "orqu" not found in package.json');
  assert.ok(
    typeof vscode.chat?.createChatParticipant === 'function',
    'vscode.chat API is unavailable in this VS Code build'
  );
}
