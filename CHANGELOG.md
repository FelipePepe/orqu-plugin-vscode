# Changelog

## Unreleased
### Fixes
- Use `@types/vscode` instead of the deprecated `vscode` npm package to avoid vulnerable transitive dependencies.
- Align chat request parsing with the `ChatRequest.prompt` API.

## 0.1.0 - 2026-01-14
### Features
- Add the `@orqu` chat participant with help, version, and default response handling.
- Add Vitest unit tests for argument parsing and formatting.
- Add TypeScript, ESLint, and build scripts for extension development.
