import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  Eye,
  ImagePlus,
  ScanText,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { AIReviewPanel } from './AIReviewPanel';
import { ErrorBoundary } from './ErrorBoundary';
import { ScanBeam, SpotlightCard } from './MotionPrimitives';
import type { AIReviewResponse } from '../core/aiProvider';
import { detectInText } from '../core/detectors';
import type { ConversationMessage } from '../core/types';
import {
  mapOcrFindingsToRegions,
  mapSpansToOcrRegions,
  mergeNewAiRegions,
  renderSanitizedImageBlob,
  runScreenshotOcr,
  validateImageFile,
  type MaskMode,
  type PixelRect,
  type RedactionRegion,
  type ScreenshotItem,
  type SupportedImageMime,
} from '../core/vision';

interface ScreenshotWorkspaceProps {
  onStatus?: (msg: string) => void;
}

export function ScreenshotWorkspace({ onStatus }: ScreenshotWorkspaceProps) {
  const [items, setItems] = useState<ScreenshotItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [maskMode, setMaskMode] = useState<MaskMode>('opaque');
  const [outputMime, setOutputMime] = useState<SupportedImageMime>('image/png');
  const [previewSanitized, setPreviewSanitized] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [ocrProgress, setOcrProgress] = useState<{ status: string; progress: number } | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [selectedRegionId, setSelectedRegionId] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [aiPanelOpen, setAiPanelOpen] = useState(false);

  // Manual rectangle draw state
  const [drawStart, setDrawStart] = useState<{ x: number; y: number } | null>(null);
  const [draftRect, setDraftRect] = useState<PixelRect | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const ocrAbortRef = useRef<AbortController | null>(null);

  const activeItem = items.find((i) => i.id === activeId) ?? items[0] ?? null;

  // Cleanup object URLs on unmount
  useEffect(() => {
    return () => {
      for (const item of items) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ingestFiles = async (files: FileList | File[]) => {
    setErrorMsg(null);
    const list = Array.from(files);
    const added: ScreenshotItem[] = [];

    for (const file of list) {
      try {
        const mimeType = validateImageFile(file);
        const previewUrl = URL.createObjectURL(file);
        const dims = await new Promise<{ width: number; height: number }>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve({ width: el.naturalWidth, height: el.naturalHeight });
          el.onerror = () => reject(new Error(`"${file.name}" could not be decoded as an image.`));
          el.src = previewUrl;
        });
        added.push({
          id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name || `screenshot.${mimeType.split('/')[1]}`,
          mimeType,
          width: dims.width,
          height: dims.height,
          previewUrl,
          file,
          regions: [],
        });
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Unsupported image file.');
      }
    }

    if (added.length > 0) {
      setItems((prev) => [...prev, ...added]);
      setActiveId((cur) => cur ?? added[0]!.id);
      onStatus?.(`Loaded ${added.length} screenshot(s) locally.`);
    }
  };

  // Support Ctrl+V clipboard image paste
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.files ?? []).filter((f) => f.type.startsWith('image/'));
      if (files.length > 0) {
        void ingestFiles(files);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateItem = (id: string, updater: (item: ScreenshotItem) => ScreenshotItem) => {
    setItems((prev) => prev.map((it) => (it.id === id ? updater(it) : it)));
  };

  const handleRemoveItem = (id: string) => {
    const target = items.find((i) => i.id === id);
    if (target) URL.revokeObjectURL(target.previewUrl);
    const remaining = items.filter((i) => i.id !== id);
    setItems(remaining);
    if (activeId === id) setActiveId(remaining[0]?.id ?? null);
  };

  const toImageCoords = (clientX: number, clientY: number): { x: number; y: number } | null => {
    if (!imgRef.current || !activeItem) return null;
    const bounds = imgRef.current.getBoundingClientRect();
    if (bounds.width === 0 || bounds.height === 0) return null;
    const scaleX = activeItem.width / bounds.width;
    const scaleY = activeItem.height / bounds.height;
    return {
      x: Math.max(0, Math.min(activeItem.width, (clientX - bounds.left) * scaleX)),
      y: Math.max(0, Math.min(activeItem.height, (clientY - bounds.top) * scaleY)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (previewSanitized || !activeItem) return;
    const pt = toImageCoords(e.clientX, e.clientY);
    if (!pt) return;
    setDrawStart(pt);
    setDraftRect({ x: pt.x, y: pt.y, width: 0, height: 0 });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drawStart) return;
    const pt = toImageCoords(e.clientX, e.clientY);
    if (!pt) return;
    setDraftRect({
      x: Math.min(drawStart.x, pt.x),
      y: Math.min(drawStart.y, pt.y),
      width: Math.abs(pt.x - drawStart.x),
      height: Math.abs(pt.y - drawStart.y),
    });
  };

  const handlePointerUp = () => {
    if (!activeItem || !draftRect) {
      setDrawStart(null);
      setDraftRect(null);
      return;
    }
    if (draftRect.width >= 8 && draftRect.height >= 8) {
      const region: RedactionRegion = {
        id: `manual-${Date.now()}`,
        rect: {
          x: Math.round(draftRect.x),
          y: Math.round(draftRect.y),
          width: Math.round(draftRect.width),
          height: Math.round(draftRect.height),
        },
        source: 'manual',
        status: 'accepted',
        category: 'manual',
        label: 'Manual mask',
      };
      updateItem(activeItem.id, (it) => ({ ...it, regions: [...it.regions, region] }));
    }
    setDrawStart(null);
    setDraftRect(null);
  };

  const handleRunOcr = async () => {
    if (!activeItem) return;
    setErrorMsg(null);
    const controller = new AbortController();
    ocrAbortRef.current = controller;
    setOcrProgress({ status: 'Initializing OCR worker…', progress: 0 });

    try {
      const ocrResult = await runScreenshotOcr(activeItem.file, {
        language: 'eng',
        signal: controller.signal,
        onProgress: setOcrProgress,
      });
      const suggested = mapOcrFindingsToRegions(ocrResult.words, ocrResult.text, {
        scaleX: ocrResult.scaleX,
        scaleY: ocrResult.scaleY,
      });
      updateItem(activeItem.id, (it) => ({
        ...it,
        ocrResult,
        regions: [...it.regions.filter((r) => r.source === 'manual'), ...suggested],
      }));
      onStatus?.(
        `OCR complete (${ocrResult.confidence}% confidence${ocrResult.inverted ? ', dark-mode inverted' : ''}, ${suggested.length} suggested region(s)).`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'OCR failed.');
    } finally {
      setOcrProgress(null);
      ocrAbortRef.current = null;
    }
  };

  const handleExportActive = async () => {
    if (!activeItem) return;
    setErrorMsg(null);
    try {
      const { blob } = await renderSanitizedImageBlob(activeItem.previewUrl, activeItem.regions, {
        maskMode,
        outputMime,
      });
      const url = URL.createObjectURL(blob);
      const ext = outputMime === 'image/jpeg' ? 'jpg' : outputMime === 'image/webp' ? 'webp' : 'png';
      const baseName = activeItem.name.replace(/\.[^.]+$/, '');
      const a = document.createElement('a');
      a.href = url;
      a.download = `${baseName}-sanitized.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      onStatus?.(`Exported permanently sanitised ${ext.toUpperCase()} (metadata stripped).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to export sanitised image.');
    }
  };

  const setRegionStatus = (regionId: string, status: RedactionRegion['status']) => {
    if (!activeItem) return;
    updateItem(activeItem.id, (it) => ({
      ...it,
      regions: it.regions.map((r) => (r.id === regionId ? { ...r, status } : r)),
    }));
  };

  const removeRegion = (regionId: string) => {
    if (!activeItem) return;
    if (selectedRegionId === regionId) setSelectedRegionId(null);
    updateItem(activeItem.id, (it) => ({
      ...it,
      regions: it.regions.filter((r) => r.id !== regionId),
    }));
  };

  const applyAllRegions = () => {
    if (!activeItem) return;
    updateItem(activeItem.id, (it) => ({
      ...it,
      regions: it.regions.map((r) => ({ ...r, status: 'accepted' })),
    }));
    onStatus?.(`Applied all ${activeItem.regions.length} redaction region(s).`);
  };

  const ocrMessages: ConversationMessage[] = activeItem?.ocrResult?.text.trim()
    ? [{ id: activeItem.id, role: 'unknown', content: activeItem.ocrResult.text }]
    : [];

  const ocrRuleFindings = activeItem?.ocrResult?.text.trim()
    ? detectInText(activeItem.id, activeItem.ocrResult.text, { includeExampleDomains: true }).findings
    : [];

  const handleApplyAIResponse = (response: AIReviewResponse) => {
    if (!activeItem?.ocrResult) return;
    const aiRegions = mapSpansToOcrRegions(
      activeItem.ocrResult.words,
      activeItem.ocrResult.text,
      response.findings,
      {
        scaleX: activeItem.ocrResult.scaleX,
        scaleY: activeItem.ocrResult.scaleY,
        source: 'ai',
        forcePending: true,
      },
    );
    const { merged, added, skippedDuplicates } = mergeNewAiRegions(activeItem.regions, aiRegions);
    updateItem(activeItem.id, (it) => ({ ...it, regions: merged }));
    onStatus?.(
      `AI added ${added} pending region(s)` +
        (skippedDuplicates > 0 ? ` (${skippedDuplicates} duplicate overlap skipped).` : '.'),
    );
  };

  if (items.length === 0) {
    return (
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-4 py-10 sm:px-6">
        <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-[var(--accent)]">
          Screenshot Privacy Workspace
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-[var(--text)]">
          Redact sensitive pixels permanently.
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--text-muted)]">
          Drop, upload, or paste (<code>Ctrl+V</code>) PNG, JPEG, or WebP screenshots. Run optional
          offline OCR (<code>tesseract.js</code>) to flag secrets and emails, draw manual opaque
          masks, and export a fresh raster image with EXIF/XMP metadata stripped and covered pixels
          permanently overwritten.
        </p>

        {activeItem && (activeItem.regions.some((r) => r.status === 'pending') || (activeItem.ocrResult && activeItem.ocrResult.confidence < 65)) && (
          <div
            role="status"
            aria-live="polite"
            className="mb-2 inline-flex flex-wrap items-center gap-1.5 rounded-full border border-[var(--pending)]/35 bg-[var(--pending-soft)] px-3 py-1 text-[11px] text-[var(--pending-text)]"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--pending)]" aria-hidden="true" />
            <strong>Leak Self-Check:</strong>
            <span>
              {activeItem.regions.some((r) => r.status === 'pending') &&
                `${activeItem.regions.filter((r) => r.status === 'pending').length} suggested region(s) are still unreviewed (pending). `}
              {activeItem.ocrResult && activeItem.ocrResult.confidence < 65 &&
                `OCR confidence is low (${activeItem.ocrResult.confidence}%) — inspect closely and draw manual masks where needed.`}
            </span>
          </div>
        )}

        {errorMsg && (
          <div role="alert" className="mt-4 rounded-lg border border-[var(--danger)]/40 bg-[var(--danger-soft)] px-4 py-3 text-xs text-[var(--danger)]">
            {errorMsg}
          </div>
        )}

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingFile(true);
          }}
          onDragLeave={() => setIsDraggingFile(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingFile(false);
            if (e.dataTransfer.files.length > 0) void ingestFiles(e.dataTransfer.files);
          }}
          className={`mt-6 flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-14 text-center transition-colors ${
            isDraggingFile
              ? 'border-[var(--accent)] bg-[var(--accent-soft)]/30'
              : 'border-[var(--border-strong)] bg-[var(--surface)]'
          }`}
        >
          <ImagePlus className="h-8 w-8 text-[var(--accent)]" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-[var(--text)]">
            Drop screenshots here or choose files
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            PNG, JPEG, WebP · max 15 MB per image · processed locally in browser memory
          </p>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="mt-4 rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-medium text-white hover:bg-[var(--accent-hover)]"
          >
            Choose screenshots
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            className="hidden"
            aria-label="Upload screenshot images"
            onChange={(e) => {
              if (e.target.files) void ingestFiles(e.target.files);
              e.target.value = '';
            }}
          />
        </div>
      </main>
    );
  }

  return (
    <div className="grid h-full min-h-0 grid-cols-1 gap-3 lg:grid-cols-[220px_1fr_300px]">
      {/* Left strip: floating screenshots */}
      <aside aria-label="Loaded screenshots" className="spatial-pane flex flex-col overflow-hidden rounded-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-3 py-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Images ({items.length})
          </h2>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Add another screenshot"
            className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--surface-muted)]"
          >
            <ImagePlus className="h-4 w-4" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files) void ingestFiles(e.target.files);
              e.target.value = '';
            }}
          />
        </div>
        <ul className="flex gap-2 overflow-x-auto p-2 lg:flex-1 lg:flex-col lg:overflow-y-auto">
          {items.map((item) => (
            <li key={item.id} className="shrink-0">
              <div
                className={`flex items-center gap-2 rounded-lg border p-1.5 ${
                  activeItem?.id === item.id
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]/25'
                    : 'border-[var(--border)] bg-[var(--bg)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveId(item.id)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <img src={item.previewUrl} alt="" className="h-8 w-8 rounded object-cover" />
                  <div className="min-w-0">
                    <p className="max-w-[100px] truncate text-[11px] font-medium text-[var(--text)]">
                      {item.name}
                    </p>
                    <p className="text-[10px] text-[var(--text-subtle)]">
                      {item.width}×{item.height}
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => handleRemoveItem(item.id)}
                  aria-label={`Remove ${item.name}`}
                  className="rounded p-1 text-[var(--text-subtle)] hover:text-[var(--danger)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      </aside>

      {/* Center: floating interactive canvas */}
      <main className="spatial-pane relative flex min-h-0 flex-col overflow-hidden rounded-2xl p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleRunOcr()}
              disabled={Boolean(ocrProgress)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--surface-muted)] disabled:opacity-45"
            >
              <ScanText className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
              {ocrProgress
                ? `${ocrProgress.progress}%`
                : activeItem?.ocrResult
                  ? 'Re-run scan'
                  : 'Auto-Detect Sensitive Info'}
            </button>
            {ocrProgress && (
              <button
                type="button"
                onClick={() => {
                  ocrAbortRef.current?.abort();
                  setOcrProgress(null);
                }}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border-strong)] px-2 py-1.5 text-xs"
              >
                <Square className="h-3 w-3" aria-hidden="true" /> Cancel
              </button>
            )}
            <button
              type="button"
              onClick={() => setAiPanelOpen(true)}
              disabled={!activeItem?.ocrResult?.text.trim() || Boolean(ocrProgress)}
              title={
                activeItem?.ocrResult?.text.trim()
                  ? 'Run contextual AI review on extracted OCR text'
                  : 'Run Auto-Detect Sensitive Info first to extract OCR text'
              }
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--surface-muted)] disabled:opacity-45"
            >
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
              AI Review
            </button>
            <button
              type="button"
              onClick={() => setPreviewSanitized((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium ${
                previewSanitized
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                  : 'border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text)]'
              }`}
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              {previewSanitized ? 'Previewing sanitised' : 'Preview sanitised'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Mask mode"
              value={maskMode}
              onChange={(e) => setMaskMode(e.target.value as MaskMode)}
              className="rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1.5 text-xs"
            >
              <option value="opaque">Opaque mask (secure)</option>
              <option value="pixelate">Pixelate (weaker privacy)</option>
            </select>
            <select
              aria-label="Export image format"
              value={outputMime}
              onChange={(e) => setOutputMime(e.target.value as SupportedImageMime)}
              className="rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1.5 text-xs"
            >
              <option value="image/png">PNG</option>
              <option value="image/jpeg">JPEG</option>
              <option value="image/webp">WebP</option>
            </select>
            <select
              aria-label="Preview zoom"
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1.5 text-xs"
            >
              <option value={1}>100%</option>
              <option value={1.5}>150%</option>
              <option value={2}>200%</option>
            </select>
            <button
              type="button"
              onClick={() => void handleExportActive()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-hover)]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export image
            </button>
          </div>
        </div>

        {maskMode === 'pixelate' && (
          <p className="mb-2 rounded-md border border-[var(--accent)]/40 bg-[var(--accent-soft)]/30 px-3 py-1.5 text-[11px] text-[var(--accent-text)]">
            Warning: pixelation is aesthetic only and can sometimes be partially reversed. Use <strong>Opaque mask</strong> for real privacy redaction.
          </p>
        )}

        {activeItem && (activeItem.regions.some((r) => r.status === 'pending') || (activeItem.ocrResult && activeItem.ocrResult.confidence < 65)) && (
          <div
            role="status"
            aria-live="polite"
            className="mb-2 inline-flex flex-wrap items-center gap-1.5 rounded-full border border-[var(--pending)]/35 bg-[var(--pending-soft)] px-3 py-1 text-[11px] text-[var(--pending-text)]"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--pending)]" aria-hidden="true" />
            <strong>Leak Self-Check:</strong>
            <span>
              {activeItem.regions.some((r) => r.status === 'pending') &&
                `${activeItem.regions.filter((r) => r.status === 'pending').length} suggested region(s) are still unreviewed (pending). `}
              {activeItem.ocrResult && activeItem.ocrResult.confidence < 65 &&
                `OCR confidence is low (${activeItem.ocrResult.confidence}%) — inspect closely and draw manual masks where needed.`}
            </span>
          </div>
        )}

        {errorMsg && (
          <div role="alert" className="mb-2 rounded-md border border-[var(--danger)]/40 bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger)]">
            {errorMsg}
          </div>
        )}

        {activeItem && (
          <div className="canvas-checkerboard flex min-h-0 flex-1 items-center justify-center overflow-auto rounded-lg border border-[var(--border)] p-4">
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              data-testid="screenshot-canvas"
              style={{ transform: zoom > 1 ? `scale(${zoom})` : undefined, transformOrigin: 'top left' }}
              className="relative inline-block select-none touch-none"
            >
              <ScanBeam active={Boolean(ocrProgress)} />
              <img
                ref={imgRef}
                src={activeItem.previewUrl}
                alt={activeItem.name}
                draggable={false}
                className="block max-h-[65vh] max-w-full rounded"
              />
              {activeItem.regions.map((r) => {
                if (previewSanitized && r.status !== 'accepted') return null;
                const left = `${(r.rect.x / activeItem.width) * 100}%`;
                const top = `${(r.rect.y / activeItem.height) * 100}%`;
                const width = `${(r.rect.width / activeItem.width) * 100}%`;
                const height = `${(r.rect.height / activeItem.height) * 100}%`;
                const cls =
                  r.status === 'accepted'
                    ? previewSanitized
                      ? 'bg-[#090a0f] border-transparent'
                      : 'bg-[#090a0f]/80 border-[var(--ok)]'
                    : r.status === 'rejected'
                      ? 'bg-transparent border-[var(--border-strong)] border-dashed'
                      : r.source === 'ai'
                        ? 'bg-[var(--ai-soft)]/60 border-[var(--ai)]'
                        : 'bg-[var(--pending-soft)]/60 border-[var(--pending)]';
                const isSelected = selectedRegionId === r.id;
                return (
                  <div
                    key={r.id}
                    style={{ left, top, width, height }}
                    title={`${r.label} (${r.status})`}
                    className={`pointer-events-none absolute border ${cls} ${isSelected ? 'ring-2 ring-[var(--accent)] ring-offset-1' : ''}`}
                  />
                );
              })}
              {draftRect && (
                <div
                  style={{
                    left: `${(draftRect.x / activeItem.width) * 100}%`,
                    top: `${(draftRect.y / activeItem.height) * 100}%`,
                    width: `${(draftRect.width / activeItem.width) * 100}%`,
                    height: `${(draftRect.height / activeItem.height) * 100}%`,
                  }}
                  className="pointer-events-none absolute border-2 border-[var(--accent)] bg-[var(--accent)]/20"
                />
              )}
            </div>
          </div>
        )}
        <p className="mt-2 text-[11px] text-[var(--text-subtle)]">
          Drag directly across the screenshot to add a manual opaque redaction rectangle. Export permanently overwrites masked pixels and removes metadata.
        </p>
      </main>

      {/* Right panel: floating regions */}
      <aside aria-label="Image redaction regions" className="spatial-pane flex min-h-0 flex-col overflow-hidden rounded-2xl">
        <div className="border-b border-[var(--border)] px-3.5 py-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Regions ({activeItem?.regions.length ?? 0})
            </h2>
            {activeItem && activeItem.regions.some((r) => r.status !== 'accepted') && (
              <button
                type="button"
                onClick={applyAllRegions}
                className="rounded border border-[var(--border-strong)] px-2 py-0.5 text-[10px] font-medium text-[var(--text)] hover:bg-[var(--surface-muted)]"
              >
                Apply all
              </button>
            )}
          </div>
          {activeItem?.ocrResult && (
            <p className="mt-1 text-[11px] text-[var(--text-subtle)]">
              OCR: {activeItem.ocrResult.words.length} words · {activeItem.ocrResult.confidence}% avg confidence · {activeItem.ocrResult.durationMs}ms
              {activeItem.ocrResult.inverted ? ' · dark-mode inverted' : ''}
            </p>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {!activeItem || activeItem.regions.length === 0 ? (
            <p className="px-2 py-6 text-center text-xs text-[var(--text-muted)]">
              No redaction regions yet. Drag on the image or click Auto-Detect Sensitive Info.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {activeItem.regions.map((r) => {
                const isSelected = selectedRegionId === r.id;
                return (
                  <li key={r.id}>
                    <SpotlightCard
                      onClick={() => setSelectedRegionId(r.id)}
                      className={`cursor-pointer rounded-xl border p-2.5 text-xs transition-all duration-150 ${
                        isSelected
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]/30 ring-1 ring-[var(--accent)]'
                          : 'border-[var(--border)] bg-[var(--surface-muted)]/60 hover:border-[var(--border-strong)]'
                      }`}
                    >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-medium text-[var(--text)]">
                        {r.label}
                        {r.source === 'ai' && (
                          <span className="rounded-full border border-[var(--ai)]/35 bg-[var(--ai-soft)] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-[var(--ai-text)]">
                            AI · {r.status}
                          </span>
                        )}
                        {r.source === 'ocr' && r.status === 'pending' && (
                          <span className="rounded-full border border-[var(--pending)]/35 bg-[var(--pending-soft)] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-[var(--pending-text)]">
                            OCR
                          </span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeRegion(r.id);
                        }}
                        aria-label={`Delete ${r.label} region`}
                        className="text-[var(--text-subtle)] hover:text-[var(--danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {r.preview && (
                      <p className="font-mono-doc mt-1 text-[10px] text-[var(--text-muted)]">
                        {r.preview}
                        {r.confidence !== undefined ? ` · ${r.confidence}% conf` : ''}
                      </p>
                    )}
                    <p className="font-mono-doc mt-0.5 text-[10px] text-[var(--text-subtle)]">
                      {r.rect.x},{r.rect.y} · {r.rect.width}×{r.rect.height}px · {r.source}
                    </p>
                    <div className="mt-2 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setRegionStatus(r.id, 'accepted');
                        }}
                        className={`inline-flex flex-1 items-center justify-center gap-1 rounded px-2 py-1 text-[11px] font-medium ${
                          r.status === 'accepted'
                            ? 'bg-[var(--text)] text-[var(--bg)]'
                            : 'border border-[var(--border-strong)] text-[var(--text)]'
                        }`}
                      >
                        <Check className="h-3 w-3" aria-hidden="true" /> Mask
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setRegionStatus(r.id, 'rejected');
                        }}
                        className={`inline-flex flex-1 items-center justify-center gap-1 rounded px-2 py-1 text-[11px] font-medium ${
                          r.status === 'rejected'
                            ? 'bg-[var(--surface-muted)] font-semibold text-[var(--text)]'
                            : 'border border-[var(--border-strong)] text-[var(--text-muted)]'
                        }`}
                      >
                        <X className="h-3 w-3" aria-hidden="true" /> Keep
                      </button>
                    </div>
                    </SpotlightCard>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>

      <ErrorBoundary label="AI Review panel">
        <AIReviewPanel
          open={aiPanelOpen}
          messages={ocrMessages}
          findings={ocrRuleFindings}
          onClose={() => setAiPanelOpen(false)}
          onApplyAIResponse={handleApplyAIResponse}
        />
      </ErrorBoundary>
    </div>
  );
}
