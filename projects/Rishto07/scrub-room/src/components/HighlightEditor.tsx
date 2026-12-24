import React, { useRef } from 'react';
import { CATEGORY_META, type ConversationMessage, type Finding } from '../core/types';

interface HighlightEditorProps {
  message: ConversationMessage;
  findings: Finding[];
  selectedFindingId: string | null;
  previewMode: 'review' | 'sanitized' | 'edit';
  sanitizedText: string;
  onSelectFinding: (id: string) => void;
  onEditContent: (content: string) => void;
  onAddManualRedaction: (start: number, end: number) => void;
}

export function HighlightEditor({
  message,
  findings,
  selectedFindingId,
  previewMode,
  sanitizedText,
  onSelectFinding,
  onEditContent,
  onAddManualRedaction,
}: HighlightEditorProps) {
  const reviewRef = useRef<HTMLDivElement>(null);

  if (previewMode === 'edit') {
    return (
      <div className="flex flex-1 flex-col">
        <label htmlFor={`edit-msg-${message.id}`} className="mb-2 text-xs text-[var(--text-muted)]">
          Edit message text directly. Editing re-runs local detection automatically.
        </label>
        <textarea
          id={`edit-msg-${message.id}`}
          value={message.content}
          onChange={(e) => onEditContent(e.target.value)}
          rows={18}
          className="font-mono-doc w-full flex-1 resize-y rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 text-sm leading-relaxed text-[var(--text)]"
        />
      </div>
    );
  }

  if (previewMode === 'sanitized') {
    return (
      <div className="flex flex-1 flex-col">
        <div className="mb-2 text-xs text-[var(--text-muted)]">
          Sanitised output preview (accepted redactions replaced with session-consistent tokens).
        </div>
        <pre
          data-testid="sanitized-preview"
          className="font-mono-doc flex-1 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 text-sm leading-relaxed text-[var(--text)]"
        >
          {sanitizedText}
        </pre>
      </div>
    );
  }

  // Build safe React text/mark segments (never uses dangerouslySetInnerHTML).
  const sorted = [...findings].sort((a, b) => a.start - b.start);
  const nodes: React.ReactNode[] = [];
  let cursor = 0;

  for (const f of sorted) {
    if (f.start < cursor || f.end > message.content.length || f.end <= f.start) continue;
    if (f.start > cursor) {
      nodes.push(
        <span key={`t-${cursor}`}>{message.content.slice(cursor, f.start)}</span>,
      );
    }
    const isSelected = f.id === selectedFindingId;
    const statusClass =
      f.status === 'accepted'
        ? 'bg-[var(--mark-accepted)] text-[var(--mark-accepted-text)] line-through decoration-1'
        : f.status === 'rejected'
          ? 'bg-[var(--mark-rejected)] text-[var(--mark-rejected-text)]'
          : 'bg-[var(--mark-pending)] text-[var(--mark-pending-text)]';

    nodes.push(
      <button
        key={f.id}
        type="button"
        onClick={() => onSelectFinding(f.id)}
        title={`${CATEGORY_META[f.category].label} (${f.status}) — click to review`}
        className={`mx-0 inline max-w-full break-all rounded px-1 py-0 text-left font-mono-doc text-sm transition-shadow ${statusClass} ${
          isSelected ? 'ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--surface)]' : ''
        }`}
      >
        {message.content.slice(f.start, f.end)}
      </button>,
    );
    cursor = f.end;
  }

  if (cursor < message.content.length) {
    nodes.push(<span key={`t-end-${cursor}`}>{message.content.slice(cursor)}</span>);
  }

  const handleMouseUp = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !reviewRef.current) return;
    if (!reviewRef.current.contains(sel.anchorNode) || !reviewRef.current.contains(sel.focusNode)) return;
    const range = sel.getRangeAt(0);
    const preRange = range.cloneRange();
    preRange.selectNodeContents(reviewRef.current);
    preRange.setEnd(range.startContainer, range.startOffset);
    const start = preRange.toString().length;
    const selectedText = range.toString();
    if (!selectedText.trim()) return;
    const end = start + selectedText.length;
    if (start >= 0 && end <= message.content.length && end > start) {
      onAddManualRedaction(start, end);
      sel.removeAllRanges();
    }
  };

  return (
    <div className="flex flex-1 flex-col">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
        <span>
          Select any unhighlighted text to add a manual redaction. Click a highlighted span to review it.
        </span>
        <span className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[var(--mark-pending)]" /> Pending
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[var(--mark-accepted)]" /> Redacted
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[var(--mark-rejected)]" /> Kept
          </span>
        </span>
      </div>
      <div
        ref={reviewRef}
        onMouseUp={handleMouseUp}
        data-testid="review-canvas"
        className="font-mono-doc flex-1 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 text-sm leading-relaxed text-[var(--text)]"
      >
        {nodes.length > 0 ? nodes : <span className="text-[var(--text-subtle)]">(empty message)</span>}
      </div>
    </div>
  );
}
