import { describe, expect, it } from 'vitest';
import type { Issue } from '../model/types';
import { BACKUP_KEY, STORAGE_KEY, type StorageLike } from './persist';
import { applyRemote, createWorkspaceStore, HISTORY_LIMIT } from './workspace';

class MemoryStorage implements StorageLike {
  map = new Map<string, string>();
  failWith: DOMException | null = null;
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    if (this.failWith) throw this.failWith;
    this.map.set(key, value);
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
}

function setup(storage: MemoryStorage | null = new MemoryStorage()) {
  let t = 1_000;
  const sent: unknown[] = [];
  const store = createWorkspaceStore({ storage, now: () => ++t, tabId: 'tab-a', broadcast: (m) => sent.push(m) });
  store.getState().hydrate();
  return { store, storage, sent };
}

function newIssue(id: string, title: string, key = `CLN-${id}`): Issue {
  return {
    id,
    key,
    title,
    description: '',
    status: 'todo',
    priority: 0,
    assigneeId: null,
    labelIds: [],
    createdAt: 0,
    updatedAt: 0,
    sortOrder: 0,
  };
}

describe('command history', () => {
  it('rejects an empty title without touching state or history', () => {
    const { store } = setup();
    const before = store.getState().ws;
    const ok = store.getState().dispatch({ type: 'issue/create', issue: newIssue('n1', '   ') });
    expect(ok).toBe(false);
    expect(store.getState().ws).toBe(before);
    expect(store.getState().past).toHaveLength(0);
    expect(store.getState().toasts.at(-1)?.text).toBe('Title is required');
  });

  it('rejects a title longer than 255 characters, including on rename', () => {
    const { store } = setup();
    const long = 'x'.repeat(256);
    expect(store.getState().dispatch({ type: 'issue/create', issue: newIssue('n3', long) })).toBe(false);
    expect(store.getState().dispatch({ type: 'issue/update', ids: ['seed-1'], patch: { title: long }, at: 1 })).toBe(false);
    expect(store.getState().ws.issues['seed-1'].title).not.toBe(long);
    expect(store.getState().toasts.at(-1)?.text).toBe('Title must be 255 characters or fewer');
  });

  it('undoes and redoes an update to the exact previous values', () => {
    const { store } = setup();
    const id = 'seed-1';
    const original = store.getState().ws.issues[id];
    store.getState().dispatch({ type: 'issue/update', ids: [id], patch: { status: 'done', priority: 4 }, at: 5 });
    expect(store.getState().ws.issues[id]).toMatchObject({ status: 'done', priority: 4, updatedAt: 5 });
    store.getState().undo();
    expect(store.getState().ws.issues[id]).toEqual(original);
    store.getState().redo();
    expect(store.getState().ws.issues[id]).toMatchObject({ status: 'done', priority: 4 });
  });

  it('restores deleted issues on undo and clears redo after a new change', () => {
    const { store } = setup();
    store.getState().dispatch({ type: 'issue/delete', ids: ['seed-1', 'seed-2'] });
    expect(store.getState().ws.issues['seed-1']).toBeUndefined();
    store.getState().undo();
    expect(store.getState().ws.issues['seed-2']?.key).toBe('CLN-2');
    expect(store.getState().future).toHaveLength(1);
    store.getState().dispatch({ type: 'issue/update', ids: ['seed-3'], patch: { priority: 1 }, at: 9 });
    expect(store.getState().future).toHaveLength(0);
  });

  it('toggles a label on a mixed selection by adding it everywhere first', () => {
    const { store } = setup();
    const ids = ['seed-1', 'seed-2']; // seed-1 has Bug, seed-2 does not
    store.getState().dispatch({ type: 'issue/toggleLabel', ids, labelId: 'l-bug', at: 1 });
    expect(ids.every((id) => store.getState().ws.issues[id].labelIds.includes('l-bug'))).toBe(true);
    store.getState().dispatch({ type: 'issue/toggleLabel', ids, labelId: 'l-bug', at: 2 });
    expect(ids.some((id) => store.getState().ws.issues[id].labelIds.includes('l-bug'))).toBe(false);
  });

  it(`keeps at most ${HISTORY_LIMIT} undo steps`, () => {
    const { store } = setup();
    for (let i = 0; i < HISTORY_LIMIT + 5; i++) {
      store.getState().dispatch({ type: 'issue/update', ids: ['seed-1'], patch: { title: `Title ${i}` }, at: i }, { silent: true });
    }
    expect(store.getState().past).toHaveLength(HISTORY_LIMIT);
  });

  it('advances the next issue number past imported keys', () => {
    const { store } = setup();
    store.getState().dispatch({ type: 'issue/create', issue: newIssue('n2', 'Imported', 'CLN-90') });
    expect(store.getState().ws.nextNumber).toBe(91);
  });
});

