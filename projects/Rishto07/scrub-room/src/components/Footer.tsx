import { useEffect, useState } from 'react';
import { ExternalLink, Share2, X } from 'lucide-react';

interface FooterProps {
  onOpenPrivacy: () => void;
  onNotify: (msg: string) => void;
}

export function Footer({ onOpenPrivacy, onNotify }: FooterProps) {
  const [termsOpen, setTermsOpen] = useState(false);

  useEffect(() => {
    if (!termsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTermsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [termsOpen]);

  const handleShare = async () => {
    const shareData = {
      title: 'ScrubRoom — Local AI Transcript Redaction',
      text: 'Privacy-first local PWA for redacting secrets and personal data from AI transcripts and screenshots.',
      url: window.location.href,
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(window.location.href);
        onNotify('Link copied to clipboard.');
      }
    } catch {
      // User dismissed share dialog.
    }
  };

  return (
    <>
      <footer className="flex h-9 shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--surface)] px-4 text-[11px] text-[var(--text-muted)]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <img
              src="./aossie-logo.svg"
              alt="AOSSIE logo"
              className="h-4 w-4 shrink-0"
            />
            <span>
              Built for{' '}
              <a
                href="https://aossie.org/"
                target="_blank"
                rel="noreferrer"
                className="font-medium text-[var(--text)] underline-offset-2 hover:underline"
              >
                AOSSIE
              </a>{' '}
              · GPL-3.0 · <span className="font-mono-doc opacity-80">v0.1.0</span>
            </span>
          </span>
          <button
            type="button"
            onClick={onOpenPrivacy}
            className="underline-offset-2 hover:text-[var(--text)] hover:underline"
          >
            Privacy
          </button>
          <button
            type="button"
            onClick={() => setTermsOpen(true)}
            className="underline-offset-2 hover:text-[var(--text)] hover:underline"
          >
            Terms of Use
          </button>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void handleShare()}
            className="inline-flex items-center gap-1 hover:text-[var(--text)]"
          >
            <Share2 className="h-3 w-3" aria-hidden="true" />
            Share
          </button>
          <a
            href="https://aossie.org/"
            target="_blank"
            rel="noreferrer"
            aria-label="Donate to AOSSIE"
            className="inline-flex items-center gap-1 hover:text-[var(--text)]"
          >
            Donate
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        </div>
      </footer>

      {termsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="terms-dialog-title"
        >
          <div className="glass-panel w-full max-w-md rounded-xl border border-[var(--border-strong)] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-3.5">
              <h2 id="terms-dialog-title" className="text-sm font-semibold text-[var(--text)]">
                Terms of Use
              </h2>
              <button
                type="button"
                onClick={() => setTermsOpen(false)}
                aria-label="Close terms of use"
                className="rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--surface-muted)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2.5 px-5 py-4 text-xs leading-relaxed text-[var(--text-muted)]">
              <p>
                ScrubRoom is free, open-source software provided &ldquo;as is&rdquo; under the{' '}
                <strong className="text-[var(--text)]">GNU GPL v3.0</strong> licence without warranty of any kind.
              </p>
              <p>
                Automated detectors, OCR, and optional AI providers cannot guarantee complete removal of every
                secret or personal identifier. You remain solely responsible for reviewing sanitised outputs
                before publishing or sharing them.
              </p>
              <p>
                When using optional Cloud BYOK providers, you are responsible for complying with your chosen
                provider&apos;s terms and billing.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
