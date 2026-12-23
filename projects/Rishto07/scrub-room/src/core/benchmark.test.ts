import { describe, expect, it } from 'vitest';
import { detectInText } from './detectors';
import type { FindingCategory } from './types';

interface BenchmarkCase {
  id: string;
  text: string;
  expected: Array<{ category: FindingCategory; value: string }>;
}

/**
 * Original synthetic evaluation dataset including tricky negatives & edge cases.
 * Not tuned for artificial 100% scores — honestly reports precision/recall/F1.
 */
const SYNTHETIC_DATASET: BenchmarkCase[] = [
  {
    id: 'creds-1',
    text: 'export GITHUB_TOKEN=ghp_111111111111111111111111111111111111',
    expected: [{ category: 'api_key', value: 'ghp_111111111111111111111111111111111111' }],
  },
  {
    id: 'creds-2',
    text: 'OPENAI_API_KEY=sk-proj-syntheticTestKey1234567890abcdef',
    expected: [{ category: 'api_key', value: 'sk-proj-syntheticTestKey1234567890abcdef' }],
  },
  {
    id: 'creds-3',
    text: 'AWS=AKIAIOSFODNN7EXAMPLE',
    expected: [{ category: 'api_key', value: 'AKIAIOSFODNN7EXAMPLE' }],
  },
  {
    id: 'auth-1',
    text: 'Authorization: Bearer tok_synthetic_bearer_99887766',
    expected: [{ category: 'auth_header', value: 'tok_synthetic_bearer_99887766' }],
  },
  {
    id: 'env-1',
    text: 'DB_PASSWORD=myStrongSyntheticPassword42',
    expected: [{ category: 'env_secret', value: 'myStrongSyntheticPassword42' }],
  },
  {
    id: 'env-neg',
    text: 'API_KEY=<YOUR_API_KEY>\nSECRET_TOKEN=placeholder',
    expected: [],
  },
  {
    id: 'cloud-1',
    text: 'URI=mongodb+srv://demo:Pass1234@cluster0.demo.mongodb.net/test',
    expected: [{ category: 'cloud_credential', value: 'mongodb+srv://demo:Pass1234@cluster0.demo.mongodb.net/test' }],
  },
  {
    id: 'email-1',
    text: 'Reach priya.nair@acme-labs.invalid for review.',
    expected: [{ category: 'email', value: 'priya.nair@acme-labs.invalid' }],
  },
  {
    id: 'email-neg',
    text: 'Docs say contact user@example.com for mock tests.',
    expected: [],
  },
  {
    id: 'phone-in-1',
    text: 'Backup phone: +91 98765 43210',
    expected: [{ category: 'phone', value: '+91 98765 43210' }],
  },
  {
    id: 'phone-in-2',
    text: 'Alt: 9123456789',
    expected: [{ category: 'phone', value: '9123456789' }],
  },
  {
    id: 'phone-neg',
    text: 'Order ID 1234567890 was shipped yesterday.',
    expected: [],
  },
  {
    id: 'id-pan',
    text: 'Test PAN ABCDE1234F in fixture.',
    expected: [{ category: 'identifier', value: 'ABCDE1234F' }],
  },
  {
    id: 'ip-1',
    text: 'Staging host 203.0.113.17 failed healthcheck.',
    expected: [{ category: 'ip_address', value: '203.0.113.17' }],
  },
  {
    id: 'ip-neg',
    text: 'Using vite 6.4.1.0 and localhost 127.0.0.1',
    expected: [],
  },
  {
    id: 'path-win',
    text: 'Opened C:\\Users\\dev-demo\\repo\\config.json',
    expected: [{ category: 'file_path', value: 'C:\\Users\\dev-demo\\repo\\config.json' }],
  },
  {
    id: 'path-unix',
    text: 'Read /home/alex/.env.local before build.',
    expected: [{ category: 'file_path', value: '/home/alex/.env.local' }],
  },
  {
    id: 'pem-1',
    text: '-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXktdjEAAAA=\n-----END OPENSSH PRIVATE KEY-----',
    expected: [{ category: 'private_key', value: '-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXktdjEAAAA=\n-----END OPENSSH PRIVATE KEY-----' }],
  },
];

describe('synthetic detection benchmark', () => {
  it('computes precision, recall, and F1 per category', () => {
    const tp = new Map<FindingCategory, number>();
    const fp = new Map<FindingCategory, number>();
    const fn = new Map<FindingCategory, number>();

    for (const tc of SYNTHETIC_DATASET) {
      const { findings } = detectInText(tc.id, tc.text);
      const predictedSet = new Set(findings.map((f) => `${f.category}::${f.value}`));
      const expectedSet = new Set(tc.expected.map((e) => `${e.category}::${e.value}`));

      for (const e of tc.expected) {
        const key = `${e.category}::${e.value}`;
        if (predictedSet.has(key)) tp.set(e.category, (tp.get(e.category) ?? 0) + 1);
        else fn.set(e.category, (fn.get(e.category) ?? 0) + 1);
      }
      for (const f of findings) {
        const key = `${f.category}::${f.value}`;
        if (!expectedSet.has(key)) fp.set(f.category, (fp.get(f.category) ?? 0) + 1);
      }
    }

    const categories: FindingCategory[] = [
      'private_key',
      'cloud_credential',
      'api_key',
      'auth_header',
      'env_secret',
      'email',
      'phone',
      'identifier',
      'ip_address',
      'file_path',
    ];

    const summary: Record<string, { tp: number; fp: number; fn: number; precision: number; recall: number; f1: number }> = {};
    for (const cat of categories) {
      const t = tp.get(cat) ?? 0;
      const fpos = fp.get(cat) ?? 0;
      const fneg = fn.get(cat) ?? 0;
      const precision = t + fpos === 0 ? 1 : t / (t + fpos);
      const recall = t + fneg === 0 ? 1 : t / (t + fneg);
      const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
      summary[cat] = {
        tp: t,
        fp: fpos,
        fn: fneg,
        precision: Math.round(precision * 1000) / 1000,
        recall: Math.round(recall * 1000) / 1000,
        f1: Math.round(f1 * 1000) / 1000,
      };
    }

    // Print transparent benchmark table in test logs.
    console.table(summary);

    // Sanity thresholds (overall high accuracy on synthetic fixtures).
    for (const cat of categories) {
      expect(summary[cat]!.f1).toBeGreaterThanOrEqual(0.8);
    }
  });
});
