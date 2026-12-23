import type { Finding } from './types';

/**
 * Merges deterministic findings with validated AI findings.
 * - Deterministic findings always take precedence over overlapping AI findings.
 * - Exact duplicate spans (same messageId, start, end) are deduplicated.
 * - AI findings always stay pending until explicitly reviewed by a human.
 */
export function mergeHybridFindings(
  deterministicFindings: Finding[],
  aiFindings: Finding[],
): { merged: Finding[]; skippedDuplicates: number; skippedOverlaps: number } {
  const merged: Finding[] = deterministicFindings.map((f) => ({
    ...f,
    provenance: f.provenance ?? {
      kind: f.category === 'manual' ? 'manual' : 'deterministic',
      providerName: f.category === 'manual' ? 'Manual' : 'Deterministic Rules',
    },
  }));

  let skippedDuplicates = 0;
  let skippedOverlaps = 0;

  for (const ai of aiFindings) {
    const exactDup = merged.some(
      (existing) =>
        existing.messageId === ai.messageId &&
        existing.start === ai.start &&
        existing.end === ai.end,
    );
    if (exactDup) {
      skippedDuplicates += 1;
      continue;
    }

    const overlapsDeterministic = merged.some(
      (existing) =>
        existing.messageId === ai.messageId &&
        ai.start < existing.end &&
        ai.end > existing.start,
    );
    if (overlapsDeterministic) {
      skippedOverlaps += 1;
      continue;
    }

    merged.push({
      ...ai,
      status: 'pending',
    });
  }

  merged.sort((a, b) => {
    if (a.messageId !== b.messageId) return a.messageId.localeCompare(b.messageId);
    return a.start - b.start;
  });

  return { merged, skippedDuplicates, skippedOverlaps };
}

/**
 * Marks AI findings on an edited message as stale so reviewers never trust outdated spans.
 */
export function markMessageAIFindingsStale(findings: Finding[], messageId: string): Finding[] {
  return findings.map((f) => {
    if (
      f.messageId === messageId &&
      f.provenance &&
      f.provenance.kind !== 'deterministic' &&
      f.provenance.kind !== 'manual'
    ) {
      return {
        ...f,
        provenance: {
          ...f.provenance,
          stale: true,
        },
      };
    }
    return f;
  });
}
