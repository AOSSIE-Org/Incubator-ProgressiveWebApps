import React, { useRef, useState } from 'react';
import { FileUp, FileText, ShieldCheck, AlertCircle } from 'lucide-react';
import { SYNTHETIC_DEMO_TRANSCRIPT } from '../sampleData';

interface ImportViewProps {
  onImport: (rawText: string, filename?: string) => void;
  error: string | null;
  onClearError: () => void;
}

export function ImportView({ onImport, error, onClearError }: ImportViewProps) {
  const [text, setText] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    onClearError();
    if (file.size > 5 * 1024 * 1024) {
      onImport('', file.name);
      return;
    }
    const content = await file.text();
    onImport(content, file.name);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onClearError();
    onImport(text);
  };

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-4 py-10 sm:px-6">
      <div className="mb-8">
        <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-[var(--accent)]">
          Local-First Privacy Workspace
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-[var(--text)] sm:text-4xl">
          Prepare AI transcripts for safe public sharing.
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-[var(--text-muted)]">
          Detect credentials, personal identifiers, paths, and emails deterministically in your browser,
          review every redaction manually, and export a clean{' '}
          <code className="font-mono-doc rounded bg-[var(--surface-muted)] px-1.5 py-0.5 text-sm">
            prompts/
          </code>{' '}
          ZIP archive compatible with AOSSIE&apos;s submission rules.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-lg border border-[var(--danger)]/40 bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`rounded-xl border transition-colors ${
            isDragging
              ? 'border-[var(--accent)] bg-[var(--accent-soft)]/30'
              : 'border-[var(--border)] bg-[var(--surface)]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-3">
            <label htmlFor="transcript-input" className="text-sm font-medium text-[var(--text)]">
              Paste transcript or drop a file (<code>.txt</code>, <code>.md</code>, <code>.json</code>)
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClearError();
                  setText(SYNTHETIC_DEMO_TRANSCRIPT);
                }}
                className="rounded-md border border-[var(--border-strong)] px-2.5 py-1 text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-muted)]"
              >
                Load synthetic demo
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] px-2.5 py-1 text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-muted)]"
              >
                <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                Choose file
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,.markdown,.json,text/plain,text/markdown,application/json"
                className="hidden"
                aria-label="Import transcript file"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFile(file);
                  e.target.value = '';
                }}
              />
            </div>
          </div>
          <textarea
            id="transcript-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={`### User\nHow do I fix my config?\n\n### Assistant\nTry rotating your API key...`}
            rows={11}
            className="font-mono-doc w-full resize-y rounded-b-xl bg-transparent px-4 py-3 text-sm leading-relaxed text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <ShieldCheck className="h-4 w-4 text-[var(--ok)]" aria-hidden="true" />
            <span>Processed entirely in browser memory. Zero uploads, zero tracking, zero backend.</span>
          </div>
          <button
            type="submit"
            disabled={!text.trim()}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
            Analyze transcript
          </button>
        </div>
      </form>

      <div className="mt-10 grid gap-4 border-t border-[var(--border)] pt-6 text-xs text-[var(--text-muted)] sm:grid-cols-3">
        <div>
          <p className="font-medium text-[var(--text)]">Supported formats</p>
          <p className="mt-1">Plain text, Markdown headings (<code>### User</code>), role prefixes (<code>User:</code>), JSON arrays of <code>&#123;role, content&#125;</code>, or <code>&#123;messages: [...]&#125;</code>.</p>
        </div>
        <div>
          <p className="font-medium text-[var(--text)]">Consistent pseudonyms</p>
          <p className="mt-1">Repeated values receive stable tokens like <code>[EMAIL_001]</code> and <code>[SECRET_001]</code>. Reverse maps stay strictly in RAM.</p>
        </div>
        <div>
          <p className="font-medium text-[var(--text)]">Workflow</p>
          <p className="mt-1">Import → Detect → Review → Redact → Validate → Export AOSSIE <code>prompts/</code> ZIP.</p>
        </div>
      </div>
    </main>
  );
}
