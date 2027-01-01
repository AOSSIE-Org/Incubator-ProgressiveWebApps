import type { ConversationMessage, ImportResult, MessageRole } from './types';

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024; // 5 MB safety limit

let idCounter = 0;
function makeId(): string {
  idCounter += 1;
  return `msg-${idCounter}-${Date.now().toString(36)}`;
}

function normalizeRole(raw: unknown): MessageRole {
  if (typeof raw !== 'string') return 'unknown';
  const r = raw.trim().toLowerCase();
  if (r === 'user' || r === 'human' || r === 'prompt' || r === 'me') return 'user';
  if (r === 'assistant' || r === 'ai' || r === 'model' || r === 'bot' || r === 'response' || r === 'claude' || r === 'gpt') {
    return 'assistant';
  }
  if (r === 'system') return 'system';
  return 'unknown';
}

function extractTextContent(value: unknown): string | null {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) {
    const parts: string[] = [];
    for (const item of value) {
      if (typeof item === 'string') parts.push(item);
      else if (item && typeof item === 'object' && 'text' in item && typeof item.text === 'string') {
        parts.push(item.text);
      }
    }
    return parts.length > 0 ? parts.join('\n') : null;
  }
  return null;
}

function parseJsonConversation(raw: string): ImportResult | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  const warnings: string[] = [];

  // Format 1: Top-level array of { role, content }
  if (Array.isArray(parsed)) {
    const messages: ConversationMessage[] = [];
    for (let i = 0; i < parsed.length; i += 1) {
      const entry = parsed[i];
      if (!entry || typeof entry !== 'object') {
        warnings.push(`Skipped non-object entry at index ${i}.`);
        continue;
      }
      const obj = entry as Record<string, unknown>;
      const content = extractTextContent(obj.content ?? obj.text ?? obj.message);
      if (content === null) {
        warnings.push(`Skipped entry ${i} without readable text content.`);
        continue;
      }
      messages.push({
        id: makeId(),
        role: normalizeRole(obj.role ?? obj.author ?? obj.sender),
        content,
        sourceLabel: typeof obj.role === 'string' ? obj.role : undefined,
      });
    }
    if (messages.length > 0) {
      return { messages, format: 'json-array', warnings };
    }
    throw new Error('JSON array did not contain any messages with a readable "content", "text", or "message" field.');
  }

  // Format 2: Object with { messages: [...] }
  if (parsed && typeof parsed === 'object' && 'messages' in parsed && Array.isArray((parsed as Record<string, unknown>).messages)) {
    const list = (parsed as { messages: unknown[] }).messages;
    const messages: ConversationMessage[] = [];
    for (let i = 0; i < list.length; i += 1) {
      const entry = list[i];
      if (!entry || typeof entry !== 'object') {
        warnings.push(`Skipped non-object message at index ${i}.`);
        continue;
      }
      const obj = entry as Record<string, unknown>;
      const content = extractTextContent(obj.content ?? obj.text ?? obj.parts);
      if (content === null) {
        warnings.push(`Skipped message ${i} without readable text content.`);
        continue;
      }
      messages.push({
        id: makeId(),
        role: normalizeRole(obj.role ?? obj.author ?? obj.sender),
        content,
        sourceLabel: typeof obj.role === 'string' ? obj.role : undefined,
      });
    }
    if (messages.length > 0) {
      return { messages, format: 'json-messages', warnings };
    }
    throw new Error('JSON "messages" field did not contain any readable text messages.');
  }

  throw new Error('Unsupported JSON structure. Expected an array of { role, content } or an object with a "messages" array.');
}

const HEADING_ROLE_RE = /^#{1,3}\s+(User|Human|Prompt|Assistant|AI|Model|Response|System)\b[:\s-]*$/i;
const PREFIX_ROLE_RE = /^(User|Human|Prompt|Assistant|AI|Model|Response|System)\s*:\s?(.*)$/i;

function parseMarkdownHeadings(text: string): ImportResult | null {
  const lines = text.split('\n');
  let insideFence = false;
  const markers: Array<{ lineIdx: number; role: MessageRole; label: string }> = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? '';
    if (/^```|^~~~/.test(line.trim())) {
      insideFence = !insideFence;
      continue;
    }
    if (insideFence) continue;
    const m = HEADING_ROLE_RE.exec(line.trim());
    if (m && m[1]) {
      markers.push({ lineIdx: i, role: normalizeRole(m[1]), label: m[1] });
    }
  }

  if (markers.length < 2) return null;

  const messages: ConversationMessage[] = [];
  for (let i = 0; i < markers.length; i += 1) {
    const cur = markers[i]!;
    const nextIdx = markers[i + 1]?.lineIdx ?? lines.length;
    const content = lines.slice(cur.lineIdx + 1, nextIdx).join('\n').trim();
    messages.push({
      id: makeId(),
      role: cur.role,
      content,
      sourceLabel: cur.label,
    });
  }

  return { messages, format: 'markdown-headings', warnings: [] };
}

function parseRolePrefixes(text: string): ImportResult | null {
  const lines = text.split('\n');
  let insideFence = false;
  const messages: ConversationMessage[] = [];
  let current: ConversationMessage | null = null;
  let matchCount = 0;

  for (const line of lines) {
    if (/^```|^~~~/.test(line.trim())) {
      insideFence = !insideFence;
    }
    if (!insideFence) {
      const m = PREFIX_ROLE_RE.exec(line);
      if (m && m[1]) {
        matchCount += 1;
        if (current) messages.push({ ...current, content: current.content.trimEnd() });
        current = {
          id: makeId(),
          role: normalizeRole(m[1]),
          content: m[2] ?? '',
          sourceLabel: m[1],
        };
        continue;
      }
    }
    if (current) {
      current.content += `\n${line}`;
    } else if (line.trim().length > 0) {
      // Unlabeled text before first role marker — fall back if not clearly structured.
      return null;
    }
  }

  if (current) messages.push({ ...current, content: current.content.trimEnd() });
  if (matchCount < 2 || messages.length === 0) return null;

  return { messages, format: 'role-prefixes', warnings: [] };
}

export function importConversationText(rawInput: string, filename?: string): ImportResult {
  const byteLength = new TextEncoder().encode(rawInput).byteLength;
  if (byteLength > MAX_IMPORT_BYTES) {
    throw new Error(`Input exceeds the ${Math.round(MAX_IMPORT_BYTES / (1024 * 1024))} MB local safety limit.`);
  }

  const normalized = rawInput.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (normalized.trim().length === 0) {
    throw new Error('Cannot import an empty transcript.');
  }

  const lowerName = (filename ?? '').toLowerCase();
  const looksLikeJson = lowerName.endsWith('.json') || /^[[{]/.test(normalized.trim());
  if (looksLikeJson) {
    const jsonRes = parseJsonConversation(normalized);
    if (jsonRes) return jsonRes;
  }

  const headingRes = parseMarkdownHeadings(normalized);
  if (headingRes) return headingRes;

  const prefixRes = parseRolePrefixes(normalized);
  if (prefixRes) return prefixRes;

  return {
    messages: [
      {
        id: makeId(),
        role: 'user',
        content: normalized.trim(),
        sourceLabel: 'Imported text',
      },
    ],
    format: 'plain-text',
    warnings: ['No multi-turn role markers detected. Imported as a single message; you can split or adjust roles manually.'],
  };
}
