import { strToU8, unzipSync, zipSync } from 'fflate';
import { detectInText } from './detectors';
import { sanitizeMessages } from './pseudonymizer';
import type { ConversationMessage, ExportFileEntry, ExportPreview, ExportValidationIssue, Finding } from './types';

function roleToSuffix(role: ConversationMessage['role']): string {
  if (role === 'user') return 'prompt';
  if (role === 'assistant') return 'response';
  if (role === 'system') return 'system';
  return 'message';
}

export function buildExportPreview(messages: ConversationMessage[], findings: Finding[]): ExportPreview {
  const { sanitizedMessages } = sanitizeMessages(messages, findings);
  const issues: ExportValidationIssue[] = [];
  const files: ExportFileEntry[] = [];

  if (messages.length === 0) {
    issues.push({
      level: 'error',
      code: 'EMPTY_CONVERSATION',
      message: 'Add at least one message before exporting.',
    });
  }

  const unresolvedPendingCount = findings.filter((f) => f.status === 'pending').length;
  const acceptedRedactionCount = findings.filter((f) => f.status === 'accepted').length;

  let residualMatchCount = 0;
  let residualMediumCount = 0;
  let prevRole: ConversationMessage['role'] | null = null;

  sanitizedMessages.forEach((msg, index) => {
    const seq = String(index + 1).padStart(4, '0');
    const suffix = roleToSuffix(msg.role);
    const path = `prompts/${seq}-${suffix}.md`;
    const content = msg.content.replace(/\r\n/g, '\n');
    const bytes = strToU8(content).byteLength;

    if (msg.role === 'unknown') {
      issues.push({
        level: 'warning',
        code: 'UNKNOWN_ROLE',
        message: `Message ${seq} has an unknown role and will export as ${path}.`,
      });
    }

    if (prevRole === 'user' && msg.role === 'user') {
      issues.push({
        level: 'warning',
        code: 'CONSECUTIVE_USER',
        message: `Message ${seq} follows another user prompt without an assistant response (no response was invented).`,
      });
    } else if (prevRole === 'assistant' && msg.role === 'assistant') {
      issues.push({
        level: 'warning',
        code: 'CONSECUTIVE_ASSISTANT',
        message: `Message ${seq} follows another assistant response without a user prompt.`,
      });
    }
    prevRole = msg.role;

    // Residual scan on sanitised content for high- and medium-confidence patterns
    const residualFindings = detectInText(msg.id, content).findings;
    const residualHigh = residualFindings.filter((f) => f.confidence === 'high');
    const residualMedium = residualFindings.filter((f) => f.confidence === 'medium');
    if (residualHigh.length > 0) {
      residualMatchCount += residualHigh.length;
    }
    if (residualMedium.length > 0) {
      residualMediumCount += residualMedium.length;
    }

    files.push({
      path,
      role: msg.role,
      messageId: msg.id,
      content,
      bytes,
    });
  });

  if (unresolvedPendingCount > 0) {
    issues.push({
      level: 'warning',
      code: 'UNRESOLVED_PENDING',
      message: `${unresolvedPendingCount} detected finding(s) are still pending review.`,
    });
  }

  if (residualMatchCount > 0) {
    issues.push({
      level: 'warning',
      code: 'RESIDUAL_HIGH_CONFIDENCE',
      message: `${residualMatchCount} high-confidence pattern(s) still appear in the sanitised output (possibly rejected or nested).`,
    });
  }

  if (residualMediumCount > 0) {
    issues.push({
      level: 'warning',
      code: 'RESIDUAL_MEDIUM_CONFIDENCE',
      message: `${residualMediumCount} medium-confidence pattern(s) (e.g. env secrets, phones, IDs, or IPs) still appear in the sanitised output.`,
    });
  }

  return {
    files,
    issues,
    unresolvedPendingCount,
    acceptedRedactionCount,
    residualMatchCount,
    residualMediumCount,
  };
}

export function buildAossieZipBytes(preview: ExportPreview): Uint8Array {
  const archive: Record<string, Uint8Array> = {};
  for (const file of preview.files) {
    // Strictly allow only prompts/NNNN-*.md entries; never include mappings or metadata.
    if (!/^prompts\/\d{4}-(prompt|response|system|message)\.md$/.test(file.path)) {
      throw new Error(`Unsafe export path rejected: ${file.path}`);
    }
    archive[file.path] = strToU8(file.content);
  }
  return zipSync(archive, { level: 6 });
}

export function verifyZipArchive(zipBytes: Uint8Array, expectedPaths: string[]): { ok: boolean; entries: string[] } {
  const unzipped = unzipSync(zipBytes);
  const entries = Object.keys(unzipped).sort();
  const expected = [...expectedPaths].sort();
  const ok = entries.length === expected.length && entries.every((e, idx) => e === expected[idx]);
  return { ok, entries };
}

export function buildSanitizedMarkdown(preview: ExportPreview): string {
  return preview.files
    .map((file, idx) => {
      const heading =
        file.role === 'user'
          ? `## ${idx + 1}. User`
          : file.role === 'assistant'
            ? `## ${idx + 1}. Assistant`
            : file.role === 'system'
              ? `## ${idx + 1}. System`
              : `## ${idx + 1}. Message`;
      return `${heading}\n\n${file.content.trim()}`;
    })
    .join('\n\n---\n\n');
}
