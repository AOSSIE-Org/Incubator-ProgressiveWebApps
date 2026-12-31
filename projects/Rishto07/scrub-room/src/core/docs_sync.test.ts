import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '../..');

describe('security and privacy documentation accuracy', () => {
  it('SECURITY.md documents every external origin in index.html CSP and omits upgrade-insecure-requests', () => {
    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const securityMd = fs.readFileSync(path.join(ROOT, 'SECURITY.md'), 'utf8');

    const cspMatch = indexHtml.match(/http-equiv="Content-Security-Policy"\s+content="([^"]+)"/i);
    expect(cspMatch).not.toBeNull();
    const csp = cspMatch![1]!;

    // Must NOT include upgrade-insecure-requests, which can break local http://127.0.0.1:11434 Ollama.
    expect(csp).not.toContain('upgrade-insecure-requests');

    const urls = csp.match(/https?:\/\/[^\s;]+/g) ?? [];
    expect(urls.length).toBeGreaterThan(0);
    for (const url of urls) {
      expect(securityMd).toContain(url);
    }
  });

  it('PrivacyModal does not falsely claim zero cloud requests in this version', () => {
    const modal = fs.readFileSync(path.join(ROOT, 'src/components/PrivacyModal.tsx'), 'utf8');
    expect(modal.toLowerCase()).not.toContain('zero cloud requests in this version');
    expect(modal.toLowerCase()).toContain('plaintext');
  });

  it('App.tsx clears IndexedDB on both disable toggle and Clear workspace', () => {
    const app = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
    const clearCalls = app.match(/clearAllLocalData\(\)/g) ?? [];
    // Expected: handleTogglePersist(false), handleClearLocalData, handleClearWorkspace.
    expect(clearCalls.length).toBeGreaterThanOrEqual(3);
  });
});
