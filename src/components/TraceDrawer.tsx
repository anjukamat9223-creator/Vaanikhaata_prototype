import { useEffect, useRef } from 'react';
import type { TraceStep } from '../types';

interface TraceDrawerProps {
  open: boolean;
  steps: TraceStep[];
  onClose: () => void;
}

function downloadBlob(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function csvEscape(value: string | number): string {
  const str = String(value);
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

function exportTraceAsJson(steps: TraceStep[]) {
  downloadBlob(
    JSON.stringify({ session: 'KV-2026-884', exportedAt: new Date().toISOString(), steps }, null, 2),
    `vaanikhata-trace-${Date.now()}.json`,
    'application/json'
  );
}

function exportTraceAsCsv(steps: TraceStep[]) {
  const header = ['step', 'toolName', 'durationMs', 'status', 'payload'];
  const rows = steps.map((s) =>
    [s.stepNumber, s.toolName, s.durationMs, s.status, s.payload].map(csvEscape).join(',')
  );
  downloadBlob([header.join(','), ...rows].join('\n'), `vaanikhata-trace-${Date.now()}.csv`, 'text/csv');
}

export function TraceDrawer({ open, steps, onClose }: TraceDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="drawer-trace-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          onClose();
        }
      }}
      className="m-0 ml-auto h-full max-h-screen w-full max-w-lg bg-light-surface-container-lowest border-l border-light-outline p-0 overflow-hidden"
    >
      <div className="h-full max-h-screen flex flex-col">
        <header className="flex items-center justify-between px-gutter-lg py-gutter-md bg-light-surface-container-low border-b border-light-outline-variant shrink-0">
          <div>
            <h2
              id="drawer-trace-title"
              className="font-headline text-[16px] leading-[22px] font-semibold text-light-on-surface"
            >
              Tool-Execution Trace
            </h2>
            <p className="font-mono text-[11px] leading-[16px] text-light-on-surface-variant">
              Session #KV-2026-884 · Judge Audit Log
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close trace drawer"
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors duration-100 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </header>

        <div className="flex items-center justify-end gap-gutter-sm px-gutter-lg py-gutter-sm bg-light-surface-container-low border-b border-light-outline-variant shrink-0">
          <span className="font-body text-[11px] leading-[14px] text-light-on-surface-variant mr-auto">
            Export for judge review
          </span>
          <button
            type="button"
            onClick={() => exportTraceAsJson(steps)}
            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors duration-100 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
              download
            </span>
            <span className="font-body text-[11px] leading-[14px] font-semibold">JSON</span>
          </button>
          <button
            type="button"
            onClick={() => exportTraceAsCsv(steps)}
            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors duration-100 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
              download
            </span>
            <span className="font-body text-[11px] leading-[14px] font-semibold">CSV</span>
          </button>
        </div>

        <div className="flex-1 p-gutter-lg flex flex-col gap-gutter-md overflow-y-auto">
          {steps.map((step) => {
            const containerStyle =
              step.tone === 'warning'
                ? 'bg-warning-container text-on-warning-container'
                : step.tone === 'error'
                  ? 'bg-light-error-container text-light-on-error-container'
                  : 'bg-light-surface-container-low text-light-on-surface';

            const titleColor =
              step.tone === 'warning'
                ? 'text-on-warning-container'
                : step.tone === 'error'
                  ? 'text-light-on-error-container'
                  : 'text-light-primary';

            const metaColor =
              step.tone === 'warning'
                ? 'text-on-warning-container'
                : step.tone === 'error'
                  ? 'text-light-on-error-container'
                  : 'text-light-on-surface-variant';

            return (
              <div
                key={step.id}
                className={`p-gutter-md rounded-lg border border-light-outline-variant flex flex-col gap-gutter-xs ${containerStyle}`}
              >
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className={`font-mono text-[12px] leading-[18px] font-medium ${titleColor}`}>
                    {step.stepNumber}. {step.toolName}
                  </span>
                  <span className={`font-mono text-[11px] leading-[16px] tabular-nums ${metaColor}`}>
                    {step.durationMs} ms · {step.status}
                  </span>
                </div>
                <p className="font-mono text-[11px] leading-[16px] break-words">{step.payload}</p>
              </div>
            );
          })}
        </div>
      </div>
    </dialog>
  );
}
