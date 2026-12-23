import type { ConversationMessage, Finding } from './types';

const DB_NAME = 'scrubroom-optin-v1';
const STORE_NAME = 'workspace';
const KEY = 'session';

export interface SavedWorkspace {
  messages: ConversationMessage[];
  findings: Finding[];
  savedAt: string;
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
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB.'));
  });
}

export async function saveWorkspaceOptIn(data: SavedWorkspace): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(data, KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to save workspace locally.'));
    });
  } finally {
    db.close();
  }
}

export async function loadWorkspaceOptIn(): Promise<SavedWorkspace | null> {
  if (typeof indexedDB === 'undefined') return null;
  const db = await openDb();
  try {
    return await new Promise<SavedWorkspace | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(KEY);
      req.onsuccess = () => resolve((req.result as SavedWorkspace | undefined) ?? null);
      req.onerror = () => reject(req.error ?? new Error('Failed to load saved workspace.'));
    });
  } finally {
    db.close();
  }
}

export async function clearAllLocalData(): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase(DB_NAME);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error('Failed to delete local workspace database.'));
    req.onblocked = () => resolve();
  });
}
