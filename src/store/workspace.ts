import { applyPatches, enablePatches, produceWithPatches, type Patch } from 'immer';
import { createStore, type StoreApi } from 'zustand/vanilla';
import { applyAction, describeAction, ValidationError, type Action } from '../model/actions';
import { createSeed } from '../model/seed';
import type { Workspace } from '../model/types';
import { load, openChannel, safeStorage, save, type StorageLike, type SyncMessage } from './persist';

enablePatches();

export const HISTORY_LIMIT = 100;

export interface HistoryEntry {
  label: string;
  patches: Patch[];
  inverse: Patch[];
}

export interface Toast {
  id: number;
  tone: 'info' | 'success' | 'error';
  text: string;
  /** Offer an inline Undo button for the most recent change. */
  undoable?: boolean;
}

export type StorageMode = 'local' | 'memory';

export interface WorkspaceState {
  ws: Workspace;
  past: HistoryEntry[];
  future: HistoryEntry[];
  hydrated: boolean;
  storageMode: StorageMode;
  toasts: Toast[];
  dispatch: (action: Action, options?: { silent?: boolean }) => boolean;
  undo: () => void;
  redo: () => void;
  notify: (toast: Omit<Toast, 'id'>) => void;
  dismiss: (id: number) => void;
  hydrate: () => void;
  resetDemo: () => void;
}

export interface StoreDeps {
  storage: StorageLike | null;
  now: () => number;
  tabId: string;
  /** Broadcast to other tabs; null disables cross-tab sync (tests, old browsers). */
  broadcast: ((msg: SyncMessage) => void) | null;
}

let toastSeq = 0;

export type WorkspaceStore = StoreApi<WorkspaceState>;

export function createWorkspaceStore(deps: StoreDeps): WorkspaceStore {
  const store = createStore<WorkspaceState>()((set, get) => {
    const persist = (ws: Workspace) => {
      const now = deps.now();
      if (deps.storage && get().storageMode === 'local') {
        const result = save(deps.storage, ws, deps.tabId, now);
        if (!result.ok) {
          set({ storageMode: 'memory' });
          get().notify({
            tone: 'error',
            text:
              result.reason === 'quota'
                ? 'Storage is full. Changes stay in this tab until you free space.'
                : 'Storage is unavailable. Changes stay in this tab only.',
          });
          return;
        }
      }
      deps.broadcast?.({ type: 'workspace', tabId: deps.tabId, savedAt: now, data: ws });
    };

    return {
      ws: createSeed(deps.now()),
      past: [],
      future: [],
      hydrated: false,
      storageMode: deps.storage ? 'local' : 'memory',
      toasts: [],

      dispatch(action, options) {
        let next: Workspace;
        let patches: Patch[];
        let inverse: Patch[];
        try {
          [next, patches, inverse] = produceWithPatches(get().ws, (draft) => applyAction(draft, action));
        } catch (e) {
          if (e instanceof ValidationError) {
            get().notify({ tone: 'error', text: e.message });
            return false;
          }
          throw e;
        }
        if (patches.length === 0) return true;
        const entry: HistoryEntry = { label: describeAction(action, get().ws), patches, inverse };
        set((s) => ({ ws: next, past: [...s.past, entry].slice(-HISTORY_LIMIT), future: [] }));
        persist(next);
        if (!options?.silent) get().notify({ tone: 'success', text: entry.label, undoable: true });
        return true;
      },

      undo() {
        const { past, ws } = get();
        const entry = past.at(-1);
        if (!entry) {
          get().notify({ tone: 'info', text: 'Nothing to undo' });
          return;
        }
        const next = applyPatches(ws, entry.inverse);
        set((s) => ({ ws: next, past: s.past.slice(0, -1), future: [entry, ...s.future] }));
        persist(next);
        get().notify({ tone: 'info', text: `Undid: ${entry.label}` });
      },

      redo() {
        const { future, ws } = get();
        const entry = future[0];
        if (!entry) {
          get().notify({ tone: 'info', text: 'Nothing to redo' });
          return;
        }
        const next = applyPatches(ws, entry.patches);
        set((s) => ({ ws: next, past: [...s.past, entry], future: s.future.slice(1) }));
        persist(next);
        get().notify({ tone: 'info', text: `Redid: ${entry.label}` });
      },

      notify(toast) {
        const id = ++toastSeq;
        // Keep at most three toasts on screen; the newest replaces the oldest.
        set((s) => ({ toasts: [...s.toasts, { ...toast, id }].slice(-3) }));
      },

      dismiss(id) {
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
      },

      hydrate() {
        if (!deps.storage) {
          set({ hydrated: true, storageMode: 'memory' });
          get().notify({ tone: 'error', text: 'Storage is unavailable. Changes stay in this tab only.' });
          return;
        }
        const result = load(deps.storage);
        switch (result.kind) {
          case 'fresh':
            set({ hydrated: true });
            persist(get().ws);
            return;
          case 'loaded':
            set({ ws: result.data, hydrated: true });
            return;
          case 'recovered':
            set({ ws: result.data, hydrated: true });
            persist(result.data);
            get().notify({ tone: 'error', text: 'Saved data was damaged. Restored the last good copy.' });
            return;
          case 'reset':
            set({ hydrated: true });
            persist(get().ws);
            get().notify({ tone: 'error', text: 'Saved data was unreadable. Started from sample data.' });
            return;
        }
      },

      resetDemo() {
        const ws = createSeed(deps.now());
        set({ ws, past: [], future: [] });
        persist(ws);
        get().notify({ tone: 'info', text: 'Sample data restored' });
      },
    };
  });

  return store;
}

/** Applies a workspace written by another tab. History is cleared because its patches target the old tree. */
export function applyRemote(store: WorkspaceStore, msg: SyncMessage, tabId: string): void {
  if (msg.tabId === tabId) return;
  store.setState({ ws: msg.data, past: [], future: [] });
  store.getState().notify({ tone: 'info', text: 'Updated from another tab' });
}

function makeTabId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);
}

export function createBrowserStore(): WorkspaceStore {
  const tabId = makeTabId();
  let channel: BroadcastChannel | null = null;
  const store = createWorkspaceStore({
    storage: safeStorage(),
    now: () => Date.now(),
    tabId,
    broadcast: (msg) => channel?.postMessage(msg),
  });
  channel = openChannel((msg) => applyRemote(store, msg, tabId));
  return store;
}
