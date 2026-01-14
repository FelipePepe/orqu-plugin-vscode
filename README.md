# ORQU Chat

ORQU is a VS Code chat participant that responds to `@orqu` in Copilot Chat with help, version, or a concise default response.

Version: 0.1.0

## Usage

- `@orqu --help` shows usage.
- `@orqu --version` shows the extension version.
- `@orqu <message>` returns a concise response and echoes a sanitized snippet.
 
## Run

- Press **F5** in VS Code to launch an Extension Development Host with the extension loaded.
- In the new host window open the Copilot Chat and invoke the participant with `@orqu` (for example `@orqu --help`).
- A sample VS Code launch configuration has been added at `.vscode/launch.json` to support running via the Run view.
## Development

- Install: `pnpm install`
- Build: `pnpm run build`
- Test: `pnpm test`
- Lint: `pnpm run lint`
- E2E: `pnpm run test:e2e`
- E2E (UI): `pnpm run test:e2e:ui` (requires `VSCODE_EXECUTABLE_PATH`)

## Notes

- **Do not install the `vscode` package** as a project dependency. The `vscode` module contains VS Code runtime code and types that conflict with `@types/vscode` and the editor's runtime. Install only `@types/vscode` (for types) and `@vscode/test-electron` (for testing) when developing extensions.
- If you accidentally installed `vscode`, fix it by removing the package and reinstalling dependencies:

```bash
# if present in package.json
pnpm remove vscode

# otherwise remove from node_modules and reinstall
rm -rf node_modules/.pnpm/vscode@* node_modules/vscode
pnpm install
pnpm run build
```

- After correcting dependencies, ensure `skipLibCheck` is not present in `tsconfig.json` so TypeScript performs full type checking.

## Version Bump

- `pnpm run bump -- --patch` (default) or `--minor`/`--major`
- Add `--vsix path/to/file.vsix` to rename an existing VSIX
- Add `--no-tag` to skip creating `vX.Y.Z` tags

## Project Structure

- `src/extension.ts`: VS Code activation entry and chat handler.
- `src/lib/args.ts`: argument parsing and help/version formatting.
- `test/*.test.ts`: Vitest unit tests.
