import { useEffect, useLayoutEffect, useRef } from 'react';
import { chordOf, createMatcher, isEditableTarget, type ShortcutId } from '../keys/keymap';

/** A handler may return false to leave the event alone (for example while a dialog owns the keyboard). */
export type ShortcutHandlers = Partial<Record<ShortcutId, (event: KeyboardEvent) => boolean | void>>;

/**
 * One window-level capture listener for every shortcut, so it runs before dialogs react to the same key.
 * Handlers are read through a ref so callers can pass a fresh object each render without re-binding.
 */
export function useShortcuts(handlers: ShortcutHandlers, enabled = true): void {
  const ref = useRef(handlers);
  useLayoutEffect(() => {
    ref.current = handlers;
  });

  useEffect(() => {
    if (!enabled) return;
    const matcher = createMatcher();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || (event.repeat && event.key.length > 1)) return;
      if (['Shift', 'Meta', 'Control', 'Alt'].includes(event.key)) return;
      const id = matcher.feed(chordOf(event), performance.now(), isEditableTarget(event.target));
      if (!id) return;
      const handler = ref.current[id];
      if (!handler) return;
      if (handler(event) !== false) event.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [enabled]);
}
