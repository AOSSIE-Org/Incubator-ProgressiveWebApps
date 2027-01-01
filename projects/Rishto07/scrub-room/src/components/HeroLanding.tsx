import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Lock, ScanText, ShieldCheck, Sparkles } from 'lucide-react';

interface HeroLandingProps {
  onOpenWorkbench: () => void;
  onTrySample: () => void;
  onOpenScreenshots: () => void;
}

const RAW_LINES = [
  { key: 'OPENAI_API_KEY=', val: 'sk-proj-9xA7kL2mQ8pR4vT6wY1zN3cB5', tag: 'API_KEY', token: '[SECRET_001]' },
  { key: 'DATABASE_URL=', val: 'postgres://admin:S3cr3t!@db.prod:5432', tag: 'CREDENTIAL', token: '[CREDENTIAL_001]' },
  { key: 'OWNER_EMAIL=', val: 'dev.alex@acme.invalid', tag: 'EMAIL', token: '[EMAIL_001]' },
  { key: 'TRACE_PATH=', val: 'C:\\Users\\alex\\workspace\\.env', tag: 'LOCAL_PATH', token: '[PATH_001]' },
];

export function HeroLanding({ onOpenWorkbench, onTrySample, onOpenScreenshots }: HeroLandingProps) {
  const [scrubPct, setScrubPct] = useState(72);

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center overflow-auto px-5 py-10 sm:px-8">
      <div className="mx-auto grid w-full max-w-6xl items-center gap-10 lg:grid-cols-[1.08fr_0.92fr]">
        {/* Left: Kinetic Typography Hero */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-6"
        >
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.05 }}
            className="inline-flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1 text-[11px] font-medium text-[var(--text-muted)] shadow-xs"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--ok)]" aria-hidden="true" />
            <span>AOSSIE GSoC 2027 · Zero Uploads · Offline PWA</span>
          </motion.div>

          <h1 className="text-4xl font-semibold leading-[1.06] tracking-[-0.035em] text-[var(--text)] sm:text-5xl lg:text-6xl">
            <motion.span
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
              className="block"
            >
              Scrub what leaves
            </motion.span>
            <motion.span
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="block bg-gradient-to-r from-[var(--text)] via-[var(--accent)] to-[var(--ok)] bg-clip-text text-transparent"
            >
              your screen.
            </motion.span>
          </h1>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.25 }}
            className="max-w-xl text-sm leading-relaxed text-[var(--text-muted)] sm:text-base"
          >
            Surgical local-first redaction for AI coding transcripts and form screenshots.
            Deterministic Web Worker rules, client-side Tesseract OCR, and optional local Ollama
            or Browser AI — nothing ever leaves RAM without your consent.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.32 }}
            className="flex flex-wrap items-center gap-3 pt-1"
          >
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={onOpenWorkbench}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-white shadow-lg shadow-[var(--accent)]/25 transition-colors hover:bg-[var(--accent-hover)]"
            >
              Open Workbench
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </motion.button>
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={onTrySample}
              className="spatial-pane inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-[var(--text)] hover:border-[var(--border-strong)]"
            >
              <Sparkles className="h-4 w-4 text-[var(--ai)]" aria-hidden="true" />
              Try Sample Demo
            </motion.button>
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={onOpenScreenshots}
              className="spatial-pane inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              <ScanText className="h-4 w-4 text-[var(--ok)]" aria-hidden="true" />
              Screenshot OCR
            </motion.button>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.42 }}
            className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 text-xs text-[var(--text-subtle)] tabular-nums"
          >
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-[var(--ok)]" aria-hidden="true" /> 100% Local-First
            </span>
            <span>·</span>
            <span>0 Uploads</span>
            <span>·</span>
            <span>30+ Rules</span>
            <span>·</span>
            <span>Client OCR</span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" /> Local LLM
            </span>
          </motion.div>
        </motion.div>

        {/* Right: Interactive Before → Redacted Scrubber Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
          className="spatial-pane relative rounded-2xl p-4 sm:p-5"
        >
          <div className="mb-3 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
            <span className="font-mono-doc inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[var(--danger)]/80" />
              <span className="h-2 w-2 rounded-full bg-[var(--pending)]/80" />
              <span className="h-2 w-2 rounded-full bg-[var(--ok)]/80" />
              <span className="ml-1">live-scrub-preview.env</span>
            </span>
            <span className="font-mono-doc rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-0.5 text-[10px]">
              Drag slider to scrub · {scrubPct}%
            </span>
          </div>

          {/* Interactive split surface */}
          <div className="relative overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--bg-recessed)] p-4 font-mono-doc text-xs leading-7">
            {/* Base layer: RAW secrets */}
            <div className="space-y-2 select-none" aria-hidden="true">
              {RAW_LINES.map((l) => (
                <div key={l.key} className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[var(--text-subtle)]">{l.key}</span>
                  <span className="rounded bg-[var(--pending-soft)] px-1.5 py-0.5 text-[var(--pending-text)]">
                    {l.val}
                  </span>
                </div>
              ))}
            </div>

            {/* Clipped top layer: REDACTED pseudonym tokens */}
            <div
              className="pointer-events-none absolute inset-0 space-y-2 bg-[var(--bg-recessed)] p-4"
              style={{ clipPath: `inset(0 0 0 ${100 - scrubPct}%)` }}
              aria-hidden="true"
            >
              {RAW_LINES.map((l) => (
                <div key={`red-${l.key}`} className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[var(--text-subtle)]">{l.key}</span>
                  <span className="inline-flex items-center gap-1.5 rounded border border-[var(--ok)]/30 bg-[var(--mark-accepted)] px-2 py-0.5 text-[var(--mark-accepted-text)]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--ok)]" />
                    {l.token}
                  </span>
                </div>
              ))}
            </div>

            {/* Glowing laser divider line */}
            <div
              className="pointer-events-none absolute bottom-0 top-0 w-[2px] bg-[var(--accent)] shadow-[0_0_16px_var(--accent)]"
              style={{ left: `${100 - scrubPct}%` }}
              aria-hidden="true"
            />
          </div>

          <div className="mt-4 flex items-center gap-3">
            <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--pending)]">Raw</span>
            <input
              type="range"
              min={0}
              max={100}
              value={scrubPct}
              onChange={(e) => setScrubPct(Number(e.target.value))}
              aria-label="Interactive before and after redaction scrubber"
              className="h-1.5 flex-1 cursor-ew-resize appearance-none rounded-full bg-[var(--border-strong)] accent-[var(--accent)]"
            />
            <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--ok)]">Redacted</span>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
