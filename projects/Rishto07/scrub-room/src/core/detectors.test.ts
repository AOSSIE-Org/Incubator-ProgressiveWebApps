import { describe, expect, it } from 'vitest';
import { detectInText, isValidIpv4, MAX_SCAN_CHARS_PER_MESSAGE } from './detectors';
import { PseudonymSession, applyRedactionsToText } from './pseudonymizer';

describe('deterministic detectors', () => {
  it('detects synthetic API keys, JWT, connection URI, PEM key, and env secret', () => {
    const sample = [
      'KEY=sk-syntheticDemoKey0000000000000000000000',
      'GH=ghp_000000000000000000000000000000000000',
      'DB=postgres://demo:SyntheticPass99@db.local:5432/app',
      'JWT=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJkZW1vIn0.syntheticSig12345',
      'Authorization: Bearer super_secret_synthetic_token_1234',
      'MY_PASSWORD=supersecretpassword1',
      '-----BEGIN RSA PRIVATE KEY-----\nMIIEowIBAAKCAQEA00000000\n-----END RSA PRIVATE KEY-----',
    ].join('\n');

    const { findings } = detectInText('m1', sample);
    const categories = new Set(findings.map((f) => f.category));
    expect(categories.has('api_key')).toBe(true);
    expect(categories.has('cloud_credential')).toBe(true);
    expect(categories.has('auth_header')).toBe(true);
    expect(categories.has('env_secret')).toBe(true);
    expect(categories.has('private_key')).toBe(true);
  });

  it('detects Indian phone formats and avoids false positives on version numbers', () => {
    const sample = 'Call +91 98765 43210 or 09876543210 or 9876543210. Using react v18.2.0.1 and node 1.2.3.4';
    const { findings } = detectInText('m1', sample);
    const phones = findings.filter((f) => f.category === 'phone');
    expect(phones.length).toBe(3);
    const ips = findings.filter((f) => f.category === 'ip_address');
    expect(ips.length).toBe(0);
  });

  it('validates IPv4 correctly and ignores loopback', () => {
    expect(isValidIpv4('198.51.100.42')).toBe(true);
    expect(isValidIpv4('999.1.1.1')).toBe(false);
    expect(isValidIpv4('192.168.01.1')).toBe(false);
    const { findings } = detectInText('m1', 'Localhost 127.0.0.1 vs staging 198.51.100.42');
    expect(findings.filter((f) => f.category === 'ip_address').map((f) => f.value)).toEqual(['198.51.100.42']);
  });

  it('ignores placeholder env values and example.com emails', () => {
    const sample = 'API_KEY=<YOUR_API_KEY>\nTOKEN=placeholder\nEmail user@example.com vs real@acme-corp.invalid';
    const { findings } = detectInText('m1', sample);
    expect(findings.filter((f) => f.category === 'env_secret').length).toBe(0);
    expect(findings.filter((f) => f.category === 'email').map((f) => f.value)).toEqual(['real@acme-corp.invalid']);
  });

  it('handles Unicode text and preserves exact UTF-16 offsets', () => {
    const sample = 'नमस्ते 🚀 contact dev.alpha@acme-corp.invalid today at /home/alex/secret.env';
    const { findings } = detectInText('m1', sample);
    for (const f of findings) {
      expect(sample.slice(f.start, f.end)).toBe(f.value);
    }
    expect(findings.some((f) => f.category === 'email')).toBe(true);
    expect(findings.some((f) => f.category === 'file_path')).toBe(true);
  });

  it('resolves overlapping findings deterministically without duplicate ranges', () => {
    const sample = 'DATABASE_URL=postgres://user:pass9999@host:5432/db';
    const { findings } = detectInText('m1', sample);
    for (let i = 1; i < findings.length; i += 1) {
      expect(findings[i]!.start).toBeGreaterThanOrEqual(findings[i - 1]!.end);
    }
  });

  it('safely truncates oversized input beyond safety cap', () => {
    const huge = 'a'.repeat(MAX_SCAN_CHARS_PER_MESSAGE + 1000);
    const res = detectInText('m1', huge);
    expect(res.truncated).toBe(true);
  });
});

describe('pseudonymiser', () => {
  it('assigns consistent tokens to repeated values and distinct tokens to distinct values', () => {
    const session = new PseudonymSession();
    expect(session.getToken('email', 'a@acme.invalid')).toBe('[EMAIL_001]');
    expect(session.getToken('email', 'b@acme.invalid')).toBe('[EMAIL_002]');
    expect(session.getToken('email', 'a@acme.invalid')).toBe('[EMAIL_001]');
    expect(session.size()).toBe(2);
  });

  it('preserves surrounding Markdown and code blocks when applying accepted redactions', () => {
    const text = '```env\nTOKEN=ghp_000000000000000000000000000000000000\n```';
    const { findings } = detectInText('m1', text);
    const session = new PseudonymSession();
    const out = applyRedactionsToText(text, findings, session);
    expect(out).toBe('```env\nTOKEN=[SECRET_001]\n```');
  });
});
