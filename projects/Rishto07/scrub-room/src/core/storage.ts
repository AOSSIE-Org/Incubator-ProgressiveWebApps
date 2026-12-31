import type { ConversationMessage, Finding } from './types';

const DB_NAME = 'scrubroom-optin-v1';
const STORE_NAME = 'workspace';
const KEY = 'session';

/**
 * Persisted finding shape omits redundant raw `value`.
 * On load, `value` is recomputed deterministically from `messages[msg].content.slice(start, end)`.
 * Legacy records that still contain `value` are loaded safely and migrated on next save.
 */
export type PersistedFinding = Omit<Finding, 'value'> & { value?: string };

export interface SavedWorkspace {
  messages: ConversationMessage[];
  findings: PersistedFinding[];
  savedAt: string;
}

export interface RestoredWorkspace {
  messages: ConversationMessage[];
  findings: Finding[];
  savedAt: string;
}

export type DeleteLocalDataResult =
  | { status: 'deleted' }
  | { status: 'blocked'; message: string }
  | { status: 'error'; message: string };

/**
 * Synchronization strategy for IndexedDB lifecycle:
 * 1. `writeEpoch` increments synchronously the moment `clearAllLocalData()` is invoked.
 *    Any `saveWorkspaceOptIn()` started before that call observes a stale epoch and
 *    aborts without opening or writing to the database.
 * 2. `opQueue` serializes all `openDb -> transaction -> close` and `deleteDatabase`
 *    operations so an in-flight write completes (or aborts) before `deleteDatabase` runs.
 * 3. `activeDb` tracks the current tab's connection so deletion closes it first.
 */
let writeEpoch = 0;
let opQueue: Promise<unknown> = Promise.resolve();
let activeDb: IDBDatabase | null = null;

function enqueue<T>(fn: () => Promise<T>): Promise<T> {
  const next = opQueue.then(fn, fn);
  opQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

export function sanitizeFindingsForStorage(findings: Finding[]): PersistedFinding[] {
  return findings.map(({ value: _omitted, ...rest }) => {
    void _omitted;
    return rest;
  });
}

export function restoreFindingsFromStorage(
  messages: ConversationMessage[],
  persisted: PersistedFinding[],
): Finding[] {
  const byId = new Map<string, ConversationMessage>();
  for (const m of messages) byId.set(m.id, m);

  return persisted.map((raw) => {
    const msg = byId.get(raw.messageId);
    const computedValue =
      msg && raw.start >= 0 && raw.end >= raw.start && raw.end <= msg.content.length
        ? msg.content.slice(raw.start, raw.end)
        : (raw.value ?? '');
    return {
      ...raw,
      value: computedValue,
    };
  });
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      // If another tab requests deletion, close promptly so deletion is not blocked.
      db.onversionchange = () => {
        try {
          db.close();
        } finally {
          if (activeDb === db) activeDb = null;
        }
      };
      activeDb = db;
      resolve(db);
    };
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB.'));
  });
}

function closeDb(db: IDBDatabase | null): void {
  if (!db) return;
  try {
    db.close();
  } finally {
    if (activeDb === db) activeDb = null;
  }
}

export async function saveWorkspaceOptIn(data: {
  messages: ConversationMessage[];
  findings: Finding[];
  savedAt: string;
}): Promise<boolean> {
  if (typeof indexedDB === 'undefined') return false;
  const capturedEpoch = writeEpoch;

  return enqueue(async () => {
    if (capturedEpoch !== writeEpoch) return false;
    const payload: SavedWorkspace = {
      messages: data.messages,
      findings: sanitizeFindingsForStorage(data.findings),
      savedAt: data.savedAt,
    };
    const db = await openDb();
    try {
      if (capturedEpoch !== writeEpoch) return false;
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(payload, KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Failed to save workspace locally.'));
      });
      return true;
    } finally {
      closeDb(db);
    }
  });
}

export async function loadWorkspaceOptIn(): Promise<RestoredWorkspace | null> {
  if (typeof indexedDB === 'undefined') return null;

  return enqueue(async () => {
    const db = await openDb();
    try {
      const raw = await new Promise<SavedWorkspace | null>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(KEY);
        req.onsuccess = () => resolve((req.result as SavedWorkspace | undefined) ?? null);
        req.onerror = () => reject(req.error ?? new Error('Failed to load saved workspace.'));
      });
      if (!raw || !Array.isArray(raw.messages) || !Array.isArray(raw.findings)) {
        return null;
      }
      return {
        messages: raw.messages,
        findings: restoreFindingsFromStorage(raw.messages, raw.findings),
        savedAt: raw.savedAt,
      };
    } finally {
      closeDb(db);
    }
  });
}

export async function clearAllLocalData(): Promise<DeleteLocalDataResult> {
  if (typeof indexedDB === 'undefined') return { status: 'deleted' };
  // Synchronously invalidate any pending writes queued before this deletion request.
  writeEpoch += 1;

  return enqueue(async () => {
    closeDb(activeDb);
    return new Promise<DeleteLocalDataResult>((resolve) => {
      let settled = false;
      const finish = (res: DeleteLocalDataResult) => {
        if (settled) return;
        settled = true;
        resolve(res);
      };
      try {
        const req = indexedDB.deleteDatabase(DB_NAME);
        req.onsuccess = () => finish({ status: 'deleted' });
        req.onblocked = () =>
          finish({
            status: 'blocked',
            message:
              'Saved local data may still remain because another ScrubRoom tab holds the database open. Close other ScrubRoom tabs and retry deletion.',
          });
        req.onerror = () =>
          finish({
            status: 'error',
            message:
              'Could not confirm deletion of saved local IndexedDB data. Saved data may still remain in this browser.',
          });
      } catch {
        finish({
          status: 'error',
          message:
            'Could not confirm deletion of saved local IndexedDB data. Saved data may still remain in this browser.',
        });
      }
    });
  });
}