describe('persistence', () => {
  it('saves after every change and keeps the previous copy as backup', () => {
    const { store, storage } = setup();
    store.getState().dispatch({ type: 'issue/update', ids: ['seed-1'], patch: { priority: 2 }, at: 1 });
    const saved = JSON.parse(storage!.getItem(STORAGE_KEY)!);
    expect(saved.v).toBe(1);
    expect(saved.data.issues['seed-1'].priority).toBe(2);
    expect(storage!.getItem(BACKUP_KEY)).not.toBeNull();
  });

  it('recovers from a corrupted primary copy using the backup', () => {
    const first = setup();
    first.store.getState().dispatch({ type: 'issue/update', ids: ['seed-1'], patch: { title: 'Kept' }, at: 1 });
    first.store.getState().dispatch({ type: 'issue/update', ids: ['seed-1'], patch: { title: 'Kept again' }, at: 2 });
    first.storage!.setItem(STORAGE_KEY, '{"v":1,"data":'); // truncated write
    const second = setup(first.storage);
    expect(second.store.getState().ws.issues['seed-1'].title).toBe('Kept');
    expect(second.store.getState().toasts.at(-1)?.text).toMatch(/Restored the last good copy/);
  });

  it('falls back to sample data when both copies are unreadable', () => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, 'not json');
    storage.setItem(BACKUP_KEY, '{"v":1,"data":{"issues":5}}');
    const { store } = setup(storage);
    expect(Object.keys(store.getState().ws.issues)).toHaveLength(22);
    expect(store.getState().toasts.at(-1)?.text).toMatch(/Started from sample data/);
  });

  it('refuses data written by a newer schema instead of misreading it', () => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, JSON.stringify({ v: 99, data: {} }));
    const { store } = setup(storage);
    expect(store.getState().toasts.at(-1)?.text).toMatch(/unreadable/);
  });

  it('switches to memory mode and warns when the quota is exceeded', () => {
    const { store, storage } = setup();
    storage!.failWith = new DOMException('full', 'QuotaExceededError');
    store.getState().dispatch({ type: 'issue/update', ids: ['seed-1'], patch: { priority: 3 }, at: 1 }, { silent: true });
    expect(store.getState().storageMode).toBe('memory');
    expect(store.getState().ws.issues['seed-1'].priority).toBe(3);
    expect(store.getState().toasts.at(-1)?.text).toMatch(/Storage is full/);
  });

  it('keeps working without any storage', () => {
    const { store } = setup(null);
    expect(store.getState().storageMode).toBe('memory');
    expect(store.getState().dispatch({ type: 'issue/update', ids: ['seed-1'], patch: { priority: 1 }, at: 1 })).toBe(true);
  });
});

describe('multi-tab sync', () => {
  it('broadcasts each change and applies other tabs while dropping stale history', () => {
    const { store, sent } = setup();
    store.getState().dispatch({ type: 'issue/update', ids: ['seed-1'], patch: { priority: 1 }, at: 1 });
    expect(sent.length).toBeGreaterThan(0);
    const remote = structuredClone(store.getState().ws);
    remote.issues['seed-2'].title = 'Edited in tab B';
    applyRemote(store, { type: 'workspace', tabId: 'tab-b', savedAt: 9, data: remote }, 'tab-a');
    expect(store.getState().ws.issues['seed-2'].title).toBe('Edited in tab B');
    expect(store.getState().past).toHaveLength(0);
  });

  it('ignores its own broadcasts', () => {
    const { store } = setup();
    const before = store.getState().ws;
    applyRemote(store, { type: 'workspace', tabId: 'tab-a', savedAt: 9, data: structuredClone(before) }, 'tab-a');
    expect(store.getState().ws).toBe(before);
  });
});
