import type { OwnerApprovalItem, UndoEntry } from '../types';

interface ApprovalsUndoColumnProps {
  approvals: OwnerApprovalItem[];
  onApproveItem: (id: string) => void;
  onHoldItem: (id: string) => void;
  undoEntries: UndoEntry[];
  onUndoEntry: (id: string) => void;
  onOpenTrace: () => void;
}

function formatCountdown(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function ApprovalsUndoColumn({
  approvals,
  onApproveItem,
  onHoldItem,
  undoEntries,
  onUndoEntry,
  onOpenTrace,
}: ApprovalsUndoColumnProps) {
  const pendingCount = approvals.filter((item) => item.status === 'pending').length;

  return (
    <section
      className="lg:col-span-4 flex flex-col gap-gutter-md"
      aria-label="Owner Approvals and 5-Minute Undo"
    >
      {/* Owner Approvals Card */}
      <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl shadow-sm hover:shadow-md transition-shadow duration-200 p-gutter-md flex flex-col gap-gutter-md">
        <header className="flex items-center justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-[16px] leading-[22px] font-semibold text-light-on-surface">
              Owner Approvals
            </h2>
            <p className="font-body text-[12px] leading-[16px] text-light-on-surface-variant">
              High-trust actions paused for sign-off
            </p>
          </div>
          <span
            role="status"
            className="inline-flex items-center justify-center px-gutter-sm py-gutter-xs rounded-full bg-light-primary text-light-on-primary shrink-0 whitespace-nowrap"
          >
            <span className="font-body text-[11px] leading-[14px] font-semibold tabular-nums">
              {pendingCount} Pending
            </span>
          </span>
        </header>

        <div className="flex flex-col gap-gutter-sm">
          {approvals.map((item) => {
            const isPending = item.status === 'pending';
            return (
              <div
                key={item.id}
                className="p-gutter-sm rounded-lg bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-gutter-sm"
              >
                <div className="flex items-start justify-between gap-gutter-sm">
                  <div>
                    <h3 className="font-body text-[14px] leading-[20px] font-semibold text-light-on-surface">
                      {item.title}
                    </h3>
                    <p className="font-body text-[12px] leading-[16px] text-light-on-surface-variant">
                      {item.subtitle}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-gutter-sm">
                  <button
                    type="button"
                    disabled={!isPending}
                    onClick={() => onHoldItem(item.id)}
                    className="px-gutter-sm py-gutter-xs rounded-xl border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container transition-colors duration-100 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    <span className="font-body text-[11px] leading-[14px] font-semibold">
                      {item.status === 'held' ? 'Held' : item.holdLabel}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={!isPending}
                    onClick={() => onApproveItem(item.id)}
                    className="px-gutter-md py-gutter-xs rounded-xl bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-100 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                  >
                    <span className="font-body text-[11px] leading-[14px] font-semibold">
                      {item.status === 'approved' ? 'Approved' : item.approveLabel}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </article>

      {/* 5-Minute Undo Panel */}
      <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl shadow-sm hover:shadow-md transition-shadow duration-200 p-gutter-md flex flex-col gap-gutter-md">
        <header className="flex items-center justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-[16px] leading-[22px] font-semibold text-light-on-surface">
              5-Minute Undo
            </h2>
            <p className="font-body text-[12px] leading-[16px] text-light-on-surface-variant">
              Revert recent voice commits safely
            </p>
          </div>
          <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant" aria-hidden="true">
            history
          </span>
        </header>

        <div className="flex flex-col gap-gutter-sm">
          {undoEntries.map((entry) => {
            const isExpired = entry.remainingSeconds <= 0;
            const disabled = entry.reverted || isExpired;
            return (
              <div
                key={entry.id}
                className={`p-gutter-sm rounded-lg bg-light-surface-container-low border border-light-outline-variant flex items-center justify-between gap-gutter-sm transition-opacity duration-150 ${
                  entry.reverted ? 'opacity-60' : ''
                }`}
              >
                <div className="flex flex-col gap-gutter-xs min-w-0">
                  <span className="font-body text-[14px] leading-[20px] font-semibold text-light-on-surface truncate">
                    {entry.title}
                  </span>
                  <span className="font-mono text-[11px] leading-[16px] text-warning tabular-nums">
                    {entry.reverted
                      ? 'Reverted cleanly'
                      : isExpired
                        ? 'Undo window expired'
                        : `Undo window: ${formatCountdown(entry.remainingSeconds)} left`}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onUndoEntry(entry.id)}
                  className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-xl border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container transition-colors duration-100 disabled:opacity-60 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {!entry.reverted && (
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                      undo
                    </span>
                  )}
                  <span className="font-body text-[11px] leading-[14px] font-semibold">
                    {entry.reverted ? 'Reverted' : 'Undo'}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </article>

      {/* Judge Tool-Execution Trace Inline Summary + Drawer Trigger */}
      <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl shadow-sm hover:shadow-md transition-shadow duration-200 p-gutter-md flex items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h2 className="font-body text-[14px] leading-[20px] font-semibold text-light-on-surface">
            Judge Inspection
          </h2>
          <p className="font-body text-[12px] leading-[16px] text-light-on-surface-variant">
            Inspect ASR, intent &amp; tool calls
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenTrace}
          className="inline-flex items-center justify-center gap-gutter-sm h-10 px-gutter-md py-gutter-sm rounded-xl bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-100 ease-out shrink-0 cursor-pointer whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-[14px] text-light-primary" aria-hidden="true">
            code
          </span>
          <span className="font-body text-[12px] leading-[16px] tracking-[0.25px] font-semibold">
            Open Trace
          </span>
        </button>
      </article>
    </section>
  );
}
