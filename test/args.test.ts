import { describe, expect, it } from 'vitest';
import { formatHelp, formatVersion, parseArgs } from '../src/lib/args';

describe('parseArgs', () => {
  it('returns default for empty input', () => {
    const result = parseArgs('');
    expect(result.command).toBe('default');
    expect(result.tokens.length).toBe(0);
  });

  it('detects help commands', () => {
    expect(parseArgs('/help').command).toBe('help');
    expect(parseArgs('help').command).toBe('help');
    expect(parseArgs('--help').command).toBe('help');
    expect(parseArgs('-h').command).toBe('help');
  });

  it('detects version commands', () => {
    expect(parseArgs('/version').command).toBe('version');
    expect(parseArgs('version').command).toBe('version');
    expect(parseArgs('--version').command).toBe('version');
    expect(parseArgs('-v').command).toBe('version');
  });

  it('defaults for other input', () => {
    const result = parseArgs('summarize this file');
    expect(result.command).toBe('default');
    expect(result.tokens[0]).toBe('summarize');
  });
});

describe('formatters', () => {
  it('formats help content with all commands', () => {
    const help = formatHelp();
    expect(help.includes('@orqu')).toBe(true);
    expect(help.includes('/config')).toBe(true);
    expect(help.includes('/models')).toBe(true);
    expect(help.includes('/chain')).toBe(true);
    expect(help.includes('/debate')).toBe(true);
    expect(help.includes('/moe')).toBe(true);
    expect(help.includes('/refine')).toBe(true);
  });

  it('sanitizes version output', () => {
    const version = formatVersion('1.2.3\n');
    expect(version.includes('1.2.3')).toBe(true);
    expect(version.includes('\n')).toBe(false);
  });
});
