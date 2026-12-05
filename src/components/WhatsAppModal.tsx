import { useEffect, useRef, useState } from 'react';
import type { CustomerAccount, LanguageMode } from '../types';

interface WhatsAppModalProps {
  customer: CustomerAccount | null;
  languageMode: LanguageMode;
  onClose: () => void;
  onSent: (customer: CustomerAccount) => void;
  onBalanceCheckSimulated: (customer: CustomerAccount) => void;
}

export function WhatsAppModal({
  customer,
  languageMode,
  onClose,
  onSent,
  onBalanceCheckSimulated,
}: WhatsAppModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState(false);
  const [customerAsked, setCustomerAsked] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (customer && !dialog.open) {
      setCopied(false);
      setCustomerAsked(false);
      dialog.showModal();
    } else if (!customer && dialog.open) {
      dialog.close();
    }
  }, [customer]);

  if (!customer) {
    return <dialog ref={dialogRef} className="hidden" />;
  }

  const isBreached = customer.balance > customer.limit;
  const breachAmount = Math.max(0, customer.balance - customer.limit);
  const messageText =
    languageMode === 'kanglish'
      ? `Namaskara ${customer.name} ji, Shree Ganesh Kirana alli nimma udhaar balance ₹${customer.balance.toLocaleString('en-IN')} aagide (limit ₹${customer.limit.toLocaleString('en-IN')}). Dayavittu ₹${breachAmount.toLocaleString('en-IN')} bega settle maadi. Dhanyavadagalu!`
      : `Namaste ${customer.name} ji, Shree Ganesh Kirana par aapka khata balance ₹${customer.balance.toLocaleString('en-IN')} ho gaya hai (limit ₹${customer.limit.toLocaleString('en-IN')}). Kripya ₹${breachAmount.toLocaleString('en-IN')} jald jama kar dein. Dhanyavaad!`;

  const customerQueryText = languageMode === 'kanglish' ? 'Namaskara, nanna balance estu ide?' : 'Namaste, mera balance kitna hai?';
  const autoReplyText =
    languageMode === 'kanglish'
      ? `Namaskara ${customer.name} ji, nimma current udhaar balance ₹${customer.balance.toLocaleString('en-IN')} ide (limit ₹${customer.limit.toLocaleString('en-IN')}).`
      : `Namaste ${customer.name} ji, aapka current udhaar balance ₹${customer.balance.toLocaleString('en-IN')} hai (limit ₹${customer.limit.toLocaleString('en-IN')}).`;

  const handleSimulateBalanceCheck = () => {
    setCustomerAsked(true);
    onBalanceCheckSimulated(customer);
  };

  const handleCopyAndSend = async () => {
    try {
      await navigator.clipboard.writeText(messageText);
    } catch {
      // Clipboard may be unavailable in restricted sandboxes; still mark sent
    }
    setCopied(true);
    onSent(customer);
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="whatsapp-modal-title"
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
      <div className="flex flex-col">
        <header className="flex items-center justify-between px-gutter-md py-gutter-md bg-light-surface-container-low border-b border-light-outline-variant">
          <div>
            <h2
              id="whatsapp-modal-title"
              className="font-headline text-[16px] leading-[22px] font-semibold text-light-on-surface"
            >
              WhatsApp Khata{isBreached ? ' Reminder' : ''}
            </h2>
            <p className="font-mono text-[11px] leading-[16px] text-light-on-surface-variant">
              {customer.name} · {customer.phone}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close WhatsApp reminder dialog"
            className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              close
            </span>
          </button>
        </header>

        <div className="p-gutter-md flex flex-col gap-gutter-md">
          {isBreached && (
            <div className="p-gutter-sm rounded-lg bg-light-surface-variant border border-light-outline-variant">
              <p className="font-body text-[13px] leading-[20px] text-light-on-surface">{messageText}</p>
            </div>
          )}

          <div className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
            <p className="font-body text-[11px] leading-[14px] tracking-[0.3px] font-semibold text-light-on-surface-variant">
              Customer Self-Service (simulated incoming WhatsApp)
            </p>
            {!customerAsked ? (
              <button
                type="button"
                onClick={handleSimulateBalanceCheck}
                className="self-start h-9 px-gutter-md rounded-xl border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-body text-[12px] font-semibold cursor-pointer"
              >
                Simulate: Customer Texts &quot;Balance?&quot;
              </button>
            ) : (
              <div className="flex flex-col gap-gutter-xs">
                <p className="self-start max-w-[85%] p-gutter-sm rounded-lg bg-light-surface-container-low border border-light-outline-variant font-body text-[12px] leading-[18px] text-light-on-surface">
                  {customerQueryText}
                </p>
                <p className="self-end max-w-[85%] p-gutter-sm rounded-lg bg-success-container text-on-success-container font-body text-[12px] leading-[18px]">
                  {autoReplyText}
                </p>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-gutter-md rounded-xl border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-body text-[12px] font-semibold cursor-pointer"
            >
              Close
            </button>
            {isBreached && (
              <button
                type="button"
                onClick={handleCopyAndSend}
                className="h-9 px-gutter-md rounded-xl bg-light-primary text-light-on-primary hover:bg-light-primary-container font-body text-[12px] font-semibold cursor-pointer"
              >
                {copied ? 'Copied & Logged' : 'Copy Reminder'}
              </button>
            )}
          </div>
        </div>
      </div>
    </dialog>
  );
}
