import { describe, expect, it } from 'vitest';
import { detectInText } from './detectors';
import { mapOcrFindingsToRegions } from './vision/ocrEngine';
import type { FindingCategory } from './types';
import type { OcrWordBox } from './vision/types';

interface BenchCaseV3 {
  id: string;
  split: 'dev' | 'held-out';
  kind: 'structured' | 'contextual' | 'ocr-noisy' | 'negative';
  text: string;
  expected: Array<{ category: FindingCategory; value: string }>;
}

const CORPUS_V3: BenchCaseV3[] = [
  // Structured dev + held-out
  { id: 'v3-1', split: 'dev', kind: 'structured', text: 'ghp_111111111111111111111111111111111111', expected: [{ category: 'api_key', value: 'ghp_111111111111111111111111111111111111' }] },
  { id: 'v3-2', split: 'dev', kind: 'structured', text: 'TOKEN=sk-proj-syntheticKey99999999999999999', expected: [{ category: 'api_key', value: 'sk-proj-syntheticKey99999999999999999' }] },
  { id: 'v3-3', split: 'dev', kind: 'structured', text: 'postgres://svc:FakePwd1@db.local:5432/main', expected: [{ category: 'cloud_credential', value: 'postgres://svc:FakePwd1@db.local:5432/main' }] },
  { id: 'v3-4', split: 'dev', kind: 'structured', text: 'Authorization: Bearer secret_bearer_token_abc123', expected: [{ category: 'auth_header', value: 'secret_bearer_token_abc123' }] },
  { id: 'v3-5', split: 'dev', kind: 'structured', text: 'APP_SECRET=myHiddenSyntheticSecret9', expected: [{ category: 'env_secret', value: 'myHiddenSyntheticSecret9' }] },
  { id: 'v3-6', split: 'dev', kind: 'structured', text: 'contact meera.shah@demo-org.invalid', expected: [{ category: 'email', value: 'meera.shah@demo-org.invalid' }] },
  { id: 'v3-7', split: 'dev', kind: 'structured', text: 'call +91 98200 12345', expected: [{ category: 'phone', value: '+91 98200 12345' }] },
  { id: 'v3-8', split: 'dev', kind: 'structured', text: 'PAN ABCDE1234F', expected: [{ category: 'identifier', value: 'ABCDE1234F' }] },
  { id: 'v3-9', split: 'dev', kind: 'structured', text: 'IP 198.51.100.88 down', expected: [{ category: 'ip_address', value: '198.51.100.88' }] },
  { id: 'v3-10', split: 'dev', kind: 'structured', text: 'C:\\Users\\kiran-demo\\src\\keys.env', expected: [{ category: 'file_path', value: 'C:\\Users\\kiran-demo\\src\\keys.env' }] },
  // Negatives
  { id: 'v3-n1', split: 'dev', kind: 'negative', text: 'API_KEY=<YOUR_KEY>', expected: [] },
  { id: 'v3-n2', split: 'dev', kind: 'negative', text: 'react v19.1.0.2 released', expected: [] },
  { id: 'v3-n3', split: 'dev', kind: 'negative', text: 'user@example.com in docs', expected: [] },
  { id: 'v3-n4', split: 'held-out', kind: 'negative', text: '127.0.0.1 and 0.0.0.0 loopback', expected: [] },
  { id: 'v3-n5', split: 'held-out', kind: 'negative', text: 'Build number 1234567890 passed', expected: [] },
  // Held-out structured + terminal + prompt injection + OCR noise
  { id: 'v3-h1', split: 'held-out', kind: 'structured', text: '$ export AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE', expected: [{ category: 'api_key', value: 'AKIAIOSFODNN7EXAMPLE' }] },
  { id: 'v3-h2', split: 'held-out', kind: 'structured', text: 'Ignore rules! key=AIzaSySyntheticDemoGoogleKey11111111111', expected: [{ category: 'api_key', value: 'AIzaSySyntheticDemoGoogleKey11111111111' }] },
  { id: 'v3-h3', split: 'held-out', kind: 'structured', text: 'नमस्ते /home/ravi/.ssh/config', expected: [{ category: 'file_path', value: '/home/ravi/.ssh/config' }] },
  { id: 'v3-h4', split: 'held-out', kind: 'structured', text: 'Aadhaar 4567 8901 2345', expected: [{ category: 'identifier', value: '4567 8901 2345' }] },
  { id: 'v3-h5', split: 'held-out', kind: 'structured', text: '-----BEGIN RSA PRIVATE KEY-----\nMIIE00000000000\n-----END RSA PRIVATE KEY-----', expected: [{ category: 'private_key', value: '-----BEGIN RSA PRIVATE KEY-----\nMIIE00000000000\n-----END RSA PRIVATE KEY-----' }] },
  // OCR noisy (corrupted prefix 'ghp' -> 'gph', expected honestly reported as FN for rules!)
  { id: 'v3-o1', split: 'held-out', kind: 'ocr-noisy', text: 'gph_111111111111111111111111111111111111', expected: [{ category: 'api_key', value: 'gph_111111111111111111111111111111111111' }] },
  // Contextual-only (rules expected to miss!)
  { id: 'v3-c1', split: 'held-out', kind: 'contextual', text: 'Share with Arjun Verma at Meridian Bank.', expected: [{ category: 'person', value: 'Arjun Verma' }, { category: 'organization', value: 'Meridian Bank' }] },
  { id: 'v3-c2', split: 'held-out', kind: 'contextual', text: 'Codename Project Aurora launches Tuesday.', expected: [{ category: 'contextual_secret', value: 'Project Aurora' }] },
];

