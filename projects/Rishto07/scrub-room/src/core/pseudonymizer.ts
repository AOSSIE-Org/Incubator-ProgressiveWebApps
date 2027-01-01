import { CATEGORY_META, type ConversationMessage, type Finding, type FindingCategory } from './types';

/**
 * In-memory deterministic pseudonymiser.
 * Identical values within the same category map to identical placeholders across a session.
 * The reverse map is NEVER exported or persisted to disk.
 */
export class PseudonymSession {
  private readonly valueToToken = new Map<string, string>();
  private readonly counters = new Map<FindingCategory, number>();

  getToken(category: FindingCategory, rawValue: string): string {
    const key = `${category}\u0000${rawValue}`;
    const existing = this.valueToToken.get(key);
    if (existing) return existing;

    const next = (this.counters.get(category) ?? 0) + 1;
    this.counters.set(category, next);
    const prefix = CATEGORY_META[category].placeholderPrefix;
    const token = `[${prefix}_${String(next).padStart(3, '0')}]`;
    this.valueToToken.set(key, token);
    return token;
  }

  size(): number {
    return this.valueToToken.size;
  }
}

export function applyRedactionsToText(
  text: string,
  findingsForMessage: Finding[],
  session: PseudonymSession,
): string {
  const accepted = findingsForMessage
    .filter((f) => f.status === 'accepted' && f.start >= 0 && f.end > f.start && f.end <= text.length)
    .sort((a, b) => a.start - b.start);

  if (accepted.length === 0) return text;

  let out = '';
  let cursor = 0;

  for (const f of accepted) {
    if (f.start < cursor) {
      // Skip overlapping span already covered by an earlier accepted redaction.
      continue;
    }
    out += text.slice(cursor, f.start);
    const currentSlice = text.slice(f.start, f.end);
    out += session.getToken(f.category, currentSlice);
    cursor = f.end;
  }

  out += text.slice(cursor);
  return out;
}

export function sanitizeMessages(
  messages: ConversationMessage[],
  findings: Finding[],
): { sanitizedMessages: ConversationMessage[]; uniquePlaceholderCount: number } {
  const session = new PseudonymSession();
  const byMessage = new Map<string, Finding[]>();
  for (const f of findings) {
    const list = byMessage.get(f.messageId) ?? [];
    list.push(f);
    byMessage.set(f.messageId, list);
  }

  const sanitizedMessages = messages.map((msg) => ({
    ...msg,
    content: applyRedactionsToText(msg.content, byMessage.get(msg.id) ?? [], session),
  }));

  return {
    sanitizedMessages,
    uniquePlaceholderCount: session.size(),
  };
}
