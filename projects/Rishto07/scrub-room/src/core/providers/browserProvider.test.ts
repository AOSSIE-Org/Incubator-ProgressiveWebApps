import { describe, expect, it } from 'vitest';
import { alignNerEntityToSource } from './browserProvider';

describe('alignNerEntityToSource (WordPiece & Unicode alignment)', () => {
  it('expands shifted partial WordPiece span ("riya Deshmukh") to full "Priya Deshmukh"', () => {
    const text = 'Our VP Priya Deshmukh approved the acquisition.';
    const res = alignNerEntityToSource(text, 'riya Deshmukh', 8, 21);
    expect(res).not.toBeNull();
    expect(text.slice(res![0], res![1])).toBe('Priya Deshmukh');
  });

  it('collapses WordPiece ## continuation tokens accurately', () => {
    const text = 'Customer Northwind Logistics requested a refund.';
    const res = alignNerEntityToSource(text, 'North ##wind Log ##istics');
    expect(res).not.toBeNull();
    expect(text.slice(res![0], res![1])).toBe('Northwind Logistics');
  });

  it('handles duplicate names without reusing already-aligned spans', () => {
    const text = 'Ask Priya Deshmukh and then loop in Priya Deshmukh again.';
    const used: Array<[number, number]> = [];
    const first = alignNerEntityToSource(text, 'Priya Deshmukh', undefined, undefined, used);
    expect(first).not.toBeNull();
    used.push(first!);
    const second = alignNerEntityToSource(text, 'Priya Deshmukh', undefined, undefined, used);
    expect(second).not.toBeNull();
    expect(second![0]).toBeGreaterThan(first![1]);
    expect(text.slice(second![0], second![1])).toBe('Priya Deshmukh');
  });

  it('handles Unicode, emoji, accented names, and Markdown context', () => {
    const text = '🚀 नमस्ते! Contact José García inside `code` today.';
    const res = alignNerEntityToSource(text, 'José García');
    expect(res).not.toBeNull();
    expect(text.slice(res![0], res![1])).toBe('José García');
  });

  it('rejects hallucinated or missing entity strings instead of redacting wrong text', () => {
    const text = 'No matching entity appears here.';
    expect(alignNerEntityToSource(text, 'Nonexistent Person')).toBeNull();
    expect(alignNerEntityToSource(text, '#')).toBeNull();
  });
});
