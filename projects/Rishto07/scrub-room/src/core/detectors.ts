import {
  CATEGORY_META,
  type ConfidenceLevel,
  type ConversationMessage,
  type DetectionResult,
  type Finding,
  type FindingCategory,
} from './types';

export const MAX_SCAN_CHARS_PER_MESSAGE = 250_000;
export const MAX_TOTAL_FINDINGS = 5_000;

export interface DetectOptions {
  /** When true, do not suppress RFC example domains (@example.com / .org / .net). */
  includeExampleDomains?: boolean;
}

interface DetectorRule {
  id: string;
  category: FindingCategory;
  confidence: ConfidenceLevel;
  priority: number;
  reason: string;
  pattern: () => RegExp;
  /** Return [start, end] of the sensitive span relative to the full regex match, or null to skip. */
  extractSpan?: (match: RegExpExecArray) => [number, number] | null;
  validate?: (value: string, fullText: string, absStart: number, absEnd: number, options?: DetectOptions) => boolean;
}

const PRIVATE_EXAMPLE_EMAIL_DOMAINS = new Set(['example.com', 'example.org', 'example.net', 'test.local']);

export function isValidIpv4(ip: string): boolean {
  const parts = ip.split('.');
  if (parts.length !== 4) return false;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return false;
    const n = Number(part);
    if (n < 0 || n > 255) return false;
    if (part.length > 1 && part.startsWith('0')) return false;
  }
  return true;
}

function isLikelyVersionNumber(fullText: string, start: number, end: number): boolean {
  const before = fullText.slice(Math.max(0, start - 10), start).toLowerCase();
  if (/(?:v|ver|version|node|python|react|vite)\s*[:=@-]?$/.test(before)) return true;
  const after = fullText.slice(end, Math.min(fullText.length, end + 4));
  if (/^-\w/.test(after)) return true;
  return false;
}

function isValidIndianPhone(digits: string): boolean {
  // Normalize 10-digit mobile starting with 6-9, or 91 + 10 digits, or 0 + 10 digits
  if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) return true;
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]\d{9}$/.test(digits.slice(2))) return true;
  if (digits.length === 11 && digits.startsWith('0') && /^[6-9]\d{9}$/.test(digits.slice(1))) return true;
  return false;
}

