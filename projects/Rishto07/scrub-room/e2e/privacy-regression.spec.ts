import { expect, test } from '@playwright/test';

const DB_NAME = 'scrubroom-optin-v1';

async function readSavedSession(page: import('@playwright/test').Page) {
  return page.evaluate(async (dbName) => {
    if (typeof indexedDB.databases === 'function') {
      const dbs = await indexedDB.databases();
      if (!dbs.some((d) => d.name === dbName)) {
        return { exists: false, session: null };
      }
    }
    return new Promise<{ exists: boolean; session: { messages?: Array<{ content: string }>; findings?: Array<Record<string, unknown>> } | null }>((resolve) => {
      const req = indexedDB.open(dbName, 1);
      req.onsuccess = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('workspace')) {
          db.close();
          resolve({ exists: false, session: null });
          return;
        }
        const tx = db.transaction('workspace', 'readonly');
        const getReq = tx.objectStore('workspace').get('session');
        getReq.onsuccess = () => {
          const val = (getReq.result as { messages?: Array<{ content: string }>; findings?: Array<Record<string, unknown>> } | undefined) ?? null;
          db.close();
          resolve({ exists: true, session: val });
        };
        getReq.onerror = () => {
          db.close();
          resolve({ exists: false, session: null });
        };
      };
      req.onerror = () => resolve({ exists: false, session: null });
    });
  }, DB_NAME);
}

