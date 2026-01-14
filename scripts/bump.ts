import { readFileSync, writeFileSync, existsSync, renameSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve, parse } from 'node:path';

type BumpType = 'patch' | 'minor' | 'major';

interface BumpOptions {
  type: BumpType;
  tag: boolean;
  updateReadme: boolean;
  vsixPath?: string;
}

const PACKAGE_PATH = resolve('package.json');
const README_PATH = resolve('README.md');

function parseArgs(argv: string[]): BumpOptions {
  let type: BumpType = 'patch';
  let tag = true;
  let updateReadme = true;
  let vsixPath: string | undefined;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];

    if (arg === '--type') {
      const value = argv[i + 1];
      if (value === 'patch' || value === 'minor' || value === 'major') {
        type = value;
        i += 1;
        continue;
      }
      throw new Error('Invalid --type value. Use patch, minor, or major.');
    }

    if (arg === '--patch' || arg === '--minor' || arg === '--major') {
      type = arg.slice(2) as BumpType;
      continue;
    }

    if (arg === '--tag') {
      tag = true;
      continue;
    }

    if (arg === '--no-tag') {
      tag = false;
      continue;
    }

    if (arg === '--readme') {
      updateReadme = true;
      continue;
    }

    if (arg === '--no-readme') {
      updateReadme = false;
      continue;
    }

    if (arg === '--vsix') {
      const value = argv[i + 1];
      if (!value) {
        throw new Error('Missing value for --vsix.');
      }
      vsixPath = value;
      i += 1;
      continue;
    }

    if (arg === '--help' || arg === '-h') {
      printHelp();
      process.exit(0);
    }

    throw new Error(`Unknown argument: ${arg}`);
  }

  return { type, tag, updateReadme, vsixPath };
}

function printHelp(): void {
  const text = [
    'Usage: pnpm run bump -- [options]',
    '',
    'Options:',
    '  --type <patch|minor|major>  Select bump type (default: patch).',
    '  --patch | --minor | --major Shortcut for --type.',
    '  --tag / --no-tag            Create git tag vX.Y.Z (default: on).',
    '  --readme / --no-readme      Update README version line (default: on).',
    '  --vsix <path>               Rename an existing .vsix to the new version.',
    '  -h, --help                  Show help.'
  ].join('\n');
  process.stdout.write(`${text}\n`);
}

function readPackageVersion(): string {
  const raw = readFileSync(PACKAGE_PATH, 'utf8');
  const data = JSON.parse(raw) as { version?: string };
  if (!data.version) {
    throw new Error('package.json version is missing.');
  }
  return data.version;
}

function writePackageVersion(version: string): void {
  const raw = readFileSync(PACKAGE_PATH, 'utf8');
  const data = JSON.parse(raw) as Record<string, unknown>;
  data.version = version;
  writeFileSync(PACKAGE_PATH, `${JSON.stringify(data, null, 2)}\n`);
}

function parseVersion(value: string): [number, number, number] {
  const match = /^\s*(\d+)\.(\d+)\.(\d+)\s*$/.exec(value);
  if (!match) {
    throw new Error(`Invalid version: ${value}`);
  }
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function bumpVersion(current: string, type: BumpType): string {
  const [major, minor, patch] = parseVersion(current);
  if (type === 'major') {
    return `${major + 1}.0.0`;
  }
  if (type === 'minor') {
    return `${major}.${minor + 1}.0`;
  }
  return `${major}.${minor}.${patch + 1}`;
}

function updateReadme(version: string): void {
  if (!existsSync(README_PATH)) {
    return;
  }

  const raw = readFileSync(README_PATH, 'utf8');
  const lines = raw.split(/\r?\n/);
  let updated = false;

  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].startsWith('Version: ')) {
      lines[i] = `Version: ${version}`;
      updated = true;
      break;
    }
  }

  if (!updated) {
    if (lines.length > 1 && lines[0].startsWith('# ')) {
      lines.splice(1, 0, '', `Version: ${version}`);
    } else {
      lines.unshift(`Version: ${version}`, '');
    }
  }

  writeFileSync(README_PATH, `${lines.join('\n')}\n`);
}

function renameVsix(vsixPath: string, oldVersion: string, newVersion: string): void {
  if (!existsSync(vsixPath)) {
    throw new Error(`VSIX not found: ${vsixPath}`);
  }

  const info = parse(vsixPath);
  if (info.ext !== '.vsix') {
    throw new Error('VSIX path must end with .vsix');
  }

  const nextName = info.name.includes(oldVersion)
    ? info.name.replace(oldVersion, newVersion)
    : `${info.name}-${newVersion}`;
  const nextPath = resolve(info.dir, `${nextName}${info.ext}`);

  renameSync(vsixPath, nextPath);
}

function createGitTag(version: string): void {
  const result = spawnSync('git', ['tag', `v${version}`], { stdio: 'pipe' });
  if (result.status !== 0) {
    const errorText = result.stderr.toString().trim();
    throw new Error(errorText.length > 0 ? errorText : 'Failed to create git tag.');
  }
}

function main(): void {
  const options = parseArgs(process.argv.slice(2));
  const current = readPackageVersion();
  const next = bumpVersion(current, options.type);

  writePackageVersion(next);

  if (options.updateReadme) {
    updateReadme(next);
  }

  if (options.vsixPath) {
    renameVsix(options.vsixPath, current, next);
  }

  if (options.tag) {
    createGitTag(next);
  }

  process.stdout.write(`Bumped version: ${current} -> ${next}\n`);
}

try {
  main();
} catch (error) {
  const message = error instanceof Error ? error.message : 'Unknown error.';
  process.stderr.write(`${message}\n`);
  process.exit(1);
}