function isLikelyPlaceholderValue(val: string): boolean {
  const trimmed = val.trim().replace(/^["']|["']$/g, '').toLowerCase();
  if (!trimmed) return true;
  if (/^(?:your[_-]|<|\$\{|xxx+|placeholder|changeme|example|dummy|sample|none|null|true|false|\*+|\[.+\]$)/.test(trimmed)) {
    return true;
  }
  return false;
}

function isValidLuhn(digits: string): boolean {
  if (!/^\d{13,19}$/.test(digits)) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

function hasCardLabelContext(fullText: string, start: number): boolean {
  const before = fullText.slice(Math.max(0, start - 60), start).toLowerCase();
  return /(?:card\s*number|credit\s*card|debit\s*card|payment\s*(?:card|method)|pan\s*[:=])/.test(before);
}

function extractCapturedValueSpan(match: RegExpExecArray, groupIndex = 1): [number, number] | null {
  const rawVal = match[groupIndex];
  if (!rawVal) return null;
  const trimmed = rawVal.trim();
  if (!trimmed) return null;
  const relStart = match[0].lastIndexOf(trimmed);
  return relStart >= 0 ? [relStart, relStart + trimmed.length] : null;
}

export function maskPreview(value: string): string {
  const clean = value.replace(/\s+/g, ' ').trim();
  if (clean.length <= 6) return '••••';
  return `${clean.slice(0, 3)}••••${clean.slice(-2)}`;
}

/**
 * Original deterministic detector rules designed to avoid catastrophic backtracking.
 */
const DETECTOR_RULES: DetectorRule[] = [
  {
    id: 'pem-private-key',
    category: 'private_key',
    confidence: 'high',
    priority: 100,
    reason: 'PEM private key block',
    pattern: () => /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----[\s\S]{10,8000}?-----END (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/g,
  },
  {
    id: 'connection-uri-creds',
    category: 'cloud_credential',
    confidence: 'high',
    priority: 95,
    reason: 'Connection URI with embedded credentials',
    pattern: () => /\b(?:postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|redis|rediss|amqp|amqps):\/\/[^/\s:@'"]+:[^/\s@'"]+@[^\s'"`<>]+/gi,
  },
  {
    id: 'github-token',
    category: 'api_key',
    confidence: 'high',
    priority: 92,
    reason: 'GitHub personal/OAuth access token',
    pattern: () => /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,255}\b|\bgithub_pat_[A-Za-z0-9_]{22,255}\b/g,
  },
  {
    id: 'aws-access-key',
    category: 'api_key',
    confidence: 'high',
    priority: 92,
    reason: 'AWS access key ID format',
    pattern: () => /\b(?:AKIA|ASIA|ABIA|ACCA)[0-9A-Z]{16}\b/g,
  },
  {
    id: 'openai-anthropic-key',
    category: 'api_key',
    confidence: 'high',
    priority: 92,
    reason: 'LLM provider API key format',
    pattern: () => /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{20,160}\b/g,
  },
  {
    id: 'google-api-key',
    category: 'api_key',
    confidence: 'high',
    priority: 92,
    reason: 'Google API key format',
    pattern: () => /\bAIza[0-9A-Za-z_-]{35}\b/g,
  },
  {
    id: 'slack-token',
    category: 'api_key',
    confidence: 'high',
    priority: 90,
    reason: 'Slack token format',
    pattern: () => /\bxox[baprs]-[0-9A-Za-z-]{10,120}\b/g,
  },
  {
    id: 'stripe-key',
    category: 'api_key',
    confidence: 'high',
    priority: 90,
    reason: 'Stripe secret/restricted key format',
    pattern: () => /\b(?:sk|rk)_(?:live|test)_[0-9A-Za-z]{16,120}\b/g,
  },
  {
    id: 'jwt-token',
    category: 'api_key',
    confidence: 'high',
    priority: 88,
    reason: 'JSON Web Token (JWT)',
    pattern: () => /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
  },
  {
    id: 'url-query-token',
    category: 'api_key',
    confidence: 'high',
    priority: 87,
    reason: 'URL query parameter containing a secret or token',
    pattern: () => /[?&](?:api_?key|access_?token|auth_?token|token|secret|signature|sig|X-Amz-Signature|X-Goog-Signature)=([^&\s'"`<>#]{8,256})/gi,
    extractSpan: (m) => {
      const val = m[1];
      if (!val) return null;
      const relStart = m[0].lastIndexOf(val);
      return relStart >= 0 ? [relStart, relStart + val.length] : null;
    },
    validate: (val) => !isLikelyPlaceholderValue(val),
  },
  {
    id: 'auth-header',
    category: 'auth_header',
    confidence: 'high',
    priority: 86,
    reason: 'HTTP authentication header value',
    pattern: () => /\b(?:Authorization|X-API-Key|Proxy-Authorization)\s*:\s*(?:(?:Bearer|Basic|Token)\s+)?([^\s'"`\r\n,;}]{8,300})/gi,
    extractSpan: (m) => {
      const val = m[1];
      if (!val) return null;
      const relStart = m[0].lastIndexOf(val);
      return relStart >= 0 ? [relStart, relStart + val.length] : null;
    },
    validate: (val) => !isLikelyPlaceholderValue(val),
  },
  {
    id: 'env-secret-assignment',
    category: 'env_secret',
    confidence: 'medium',
    priority: 82,
    reason: 'Environment variable secret assignment',
    pattern: () => /\b([A-Z][A-Z0-9_]{1,40}(?:API_KEY|SECRET_KEY|ACCESS_KEY|AUTH_TOKEN|PRIVATE_KEY|SECRET|TOKEN|PASSWORD|PASSWD|PWD|DSN|CLIENT_SECRET))\s*[:=]\s*["']?([^\s"'`\r\n,;}{]{6,200})["']?/g,
    extractSpan: (m) => {
      const val = m[2];
      if (!val) return null;
      const relStart = m[0].lastIndexOf(val);
      return relStart >= 0 ? [relStart, relStart + val.length] : null;
    },
    validate: (val) => !isLikelyPlaceholderValue(val),
  },
  {
    id: 'email',
    category: 'email',
    confidence: 'high',
    priority: 70,
    reason: 'Email address',
    pattern: () => /\b[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9.-]{1,190}\.[A-Za-z]{2,24}\b/g,
    validate: (val, _fullText, _start, _end, options) => {
      if (options?.includeExampleDomains) return true;
      const domain = val.split('@')[1]?.toLowerCase() ?? '';
      return !PRIVATE_EXAMPLE_EMAIL_DOMAINS.has(domain);
    },
  },
  {
    id: 'credit-card-number',
    category: 'identifier',
    confidence: 'high',
    priority: 85,
    reason: 'Credit/debit card number (Luhn or labeled card context)',
    pattern: () => /\b(?:\d[ -]*?){13,19}\b/g,
    validate: (val, fullText, start) => {
      const digits = val.replace(/\D/g, '');
      if (digits.length < 13 || digits.length > 19) return false;
      if (isValidLuhn(digits)) return true;
      return hasCardLabelContext(fullText, start);
    },
  },
  {
    id: 'indian-pan',
    category: 'identifier',
    confidence: 'medium',
    priority: 72,
    reason: 'Indian PAN identifier pattern',
    pattern: () => /\b[A-Z]{5}[0-9]{4}[A-Z]\b/g,
  },
  {
    id: 'us-ssn',
    category: 'identifier',
    confidence: 'medium',
    priority: 72,
    reason: 'US SSN / National ID pattern (incl. 000-XX-XXXX test format)',
    pattern: () => /\b(?!666|9\d\d)\d{3}-(?!00)\d{2}-(?!0000)\d{4}\b/g,
  },
  {
    id: 'form-full-name',
    category: 'person',
    confidence: 'high',
    priority: 71,
    reason: 'Person name / signature field value',
    pattern: () => /\b(?:FULL\s+NAME|CARDHOLDER\s+NAME|EMERGENCY\s+CONTACT(?:\s+NAME)?|PRINTED\s+SIGNATURE|SIGNATURE)\s*:\s*(?:\r?\n[ \t]*)?([A-Za-z][A-Za-z .,'-]{1,60}?)(?=\s*(?:\(|\r?\n|$))/gi,
    extractSpan: (m) => extractCapturedValueSpan(m, 1),
    validate: (val) => !isLikelyPlaceholderValue(val) && val.trim().length >= 2,
  },
  {
    id: 'form-medical-note',
    category: 'contextual_secret',
    confidence: 'high',
    priority: 71,
    reason: 'Medical condition / health note field value',
    pattern: () => /\b(?:MEDICAL\s+CONDITION(?:\s+NOTE)?|DIAGNOSIS|ALLERGIES|ALLERGY|HEALTH\s+NOTE)\s*:\s*(?:\r?\n[ \t]*)?([^\r\n]{2,120})/gi,
    extractSpan: (m) => extractCapturedValueSpan(m, 1),
    validate: (val) => !isLikelyPlaceholderValue(val),
  },
  {
    id: 'form-dob-date',
    category: 'identifier',
    confidence: 'high',
    priority: 71,
    reason: 'Date of birth / date signed field value',
    pattern: () => /\b(?:DATE\s+OF\s+BIRTH|DOB|BIRTH\s*DATE|DATE\s+SIGNED|Date)(?:\s*\([^)]*\))?\s*:\s*(?:\r?\n[ \t]*)?(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}-\d{2}-\d{2}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},\s*\d{4})/gi,
    extractSpan: (m) => extractCapturedValueSpan(m, 1),
  },
  {
    id: 'form-expiry-date',
    category: 'identifier',
    confidence: 'high',
    priority: 71,
    reason: 'Card expiry date field value',
    pattern: () => /\b((?:0[1-9]|1[0-2])\/\d{2}(?:\d{2})?)\b/g,
    validate: (_val, fullText, start) => {
      const before = fullText.slice(Math.max(0, start - 90), start).toLowerCase();
      return /(?:expiry|exp(?:iration)?|valid\s+thru)/.test(before);
    },
  },
  {
    id: 'form-cvv',
    category: 'identifier',
    confidence: 'high',
    priority: 71,
    reason: 'Card security code (CVV/CVC) field value',
    pattern: () => /\b(\d{3,4})\b/g,
    validate: (val, fullText, start) => {
      if (val.length === 4 && /^(?:19|20)\d{2}$/.test(val)) return false;
      const before = fullText.slice(Math.max(0, start - 90), start).toLowerCase();
      return /(?:security\s+code|\bcvv2?\b|\bcvc2?\b)/.test(before);
    },
  },
  {
    id: 'form-zip-postal',
    category: 'location',
    confidence: 'medium',
    priority: 69,
    reason: 'ZIP / postal code field value',
    pattern: () => /\b(\d{5}(?:-\d{4})?)\b/g,
    validate: (_val, fullText, start) => {
      const before = fullText.slice(Math.max(0, start - 90), start).toLowerCase();
      return /(?:\bzip\b|\bpostal\b)/.test(before);
    },
  },
  {
    id: 'form-street-address',
    category: 'location',
    confidence: 'high',
    priority: 70,
    reason: 'Street / residential address',
    pattern: () => /\b\d{1,6}\s+[A-Za-z0-9 .'-]{2,50}\s(?:Street|St\.?|Avenue|Ave\.?|Terrace|Ter\.?|Road|Rd\.?|Boulevard|Blvd\.?|Drive|Dr\.?|Lane|Ln\.?|Way|Court|Ct\.?)(?:,\s*(?:Apt|Suite|Ste|Unit|#)\.?\s*[A-Za-z0-9-]+)?(?:,\s*[A-Za-z .'-]+,\s*[A-Z]{2}\s+\d{5}(?:-\d{4})?)?/gi,
  },
  {
    id: 'indian-aadhaar-formatted',
    category: 'identifier',
    confidence: 'medium',
    priority: 68,
    reason: '12-digit Aadhaar-like grouped identifier',
    pattern: () => /\b[2-9]\d{3}\s\d{4}\s\d{4}\b/g,
  },
  {
    id: 'phone-indian',
    category: 'phone',
    confidence: 'medium',
    priority: 66,
    reason: 'Indian phone number format',
    pattern: () => /(?<!\d)(?:\+91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g,
    validate: (val) => isValidIndianPhone(val.replace(/\D/g, '')),
  },
  {
    id: 'phone-international',
    category: 'phone',
    confidence: 'medium',
    priority: 64,
    reason: 'International phone number format',
    pattern: () => /(?<!\w)\+\d{1,3}[\s.-]?(?:\(\d{1,4}\)[\s.-]?)?\d{2,5}[\s.-]?\d{3,5}(?:[\s.-]?\d{2,5})?(?!\d)/g,
    validate: (val) => {
      const digits = val.replace(/\D/g, '');
      return digits.length >= 10 && digits.length <= 15;
    },
  },
  {
    id: 'ipv4',
    category: 'ip_address',
    confidence: 'medium',
    priority: 60,
    reason: 'IPv4 address',
    pattern: () => /\b(?:\d{1,3}\.){3}\d{1,3}\b/g,
    validate: (val, fullText, start, end) => {
      if (!isValidIpv4(val)) return false;
      if (val === '127.0.0.1' || val === '0.0.0.0') return false;
      if (isLikelyVersionNumber(fullText, start, end)) return false;
      return true;
    },
  },
  {
    id: 'ipv6',
    category: 'ip_address',
    confidence: 'medium',
    priority: 58,
    reason: 'IPv6 address',
    pattern: () => /\b(?:[0-9a-fA-F]{1,4}:){4,7}[0-9a-fA-F]{1,4}\b/g,
  },
  {
    id: 'windows-user-path',
    category: 'file_path',
    confidence: 'high',
    priority: 55,
    reason: 'Windows user-specific local path',
    pattern: () => /[A-Za-z]:\\Users\\[^\\/:*?"<>|\r\n\s]+(?:\\[^\r\n"'`<>|]+)*/g,
  },
  {
    id: 'unix-home-path',
    category: 'file_path',
    confidence: 'high',
    priority: 55,
    reason: 'Unix/macOS user home path',
    pattern: () => /(?<![A-Za-z0-9:/])\/(?:home|Users)\/[A-Za-z0-9._-]+(?:\/[^\s"'`<>|)\]]+)*/g,
  },
  {
    id: 'sensitive-dotfile-path',
    category: 'file_path',
    confidence: 'medium',
    priority: 52,
    reason: 'Sensitive credential/config file path',
    pattern: () => /(?:~|\$HOME|%USERPROFILE%)[\\/](?:\.ssh|\.aws|\.config|\.env|\.npmrc|\.gitconfig)(?:[\\/][^\s"'`<>|]+)?/g,
  },
];

interface RawCandidate {
  detectorId: string;
  category: FindingCategory;
  confidence: ConfidenceLevel;
  priority: number;
  reason: string;
  start: number;
  end: number;
  value: string;
}

function resolveOverlaps(candidates: RawCandidate[]): RawCandidate[] {
  // Prefer higher priority, then longer span, then earlier start.
  const sorted = [...candidates].sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    const lenDiff = b.end - b.start - (a.end - a.start);
    if (lenDiff !== 0) return lenDiff;
    return a.start - b.start;
  });

  const accepted: RawCandidate[] = [];
  for (const cand of sorted) {
    const overlaps = accepted.some((acc) => cand.start < acc.end && cand.end > acc.start);
    if (!overlaps) {
      accepted.push(cand);
    }
  }

  return accepted.sort((a, b) => a.start - b.start);
}

export function detectInText(
  messageId: string,
  rawText: string,
  options?: DetectOptions,
): { findings: Finding[]; truncated: boolean } {
  const truncated = rawText.length > MAX_SCAN_CHARS_PER_MESSAGE;
  const text = truncated ? rawText.slice(0, MAX_SCAN_CHARS_PER_MESSAGE) : rawText;
  const candidates: RawCandidate[] = [];
  const seenKeys = new Set<string>();

  for (const rule of DETECTOR_RULES) {
    const regex = rule.pattern();
    let match: RegExpExecArray | null;
    while ((match = regex.exec(text)) !== null) {
      if (match[0].length === 0) {
        regex.lastIndex += 1;
        continue;
      }
      const span: [number, number] | null = rule.extractSpan
        ? rule.extractSpan(match)
        : [0, match[0].length];
      if (!span) continue;
      const absStart = match.index + span[0];
      const absEnd = match.index + span[1];
      if (absEnd <= absStart) continue;
      const value = text.slice(absStart, absEnd);
      if (rule.validate && !rule.validate(value, text, absStart, absEnd, options)) {
        continue;
      }
      const dedupeKey = `${absStart}:${absEnd}:${rule.category}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);
      candidates.push({
        detectorId: rule.id,
        category: rule.category,
        confidence: rule.confidence,
        priority: rule.priority,
        reason: rule.reason,
        start: absStart,
        end: absEnd,
        value,
      });
      if (candidates.length >= MAX_TOTAL_FINDINGS) break;
    }
    if (candidates.length >= MAX_TOTAL_FINDINGS) break;
  }

  const resolved = resolveOverlaps(candidates);
  const findings: Finding[] = resolved.map((c, idx) => ({
    id: `${messageId}:f:${idx}:${c.start}:${c.end}`,
    messageId,
    detectorId: c.detectorId,
    category: c.category,
    start: c.start,
    end: c.end,
    confidence: c.confidence,
    status: CATEGORY_META[c.category].defaultAccepted ? 'accepted' : 'pending',
    maskedPreview: maskPreview(c.value),
    reason: c.reason,
    value: c.value,
  }));

  return { findings, truncated };
}

export function detectInMessages(messages: ConversationMessage[], options?: DetectOptions): DetectionResult {
  const startMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const findings: Finding[] = [];
  let scannedChars = 0;
  let truncated = false;
  const byCategory: Record<string, number> = {};

  for (const msg of messages) {
    scannedChars += msg.content.length;
    const res = detectInText(msg.id, msg.content, options);
    if (res.truncated) truncated = true;
    for (const f of res.findings) {
      findings.push(f);
      byCategory[f.category] = (byCategory[f.category] ?? 0) + 1;
      if (findings.length >= MAX_TOTAL_FINDINGS) {
        truncated = true;
        break;
      }
    }
    if (findings.length >= MAX_TOTAL_FINDINGS) break;
  }

  const endMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    findings,
    stats: {
      durationMs: Math.max(0, Math.round((endMs - startMs) * 100) / 100),
      scannedChars,
      truncated,
      totalFindings: findings.length,
      byCategory,
    },
  };
}

export function getDetectorCatalog(): Array<{ id: string; category: FindingCategory; confidence: ConfidenceLevel; reason: string }> {
  return DETECTOR_RULES.map((r) => ({
    id: r.id,
    category: r.category,
    confidence: r.confidence,
    reason: r.reason,
  }));
}
