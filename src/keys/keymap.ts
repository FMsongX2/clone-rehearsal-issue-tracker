export type ShortcutId =
  | 'palette'
  | 'search'
  | 'create'
  | 'help'
  | 'undo'
  | 'redo'
  | 'next'
  | 'prev'
  | 'open'
  | 'close'
  | 'select'
  | 'status'
  | 'priority'
  | 'assignee'
  | 'label'
  | 'delete'
  | 'goList'
  | 'goBoard'
  | 'toggleSidebar';

export interface ShortcutDef {
  id: ShortcutId;
  /** Space separates steps of a sequence ("g b"); "+" joins modifiers ("mod+k"). */
  keys: string;
  description: string;
  group: 'General' | 'Navigation' | 'Issue';
  /** Fires even while typing in a field. */
  allowInInput?: boolean;
}

export const SHORTCUTS: readonly ShortcutDef[] = [
  { id: 'palette', keys: 'mod+k', description: 'Open command menu', group: 'General', allowInInput: true },
  { id: 'search', keys: '/', description: 'Search issues', group: 'General' },
  { id: 'create', keys: 'c', description: 'Create issue', group: 'General' },
  { id: 'help', keys: 'shift+?', description: 'Keyboard shortcuts', group: 'General' },
  { id: 'undo', keys: 'mod+z', description: 'Undo', group: 'General' },
  { id: 'redo', keys: 'mod+shift+z', description: 'Redo', group: 'General' },
  { id: 'close', keys: 'escape', description: 'Close panel or clear selection', group: 'General', allowInInput: true },
  { id: 'toggleSidebar', keys: 'mod+b', description: 'Toggle sidebar', group: 'General' },
  { id: 'goList', keys: 'g l', description: 'Go to list', group: 'Navigation' },
  { id: 'goBoard', keys: 'g b', description: 'Go to board', group: 'Navigation' },
  { id: 'next', keys: 'j', description: 'Next issue', group: 'Navigation' },
  { id: 'prev', keys: 'k', description: 'Previous issue', group: 'Navigation' },
  { id: 'open', keys: 'enter', description: 'Open focused issue', group: 'Navigation' },
  { id: 'select', keys: 'x', description: 'Select focused issue', group: 'Issue' },
  { id: 'status', keys: 's', description: 'Change status', group: 'Issue' },
  { id: 'priority', keys: 'p', description: 'Change priority', group: 'Issue' },
  { id: 'assignee', keys: 'a', description: 'Change assignee', group: 'Issue' },
  { id: 'label', keys: 'l', description: 'Change labels', group: 'Issue' },
  { id: 'delete', keys: 'mod+backspace', description: 'Delete issue', group: 'Issue' },
];

export interface KeyLike {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

export const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/** Normalizes a keyboard event to the notation used in SHORTCUTS, e.g. "mod+shift+z". */
export function chordOf(event: KeyLike, mac = isMac): string {
  const parts: string[] = [];
  const mod = mac ? event.metaKey : event.ctrlKey;
  if (mod) parts.push('mod');
  if (event.altKey) parts.push('alt');
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key.toLowerCase();
  // Shift is implied by printable symbols such as "?"; record it so "shift+?" matches either way.
  if (event.shiftKey && (key.length > 1 || /[a-z?]/.test(key))) parts.push('shift');
  parts.push(key === ' ' ? 'space' : key);
  return parts.join('+');
}

export interface Matcher {
  /** Feeds one chord; returns the matched shortcut id, or null. */
  feed: (chord: string, now: number, inInput: boolean) => ShortcutId | null;
  reset: () => void;
}

export const SEQUENCE_TIMEOUT_MS = 900;

export function createMatcher(defs: readonly ShortcutDef[] = SHORTCUTS): Matcher {
  let pending: string[] = [];
  let lastAt = 0;
  return {
    feed(chord, now, inInput) {
      if (now - lastAt > SEQUENCE_TIMEOUT_MS) pending = [];
      lastAt = now;
      const candidate = [...pending, chord].join(' ');
      const usable = defs.filter((d) => !inInput || d.allowInInput);
      const exact = usable.find((d) => d.keys === candidate);
      if (exact) {
        pending = [];
        return exact.id;
      }
      if (usable.some((d) => d.keys.startsWith(candidate + ' '))) {
        pending = [...pending, chord];
        return null;
      }
      pending = [];
      // A fresh single-key shortcut can still start after a broken sequence.
      const single = usable.find((d) => d.keys === chord);
      if (single) return single.id;
      if (usable.some((d) => d.keys.startsWith(chord + ' '))) pending = [chord];
      return null;
    },
    reset() {
      pending = [];
    },
  };
}

export function displayKeys(keys: string, mac = isMac): string[] {
  return keys.split(' ').map((step) =>
    step
      .split('+')
      .map((k) => {
        if (k === 'mod') return mac ? '⌘' : 'Ctrl';
        if (k === 'shift') return '⇧';
        if (k === 'alt') return mac ? '⌥' : 'Alt';
        if (k === 'enter') return '↵';
        if (k === 'escape') return 'Esc';
        if (k === 'backspace') return '⌫';
        return k.toUpperCase();
      })
      .join(mac ? '' : '+'),
  );
}

export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}