test.describe('ScrubRoom real-browser privacy regressions', () => {
  test('opt-in IndexedDB omits raw findings[].value and deletes cleanly when persistence is disabled', async ({ page }) => {
    const fakeSecret = 'sk-e2ePersistSecret000000000000000000000';
    await page.goto('/');

    await page.getByRole('button', { name: 'Privacy settings' }).click();
    await page.getByLabel('Enable local IndexedDB persistence').check();
    await page.getByRole('button', { name: 'Close privacy dialog' }).click();

    await page.locator('#transcript-input').fill(`### User\nToken: ${fakeSecret}\n\n### Assistant\nRotate it.`);
    await page.getByRole('button', { name: 'Analyze transcript' }).click();
    await expect(page.getByTestId('review-canvas')).toBeVisible();

    await expect.poll(async () => {
      const state = await readSavedSession(page);
      return Boolean(state.session?.messages?.length);
    }).toBe(true);

    const saved = await readSavedSession(page);
    expect(saved.session?.findings?.length).toBeGreaterThan(0);
    expect('value' in (saved.session?.findings?.[0] ?? {})).toBe(false);

    // Disable persistence -> must delete DB and show truthful toast.
    await page.getByRole('button', { name: 'Privacy settings' }).click();
    await page.getByLabel('Enable local IndexedDB persistence').uncheck();
    await expect(page.getByText(/persistence disabled and saved local indexeddb data deleted/i)).toBeVisible();

    const afterDisable = await readSavedSession(page);
    expect(afterDisable.exists).toBe(false);

    await page.reload();
    await expect(page.getByRole('heading', { name: /prepare ai transcripts/i })).toBeVisible();
    const afterReload = await readSavedSession(page);
    expect(afterReload.exists).toBe(false);
  });

  test('Clear workspace deletes persisted IndexedDB transcript and stays absent after reload', async ({ page }) => {
    const fakeSecret = 'sk-e2eClearSecret00000000000000000000000';
    await page.goto('/');

    await page.getByRole('button', { name: 'Privacy settings' }).click();
    await page.getByLabel('Enable local IndexedDB persistence').check();
    await page.getByRole('button', { name: 'Close privacy dialog' }).click();

    await page.locator('#transcript-input').fill(`### User\nToken: ${fakeSecret}\n\n### Assistant\nRotate it.`);
    await page.getByRole('button', { name: 'Analyze transcript' }).click();
    await expect.poll(async () => (await readSavedSession(page)).session?.messages?.length ?? 0).toBeGreaterThan(0);

    await page.getByRole('button', { name: 'Privacy settings' }).click();
    await page.getByRole('button', { name: /clear workspace/i }).click();
    await expect(page.getByText(/workspace cleared from memory and local indexeddb/i)).toBeVisible();

    await page.reload();
    const afterReload = await readSavedSession(page);
    expect(afterReload.exists).toBe(false);
  });

  test('surfaces honest warning when another open IndexedDB connection blocks deletion', async ({ page }) => {
    const fakeSecret = 'sk-e2eBlockedSecret000000000000000000000';
    await page.goto('/');

    await page.getByRole('button', { name: 'Privacy settings' }).click();
    await page.getByLabel('Enable local IndexedDB persistence').check();
    await page.getByRole('button', { name: 'Close privacy dialog' }).click();

    await page.locator('#transcript-input').fill(`### User\nToken: ${fakeSecret}\n\n### Assistant\nOk.`);
    await page.getByRole('button', { name: 'Analyze transcript' }).click();
    await expect.poll(async () => (await readSavedSession(page)).session?.messages?.length ?? 0).toBeGreaterThan(0);

    // Hold open an external DB connection that ignores versionchange (simulates another tab).
    await page.evaluate(async (dbName) => {
      await new Promise<void>((resolve, reject) => {
        const req = indexedDB.open(dbName, 1);
        req.onsuccess = () => {
          (window as unknown as { __blockerDb?: IDBDatabase }).__blockerDb = req.result;
          resolve();
        };
        req.onerror = () => reject(req.error);
      });
    }, DB_NAME);

    await page.getByRole('button', { name: 'Privacy settings' }).click();
    await page.getByLabel('Enable local IndexedDB persistence').uncheck();
    await expect(page.getByText(/close other scrubroom tabs/i)).toBeVisible();

    // Clean up blocker handle so browser context tears down smoothly.
    await page.evaluate(() => {
      const w = window as unknown as { __blockerDb?: IDBDatabase };
      w.__blockerDb?.close();
      delete w.__blockerDb;
    });
  });

  test('strips injected PNG tEXt metadata chunk in real browser Canvas export', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Screenshots' }).click();

    // Build a valid PNG in browser, inject a tEXt chunk with secret author text, upload, export, inspect bytes.
    const dirtyPngBase64 = await page.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 32;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 64, 32);
      const bin = atob(c.toDataURL('image/png').split(',')[1]!);
      const orig = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i += 1) orig[i] = bin.charCodeAt(i);

      // Build PNG tEXt chunk: "Author\0SECRET_META_99"
      const enc = new TextEncoder();
      const type = enc.encode('tEXt');
      const data = enc.encode('Author\0SECRET_META_99');
      const crcBuf = new Uint8Array(type.length + data.length);
      crcBuf.set(type, 0);
      crcBuf.set(data, type.length);

      let crc = 0xffffffff;
      for (const byte of crcBuf) {
        crc ^= byte;
        for (let b = 0; b < 8; b += 1) {
          crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
        }
      }
      crc = (crc ^ 0xffffffff) >>> 0;

      const chunk = new Uint8Array(4 + 4 + data.length + 4);
      const view = new DataView(chunk.buffer);
      view.setUint32(0, data.length, false);
      chunk.set(type, 4);
      chunk.set(data, 8);
      view.setUint32(8 + data.length, crc, false);

      // Insert right after PNG signature (8) + IHDR chunk (4+4+13+4 = 25) = offset 33.
      const out = new Uint8Array(orig.length + chunk.length);
      out.set(orig.slice(0, 33), 0);
      out.set(chunk, 33);
      out.set(orig.slice(33), 33 + chunk.length);

      let s = '';
      for (const byte of out) s += String.fromCharCode(byte);
      return btoa(s);
    });

    // Sanity check input definitely contains SECRET_META_99.
    expect(Buffer.from(dirtyPngBase64, 'base64').toString('latin1')).toContain('SECRET_META_99');

    await page.locator('input[type="file"]').setInputFiles({
      name: 'meta-dirty.png',
      mimeType: 'image/png',
      buffer: Buffer.from(dirtyPngBase64, 'base64'),
    });

    await expect(page.getByTestId('screenshot-canvas')).toBeVisible();
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export image' }).click();
    const download = await downloadPromise;
    const path = await download.path();
    expect(path).not.toBeNull();
    const fs = await import('node:fs');
    const exportedText = fs.readFileSync(path!).toString('latin1');
    expect(exportedText).not.toContain('tEXt');
    expect(exportedText).not.toContain('SECRET_META_99');
  });
});
