import { describe, expect, it } from 'vitest';
import {
  clearAllLocalData,
  loadWorkspaceOptIn,
  restoreFindingsFromStorage,
  sanitizeFindingsForStorage,
  saveWorkspaceOptIn,
} from './storage';
import type { ConversationMessage, Finding } from './types';

function makeFixture(): { messages: ConversationMessage[]; findings: Finding[] } {
  const secret = 'sk-syntheticSecretValue000000000000000000';
  const messages: ConversationMessage[] = [
    { id: 'm1', role: 'user', content: `Here is my key: ${secret} end.` },
  ];
  const start = messages[0]!.content.indexOf(secret);
  const findings: Finding[] = [
    {
      id: 'm1:f:0',
      messageId: 'm1',
      detectorId: 'openai-anthropic-key',
      category: 'api_key',
      start,
      end: start + secret.length,
      confidence: 'high',
      status: 'accepted',
      maskedPreview: 'sk-••••00',
      reason: 'LLM provider API key format',
      value: secret,
    },
  ];
  return { messages, findings };
}

function installFakeIndexedDb(options: {
  store?: Map<string, unknown>;
  deleteOutcome?: 'success' | 'blocked' | 'error';
  openDelayMs?: number;
}) {
  const store = options.store ?? new Map<string, unknown>();
  const outcome = options.deleteOutcome ?? 'success';
  const delay = options.openDelayMs ?? 0;
  let putCount = 0;

  const fakeIndexedDb = {
    open: () => {
      const req: Record<string, unknown> = { result: null, error: null };
      const fire = () => {
        req.result = {
          objectStoreNames: { contains: () => true },
          createObjectStore: () => undefined,
          close: () => undefined,
          onversionchange: null,
          transaction: () => {
            const tx: Record<string, unknown> = {};
            const objStore = {
              put: (val: unknown, key: string) => {
                putCount += 1;
                store.set(key, val);
                queueMicrotask(() => (tx.oncomplete as (() => void) | undefined)?.());
              },
              get: (key: string) => {
                const getReq: Record<string, unknown> = { result: store.get(key) };
                queueMicrotask(() => (getReq.onsuccess as (() => void) | undefined)?.());
                return getReq;
              },
            };
            tx.objectStore = () => objStore;
            return tx;
          },
        };
        (req.onsuccess as (() => void) | undefined)?.();
      };
      if (delay > 0) setTimeout(fire, delay);
      else queueMicrotask(fire);
      return req;
    },
    deleteDatabase: () => {
      const req: Record<string, unknown> = {};
      queueMicrotask(() => {
        if (outcome === 'success') {
          store.clear();
          (req.onsuccess as (() => void) | undefined)?.();
        } else if (outcome === 'blocked') {
          (req.onblocked as (() => void) | undefined)?.();
        } else {
          (req.onerror as (() => void) | undefined)?.();
        }
      });
      return req;
    },
  };

  const prev = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB');
  Object.defineProperty(globalThis, 'indexedDB', { value: fakeIndexedDb, configurable: true });
  return {
    store,
    getPutCount: () => putCount,
    restore: () => {
      if (prev) Object.defineProperty(globalThis, 'indexedDB', prev);
      else delete (globalThis as Record<string, unknown>).indexedDB;
    },
  };
}

describe('storage persistence hygiene, deletion outcomes & race safety', () => {
  it('strips redundant raw finding values before persistence', () => {
    const { findings } = makeFixture();
    const persisted = sanitizeFindingsForStorage(findings);
    expect(persisted).toHaveLength(1);
    expect('value' in persisted[0]!).toBe(false);
    expect(persisted[0]!.maskedPreview).toBe('sk-••••00');
  });

  it('recomputes finding value deterministically from message slice on load', () => {
    const { messages, findings } = makeFixture();
    const persisted = sanitizeFindingsForStorage(findings);
    const restored = restoreFindingsFromStorage(messages, persisted);
    expect(restored[0]!.value).toBe('sk-syntheticSecretValue000000000000000000');
  });

  it('loads legacy records that still contain raw finding values safely', () => {
    const { messages, findings } = makeFixture();
    const legacy = [{ ...findings[0]!, value: 'sk-legacyValueFromOldRecord' }];
    const restored = restoreFindingsFromStorage(messages, legacy);
    expect(restored[0]!.value).toBe('sk-syntheticSecretValue000000000000000000');
  });

  it('falls back to legacy value safely when message slice is unavailable', () => {
    const { findings } = makeFixture();
    const restored = restoreFindingsFromStorage([], findings);
    expect(restored[0]!.value).toBe('sk-syntheticSecretValue000000000000000000');
  });

  it('saves without raw value, restores cleanly, and returns deleted on success', async () => {
    const { messages, findings } = makeFixture();
    const env = installFakeIndexedDb({ deleteOutcome: 'success' });
    try {
      const saved = await saveWorkspaceOptIn({ messages, findings, savedAt: '2026-12-31T00:00:00.000Z' });
      expect(saved).toBe(true);
      const raw = env.store.get('session') as { findings: Array<Record<string, unknown>> };
      expect('value' in raw.findings[0]!).toBe(false);

      const restored = await loadWorkspaceOptIn();
      expect(restored?.messages).toHaveLength(1);
      expect(restored?.findings[0]!.value).toBe('sk-syntheticSecretValue000000000000000000');

      const del = await clearAllLocalData();
      expect(del).toEqual({ status: 'deleted' });
      expect(env.store.size).toBe(0);
    } finally {
      env.restore();
    }
  });

  it('returns explicit blocked status when deletion is blocked by another connection', async () => {
    const { messages, findings } = makeFixture();
    const env = installFakeIndexedDb({ deleteOutcome: 'blocked' });
    try {
      await saveWorkspaceOptIn({ messages, findings, savedAt: '2026-12-31T00:00:00.000Z' });
      const del = await clearAllLocalData();
      expect(del.status).toBe('blocked');
      if (del.status !== 'deleted') {
        expect(del.message).toMatch(/close other scrubroom tabs/i);
      }
      expect(env.store.size).toBe(1);
    } finally {
      env.restore();
    }
  });

  it('returns explicit error status when deletion fails', async () => {
    const env = installFakeIndexedDb({ deleteOutcome: 'error' });
    try {
      const del = await clearAllLocalData();
      expect(del.status).toBe('error');
      if (del.status !== 'deleted') {
        expect(del.message).toMatch(/may still remain/i);
      }
    } finally {
      env.restore();
    }
  });

  it('prevents an async save racing with clearAllLocalData from recreating deleted data', async () => {
    const { messages, findings } = makeFixture();
    const env = installFakeIndexedDb({ deleteOutcome: 'success', openDelayMs: 25 });
    try {
      const savePromise = saveWorkspaceOptIn({ messages, findings, savedAt: '2026-12-31T00:00:00.000Z' });
      const deletePromise = clearAllLocalData();
      const [saveResult, deleteResult] = await Promise.all([savePromise, deletePromise]);

      expect(saveResult).toBe(false);
      expect(deleteResult).toEqual({ status: 'deleted' });
      expect(env.getPutCount()).toBe(0);
      expect(env.store.size).toBe(0);
    } finally {
      env.restore();
    }
  });
});
