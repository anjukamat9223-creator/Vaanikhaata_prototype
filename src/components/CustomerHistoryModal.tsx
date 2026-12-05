import { useEffect, useRef } from 'react';
import type { CustomerAccount } from '../types';

interface CustomerHistoryModalProps {
  customer: CustomerAccount | null;
  onClose: () => void;
}

const TYPE_LABEL: Record<string, string> = {
  credit: 'Udhaar Added',
  payment: 'Payment Received',
  account_opened: 'Account Opened',
};

export function CustomerHistoryModal({ customer, onClose }: CustomerHistoryModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (customer && !dialog.open) {
      dialog.showModal();
    } else if (!customer && dialog.open) {
      dialog.close();
    }
  }, [customer]);

  if (!customer) {
    return <dialog ref={dialogRef} className="hidden" />;
  }

  const sortedTxns = [...customer.transactions].slice().reverse();

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="customer-history-modal-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          onClose();
        }
      }}
      className="m-auto w-full max-w-md rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-0 overflow-hidden"
    >
      <div className="flex flex-col max-h-[80vh]">
        <header className="flex items-center justify-between px-gutter-md py-gutter-md bg-light-surface-container-low border-b border-light-outline-variant shrink-0">
          <div>
            <h2
              id="customer-history-modal-title"
              className="font-headline text-[16px] leading-[22px] font-semibold text-light-on-surface"
            >
              {customer.name} · Transaction History
            </h2>
            <p className="font-mono text-[11px] leading-[16px] text-light-on-surface-variant tabular-nums">
              Balance ₹{customer.balance.toLocaleString('en-IN')} / Limit ₹
              {customer.limit.toLocaleString('en-IN')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transaction history dialog"
            className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              close
            </span>
          </button>
        </header>

        <div className="p-gutter-md flex flex-col gap-gutter-sm overflow-y-auto">
          {sortedTxns.length === 0 ? (
            <p className="font-body text-[13px] text-light-on-surface-variant text-center py-gutter-md">
              No transactions yet.
            </p>
          ) : (
            sortedTxns.map((txn) => {
              const isPayment = txn.type === 'payment';
              const isOpened = txn.type === 'account_opened';
              const sign = isPayment ? '-' : isOpened ? '' : '+';
              const amountColor = isPayment
                ? 'text-light-primary'
                : isOpened
                  ? 'text-light-on-surface-variant'
                  : 'text-light-secondary';

              return (
                <div
                  key={txn.id}
                  className="p-gutter-sm rounded-lg bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-gutter-xs"
                >
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-body text-[13px] leading-[18px] font-semibold text-light-on-surface">
                      {TYPE_LABEL[txn.type] ?? txn.type}
                    </span>
                    {!isOpened && (
                      <span className={`font-mono text-[13px] leading-[18px] font-semibold tabular-nums ${amountColor}`}>
                        {sign}₹{txn.amount.toLocaleString('en-IN')}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-body text-[11px] leading-[14px] text-light-on-surface-variant">
                      {txn.description}
                    </span>
                    <span className="font-mono text-[11px] leading-[14px] text-light-on-surface-variant whitespace-nowrap">
                      {txn.timestamp}
                    </span>
                  </div>
                  {!isOpened && (
                    <span className="font-mono text-[10px] leading-[14px] text-light-outline tabular-nums">
                      Balance after: ₹{txn.balanceAfter.toLocaleString('en-IN')}
                    </span>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </dialog>
  );
}
