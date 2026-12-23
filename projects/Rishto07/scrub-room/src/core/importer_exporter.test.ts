import { describe, expect, it } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import { detectInMessages } from './detectors';
import {
  buildAossieZipBytes,
  buildExportPreview,
  buildSanitizedMarkdown,
  verifyZipArchive,
} from './exporter';
import { importConversationText } from './importer';

describe('conversation importer', () => {
  it('parses Markdown heading transcripts while ignoring headings inside code fences', () => {
    const raw = `### User\nHere is a snippet:\n\`\`\`md\n### Assistant\nnot a turn\n\`\`\`\n\n### Assistant\nGot it!`;
    const res = importConversationText(raw, 'chat.md');
    expect(res.format).toBe('markdown-headings');
    expect(res.messages).toHaveLength(2);
    expect(res.messages[0]!.role).toBe('user');
    expect(res.messages[1]!.role).toBe('assistant');
    expect(res.messages[0]!.content).toContain('### Assistant');
  });

  it('parses JSON array and messages object formats', () => {
    const arr = JSON.stringify([
      { role: 'user', content: 'Hello' },
      { role: 'assistant', content: 'Hi there' },
    ]);
    expect(importConversationText(arr, 'a.json').messages).toHaveLength(2);

    const obj = JSON.stringify({
      messages: [
        { role: 'human', text: 'Question' },
        { role: 'model', parts: ['Answer part 1', 'Answer part 2'] },
      ],
    });
    const res = importConversationText(obj, 'b.json');
    expect(res.format).toBe('json-messages');
    expect(res.messages[1]!.content).toBe('Answer part 1\nAnswer part 2');
  });

  it('throws clear errors on empty or malformed JSON transcripts', () => {
    expect(() => importConversationText('   ')).toThrow(/empty/i);
    expect(() => importConversationText('{"foo":"bar"}', 'bad.json')).toThrow(/unsupported json/i);
  });

  it('treats script tags as plain text without throwing', () => {
    const xss = '### User\n<script>alert("xss")</script>\n\n### Assistant\nSafe reply.';
    const res = importConversationText(xss);
    expect(res.messages[0]!.content).toContain('<script>alert("xss")</script>');
  });
});

describe('AOSSIE ZIP exporter', () => {
  it('exports sequential prompts/NNNN-role.md files without leaking original secrets', () => {
    const secret = 'ghp_999999999999999999999999999999999999';
    const raw = `### User\nMy token is ${secret}\n\n### User\nFollow-up without reply`;
    const imported = importConversationText(raw);
    const detection = detectInMessages(imported.messages);
    const preview = buildExportPreview(imported.messages, detection.findings);

    expect(preview.files.map((f) => f.path)).toEqual([
      'prompts/0001-prompt.md',
      'prompts/0002-prompt.md',
    ]);
    expect(preview.issues.some((i) => i.code === 'CONSECUTIVE_USER')).toBe(true);

    const zipBytes = buildAossieZipBytes(preview);
    const verified = verifyZipArchive(zipBytes, preview.files.map((f) => f.path));
    expect(verified.ok).toBe(true);

    const unzipped = unzipSync(zipBytes);
    const firstFile = strFromU8(unzipped['prompts/0001-prompt.md']!);
    expect(firstFile).not.toContain(secret);
    expect(firstFile).toContain('[SECRET_001]');

    // Ensure no mapping or metadata file was bundled.
    expect(Object.keys(unzipped).every((k) => k.startsWith('prompts/'))).toBe(true);

    const md = buildSanitizedMarkdown(preview);
    expect(md).not.toContain(secret);
  });
});
