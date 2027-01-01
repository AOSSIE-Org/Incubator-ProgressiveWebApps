import { describe, expect, it } from 'vitest';
import { detectInText } from './detectors';
import type { FindingCategory } from './types';
import {
  mapOcrFindingsToRegions,
  shouldInvertForDarkMode,
  type OcrWordBox,
} from './vision';

interface SyntheticCase {
  id: string;
  text: string;
  expectedCategories: FindingCategory[];
  /** If true, detector should emit zero findings (negative/false-positive test). */
  expectClean?: boolean;
}

const CASES: SyntheticCase[] = [
  // 1–6: .env dumps & secret assignments
  { id: 'env-1', text: 'DATABASE_URL=postgres://admin:S3cr3tP4ss@db.internal:5432/prod', expectedCategories: ['cloud_credential'] },
  { id: 'env-2', text: 'OPENAI_API_KEY=sk-proj-1234567890abcdefghijklmnopqrstuvwx', expectedCategories: ['api_key'] },
  { id: 'env-3', text: `STRIPE_SECRET_KEY=sk_${'live'}_${'0'.repeat(24)}`, expectedCategories: ['api_key'] },
  { id: 'env-4', text: 'SLACK_BOT_TOKEN=xoxb-1234567890-1234567890-abcdefghijkl', expectedCategories: ['api_key'] },
  { id: 'env-5', text: 'REDIS_PASSWORD="superSecretRedisPassword99"', expectedCategories: ['env_secret'] },
  { id: 'env-6', text: 'AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE', expectedCategories: ['api_key'] },

  // 7–12: curl / HTTP headers / URL query tokens
  { id: 'curl-1', text: 'curl -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.sig1234567890" https://api.acme.internal/v1', expectedCategories: ['api_key'] },
  { id: 'curl-2', text: 'curl -H "X-API-Key: myInternalServiceKey987654" https://svc.acme.internal', expectedCategories: ['auth_header'] },
  { id: 'curl-3', text: 'GET https://storage.acme.internal/report.pdf?access_token=abc123def456ghi789', expectedCategories: ['api_key'] },
  { id: 'curl-4', text: 'GET https://bucket.acme.internal/obj?X-Amz-Signature=9f8e7d6c5b4a32109876', expectedCategories: ['api_key'] },
  { id: 'curl-5', text: 'GITHUB_TOKEN=ghp_1234567890abcdefghijklmnopqrstuvwx1234', expectedCategories: ['api_key'] },
  { id: 'curl-6', text: 'GOOGLE_KEY=AIzaSyA1234567890abcdefghijklmnopqrstuvw', expectedCategories: ['api_key'] },

  // 13–18: Stack traces & local paths (Windows / macOS / Linux)
  { id: 'path-1', text: 'at load (C:\\Users\\alice\\repo\\src\\config.ts:12:5)', expectedCategories: ['file_path'] },
  { id: 'path-2', text: 'Error reading /Users/bob/Documents/notes/key.txt', expectedCategories: ['file_path'] },
  { id: 'path-3', text: 'OSError: /home/charlie/app/.env missing', expectedCategories: ['file_path'] },
  { id: 'path-4', text: 'See ~/.ssh/id_rsa for auth setup', expectedCategories: ['file_path'] },
  { id: 'path-5', text: 'Connection timed out to 10.24.18.92:5432', expectedCategories: ['ip_address'] },
  { id: 'path-6', text: 'Reported by dev.alice@acme.invalid (+91 98765 43210)', expectedCategories: ['email', 'phone'] },

  // 19–24: Private keys, IDs, JSON configs
  { id: 'key-1', text: '-----BEGIN RSA PRIVATE KEY-----\nMIIEowIBAAKCAQEA0000000000\n-----END RSA PRIVATE KEY-----', expectedCategories: ['private_key'] },
  { id: 'id-1', text: 'Tax PAN: ABCDE1234F on file', expectedCategories: ['identifier'] },
  { id: 'id-2', text: 'SSN: 123-45-6789', expectedCategories: ['identifier'] },
  { id: 'json-1', text: '{"uri":"mongodb+srv://app:SecretPass123@cluster.acme.net/db"}', expectedCategories: ['cloud_credential'] },
  { id: 'json-2', text: '{"owner_email":"priya.sharma@corp.internal"}', expectedCategories: ['email'] },
  { id: 'ipv6-1', text: 'Peer IPv6: 2001:0db8:85a3:0000:0000:8a2e:0370:7334', expectedCategories: ['ip_address'] },

  // 25–30: Negative / false-positive control cases
  { id: 'fp-1', text: 'API_KEY=YOUR_API_KEY_HERE', expectedCategories: [], expectClean: true },
  { id: 'fp-2', text: 'Contact support@example.com for docs', expectedCategories: [], expectClean: true },
  { id: 'fp-3', text: 'Running node v20.11.1 on localhost 127.0.0.1:3000', expectedCategories: [], expectClean: true },
  { id: 'fp-4', text: 'PASSWORD=changeme', expectedCategories: [], expectClean: true },
  { id: 'fp-5', text: 'Commit a1b2c3d4e5f6789012345678901234567890abcd merged cleanly', expectedCategories: [], expectClean: true },
  { id: 'fp-6', text: 'const total = items.reduce((acc, x) => acc + x.price, 0);', expectedCategories: [], expectClean: true },
];

