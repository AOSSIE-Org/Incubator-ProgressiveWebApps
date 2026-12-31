import { X, Trash2, ShieldAlert, Database } from 'lucide-react';

interface PrivacyModalProps {
  open: boolean;
  persistEnabled: boolean;
  onTogglePersist: (enabled: boolean) => void;
  onClearLocalData: () => void;
  onClearWorkspace: () => void;
  onClose: () => void;
}

export function PrivacyModal({
  open,
  persistEnabled,
  onTogglePersist,
  onClearLocalData,
  onClearWorkspace,
  onClose,
}: PrivacyModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-dialog-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-xl">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-3.5">
          <h2 id="privacy-dialog-title" className="text-base font-semibold text-[var(--text)]">
            Privacy &amp; local data
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close privacy dialog"
            className="rounded-md p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-muted)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 px-5 py-4 text-sm">
          <div className="flex items-start justify-between gap-4 rounded-lg border border-[var(--border)] p-3.5">
            <div>
              <p className="flex items-center gap-1.5 font-medium text-[var(--text)]">
                <Database className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                Save workspace in browser (IndexedDB)
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                Off by default (memory-only). When enabled, your transcript and review decisions are
                saved locally in <strong>plaintext</strong> inside this browser (redundant raw finding
                values are omitted). Turning this off or clicking <em>Clear workspace</em> deletes the
                saved IndexedDB copy automatically.
              </p>
            </div>
            <input
              type="checkbox"
              checked={persistEnabled}
              onChange={(e) => onTogglePersist(e.target.checked)}
              aria-label="Enable local IndexedDB persistence"
              className="mt-1 h-4 w-4 accent-[var(--accent)]"
            />
          </div>

          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)]/60 p-3.5 text-xs leading-relaxed text-[var(--text-muted)]">
            <p className="mb-1.5 flex items-center gap-1.5 font-medium text-[var(--text)]">
              <ShieldAlert className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              Honest limitations
            </p>
            <ul className="list-disc space-y-1 pl-4">
              <li>Deterministic rules cannot catch every secret, name, or contextual identifier.</li>
              <li>Always inspect the sanitised preview before publishing an archive.</li>
              <li>Zero telemetry, zero analytics, and zero automatic network requests on default load. Optional OCR, Browser AI, local Ollama, and Cloud BYOK run only when you explicitly trigger them (BYOK requires per-request payload consent).</li>
              <li>Service worker caches only the static app shell — never your imported files.</li>
            </ul>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={onClearLocalData}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-muted)]"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Delete saved IndexedDB data
            </button>
            <button
              type="button"
              onClick={() => {
                onClearWorkspace();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--danger)] px-3.5 py-2 text-xs font-medium text-white hover:opacity-90"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear workspace
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
