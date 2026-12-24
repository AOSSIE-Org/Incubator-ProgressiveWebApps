import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Cloud,
  Cpu,
  HardDrive,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { AIProviderError, type AIProgressUpdate, type AIReviewResponse } from '../core/aiProvider';
import {
  BROWSER_LLM_EST_MB,
  BROWSER_LLM_MODEL_ID,
  BrowserLlmProvider,
} from '../core/providers/browserLlmProvider';
import {
  BROWSER_NER_EST_MB,
  BROWSER_NER_MODEL_ID,
  BrowserNerProvider,
  clearBrowserModelCache,
  isLikelyMobileDevice,
} from '../core/providers/browserProvider';
import { CLOUD_VENDORS, CloudByokProvider, type CloudVendor } from '../core/providers/cloudProvider';
import { DEFAULT_OLLAMA_ENDPOINT, OllamaProvider } from '../core/providers/ollamaProvider';
import { sanitizeMessages } from '../core/pseudonymizer';
import type { ConversationMessage, Finding } from '../core/types';

type ModeChoice = 'rules' | 'browser-ner' | 'browser-llm' | 'ollama-local' | 'cloud-byok';

interface AIReviewPanelProps {
  open: boolean;
  messages: ConversationMessage[];
  findings: Finding[];
  onClose: () => void;
  onApplyAIResponse: (response: AIReviewResponse) => void;
}