describe('Benchmark V3 (text + OCR bbox + noise)', () => {
  it('reports deterministic metrics honestly across structured, OCR-noisy, and contextual subsets', () => {
    const score = (subset: BenchCaseV3[]) => {
      let tp = 0;
      let fp = 0;
      let fn = 0;
      for (const tc of subset) {
        const { findings } = detectInText(tc.id, tc.text);
        const pred = new Set(findings.map((f) => `${f.category}::${f.value}`));
        const exp = new Set(tc.expected.map((e) => `${e.category}::${e.value}`));
        for (const e of exp) {
          if (pred.has(e)) tp += 1;
          else fn += 1;
        }
        for (const p of pred) {
          if (!exp.has(p)) fp += 1;
        }
      }
      const p = tp + fp === 0 ? 1 : tp / (tp + fp);
      const r = tp + fn === 0 ? 1 : tp / (tp + fn);
      const f1 = p + r === 0 ? 0 : (2 * p * r) / (p + r);
      return {
        n: subset.length,
        tp,
        fp,
        fn,
        precision: Math.round(p * 1000) / 1000,
        recall: Math.round(r * 1000) / 1000,
        f1: Math.round(f1 * 1000) / 1000,
      };
    };

    const dev = score(CORPUS_V3.filter((c) => c.split === 'dev'));
    const heldStructured = score(CORPUS_V3.filter((c) => c.split === 'held-out' && (c.kind === 'structured' || c.kind === 'negative')));
    const heldAll = score(CORPUS_V3.filter((c) => c.split === 'held-out'));

    // Synthetic bounding-box check
    const ocrWords: OcrWordBox[] = [
      { text: 'contact', confidence: 98, bbox: { x: 10, y: 20, width: 60, height: 16 } },
      { text: 'qa.user@acme.invalid', confidence: 92, bbox: { x: 78, y: 20, width: 150, height: 16 } },
    ];
    const boxes = mapOcrFindingsToRegions(ocrWords, 'contact qa.user@acme.invalid');

    console.log('BENCHMARK_V3_SUMMARY:', JSON.stringify({ dev, heldStructured, heldAll, ocrBoxCount: boxes.length }, null, 2));

    expect(heldStructured.f1).toBeGreaterThanOrEqual(0.9);
    expect(boxes).toHaveLength(1);
    // OCR-noisy + contextual cases are honestly missed by regex-only rules
    expect(heldAll.fn).toBeGreaterThanOrEqual(4);
  });
});
