import { useMemo, useState } from 'react';
import { X, Download, AlertTriangle, CheckCircle2, FileArchive, FileText } from 'lucide-react';
import {
  buildAossieZipBytes,
  buildExportPreview,
  buildSanitizedMarkdown,
  verifyZipArchive,
} from '../core/exporter';
import type { ConversationMessage, Finding } from '../core/types';

interface ExportModalProps {
  open: boolean;
  messages: ConversationMessage[];
  findings: Finding[];
  onClose: () => void;
}

function triggerDownload(bytes: Uint8Array | string, filename: string, mime: string) {
  const blobPart: BlobPart = typeof bytes === 'string' ? bytes : new Uint8Array(bytes);
  const blob = new Blob([blobPart], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ExportModal({ open, messages, findings, onClose }: ExportModalProps) {
  const preview = useMemo(() => buildExportPreview(messages, findings), [messages, findings]);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  if (!open) return null;

  const activeFile =
    preview.files.find((f) => f.path === selectedPath) ?? preview.files[0] ?? null;
  const hasErrors = preview.issues.some((i) => i.level === 'error');

  const handleDownloadZip = () => {
    const zipBytes = buildAossieZipBytes(preview);
    const verification = verifyZipArchive(
      zipBytes,
      preview.files.map((f) => f.path),
    );
    if (!verification.ok) {
      setStatusMessage('Export aborted: ZIP archive verification failed.');
      return;
    }
    triggerDownload(zipBytes, 'scrubroom-prompts.zip', 'application/zip');
    setStatusMessage(`Exported & verified ${verification.entries.length} file(s) in scrubroom-prompts.zip.`);
  };

  const handleDownloadMarkdown = () => {
    const md = buildSanitizedMarkdown(preview);
    triggerDownload(md, 'scrubroom-sanitized.md', 'text/markdown;charset=utf-8');
    setStatusMessage('Exported sanitised Markdown transcript.');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-dialog-title"
    >
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-xl">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-3.5">
          <div>
            <h2 id="export-dialog-title" className="text-base font-semibold text-[var(--text)]">
              Export sanitised archive
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              No original transcripts, mappings, or internal metadata are included in exports.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export dialog"
            className="rounded-md p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-[var(--border)] bg-[var(--surface-muted)]/60 px-5 py-3">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--ok)]">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {preview.acceptedRedactionCount} accepted redaction(s)
            </span>
            <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
              {preview.files.length} file(s)
            </span>
            {preview.unresolvedPendingCount > 0 && (
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--accent)]">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                {preview.unresolvedPendingCount} pending review
              </span>
            )}
            {preview.residualMediumCount > 0 && (
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--accent)]">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                {preview.residualMediumCount} residual medium
              </span>
            )}
          </div>
          {preview.issues.length > 0 && (
            <ul className="mt-2 space-y-1 text-xs">
              {preview.issues.map((issue, idx) => (
                <li
                  key={`${issue.code}-${idx}`}
                  className={issue.level === 'error' ? 'text-[var(--danger)]' : 'text-[var(--accent-text)] dark:text-[var(--accent)]'}
                >
                  {issue.level === 'error' ? 'Error:' : 'Warning:'} {issue.message}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[240px_1fr]">
          <nav
            aria-label="Export file list"
            className="max-h-48 overflow-y-auto border-b border-[var(--border)] p-2 md:max-h-none md:border-b-0 md:border-r"
          >
            {preview.files.map((f) => (
              <button
                key={f.path}
                type="button"
                onClick={() => setSelectedPath(f.path)}
                className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left font-mono-doc text-xs ${
                  activeFile?.path === f.path
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] font-medium'
                    : 'text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]'
                }`}
              >
                <span className="truncate">{f.path}</span>
                <span className="ml-2 shrink-0 text-[10px] opacity-75">{f.bytes}B</span>
              </button>
            ))}
          </nav>
          <div className="min-h-0 overflow-auto p-4">
            {activeFile ? (
              <>
                <div className="mb-2 font-mono-doc text-xs font-medium text-[var(--text-muted)]">
                  {activeFile.path}
                </div>
                <pre className="font-mono-doc whitespace-pre-wrap break-words rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 text-xs leading-relaxed text-[var(--text)]">
                  {activeFile.content}
                </pre>
              </>
            ) : (
              <p className="text-sm text-[var(--text-muted)]">No files to preview.</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] px-5 py-3.5">
          <div className="text-xs text-[var(--text-muted)]" role="status">
            {statusMessage ?? 'Files are generated locally and re-verified before download.'}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={hasErrors}
              onClick={handleDownloadMarkdown}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-3.5 py-2 text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-muted)] disabled:opacity-45"
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              Export Markdown
            </button>
            <button
              type="button"
              disabled={hasErrors}
              onClick={handleDownloadZip}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-45"
            >
              <FileArchive className="h-3.5 w-3.5" aria-hidden="true" />
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download prompts/ ZIP
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