describe('30-case synthetic benchmark suite', () => {
  it('measures precision, recall, F1, latency per 10KB, and OCR dark/light accuracy', () => {
    let tp = 0;
    let fp = 0;
    let fn = 0;

    const totalChars = CASES.reduce((sum, c) => sum + c.text.length, 0);
    const start = performance.now();

    for (const c of CASES) {
      const { findings } = detectInText(c.id, c.text);
      const foundCats = new Set(findings.map((f) => f.category));

      if (c.expectClean) {
        if (foundCats.size > 0) fp += foundCats.size;
        continue;
      }

      for (const exp of c.expectedCategories) {
        if (foundCats.has(exp)) tp += 1;
        else fn += 1;
      }
      for (const found of foundCats) {
        if (!c.expectedCategories.includes(found)) fp += 1;
      }
    }

    const durationMs = performance.now() - start;
    const msPer10Kb = totalChars > 0 ? (durationMs / totalChars) * 10_000 : 0;
    const precision = tp + fp > 0 ? tp / (tp + fp) : 1;
    const recall = tp + fn > 0 ? tp / (tp + fn) : 1;
    const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

    // OCR dark/light fixture check
    const darkBuf = new Uint8ClampedArray(64 * 4).fill(20);
    const lightBuf = new Uint8ClampedArray(64 * 4).fill(240);
    const ocrWords: OcrWordBox[] = [
      { text: 'ghp_1234567890abcdefghijklmnopqrstuvwx1234', confidence: 91, lineIndex: 0, bbox: { x: 20, y: 20, width: 500, height: 32 } },
      { text: 'dev.alex@acme.invalid', confidence: 93, lineIndex: 1, bbox: { x: 20, y: 80, width: 260, height: 32 } },
    ];
    const ocrRegions = mapOcrFindingsToRegions(ocrWords, ocrWords.map((w) => w.text).join('\n'), { scaleX: 2, scaleY: 2, padding: 4 });

    console.info(
      'BENCHMARK_30_SUMMARY:',
      JSON.stringify({
        cases: CASES.length,
        tp,
        fp,
        fn,
        precision: Number(precision.toFixed(3)),
        recall: Number(recall.toFixed(3)),
        f1: Number(f1.toFixed(3)),
        durationMs: Number(durationMs.toFixed(2)),
        msPer10Kb: Number(msPer10Kb.toFixed(2)),
        ocrDarkInvert: shouldInvertForDarkMode(darkBuf),
        ocrLightInvert: shouldInvertForDarkMode(lightBuf),
        ocrRegionsDetected: ocrRegions.length,
        ocrExpectedRegions: 2,
      }),
    );

    expect(precision).toBeGreaterThanOrEqual(0.95);
    expect(recall).toBeGreaterThanOrEqual(0.95);
    expect(f1).toBeGreaterThanOrEqual(0.95);
    expect(shouldInvertForDarkMode(darkBuf)).toBe(true);
    expect(shouldInvertForDarkMode(lightBuf)).toBe(false);
    expect(ocrRegions).toHaveLength(2);
    expect(ocrRegions[0]!.rect).toEqual({ x: 6, y: 6, width: 258, height: 24 });
  });
});
