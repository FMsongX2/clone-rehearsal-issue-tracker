import { describe, expect, it } from 'vitest';
import { filtersFromParams, matchesQuery } from '../model/query';
import { createSeed } from '../model/seed';
import { chordOf, createMatcher, SEQUENCE_TIMEOUT_MS } from './keymap';

const key = (k: string, mods: Partial<{ meta: boolean; ctrl: boolean; shift: boolean; alt: boolean }> = {}) => ({
  key: k,
  metaKey: Boolean(mods.meta),
  ctrlKey: Boolean(mods.ctrl),
  shiftKey: Boolean(mods.shift),
  altKey: Boolean(mods.alt),
});

describe('chordOf', () => {
  it('maps the platform modifier to "mod"', () => {
    expect(chordOf(key('k', { meta: true }), true)).toBe('mod+k');
    expect(chordOf(key('k', { ctrl: true }), false)).toBe('mod+k');
    expect(chordOf(key('k', { ctrl: true }), true)).toBe('k');
  });

  it('normalises shifted letters and symbols', () => {
    expect(chordOf(key('Z', { meta: true, shift: true }), true)).toBe('mod+shift+z');
    expect(chordOf(key('?', { shift: true }), true)).toBe('shift+?');
  });
});

describe('createMatcher', () => {
  it('matches two-step sequences within the timeout', () => {
    const m = createMatcher();
    expect(m.feed('g', 0, false)).toBeNull();
    expect(m.feed('b', 100, false)).toBe('goBoard');
  });

  it('drops a sequence after the timeout', () => {
    const m = createMatcher();
    m.feed('g', 0, false);
    expect(m.feed('b', SEQUENCE_TIMEOUT_MS + 1, false)).toBeNull();
  });

  it('lets a single-key shortcut start right after a broken sequence', () => {
    const m = createMatcher();
    m.feed('g', 0, false);
    expect(m.feed('c', 50, false)).toBe('create');
  });

  it('ignores letter shortcuts while typing but keeps the command menu and Escape', () => {
    const m = createMatcher();
    expect(m.feed('c', 0, true)).toBeNull();
    expect(m.feed('mod+k', 10, true)).toBe('palette');
    expect(m.feed('escape', 20, true)).toBe('close');
  });
});

describe('query', () => {
  const ws = createSeed(0);

  it('matches issue keys by prefix and titles by substring', () => {
    const issue = ws.issues['seed-12'];
    expect(matchesQuery(issue, 'cln-12')).toBe(true);
    expect(matchesQuery(issue, 'corrupted')).toBe(true);
    expect(matchesQuery(issue, 'cln-13')).toBe(false);
  });

  it('drops unknown filter values from a hand-edited URL', () => {
    const f = filtersFromParams(new URLSearchParams('status=done,bogus&priority=1,9&assignee=m1,ghost&label=l-bug,x'), ws);
    expect(f.statuses).toEqual(['done']);
    expect(f.priorities).toEqual([1]);
    expect(f.assigneeIds).toEqual(['m1']);
    expect(f.labelIds).toEqual(['l-bug']);
  });
});