export function AIReviewPanel({
  open,
  messages,
  findings,
  onClose,
  onApplyAIResponse,
}: AIReviewPanelProps) {
  const [mode, setMode] = useState<ModeChoice>('rules');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [progress, setProgress] = useState<AIProgressUpdate | null>(null);
  const [isRunning, setIsRunning] = useState(false);

  // Browser NER & Browser LLM state
  const [browserDownloadConsent, setBrowserDownloadConsent] = useState(false);
  const [browserLlmConsent, setBrowserLlmConsent] = useState(false);
  const browserProviderRef = useRef<BrowserNerProvider | null>(null);
  const browserLlmRef = useRef<BrowserLlmProvider | null>(null);

  // Ollama state
  const [ollamaEndpoint, setOllamaEndpoint] = useState(DEFAULT_OLLAMA_ENDPOINT);
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [ollamaModelId, setOllamaModelId] = useState('');
  const [ollamaStatus, setOllamaStatus] = useState<string | null>(null);

  // Cloud BYOK state (API key held strictly in memory, cleared on close/unmount option)
  const [cloudVendor, setCloudVendor] = useState<CloudVendor>('openai');
  const [cloudModelId, setCloudModelId] = useState(CLOUD_VENDORS.openai.defaultModel);
  const [cloudApiKey, setCloudApiKey] = useState('');
  const [cloudConsent, setCloudConsent] = useState(false);
  const [showPayloadPreview, setShowPayloadPreview] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const isMobile = useMemo(() => isLikelyMobileDevice(), []);

  // Default cloud payload is ALWAYS deterministically redacted first!
  const redactedPreviewMessages = useMemo(
    () => sanitizeMessages(messages, findings).sanitizedMessages,
    [messages, findings],
  );

  const payloadPreviewText = useMemo(
    () =>
      JSON.stringify(
        redactedPreviewMessages.map((m) => ({
          messageId: m.id,
          role: m.role,
          content: m.content,
        })),
        null,
        2,
      ),
    [redactedPreviewMessages],
  );

  useEffect(() => {
    setCloudModelId(CLOUD_VENDORS[cloudVendor].defaultModel);
    setCloudConsent(false);
  }, [cloudVendor]);

  useEffect(() => {
    if (!open) {
      setCloudConsent(false);
      setErrorMsg(null);
    }
  }, [open]);

  if (!open) return null;

  const handleCancel = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsRunning(false);
    setProgress(null);
    setStatusMsg('Scan cancelled.');
  };

  const handleCheckOllama = async () => {
    setErrorMsg(null);
    setOllamaStatus('Checking local Ollama…');
    const provider = new OllamaProvider();
    const res = await provider.checkAvailability(ollamaEndpoint);
    setOllamaStatus(res.detail);
    if (res.models && res.models.length > 0) {
      setOllamaModels(res.models);
      if (!ollamaModelId || !res.models.includes(ollamaModelId)) {
        setOllamaModelId(res.models[0]!);
      }
    } else {
      setOllamaModels([]);
    }
  };

  const handleClearModelCache = async () => {
    browserProviderRef.current?.dispose();
    browserLlmRef.current?.dispose();
    await clearBrowserModelCache();
    setStatusMsg('Cleared cached in-browser model weights.');
  };

  const handleRunScan = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    if (mode === 'rules') {
      setStatusMsg('Deterministic rules are already active and run automatically offline.');
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setIsRunning(true);

    try {
      let response: AIReviewResponse;
      if (mode === 'browser-ner') {
        if (!browserDownloadConsent) {
          throw new AIProviderError(
            'CONSENT_REQUIRED',
            `Confirm the ~${BROWSER_NER_EST_MB} MB one-time model download before running in-browser NER.`,
          );
        }
        if (!browserProviderRef.current) {
          browserProviderRef.current = new BrowserNerProvider();
        }
        response = await browserProviderRef.current.analyze({
          messages,
          modelId: BROWSER_NER_MODEL_ID,
          signal: controller.signal,
          onProgress: setProgress,
        });
      } else if (mode === 'browser-llm') {
        if (!browserLlmConsent) {
          throw new AIProviderError(
            'CONSENT_REQUIRED',
            `Confirm the ~${BROWSER_LLM_EST_MB} MB one-time model download before running the in-browser LLM.`,
          );
        }
        if (!browserLlmRef.current) {
          browserLlmRef.current = new BrowserLlmProvider();
        }
        response = await browserLlmRef.current.analyze({
          messages: redactedPreviewMessages,
          modelId: BROWSER_LLM_MODEL_ID,
          signal: controller.signal,
          onProgress: setProgress,
        });
      } else if (mode === 'ollama-local') {
        const provider = new OllamaProvider();
        response = await provider.analyze({
          messages: redactedPreviewMessages,
          modelId: ollamaModelId,
          endpoint: ollamaEndpoint,
          signal: controller.signal,
          onProgress: setProgress,
        });
      } else {
        const provider = new CloudByokProvider(cloudVendor);
        response = await provider.analyze({
          messages: redactedPreviewMessages,
          modelId: cloudModelId,
          apiKey: cloudApiKey,
          userConfirmedPayload: cloudConsent,
          signal: controller.signal,
          onProgress: setProgress,
        });
        setCloudConsent(false);
      }

      onApplyAIResponse(response);
      setStatusMsg(
        `Added ${response.findings.length} pending suggestion(s) from ${response.providerName} (${response.durationMs}ms)` +
          (response.rejectedHallucinations > 0
            ? ` · ${response.rejectedHallucinations} unmapped span(s) rejected.`
            : '.'),
      );
    } catch (err) {
      if (err instanceof AIProviderError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'AI review failed.');
      }
      // Never auto-switch from local to cloud on failure!
    } finally {
      setIsRunning(false);
      abortRef.current = null;
      setProgress(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-review-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-xl">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-3.5">
          <div>
            <h2 id="ai-review-title" className="flex items-center gap-2 text-base font-semibold text-[var(--text)]">
              <Sparkles className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              Contextual AI Privacy Review
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Optional layer on top of deterministic rules. AI suggestions are always marked pending for human review.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI review panel"
            className="rounded-md p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-muted)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4 text-sm">
          {/* Mode selector */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {(
              [
                { id: 'rules', label: 'Rules Only', icon: ShieldCheck, sub: 'Offline' },
                { id: 'browser-ner', label: 'Browser NER', icon: Cpu, sub: 'ONNX · Non-LLM' },
                { id: 'browser-llm', label: 'Browser LLM', icon: Sparkles, sub: 'Qwen2.5 · LLM' },
                { id: 'ollama-local', label: 'Local Ollama', icon: HardDrive, sub: 'Local LLM' },
                { id: 'cloud-byok', label: 'Cloud BYOK', icon: Cloud, sub: 'Explicit Consent' },
              ] as const
            ).map(({ id, label, icon: Icon, sub }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setMode(id);
                  setErrorMsg(null);
                  setStatusMsg(null);
                }}
                className={`rounded-lg border p-2.5 text-left transition-colors ${
                  mode === id
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]/30'
                    : 'border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface-muted)]'
                }`}
              >
                <Icon className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                <p className="mt-1.5 text-xs font-semibold text-[var(--text)]">{label}</p>
                <p className="text-[10px] text-[var(--text-muted)]">{sub}</p>
              </button>
            ))}
          </div>

          {mode === 'rules' && (
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)]/50 p-3.5 text-xs leading-relaxed text-[var(--text-muted)]">
              <p className="font-medium text-[var(--text)]">Deterministic mode (default)</p>
              <p className="mt-1">
                22 local rules scan automatically inside a Web Worker with zero network access and zero downloads.
                Choose Browser NER, Local Ollama, or Cloud BYOK above to flag additional contextual risks such as
                names, organisations, or unusual credentials.
              </p>
            </div>
          )}

          {mode === 'browser-ner' && (
            <div className="space-y-3 rounded-lg border border-[var(--border)] p-3.5 text-xs">
              <p className="font-medium text-[var(--text)]">
                On-Device Named Entity Recognition (<code>{BROWSER_NER_MODEL_ID}</code>)
              </p>
              <p className="leading-relaxed text-[var(--text-muted)]">
                Uses <strong>@huggingface/transformers</strong> (ONNX Runtime Web, quantized <code>q8</code>) on WebGPU
                with WASM CPU fallback. This is a lightweight <strong>token-classification NER model</strong> for
                names, organisations, and locations — <strong>not a generative LLM</strong>.
              </p>
              {isMobile && (
                <div className="flex items-start gap-2 rounded-md border border-[var(--accent)]/50 bg-[var(--accent-soft)]/40 p-2.5 text-[var(--accent-text)]">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Mobile device detected. Downloading ~{BROWSER_NER_EST_MB} MB may use substantial memory and bandwidth.</span>
                </div>
              )}
              <label className="flex items-start gap-2 text-[var(--text)]">
                <input
                  type="checkbox"
                  checked={browserDownloadConsent}
                  onChange={(e) => setBrowserDownloadConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
                />
                <span>
                  I consent to downloading ~{BROWSER_NER_EST_MB} MB of model weights from Hugging Face to my browser cache.
                  Inference runs locally on-device afterwards.
                </span>
              </label>
              <button
                type="button"
                onClick={() => void handleClearModelCache()}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] px-2.5 py-1 text-[11px] text-[var(--text)] hover:bg-[var(--surface-muted)]"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
                Clear cached model weights
              </button>
            </div>
          )}

          {mode === 'browser-llm' && (
            <div className="space-y-3 rounded-lg border border-[var(--border)] p-3.5 text-xs">
              <p className="font-medium text-[var(--text)]">
                On-Device Instruction-Tuned LLM (<code>{BROWSER_LLM_MODEL_ID}</code>)
              </p>
              <p className="leading-relaxed text-[var(--text-muted)]">
                Genuine <strong>generative causal LLM</strong> running locally via{' '}
                <code>@huggingface/transformers</code> (WebGPU <code>q4f16</code> or WASM <code>q4</code> fallback).
                Distinct from the lighter non-LLM Browser NER classifier.
              </p>
              {isMobile && (
                <div className="flex items-start gap-2 rounded-md border border-[var(--accent)]/50 bg-[var(--accent-soft)]/40 p-2.5 text-[var(--accent-text)]">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Mobile device detected. Loading ~{BROWSER_LLM_EST_MB} MB LLM weights may exceed mobile browser memory limits.</span>
                </div>
              )}
              <label className="flex items-start gap-2 text-[var(--text)]">
                <input
                  type="checkbox"
                  checked={browserLlmConsent}
                  onChange={(e) => setBrowserLlmConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
                />
                <span>
                  I consent to downloading ~{BROWSER_LLM_EST_MB} MB of LLM weights from Hugging Face to my browser cache.
                </span>
              </label>
              <button
                type="button"
                onClick={() => void handleClearModelCache()}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] px-2.5 py-1 text-[11px] text-[var(--text)] hover:bg-[var(--surface-muted)]"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
                Clear cached model weights
              </button>
            </div>
          )}

          {mode === 'ollama-local' && (
            <div className="space-y-3 rounded-lg border border-[var(--border)] p-3.5 text-xs">
              <div className="flex flex-wrap items-end gap-2">
                <div className="min-w-[200px] flex-1">
                  <label htmlFor="ollama-endpoint" className="mb-1 block font-medium text-[var(--text)]">
                    Local Ollama / xOllama Endpoint (localhost only)
                  </label>
                  <input
                    id="ollama-endpoint"
                    type="url"
                    value={ollamaEndpoint}
                    onChange={(e) => setOllamaEndpoint(e.target.value)}
                    className="font-mono-doc w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
                  />
                  <div className="mt-1.5 flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
                    <span>Presets:</span>
                    <button
                      type="button"
                      onClick={() => setOllamaEndpoint('http://127.0.0.1:11434')}
                      className="rounded border border-[var(--border)] px-1.5 py-0.5 hover:bg-[var(--surface-muted)]"
                    >
                      Ollama (:11434)
                    </button>
                    <button
                      type="button"
                      onClick={() => setOllamaEndpoint('http://127.0.0.1:22434')}
                      className="rounded border border-[var(--border)] px-1.5 py-0.5 hover:bg-[var(--surface-muted)]"
                    >
                      xOllama (:22434)
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCheckOllama()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--surface-muted)]"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Test connection
                </button>
              </div>
              {ollamaStatus && <p className="text-[var(--text-muted)]">{ollamaStatus}</p>}
              {ollamaModels.length > 0 ? (
                <div>
                  <label htmlFor="ollama-model" className="mb-1 block font-medium text-[var(--text)]">
                    Installed Model
                  </label>
                  <select
                    id="ollama-model"
                    value={ollamaModelId}
                    onChange={(e) => setOllamaModelId(e.target.value)}
                    className="font-mono-doc w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
                  >
                    {ollamaModels.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <p className="text-[var(--text-subtle)]">
                  Click <em>Test connection</em> to discover installed models. On browser origins, Ollama must permit your origin via <code>OLLAMA_ORIGINS</code>. Failures never fall back to cloud AI.
                </p>
              )}
            </div>
          )}

          {mode === 'cloud-byok' && (
            <div className="space-y-3 rounded-lg border border-[var(--border)] p-3.5 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="cloud-vendor" className="mb-1 block font-medium text-[var(--text)]">
                    Provider
                  </label>
                  <select
                    id="cloud-vendor"
                    value={cloudVendor}
                    onChange={(e) => setCloudVendor(e.target.value as CloudVendor)}
                    className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
                  >
                    <option value="openai">OpenAI (api.openai.com)</option>
                    <option value="gemini">Google Gemini (generativelanguage.googleapis.com)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="cloud-model" className="mb-1 block font-medium text-[var(--text)]">
                    Model ID
                  </label>
                  <input
                    id="cloud-model"
                    type="text"
                    value={cloudModelId}
                    onChange={(e) => setCloudModelId(e.target.value)}
                    className="font-mono-doc w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="cloud-key" className="mb-1 block font-medium text-[var(--text)]">
                  API Key (kept strictly in RAM — never saved or exported)
                </label>
                <input
                  id="cloud-key"
                  type="password"
                  autoComplete="off"
                  value={cloudApiKey}
                  onChange={(e) => setCloudApiKey(e.target.value)}
                  placeholder="Paste key for this session only"
                  className="font-mono-doc w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
                />
              </div>

              <div className="rounded-md border border-[var(--accent)]/40 bg-[var(--accent-soft)]/30 p-2.5 text-[var(--accent-text)] dark:text-[var(--accent)]">
                <p className="font-medium">
                  Destination: <code>{CLOUD_VENDORS[cloudVendor].endpointHost}</code> ·{' '}
                  {new TextEncoder().encode(payloadPreviewText).byteLength.toLocaleString()} bytes (deterministically pre-redacted)
                </p>
                <p className="mt-1">
                  Deterministic redaction can miss sensitive items. Inspect the payload before approving transmission.
                </p>
                <button
                  type="button"
                  onClick={() => setShowPayloadPreview((v) => !v)}
                  className="mt-1.5 underline"
                >
                  {showPayloadPreview ? 'Hide payload preview' : 'Inspect exact payload preview'}
                </button>
                {showPayloadPreview && (
                  <pre className="font-mono-doc mt-2 max-h-40 overflow-auto rounded border border-[var(--border)] bg-[var(--bg)] p-2 text-[10px] text-[var(--text)]">
                    {payloadPreviewText}
                  </pre>
                )}
              </div>

              <label className="flex items-start gap-2 text-[var(--text)]">
                <input
                  type="checkbox"
                  checked={cloudConsent}
                  onChange={(e) => setCloudConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
                />
                <span>
                  I approve sending this pre-redacted payload to <strong>{CLOUD_VENDORS[cloudVendor].label}</strong>.
                </span>
              </label>
            </div>
          )}

          {progress && (
            <div className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-xs text-[var(--text)]">
              <p>{progress.message}</p>
              {typeof progress.progressPct === 'number' && (
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded bg-[var(--border)]">
                  <div
                    className="h-full bg-[var(--accent)] transition-all"
                    style={{ width: `${Math.min(100, Math.max(0, progress.progressPct))}%` }}
                  />
                </div>
              )}
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-md border border-[var(--danger)]/40 bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger)]"
            >
              {errorMsg}
            </div>
          )}

          {statusMsg && (
            <div
              role="status"
              className="rounded-md border border-[var(--ok)]/40 bg-[var(--ok-soft)] px-3 py-2 text-xs text-[var(--ok)]"
            >
              {statusMsg}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-[var(--border)] px-5 py-3">
          <span className="text-[11px] text-[var(--text-subtle)]">
            No silent provider fallback · Human review required
          </span>
          <div className="flex items-center gap-2">
            {isRunning && (
              <button
                type="button"
                onClick={handleCancel}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-xs font-medium text-[var(--text)]"
              >
                <Square className="h-3 w-3" aria-hidden="true" />
                Stop
              </button>
            )}
            <button
              type="button"
              disabled={isRunning}
              onClick={() => void handleRunScan()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-45"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {isRunning ? 'Running…' : 'Run AI review'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
