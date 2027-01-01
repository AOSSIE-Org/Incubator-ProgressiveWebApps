import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Filter,
  HelpCircle,
  Moon,
  Plus,
  Redo2,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { AIReviewPanel } from './components/AIReviewPanel';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExportModal } from './components/ExportModal';
import { Footer } from './components/Footer';
import { HighlightEditor } from './components/HighlightEditor';
import { ImportView } from './components/ImportView';
import { PrivacyModal } from './components/PrivacyModal';
import { ScreenshotWorkspace } from './components/ScreenshotWorkspace';
import type { AIReviewResponse } from './core/aiProvider';
import { detectInMessages, maskPreview } from './core/detectors';
import { markMessageAIFindingsStale, mergeHybridFindings } from './core/hybridEngine';
import { importConversationText } from './core/importer';
import {
  REDACTION_PRESETS,
  loadSavedPresetId,
  savePresetId,
  type RedactionPresetId,
} from './core/presets';
import { applyRedactionsToText, PseudonymSession } from './core/pseudonymizer';
import { clearAllLocalData, loadWorkspaceOptIn, saveWorkspaceOptIn } from './core/storage';
import {
  CATEGORY_META,
  type ConversationMessage,
  type DetectionStats,
  type Finding,
  type FindingCategory,
  type MessageRole,
} from './core/types';
import type { DetectionWorkerResponse } from './workers/detection.worker';

