import { describe, expect, it } from 'vitest';
import { detectInMessages } from './detectors';
import { buildExportPreview } from './exporter';
import type { ConversationMessage } from './types';

describe('export residual medium-confidence warnings', () => {
  it('warns when a rejected medium-confidence env secret survives in sanitised output', () => {
    const messages: ConversationMessage[] = [
      { id: 'm1', role: 'user', content: 'MY_APP_SECRET=superSecretValue123456' },
      { id: 'm2', role: 'assistant', content: 'Please rotate that secret.' },
    ];
    const detected = detectInMessages(messages);
    const mediumFindings = detected.findings.filter((f) => f.confidence === 'medium');
    expect(mediumFindings.length).toBeGreaterThanOrEqual(1);

    // Simulate user rejecting every finding.
    const rejected = detected.findings.map((f) => ({ ...f, status: 'rejected' as const }));
    const preview = buildExportPreview(messages, rejected);

    expect(preview.residualMediumCount).toBeGreaterThanOrEqual(1);
    expect(preview.issues.some((i) => i.code === 'RESIDUAL_MEDIUM_CONFIDENCE')).toBe(true);
  });
});
