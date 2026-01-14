import { resolve } from 'node:path';
import { runTests } from '@vscode/test-electron';

async function main(): Promise<void> {
  const extensionDevelopmentPath = resolve(__dirname, '../../..');
  const extensionTestsPath = resolve(__dirname, './suite/index');

  await runTests({ extensionDevelopmentPath, extensionTestsPath });
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : 'Unknown error.';
  process.stderr.write(`${message}\n`);
  process.exit(1);
});