export default function App() {
  const [dark, setDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false,
  );
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [stats, setStats] = useState<DetectionStats | null>(null);
  const [historyPast, setHistoryPast] = useState<Finding[][]>([]);
  const [historyFuture, setHistoryFuture] = useState<Finding[][]>([]);

  const [activeMessageId, setActiveMessageId] = useState<string | null>(null);
  const [selectedFindingId, setSelectedFindingId] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<'review' | 'sanitized' | 'edit'>('review');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<FindingCategory | 'all'>('all');
  const [importError, setImportError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);

  const [workspaceTab, setWorkspaceTab] = useState<'transcripts' | 'screenshots'>('transcripts');
  const [exportOpen, setExportOpen] = useState(false);
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [presetId, setPresetId] = useState<RedactionPresetId>(() => loadSavedPresetId());
  const [mobileFindingsOpen, setMobileFindingsOpen] = useState(false);
  const [persistEnabled, setPersistEnabled] = useState(false);
  const [isOffline, setIsOffline] = useState(typeof navigator !== 'undefined' ? !navigator.onLine : false);
  const [toast, setToast] = useState<string | null>(null);

  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Attempt Web Worker setup for off-main-thread scanning.
  useEffect(() => {
    if (typeof Worker === 'undefined') return;
    try {
      const worker = new Worker(new URL('./workers/detection.worker.ts', import.meta.url), {
        type: 'module',
      });
      worker.onmessage = (event: MessageEvent<DetectionWorkerResponse>) => {
        if (event.data.requestId !== requestIdRef.current) return;
        setFindings(event.data.result.findings);
        setStats(event.data.result.stats);
        setIsScanning(false);
        setSelectedFindingId(event.data.result.findings[0]?.id ?? null);
      };
      workerRef.current = worker;
      return () => {
        worker.terminate();
        workerRef.current = null;
      };
    } catch {
      workerRef.current = null;
    }
  }, []);

  // Explicit opt-in persistence only.
  useEffect(() => {
    if (!persistEnabled || messages.length === 0) return;
    void saveWorkspaceOptIn({
      messages,
      findings,
      savedAt: new Date().toISOString(),
    }).catch(() => {
      // Ignore storage quota errors silently without logging content.
    });
  }, [persistEnabled, messages, findings]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2800);
  }, []);

  const runDetection = useCallback((nextMessages: ConversationMessage[]) => {
    requestIdRef.current += 1;
    const reqId = requestIdRef.current;
    if (workerRef.current) {
      setIsScanning(true);
      workerRef.current.postMessage({ requestId: reqId, messages: nextMessages });
    } else {
      const res = detectInMessages(nextMessages);
      setFindings(res.findings);
      setStats(res.stats);
      setSelectedFindingId(res.findings[0]?.id ?? null);
    }
  }, []);

  const commitFindings = useCallback((next: Finding[]) => {
    setHistoryPast((p) => [...p.slice(-39), findings]);
    setHistoryFuture([]);
    setFindings(next);
  }, [findings]);

  const handleUndo = useCallback(() => {
    setHistoryPast((past) => {
      if (past.length === 0) return past;
      const prev = past[past.length - 1]!;
      setHistoryFuture((f) => [findings, ...f]);
      setFindings(prev);
      return past.slice(0, -1);
    });
  }, [findings]);

  const handleRedo = useCallback(() => {
    setHistoryFuture((future) => {
      if (future.length === 0) return future;
      const next = future[0]!;
      setHistoryPast((p) => [...p, findings]);
      setFindings(next);
      return future.slice(1);
    });
  }, [findings]);

  const handleImport = useCallback(
    (rawText: string, filename?: string) => {
      try {
        const res = importConversationText(rawText, filename);
        setImportError(null);
        setHistoryPast([]);
        setHistoryFuture([]);
        setMessages(res.messages);
        setActiveMessageId(res.messages[0]?.id ?? null);
        setPreviewMode('review');
        runDetection(res.messages);
        if (res.warnings.length > 0) {
          showToast(res.warnings[0]!);
        }
      } catch (err) {
        setImportError(err instanceof Error ? err.message : 'Unable to import transcript.');
      }
    },
    [runDetection, showToast],
  );

  const handleTogglePersist = useCallback(
    async (enabled: boolean) => {
      setPersistEnabled(enabled);
      if (enabled) {
        const existing = await loadWorkspaceOptIn().catch(() => null);
        if (existing && messages.length === 0 && existing.messages.length > 0) {
          setMessages(existing.messages);
          setFindings(existing.findings);
          setActiveMessageId(existing.messages[0]?.id ?? null);
          showToast('Restored previously saved local workspace.');
        } else {
          showToast('Local IndexedDB saving enabled for this device.');
        }
      } else {
        const result = await clearAllLocalData();
        if (result.status === 'deleted') {
          showToast('Persistence disabled and saved local IndexedDB data deleted.');
        } else {
          showToast(result.message);
        }
      }
    },
    [messages.length, showToast],
  );

  const handleClearLocalData = useCallback(async () => {
    const result = await clearAllLocalData();
    if (result.status === 'deleted') {
      setPersistEnabled(false);
      showToast('Deleted saved local IndexedDB data.');
    } else {
      showToast(result.message);
    }
  }, [showToast]);

  const handleClearWorkspace = useCallback(async () => {
    setMessages([]);
    setFindings([]);
    setStats(null);
    setHistoryPast([]);
    setHistoryFuture([]);
    setActiveMessageId(null);
    setSelectedFindingId(null);
    setSearchQuery('');
    setCategoryFilter('all');
    setImportError(null);
    setPersistEnabled(false);
    const result = await clearAllLocalData();
    if (result.status === 'deleted') {
      showToast('Workspace cleared from memory and local IndexedDB.');
    } else {
      showToast(`Workspace cleared from memory. ${result.message}`);
    }
  }, [showToast]);

  const handleUpdateFindingStatus = useCallback(
    (id: string, status: Finding['status']) => {
      commitFindings(findings.map((f) => (f.id === id ? { ...f, status } : f)));
    },
    [commitFindings, findings],
  );

  const handleAcceptCategory = useCallback(
    (category: FindingCategory) => {
      const updated = findings.map((f) =>
        f.category === category ? { ...f, status: 'accepted' as const } : f,
      );
      commitFindings(updated);
      showToast(`Accepted all ${CATEGORY_META[category].label} findings.`);
    },
    [commitFindings, findings, showToast],
  );

  const handleAddManualRedaction = useCallback(
    (start: number, end: number) => {
      if (!activeMessageId) return;
      const msg = messages.find((m) => m.id === activeMessageId);
      if (!msg) return;
      const value = msg.content.slice(start, end);
      if (!value.trim()) return;
      const overlap = findings.some(
        (f) => f.messageId === activeMessageId && start < f.end && end > f.start,
      );
      if (overlap) return;

      const newFinding: Finding = {
        id: `${activeMessageId}:manual:${start}:${end}:${Date.now()}`,
        messageId: activeMessageId,
        detectorId: 'manual-selection',
        category: 'manual',
        start,
        end,
        confidence: 'high',
        status: 'accepted',
        maskedPreview: maskPreview(value),
        reason: 'Manual redaction',
        value,
      };
      commitFindings([...findings, newFinding].sort((a, b) => a.start - b.start));
      setSelectedFindingId(newFinding.id);
      showToast('Added manual redaction.');
    },
    [activeMessageId, commitFindings, findings, messages, showToast],
  );

  const handleRoleChange = (msgId: string, role: MessageRole) => {
    setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, role } : m)));
  };

  const handleMoveMessage = (index: number, delta: -1 | 1) => {
    setMessages((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      if (!item) return prev;
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const handleAddMessage = () => {
    const nextRole: MessageRole =
      messages[messages.length - 1]?.role === 'user' ? 'assistant' : 'user';
    const next: ConversationMessage = {
      id: `msg-added-${Date.now()}`,
      role: nextRole,
      content: '',
    };
    const updated = [...messages, next];
    setMessages(updated);
    setActiveMessageId(next.id);
    setPreviewMode('edit');
  };

  const handleDeleteMessage = (msgId: string) => {
    const updated = messages.filter((m) => m.id !== msgId);
    setMessages(updated);
    setFindings((prev) => prev.filter((f) => f.messageId !== msgId));
    if (activeMessageId === msgId) {
      setActiveMessageId(updated[0]?.id ?? null);
    }
  };

  const handleEditContent = (content: string) => {
    if (!activeMessageId) return;
    const updated = messages.map((m) => (m.id === activeMessageId ? { ...m, content } : m));
    setMessages(updated);
    setFindings((prev) => markMessageAIFindingsStale(prev, activeMessageId));
    runDetection(updated);
  };

  const handleApplyAIResponse = useCallback(
    (response: AIReviewResponse) => {
      const { merged, skippedDuplicates, skippedOverlaps } = mergeHybridFindings(
        findings,
        response.findings,
      );
      commitFindings(merged);
      if (response.findings.length > 0) {
        setSelectedFindingId(response.findings[0]!.id);
      }
      showToast(
        `AI added ${response.findings.length - skippedDuplicates - skippedOverlaps} pending finding(s).`,
      );
    },
    [commitFindings, findings, showToast],
  );

  const activeMessage = useMemo(
    () => messages.find((m) => m.id === activeMessageId) ?? messages[0] ?? null,
    [activeMessageId, messages],
  );

  const activeMessageFindings = useMemo(
    () => (activeMessage ? findings.filter((f) => f.messageId === activeMessage.id) : []),
    [activeMessage, findings],
  );

  const sanitizedActiveText = useMemo(() => {
    if (!activeMessage) return '';
    const session = new PseudonymSession();
    const byMsg = new Map<string, Finding[]>();
    for (const f of findings) {
      const list = byMsg.get(f.messageId) ?? [];
      list.push(f);
      byMsg.set(f.messageId, list);
    }
    let result = '';
    for (const msg of messages) {
      const out = applyRedactionsToText(msg.content, byMsg.get(msg.id) ?? [], session);
      if (msg.id === activeMessage.id) result = out;
    }
    return result;
  }, [activeMessage, findings, messages]);

  const filteredFindings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return findings.filter((f) => {
      if (categoryFilter !== 'all' && f.category !== categoryFilter) return false;
      if (q) {
        const meta = CATEGORY_META[f.category];
        const hit =
          meta.label.toLowerCase().includes(q) ||
          f.detectorId.toLowerCase().includes(q) ||
          f.reason.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [categoryFilter, findings, searchQuery]);

  const pendingCount = useMemo(
    () => findings.filter((f) => f.status === 'pending').length,
    [findings],
  );
  const acceptedCount = useMemo(
    () => findings.filter((f) => f.status === 'accepted').length,
    [findings],
  );

  const jumpFinding = useCallback(
    (dir: -1 | 1) => {
      if (filteredFindings.length === 0) return;
      const curIdx = filteredFindings.findIndex((f) => f.id === selectedFindingId);
      const nextIdx =
        curIdx === -1
          ? 0
          : (curIdx + dir + filteredFindings.length) % filteredFindings.length;
      const next = filteredFindings[nextIdx]!;
      setSelectedFindingId(next.id);
      setActiveMessageId(next.messageId);
      setPreviewMode('review');
    },
    [filteredFindings, selectedFindingId],
  );

  const handleApplyPreset = useCallback(
    (nextId: RedactionPresetId) => {
      setPresetId(nextId);
      savePresetId(nextId);
      const preset = REDACTION_PRESETS.find((p) => p.id === nextId);
      if (!preset || findings.length === 0) return;
      const acceptSet = new Set(preset.acceptCategories);
      const updated = findings.map((f) =>
        f.category === 'manual'
          ? f
          : { ...f, status: acceptSet.has(f.category) ? ('accepted' as const) : ('pending' as const) },
      );
      commitFindings(updated);
      showToast(`Applied preset: ${preset.label}.`);
    },
    [commitFindings, findings, showToast],
  );

  // Keyboard shortcuts (ignored while typing inside inputs/textareas).
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExportOpen(false);
        setAiPanelOpen(false);
        setPrivacyOpen(false);
        setShortcutsOpen(false);
        setMobileFindingsOpen(false);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && messages.length > 0) {
        e.preventDefault();
        runDetection(messages);
        showToast('Re-ran local redaction scan.');
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (e.key === ']' || e.key.toLowerCase() === 'j') {
        e.preventDefault();
        jumpFinding(1);
      } else if (e.key === '[' || e.key.toLowerCase() === 'k') {
        e.preventDefault();
        jumpFinding(-1);
      } else if (e.key === ' ' && selectedFindingId) {
        e.preventDefault();
        const cur = findings.find((f) => f.id === selectedFindingId);
        if (cur) {
          handleUpdateFindingStatus(cur.id, cur.status === 'accepted' ? 'rejected' : 'accepted');
        }
      } else if (e.key === 'a' && selectedFindingId) {
        handleUpdateFindingStatus(selectedFindingId, 'accepted');
      } else if (e.key === 'r' && selectedFindingId) {
        handleUpdateFindingStatus(selectedFindingId, 'rejected');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [findings, handleRedo, handleUndo, handleUpdateFindingStatus, jumpFinding, messages, runDetection, selectedFindingId, showToast]);

  const categoriesPresent = useMemo(() => {
    const set = new Set<FindingCategory>();
    for (const f of findings) set.add(f.category);
    return Array.from(set);
  }, [findings]);

  const FindingsPanelContent = (
    <div className="flex h-full flex-col">
      <div className="border-b border-[var(--border)] px-3.5 py-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Findings ({filteredFindings.length})
          </h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => jumpFinding(-1)}
              aria-label="Previous finding"
              title="Previous finding ([)"
              className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--surface-muted)]"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => jumpFinding(1)}
              aria-label="Next finding"
              title="Next finding (])"
              className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--surface-muted)]"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <div className="mt-2.5 flex items-center gap-2 text-[11px] tabular-nums">
          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--pending)]/35 bg-[var(--pending-soft)] px-2 py-0.5 font-medium text-[var(--pending-text)]">
            {pendingCount} pending
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--ok)]/35 bg-[var(--ok-soft)] px-2 py-0.5 font-medium text-[var(--ok)]">
            {acceptedCount} redacted
          </span>
          {isScanning && <span className="text-[var(--accent)]">Scanning…</span>}
        </div>
        <div className="mt-2.5 flex flex-col gap-2">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by category or detector…"
            aria-label="Search findings"
            className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs text-[var(--text)] placeholder:text-[var(--text-subtle)]"
          />
          <div className="flex items-center gap-1.5">
            <Filter className="h-3.5 w-3.5 shrink-0 text-[var(--text-subtle)]" aria-hidden="true" />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as FindingCategory | 'all')}
              aria-label="Filter findings by category"
              className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-xs text-[var(--text)]"
            >
              <option value="all">All categories</option>
              {categoriesPresent.map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_META[cat].label}
                </option>
              ))}
            </select>
          </div>
          <select
            value={presetId}
            onChange={(e) => handleApplyPreset(e.target.value as RedactionPresetId)}
            aria-label="Redaction preset"
            title="Apply redaction preset (saved locally)"
            className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-xs text-[var(--text)]"
          >
            {REDACTION_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                Preset: {p.label}
              </option>
            ))}
          </select>
          {categoryFilter !== 'all' && (
            <button
              type="button"
              onClick={() => handleAcceptCategory(categoryFilter)}
              className="rounded-md border border-[var(--border-strong)] px-2.5 py-1 text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-muted)]"
            >
              Accept all {CATEGORY_META[categoryFilter].label}
            </button>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {filteredFindings.length === 0 ? (
          <p className="px-2 py-6 text-center text-xs text-[var(--text-muted)]">
            {findings.length === 0
              ? 'No deterministic matches found. Always review manually before exporting.'
              : 'No findings match the current filter.'}
          </p>
        ) : (
          <ul className="space-y-1.5">
            {filteredFindings.map((f) => {
              const selected = f.id === selectedFindingId;
              return (
                <li
                  key={f.id}
                  className={`rounded-lg border p-2.5 text-xs transition-colors ${
                    selected
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]/25'
                      : 'border-[var(--border)] bg-[var(--surface)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFindingId(f.id);
                      setActiveMessageId(f.messageId);
                      setPreviewMode('review');
                    }}
                    className="w-full text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[var(--text)]">
                        {CATEGORY_META[f.category].label}
                      </span>
                      <span className="text-[10px] uppercase tracking-wide text-[var(--text-subtle)]">
                        {f.status}
                      </span>
                    </div>
                    <p className="font-mono-doc mt-1 text-[11px] text-[var(--text-muted)]">
                      {f.maskedPreview}
                    </p>
                    <p className="mt-0.5 text-[10px] text-[var(--text-subtle)]">
                      {f.provenance?.providerName ?? 'Rules'} · {f.detectorId} · {f.confidence}
                      {f.provenance?.stale ? ' · STALE' : ''}
                    </p>
                  </button>
                  <div className="mt-2 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleUpdateFindingStatus(f.id, 'accepted')}
                      className={`inline-flex flex-1 items-center justify-center gap-1 rounded px-2 py-1 text-[11px] font-medium ${
                        f.status === 'accepted'
                          ? 'bg-[var(--text)] text-[var(--bg)]'
                          : 'border border-[var(--border-strong)] text-[var(--text)] hover:bg-[var(--surface-muted)]'
                      }`}
                    >
                      <Check className="h-3 w-3" aria-hidden="true" />
                      Redact
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdateFindingStatus(f.id, 'rejected')}
                      className={`inline-flex flex-1 items-center justify-center gap-1 rounded px-2 py-1 text-[11px] font-medium ${
                        f.status === 'rejected'
                          ? 'bg-[var(--surface-muted)] text-[var(--text)] font-semibold'
                          : 'border border-[var(--border-strong)] text-[var(--text-muted)] hover:bg-[var(--surface-muted)]'
                      }`}
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                      Keep
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {stats && (
        <div className="border-t border-[var(--border)] px-3.5 py-2 text-[10px] text-[var(--text-subtle)]">
          Scanned {stats.scannedChars.toLocaleString()} chars in {stats.durationMs}ms
          {stats.truncated ? ' (limit reached)' : ''} · Keys: <code>[</code> <code>]</code> <code>a</code> <code>r</code>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex h-full flex-col bg-[var(--bg)] text-[var(--text)]">
      <a
        href="#main-workspace"
        className="sr-only-focusable left-2 top-2 z-50 rounded bg-[var(--accent)] px-3 py-1.5 text-xs text-white"
      >
        Skip to workspace
      </a>

      <header className="flex h-[52px] shrink-0 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4">
        <div className="flex items-center gap-2.5">
          <img src="./icon.svg" alt="" className="h-7 w-7 rounded-md" />
          <span className="hidden text-sm font-semibold tracking-tight sm:inline">ScrubRoom</span>
          <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setWorkspaceTab('transcripts')}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                workspaceTab === 'transcripts'
                  ? 'bg-[var(--surface)] text-[var(--text)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              Transcripts
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceTab('screenshots')}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                workspaceTab === 'screenshots'
                  ? 'bg-[var(--surface)] text-[var(--text)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              Screenshots
            </button>
          </div>
          <span className="hidden shrink-0 whitespace-nowrap rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-muted)] xl:inline">
            {isOffline ? 'Offline' : persistEnabled ? 'Local IndexedDB' : 'Memory-only'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {messages.length > 0 && (
            <>
              <button
                type="button"
                onClick={handleUndo}
                disabled={historyPast.length === 0}
                aria-label="Undo review change"
                title="Undo (Ctrl+Z)"
                className="hidden rounded-md p-2 text-[var(--text-muted)] hover:bg-[var(--surface-muted)] disabled:opacity-35 sm:inline-flex"
              >
                <Undo2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={historyFuture.length === 0}
                aria-label="Redo review change"
                title="Redo (Ctrl+Y)"
                className="hidden rounded-md p-2 text-[var(--text-muted)] hover:bg-[var(--surface-muted)] disabled:opacity-35 sm:inline-flex"
              >
                <Redo2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setMobileFindingsOpen(true)}
                aria-label="Open findings drawer"
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border-strong)] px-2.5 py-1.5 text-xs font-medium lg:hidden"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                {findings.length}
              </button>
              <button
                type="button"
                onClick={() => setAiPanelOpen(true)}
                aria-label="Open contextual AI review"
                className="inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-2.5 py-1.5 text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-muted)]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                <span className="hidden sm:inline">AI Review</span>
              </button>
              <button
                type="button"
                onClick={() => setExportOpen(true)}
                aria-label="Export sanitised archive"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-hover)]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Export</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setShortcutsOpen(true)}
            aria-label="Keyboard shortcuts"
            title="Keyboard shortcuts (?)"
            className="hidden rounded-md p-2 text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)] sm:inline-flex"
          >
            <HelpCircle className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setPrivacyOpen(true)}
            aria-label="Privacy settings"
            className="rounded-md p-2 text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
          >
            <Shield className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setDark((d) => !d)}
            aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
            className="rounded-md p-2 text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
          >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      <div id="main-workspace" className="min-h-0 flex-1 overflow-auto">
        {workspaceTab === 'screenshots' ? (
          <ErrorBoundary label="Screenshot & OCR workspace">
            <ScreenshotWorkspace onStatus={showToast} />
          </ErrorBoundary>
        ) : messages.length === 0 ? (
          <ImportView
            onImport={handleImport}
            error={importError}
            onClearError={() => setImportError(null)}
          />
        ) : (
          <ErrorBoundary label="Transcript workspace">
          <div className="grid h-full min-h-0 grid-cols-1 lg:grid-cols-[240px_1fr_300px]">
            {/* Left sidebar: conversation navigation */}
            <aside
              aria-label="Conversation messages"
              className="flex flex-col border-b border-[var(--border)] bg-[var(--surface)] lg:border-b-0 lg:border-r"
            >
              <div className="flex items-center justify-between border-b border-[var(--border)] px-3.5 py-3">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Turns ({messages.length})
                </h2>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleAddMessage}
                    aria-label="Add message turn"
                    className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--surface-muted)]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleClearWorkspace}
                    aria-label="Import new transcript"
                    title="New import"
                    className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--surface-muted)]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <ul className="flex gap-1.5 overflow-x-auto p-2 lg:flex-1 lg:flex-col lg:overflow-y-auto">
                {messages.map((m, idx) => {
                  const isActive = activeMessage?.id === m.id;
                  const count = findings.filter((f) => f.messageId === m.id && f.status !== 'rejected').length;
                  return (
                    <li key={m.id} className="shrink-0">
                      <div
                        className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 ${
                          isActive
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]/30'
                            : 'border-[var(--border)] bg-[var(--bg)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setActiveMessageId(m.id)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-doc text-[11px] font-semibold">
                              {String(idx + 1).padStart(4, '0')}
                            </span>
                            {count > 0 && (
                              <span className="rounded bg-[var(--surface-muted)] px-1 text-[10px] text-[var(--text-muted)]">
                                {count}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 max-w-[120px] truncate text-[11px] capitalize text-[var(--text-muted)]">
                            {m.role}
                          </p>
                        </button>
                        <div className="hidden flex-col lg:flex">
                          <button
                            type="button"
                            onClick={() => handleMoveMessage(idx, -1)}
                            disabled={idx === 0}
                            aria-label={`Move message ${idx + 1} up`}
                            className="p-0.5 text-[var(--text-subtle)] hover:text-[var(--text)] disabled:opacity-25"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveMessage(idx, 1)}
                            disabled={idx === messages.length - 1}
                            aria-label={`Move message ${idx + 1} down`}
                            className="p-0.5 text-[var(--text-subtle)] hover:text-[var(--text)] disabled:opacity-25"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </aside>

            {/* Center: main document editor */}
            <main className="flex min-h-0 flex-col p-4">
              {activeMessage && (
                <>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <label htmlFor="role-select" className="text-xs text-[var(--text-muted)]">
                        Role
                      </label>
                      <select
                        id="role-select"
                        value={activeMessage.role}
                        onChange={(e) => handleRoleChange(activeMessage.id, e.target.value as MessageRole)}
                        className="rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--text)]"
                      >
                        <option value="user">User (prompt)</option>
                        <option value="assistant">Assistant (response)</option>
                        <option value="system">System</option>
                        <option value="unknown">Unknown</option>
                      </select>
                      {messages.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteMessage(activeMessage.id)}
                          aria-label="Delete current message"
                          className="rounded-md p-1.5 text-[var(--text-subtle)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <div className="inline-flex items-center gap-0.5 sm:hidden">
                        <button
                          type="button"
                          onClick={handleUndo}
                          disabled={historyPast.length === 0}
                          aria-label="Undo review change (mobile)"
                          className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--surface-muted)] disabled:opacity-35"
                        >
                          <Undo2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={handleRedo}
                          disabled={historyFuture.length === 0}
                          aria-label="Redo review change (mobile)"
                          className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--surface-muted)] disabled:opacity-35"
                        >
                          <Redo2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (!navigator.clipboard) {
                            showToast('Clipboard unavailable in this browser.');
                            return;
                          }
                          void navigator.clipboard
                            .writeText(sanitizedActiveText)
                            .then(() => showToast('Copied redacted text to clipboard.'))
                            .catch(() => showToast('Failed to copy redacted text.'));
                        }}
                        aria-label="Copy redacted text"
                        className="inline-flex items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-muted)]"
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="hidden sm:inline">Copy redacted</span>
                      </button>
                      <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-0.5 text-xs">
                        {(['review', 'sanitized', 'edit'] as const).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => setPreviewMode(mode)}
                            className={`rounded-md px-3 py-1 font-medium capitalize transition-colors ${
                              previewMode === mode
                                ? 'bg-[var(--surface)] text-[var(--text)] shadow-xs'
                                : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                            }`}
                          >
                            {mode === 'sanitized' ? 'Sanitised' : mode}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <HighlightEditor
                    message={activeMessage}
                    findings={activeMessageFindings}
                    selectedFindingId={selectedFindingId}
                    previewMode={previewMode}
                    sanitizedText={sanitizedActiveText}
                    onSelectFinding={(id) => {
                      setSelectedFindingId(id);
                      setMobileFindingsOpen(true);
                    }}
                    onEditContent={handleEditContent}
                    onAddManualRedaction={handleAddManualRedaction}
                  />
                </>
              )}
            </main>

            {/* Right panel: desktop findings */}
            <aside
              aria-label="Detected findings"
              className="hidden min-h-0 flex-col border-l border-[var(--border)] bg-[var(--surface)] lg:flex"
            >
              {FindingsPanelContent}
            </aside>
          </div>
          </ErrorBoundary>
        )}
      </div>

      {/* Mobile findings drawer */}
      {mobileFindingsOpen && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-black/40 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Findings drawer"
        >
          <div className="flex h-full w-full max-w-xs flex-col bg-[var(--surface)] shadow-xl">
            <div className="flex items-center justify-end border-b border-[var(--border)] px-3 py-2">
              <button
                type="button"
                onClick={() => setMobileFindingsOpen(false)}
                aria-label="Close findings drawer"
                className="rounded-md p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-muted)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1">{FindingsPanelContent}</div>
          </div>
        </div>
      )}

      <ErrorBoundary label="AI Review panel">
        <AIReviewPanel
          open={aiPanelOpen}
          messages={messages}
          findings={findings}
          onClose={() => setAiPanelOpen(false)}
          onApplyAIResponse={handleApplyAIResponse}
        />
      </ErrorBoundary>

      <ExportModal
        open={exportOpen}
        messages={messages}
        findings={findings}
        onClose={() => setExportOpen(false)}
      />

      <PrivacyModal
        open={privacyOpen}
        persistEnabled={persistEnabled}
        onTogglePersist={(en) => void handleTogglePersist(en)}
        onClearLocalData={() => void handleClearLocalData()}
        onClearWorkspace={handleClearWorkspace}
        onClose={() => setPrivacyOpen(false)}
      />

      {shortcutsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="shortcuts-dialog-title"
        >
          <div className="glass-panel w-full max-w-sm rounded-xl border border-[var(--border-strong)] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-3.5">
              <h2 id="shortcuts-dialog-title" className="text-sm font-semibold text-[var(--text)]">
                Keyboard Shortcuts
              </h2>
              <button
                type="button"
                onClick={() => setShortcutsOpen(false)}
                aria-label="Close keyboard shortcuts"
                className="rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--surface-muted)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ul className="space-y-2 px-5 py-4 text-xs text-[var(--text-muted)]">
              <li className="flex justify-between"><span>Next / previous finding</span><span className="font-mono-doc text-[var(--text)]">J / K or ] / [</span></li>
              <li className="flex justify-between"><span>Toggle redact / keep</span><span className="font-mono-doc text-[var(--text)]">Space</span></li>
              <li className="flex justify-between"><span>Accept / reject finding</span><span className="font-mono-doc text-[var(--text)]">A / R</span></li>
              <li className="flex justify-between"><span>Re-run local scan</span><span className="font-mono-doc text-[var(--text)]">Ctrl/Cmd + Enter</span></li>
              <li className="flex justify-between"><span>Undo / Redo</span><span className="font-mono-doc text-[var(--text)]">Ctrl+Z / Ctrl+Y</span></li>
              <li className="flex justify-between"><span>Show this sheet / close modal</span><span className="font-mono-doc text-[var(--text)]">? / Esc</span></li>
            </ul>
          </div>
        </div>
      )}

      <Footer onOpenPrivacy={() => setPrivacyOpen(true)} onNotify={showToast} />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-[var(--text)] px-4 py-2 text-xs font-medium text-[var(--bg)] shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
