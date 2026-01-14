import { test, expect } from '@playwright/test';
import { _electron as electron } from 'playwright';
import { existsSync, mkdtempSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';

const extensionDevelopmentPath = resolve(__dirname, '../..');
const workspacePath = resolve(__dirname, '../fixtures/empty');

const commandPaletteLabel = process.env.VSCODE_COMMAND_PALETTE_LABEL ?? 'Command Palette';
const chatInputLabel = process.env.VSCODE_CHAT_INPUT_LABEL ?? 'Chat input';

const executablePath = process.env.VSCODE_EXECUTABLE_PATH ?? '';
const canRun = executablePath.length > 0 && existsSync(executablePath);

test.describe('ORQU chat participant (UI)', () => {
  test.skip(!canRun, 'Set VSCODE_EXECUTABLE_PATH to run Playwright UI tests.');

  test('responds to @orqu --help', async () => {
    const userDataDir = mkdtempSync(join(tmpdir(), 'orqu-vscode-'));

    const app = await electron.launch({
      executablePath,
      args: [
        `--extensionDevelopmentPath=${extensionDevelopmentPath}`,
        `--user-data-dir=${userDataDir}`,
        '--skip-welcome',
        '--skip-release-notes',
        '--disable-workspace-trust',
        workspacePath
      ]
    });

    const page = await app.firstWindow();
    await page.waitForLoadState('domcontentloaded');

    const commandPaletteShortcut = process.platform === 'darwin' ? 'Meta+Shift+P' : 'Control+Shift+P';
    await page.keyboard.press(commandPaletteShortcut);

    const commandPalette = page.getByRole('textbox', {
      name: new RegExp(commandPaletteLabel, 'i')
    });

    await expect(commandPalette).toBeVisible({ timeout: 10_000 });
    await commandPalette.fill('Chat: Open Chat');
    await commandPalette.press('Enter');

    const chatInput = page.getByRole('textbox', {
      name: new RegExp(chatInputLabel, 'i')
    });

    await expect(chatInput).toBeVisible({ timeout: 10_000 });
    await chatInput.fill('@orqu --help');
    await chatInput.press('Enter');

    await expect(page.getByText('ORQU Chat Participant')).toBeVisible({ timeout: 15_000 });

    await app.close();
  });
});
