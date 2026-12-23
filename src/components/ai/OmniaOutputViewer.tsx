import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  History,
  Image as ImageIcon,
  Pencil,
  RefreshCw,
  Save,
  X,
} from 'lucide-react';
import {
  sanitizeSvgMarkup,
  type OutputVersionMeta,
} from '../../shared/omniaAgentTypes';
import {
  fetchVersionContent,
  rasterizeSvgToFlattenedPng,
  reviseOmniaOutput,
  uploadFlattenedPngExport,
} from '../../services/omniaAgentService';

interface OmniaOutputViewerProps {
  executionId: string;
  stepId: string;
  stepTitle: string;
  versions: OutputVersionMeta[];
  onVersionCreated: (version: OutputVersionMeta) => void;
  onQuotaUpdated?: () => void;
  onClose?: () => void;
}

export const OmniaOutputViewer: React.FC<OmniaOutputViewerProps> = ({
  executionId,
  stepId,
  stepTitle,
  versions,
  onVersionCreated,
  onQuotaUpdated,
  onClose,
}) => {
  const stepVersions = versions
    .filter((v) => v.stepId === stepId)
    .sort((a, b) => a.versionNumber - b.versionNumber);

  const latest = stepVersions[stepVersions.length - 1] || null;
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(latest?.versionId || null);
  const [contentText, setContentText] = useState<string>('');
  const [pngObjectUrl, setPngObjectUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [viewMode, setViewMode] = useState<'preview' | 'edit'>('preview');
  const [draftText, setDraftText] = useState<string>('');
  const [regenPrompt, setRegenPrompt] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (latest && (!selectedVersionId || !stepVersions.some((v) => v.versionId === selectedVersionId))) {
      setSelectedVersionId(latest.versionId);
    }
  }, [latest?.versionId, stepVersions.length]);

  const activeMeta = stepVersions.find((v) => v.versionId === selectedVersionId) || latest;

  useEffect(() => {
    let active = true;
    let createdObjUrl: string | null = null;
    if (!activeMeta) return;

    setIsLoading(true);
    setErrorMsg(null);
    setStatusMsg(null);
    fetchVersionContent(executionId, activeMeta.versionId)
      .then((res) => {
        if (!active) return;
        if (activeMeta.format === 'png_export') {
          createdObjUrl = URL.createObjectURL(res.blob);
          setPngObjectUrl(createdObjUrl);
          setContentText('');
          setDraftText('');
        } else {
          setPngObjectUrl(null);
          setContentText(res.text);
          setDraftText(res.text);
        }
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load version content.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
      if (createdObjUrl) URL.revokeObjectURL(createdObjUrl);
    };
  }, [executionId, activeMeta?.versionId]);

  if (!activeMeta) return null;

  const isSvg = activeMeta.format === 'svg';
  const isHtml = activeMeta.format === 'html_css';
  const isPng = activeMeta.format === 'png_export';
  const sanitizedSvg = isSvg ? sanitizeSvgMarkup(contentText) : '';
  const svgPreviewSrc = isSvg && sanitizedSvg
    ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sanitizedSvg)}`
    : null;

  const handleCopy = async () => {
    if (!contentText) return;
    try {
      await navigator.clipboard.writeText(contentText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setErrorMsg('Clipboard access is unavailable.');
    }
  };

  const handleDownload = async () => {
    try {
      const res = await fetchVersionContent(executionId, activeMeta.versionId);
      const extMap: Record<string, string> = {
        svg: 'svg',
        html_css: 'html',
        json: 'json',
        markdown: 'md',
        code: 'ts',
        motion_spec: 'json',
        research_brief: 'md',
        audio_meta: 'json',
        png_export: 'png',
      };
      const ext = extMap[activeMeta.format] || 'txt';
      const url = URL.createObjectURL(res.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vizra-${stepId}-v${activeMeta.versionNumber}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Download failed.');
    }
  };

  const handleSaveManualEdit = async () => {
    if (!draftText.trim()) return;
    setIsSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const result = await reviseOmniaOutput({
        executionId,
        stepId,
        mode: 'manual_edit',
        content: draftText,
        format: activeMeta.format,
      });
      onVersionCreated(result.version);
      setSelectedVersionId(result.version.versionId);
      setViewMode('preview');
      setStatusMsg(`Saved new version v${result.version.versionNumber}. Previous version kept intact.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save revision.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleRegenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regenPrompt.trim()) return;
    setIsSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const result = await reviseOmniaOutput({
        executionId,
        stepId,
        mode: 'regenerate',
        instructions: regenPrompt.trim(),
        format: activeMeta.format,
      });
      onVersionCreated(result.version);
      setSelectedVersionId(result.version.versionId);
      setRegenPrompt('');
      setViewMode('preview');
      setStatusMsg(`Created revision v${result.version.versionNumber}.`);
      onQuotaUpdated?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to regenerate revision.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportFlattenedPng = async () => {
    if (!isSvg || !sanitizedSvg) return;
    setIsExportingPng(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const { base64 } = await rasterizeSvgToFlattenedPng(sanitizedSvg, { width: 1200, height: 675 });
      const newVer = await uploadFlattenedPngExport({
        executionId,
        parentVersionId: activeMeta.versionId,
        pngBase64: base64,
        label: `Flattened PNG (from v${activeMeta.versionNumber})`,
      });
      onVersionCreated(newVer);
      setSelectedVersionId(newVer.versionId);
      setStatusMsg('Saved flattened PNG raster export as a new version (not a layered document).');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'PNG export failed.');
    } finally {
      setIsExportingPng(false);
    }
  };

  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-[var(--vizra-border)] bg-[var(--vizra-bg)]">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--vizra-border)] bg-[var(--vizra-surface)] px-3 py-2.5 sm:px-4">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="truncate text-xs font-semibold text-[var(--vizra-text)]">
            {stepTitle}
          </span>
          <span aria-hidden="true" className="text-[var(--vizra-text-subtle)]">·</span>
          <span className="text-[11px] text-[var(--vizra-text-muted)]">{activeMeta.format}</span>
          {activeMeta.isFlattenedExport && (
            <>
              <span aria-hidden="true" className="text-[var(--vizra-text-subtle)]">·</span>
              <span className="text-[11px] text-[var(--vizra-text-muted)]">Flattened raster</span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <label className="flex items-center gap-1 text-[11px] text-[var(--vizra-text-muted)]">
            <History className="h-3.5 w-3.5" />
            <select
              value={activeMeta.versionId}
              onChange={(e) => setSelectedVersionId(e.target.value)}
              aria-label="Select output version"
              className="min-h-[34px] max-w-[175px] rounded-md border border-[var(--vizra-border)] bg-[var(--vizra-bg)] px-2 text-xs text-[var(--vizra-text)] focus:border-[var(--vizra-accent)] focus:outline-none"
            >
              {stepVersions.map((v) => (
                <option key={v.versionId} value={v.versionId}>
                  v{v.versionNumber} · {v.label}
                </option>
              ))}
            </select>
          </label>

          {!isPng && (
            <button
              type="button"
              onClick={() => setViewMode(viewMode === 'preview' ? 'edit' : 'preview')}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[var(--vizra-border)] px-2.5 text-xs text-[var(--vizra-text-secondary)] hover:bg-[var(--vizra-surface-hover)] hover:text-[var(--vizra-text)]"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>{viewMode === 'preview' ? 'Edit' : 'Preview'}</span>
            </button>
          )}

          {isSvg && (
            <button
              type="button"
              onClick={handleExportFlattenedPng}
              disabled={isExportingPng || !sanitizedSvg}
              title="Exports a flattened PNG raster image (not a layered editable document)"
              className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[var(--vizra-border)] px-2.5 text-xs text-[var(--vizra-text-secondary)] hover:bg-[var(--vizra-surface-hover)] hover:text-[var(--vizra-text)] disabled:opacity-45"
            >
              <ImageIcon className="h-3.5 w-3.5" />
              <span>{isExportingPng ? 'Exporting...' : 'Flattened PNG'}</span>
            </button>
          )}

          {!isPng && (
            <button
              type="button"
              onClick={handleCopy}
              aria-label="Copy output"
              className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[var(--vizra-border)] px-2 text-xs text-[var(--vizra-text-secondary)] hover:bg-[var(--vizra-surface-hover)]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[var(--vizra-accent)]" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
          )}

          <button
            type="button"
            onClick={handleDownload}
            aria-label="Download artifact"
            className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[var(--vizra-border)] px-2 text-xs text-[var(--vizra-text-secondary)] hover:bg-[var(--vizra-surface-hover)]"
          >
            <Download className="h-3.5 w-3.5" />
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close output viewer"
              className="inline-flex min-h-[34px] items-center justify-center rounded-md px-1.5 text-[var(--vizra-text-muted)] hover:bg-[var(--vizra-surface-hover)] hover:text-[var(--vizra-text)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="p-3 sm:p-4">
        {isLoading ? (
          <p className="py-8 text-center text-xs text-[var(--vizra-text-muted)]">Loading artifact...</p>
        ) : isPng && pngObjectUrl ? (
          <div className="space-y-2">
            <img
              src={pngObjectUrl}
              alt={`${stepTitle} flattened PNG export`}
              className="max-h-[420px] w-full rounded-lg border border-[var(--vizra-border)] bg-white object-contain"
            />
            <p className="text-[11px] text-[var(--vizra-text-muted)]">
              Flattened PNG raster export. Switch to the source SVG version above to edit vector markup.
            </p>
          </div>
        ) : viewMode === 'edit' && !isPng ? (
          <div className="space-y-2.5">
            <textarea
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              rows={12}
              className="w-full rounded-lg border border-[var(--vizra-border)] bg-[var(--vizra-surface)] p-3 font-mono text-xs leading-relaxed text-[var(--vizra-text)] focus:border-[var(--vizra-accent)] focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-[var(--vizra-text-muted)]">
                Saving creates a new immutable version (v{stepVersions.length + 1}); prior versions are preserved.
              </p>
              <button
                type="button"
                onClick={handleSaveManualEdit}
                disabled={isSaving || !draftText.trim()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[var(--vizra-accent)] px-3.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-45"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{isSaving ? 'Saving...' : 'Save new version'}</span>
              </button>
            </div>
          </div>
        ) : isSvg && svgPreviewSrc ? (
          <div className="space-y-3">
            <div className="overflow-hidden rounded-lg border border-[var(--vizra-border)] bg-white p-2">
              <img
                src={svgPreviewSrc}
                alt={`${stepTitle} vector preview`}
                className="mx-auto max-h-[380px] w-full object-contain"
              />
            </div>
            <details className="rounded-lg border border-[var(--vizra-border)] bg-[var(--vizra-surface)] p-2.5">
              <summary className="cursor-pointer text-xs font-medium text-[var(--vizra-text-secondary)]">
                View editable SVG markup
              </summary>
              <pre className="mt-2 max-h-[220px] overflow-auto rounded bg-[var(--vizra-bg)] p-2.5 font-mono text-[11px] text-[var(--vizra-text-secondary)]">
                {sanitizedSvg}
              </pre>
            </details>
          </div>
        ) : isHtml ? (
          <div className="space-y-3">
            <iframe
              title={`${stepTitle} sandboxed HTML preview`}
              sandbox=""
              srcDoc={contentText}
              className="h-[340px] w-full rounded-lg border border-[var(--vizra-border)] bg-white"
            />
            <details className="rounded-lg border border-[var(--vizra-border)] bg-[var(--vizra-surface)] p-2.5">
              <summary className="cursor-pointer text-xs font-medium text-[var(--vizra-text-secondary)]">
                View HTML/CSS source
              </summary>
              <pre className="mt-2 max-h-[220px] overflow-auto rounded bg-[var(--vizra-bg)] p-2.5 font-mono text-[11px] text-[var(--vizra-text-secondary)]">
                {contentText}
              </pre>
            </details>
          </div>
        ) : (
          <pre className="max-h-[380px] overflow-auto whitespace-pre-wrap break-words rounded-lg border border-[var(--vizra-border)] bg-[var(--vizra-surface)] p-3 font-mono text-xs leading-relaxed text-[var(--vizra-text)]">
            {contentText}
          </pre>
        )}

        {/* Grounded sources if returned by research */}
        {activeMeta.sources && activeMeta.sources.length > 0 && (
          <div className="mt-3 border-t border-[var(--vizra-border)] pt-2.5">
            <p className="text-[11px] font-medium text-[var(--vizra-text-secondary)]">Sources</p>
            <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
              {activeMeta.sources.map((src, i) => (
                <a
                  key={i}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-[var(--vizra-accent)] hover:underline"
                >
                  <span>{src.title || src.domain || 'Source'}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              ))}
            </div>
          </div>
        )}

        {/* AI Regeneration revision form */}
        {!isPng && (
          <form onSubmit={handleRegenerate} className="mt-3 flex flex-col gap-2 border-t border-[var(--vizra-border)] pt-3 sm:flex-row">
            <input
              type="text"
              value={regenPrompt}
              onChange={(e) => setRegenPrompt(e.target.value)}
              placeholder="Revise with Omnia (e.g., sharper headline, darker background)..."
              className="flex-1 min-h-[40px] rounded-lg border border-[var(--vizra-border)] bg-[var(--vizra-surface)] px-3 text-xs text-[var(--vizra-text)] placeholder:text-[var(--vizra-text-muted)] focus:border-[var(--vizra-accent)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={isSaving || !regenPrompt.trim()}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[var(--vizra-border)] bg-[var(--vizra-surface)] px-3.5 text-xs font-medium text-[var(--vizra-text)] transition hover:bg-[var(--vizra-surface-hover)] disabled:opacity-45"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Revise (1 unit)</span>
            </button>
          </form>
        )}

        {statusMsg && (
          <p className="mt-2 text-[11px] text-[var(--vizra-text-secondary)]">{statusMsg}</p>
        )}
        {errorMsg && (
          <p className="mt-2 text-[11px] text-[var(--vizra-accent)]">{errorMsg}</p>
        )}
      </div>
    </div>
  );
};
