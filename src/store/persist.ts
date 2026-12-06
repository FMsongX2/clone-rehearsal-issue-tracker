import type { Workspace } from '../model/types';

export const STORAGE_KEY = 'cln.workspace';
export const BACKUP_KEY = 'cln.workspace.backup';
export const SCHEMA_VERSION = 1;

interface Envelope {
  v: number;
  savedAt: number;
  tabId: string;
  data: Workspace;
}

export type LoadResult =
  | { kind: 'fresh' }
  | { kind: 'loaded'; data: Workspace }
  | { kind: 'recovered'; data: Workspace; reason: string }
  | { kind: 'reset'; reason: string };

/** Minimal Storage surface so tests can pass an in-memory or failing implementation. */
export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function isWorkspace(value: unknown): value is Workspace {
  if (!value || typeof value !== 'object') return false;
  const ws = value as Workspace;
  return (
    typeof ws.teamKey === 'string' &&
    typeof ws.nextNumber === 'number' &&
    typeof ws.issues === 'object' &&
    ws.issues !== null &&
    typeof ws.members === 'object' &&
    typeof ws.labels === 'object' &&
    Object.values(ws.issues).every(
      (i) => i && typeof i.id === 'string' && typeof i.title === 'string' && Array.isArray(i.labelIds),
    )
  );
}

function parseEnvelope(raw: string | null): Workspace | null {
  if (raw === null) return null;
  const parsed = JSON.parse(raw) as Partial<Envelope>;
  const migrated = migrate(parsed);
  if (!migrated || !isWorkspace(migrated.data)) throw new Error('Stored workspace has an unexpected shape');
  return migrated.data;
}

/** Upgrades older envelopes. Version 1 is the first schema, so only shape checks happen today. */
export function migrate(env: Partial<Envelope>): Envelope | null {
  if (typeof env.v !== 'number') return null;
  if (env.v > SCHEMA_VERSION) throw new Error(`Saved by a newer version (v${env.v})`);
  return env as Envelope;
}

export function load(storage: StorageLike): LoadResult {
  let primaryError: string | null = null;
  try {
    const data = parseEnvelope(storage.getItem(STORAGE_KEY));
    if (data) return { kind: 'loaded', data };
  } catch (e) {
    primaryError = e instanceof Error ? e.message : 'Unreadable data';
  }
  if (primaryError === null) {
    return { kind: 'fresh' };
  }
  try {
    const backup = parseEnvelope(storage.getItem(BACKUP_KEY));
    if (backup) return { kind: 'recovered', data: backup, reason: primaryError };
  } catch {
    // fall through to reset
  }
  return { kind: 'reset', reason: primaryError };
}

export type SaveResult = { ok: true } | { ok: false; reason: 'quota' | 'unavailable' };

export function save(storage: StorageLike, data: Workspace, tabId: string, now: number): SaveResult {
  const envelope: Envelope = { v: SCHEMA_VERSION, savedAt: now, tabId, data };
  const json = JSON.stringify(envelope);
  try {
    const previous = storage.getItem(STORAGE_KEY);
    storage.setItem(STORAGE_KEY, json);
    // Keep the last good copy so a later corrupted write can be recovered.
    if (previous !== null) {
      try {
        storage.setItem(BACKUP_KEY, previous);
      } catch {
        storage.removeItem(BACKUP_KEY);
      }
    }
    return { ok: true };
  } catch (e) {
    if (e instanceof DOMException && (e.name === 'QuotaExceededError' || e.code === 22)) {
      return { ok: false, reason: 'quota' };
    }
    return { ok: false, reason: 'unavailable' };
  }
}

export function safeStorage(): StorageLike | null {
  try {
    const probe = '__cln_probe__';
    window.localStorage.setItem(probe, probe);
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return null;
  }
}

export interface SyncMessage {
  type: 'workspace';
  tabId: string;
  savedAt: number;
  data: Workspace;
}

export function openChannel(onMessage: (msg: SyncMessage) => void): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  const channel = new BroadcastChannel('cln.sync');
  channel.onmessage = (event: MessageEvent<SyncMessage>) => {
    if (event.data?.type === 'workspace' && isWorkspace(event.data.data)) onMessage(event.data);
  };
  return channel;
}
