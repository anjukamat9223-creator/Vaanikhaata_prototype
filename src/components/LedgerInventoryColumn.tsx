import type { CustomerAccount, InventoryItem } from '../types';

type RiskLevel = 'high' | 'watch' | 'none';

// Proactive credit-risk signal: looks at how much of a customer's historical
// credit they've actually repaid, not just their current balance snapshot.
// A customer who is breached/near-limit AND rarely repays is flagged for the
// owner to act on (reduce limit / require part-payment) before extending more udhaar.
function getCustomerRisk(customer: CustomerAccount): { level: RiskLevel; repaidPct: number } {
  const totalCredit = customer.transactions
    .filter((t) => t.type === 'credit')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalPaid = customer.transactions
    .filter((t) => t.type === 'payment')
    .reduce((sum, t) => sum + t.amount, 0);
  const repaidPct = totalCredit > 0 ? Math.round((totalPaid / totalCredit) * 100) : 100;
  const isBreached = customer.balance > customer.limit;
  const isNearLimit = !isBreached && customer.balance / customer.limit >= 0.85;

  if (isBreached && repaidPct < 40) return { level: 'high', repaidPct };
  if (isNearLimit && repaidPct < 50) return { level: 'watch', repaidPct };
  return { level: 'none', repaidPct };
}

interface LedgerInventoryColumnProps {
  customers: CustomerAccount[];
  totalReceivable: number;
  inventory: InventoryItem[];
  approvedPoSkus: Record<string, boolean>;
  onOpenWhatsApp: (customer: CustomerAccount) => void;
  onSelectCustomer: (customer: CustomerAccount) => void;
}

export function LedgerInventoryColumn({
  customers,
  totalReceivable,
  inventory,
  approvedPoSkus,
  onOpenWhatsApp,
  onSelectCustomer,
}: LedgerInventoryColumnProps) {
  const breachedCustomers = customers.filter((c) => c.balance > c.limit);
  const visibleCustomers = customers.filter((c) => c.featured || c.balance > c.limit);
  const lowStockItems = inventory.filter((item) => item.stock < item.minThreshold);
  const visibleInventory = inventory.filter(
    (item) => item.featured || item.stock < item.minThreshold
  );

  return (
    <section className="lg:col-span-4 flex flex-col gap-gutter-md" aria-label="Udhaar Ledger and Inventory">
      {/* Udhaar Ledger Card */}
      <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl shadow-sm hover:shadow-md transition-shadow duration-200 p-gutter-md flex flex-col gap-gutter-md">
        <header className="flex items-center justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-[16px] leading-[22px] font-semibold text-light-on-surface">
              Udhaar Ledger
            </h2>
            <p className="font-body text-[12px] leading-[16px] text-light-on-surface-variant">
              Total receivable:{' '}
              <span className="tabular-nums font-medium text-light-on-surface">
                ₹{totalReceivable.toLocaleString('en-IN')}
              </span>
            </p>
          </div>

          {breachedCustomers.length > 0 ? (
            <span
              role="status"
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-error-container text-light-on-error-container shrink-0 whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[12px]" aria-hidden="true">
                warning
              </span>
              <span className="font-body text-[11px] leading-[14px] font-semibold tabular-nums">
                {breachedCustomers.length} {breachedCustomers.length === 1 ? 'Breach' : 'Breaches'}
              </span>
            </span>
          ) : (
            <span
              role="status"
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-success-container text-on-success-container shrink-0 whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[12px]" aria-hidden="true">
                check_circle
              </span>
              <span className="font-body text-[11px] leading-[14px] font-semibold">Within Limits</span>
            </span>
          )}
        </header>

        <div className="flex flex-col gap-gutter-sm">
          {visibleCustomers.map((customer) => {
            const isBreached = customer.balance > customer.limit;
            const ratio = Math.min(100, Math.round((customer.balance / customer.limit) * 100));
            const isNearLimit = !isBreached && ratio >= 85;
            const breachDelta = customer.balance - customer.limit;
            const remainingLimit = Math.max(0, customer.limit - customer.balance);
            const risk = getCustomerRisk(customer);

            if (isBreached) {
              return (
                <div
                  key={customer.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectCustomer(customer)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectCustomer(customer);
                    }
                  }}
                  aria-label={`View transaction history for ${customer.name}`}
                  className="p-gutter-sm rounded-lg bg-light-error-container border border-light-error flex flex-col gap-gutter-xs cursor-pointer hover:brightness-95 hover:shadow-sm transition-[filter,box-shadow] duration-200"
                >
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-body text-[14px] leading-[20px] font-semibold text-light-on-error-container">
                      {customer.name}
                    </span>
                    <span className="font-mono text-[12px] leading-[18px] font-medium text-light-on-error-container tabular-nums">
                      ₹{customer.balance.toLocaleString('en-IN')} / ₹
                      {customer.limit.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-light-surface-container-lowest overflow-hidden">
                    <div className="h-full bg-light-error w-full rounded-full" />
                  </div>
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-body text-[11px] leading-[14px] font-semibold text-light-on-error-container tabular-nums">
                      Limit breached by ₹{breachDelta.toLocaleString('en-IN')}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenWhatsApp(customer);
                      }}
                      className="underline text-light-on-error-container hover:opacity-80 cursor-pointer"
                    >
                      <span className="font-body text-[11px] leading-[14px] font-semibold">
                        Send WhatsApp
                      </span>
                    </button>
                  </div>
                  {risk.level === 'high' && (
                    <div className="flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-lg bg-light-surface-container-lowest/60 border border-light-error">
                      <span className="material-symbols-outlined text-[12px] text-light-on-error-container" aria-hidden="true">
                        trending_down
                      </span>
                      <span className="font-body text-[11px] leading-[14px] font-semibold text-light-on-error-container">
                        High risk — repeat defaulter (only {risk.repaidPct}% of past credit repaid). Consider reducing limit or requiring part-payment.
                      </span>
                    </div>
                  )}
                </div>
              );
            }

            return (
              <div
                key={customer.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectCustomer(customer)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectCustomer(customer);
                  }
                }}
                aria-label={`View transaction history for ${customer.name}`}
                className="p-gutter-sm rounded-lg bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-gutter-xs cursor-pointer hover:bg-light-surface-container hover:shadow-sm transition-[background-color,box-shadow] duration-200"
              >
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="font-body text-[14px] leading-[20px] font-semibold text-light-on-surface">
                    {customer.name}
                  </span>
                  <span className="font-mono text-[12px] leading-[18px] font-medium text-light-on-surface tabular-nums">
                    ₹{customer.balance.toLocaleString('en-IN')} / ₹
                    {customer.limit.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-light-surface-container-highest overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-150 ${
                      isNearLimit ? 'bg-warning' : 'bg-light-primary'
                    }`}
                    style={{ width: `${ratio}%` }}
                  />
                </div>
                <div className="flex items-center justify-between gap-gutter-sm">
                  {isNearLimit ? (
                    <>
                      <span className="font-body text-[12px] leading-[16px] text-warning tabular-nums">
                        {ratio}% of credit limit
                      </span>
                      <span className="font-body text-[12px] leading-[16px] text-light-on-surface-variant tabular-nums">
                        ₹{remainingLimit.toLocaleString('en-IN')} left
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="font-body text-[12px] leading-[16px] text-light-on-surface-variant">
                        {customer.lastPaidLabel}
                      </span>
                      <span className="font-body text-[12px] leading-[16px] text-light-primary">
                        Within limit
                      </span>
                    </>
                  )}
                </div>
                {risk.level === 'watch' && (
                  <div className="flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-lg bg-warning-container">
                    <span className="material-symbols-outlined text-[12px] text-on-warning-container" aria-hidden="true">
                      visibility
                    </span>
                    <span className="font-body text-[11px] leading-[14px] font-semibold text-on-warning-container">
                      Watch: slow repayment history (only {risk.repaidPct}% of past credit repaid)
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenWhatsApp(customer);
                    }}
                    className="underline text-light-on-surface-variant hover:text-light-primary cursor-pointer"
                  >
                    <span className="font-body text-[11px] leading-[14px] font-semibold">WhatsApp</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </article>

      {/* Inventory & Reorders Card */}
      <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl shadow-sm hover:shadow-md transition-shadow duration-200 p-gutter-md flex flex-col gap-gutter-md">
        <header className="flex items-center justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-[16px] leading-[22px] font-semibold text-light-on-surface">
              Inventory &amp; Reorders
            </h2>
            <p className="font-body text-[12px] leading-[16px] text-light-on-surface-variant">
              Threshold alerts &amp; queued supplier POs
            </p>
          </div>
          <span
            role="status"
            className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full shrink-0 whitespace-nowrap ${
              lowStockItems.length > 0
                ? 'bg-warning-container text-on-warning-container'
                : 'bg-success-container text-on-success-container'
            }`}
          >
            <span className="material-symbols-outlined text-[12px]" aria-hidden="true">
              inventory_2
            </span>
            <span className="font-body text-[11px] leading-[14px] font-semibold tabular-nums">
              {lowStockItems.length > 0 ? `${lowStockItems.length} Low Stock` : 'Stock Nominal'}
            </span>
          </span>
        </header>

        <div className="flex flex-col gap-gutter-sm">
          {visibleInventory.map((item, idx) => {
            const isLow = item.stock < item.minThreshold;
            const isPrimaryAlert = isLow && idx === 0;
            const poApproved = Boolean(approvedPoSkus[item.sku]);

            if (isLow) {
              const queuedQty = item.queuedPoQty ?? item.minThreshold * 2;
              return (
                <div
                  key={item.sku}
                  className={`p-gutter-sm rounded-lg border border-light-outline-variant flex flex-col gap-gutter-xs ${
                    isPrimaryAlert ? 'bg-warning-container' : 'bg-light-surface-container-low'
                  }`}
                >
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span
                      className={`font-body text-[14px] leading-[20px] font-semibold ${
                        isPrimaryAlert ? 'text-on-warning-container' : 'text-light-on-surface'
                      }`}
                    >
                      {item.name}{' '}
                      <span className="font-mono text-[11px] font-normal opacity-80">
                        (₹{item.unitPrice}/{item.unitLabel})
                      </span>
                    </span>
                    <span
                      className={`font-mono text-[12px] leading-[18px] font-medium tabular-nums ${
                        isPrimaryAlert ? 'text-on-warning-container' : 'text-warning'
                      }`}
                    >
                      {item.stock} left (min {item.minThreshold})
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span
                      className={`font-body text-[12px] leading-[16px] ${
                        isPrimaryAlert ? 'text-on-warning-container' : 'text-light-on-surface-variant'
                      }`}
                    >
                      Queued: {queuedQty} {item.unitLabel} · {item.supplier}
                    </span>
                    <span
                      className={`px-gutter-sm py-0.5 rounded-full font-body text-[11px] leading-[14px] font-semibold shrink-0 whitespace-nowrap ${
                        poApproved
                          ? 'bg-success-container text-on-success-container'
                          : isPrimaryAlert
                            ? 'bg-light-surface-container-lowest text-on-warning-container'
                            : 'bg-warning-container text-on-warning-container'
                      }`}
                    >
                      {poApproved ? 'PO Dispatched' : 'PO Queued'}
                    </span>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={item.sku}
                className="p-gutter-sm rounded-lg bg-light-surface-container-low border border-light-outline-variant flex items-center justify-between gap-gutter-sm"
              >
                <div>
                  <span className="font-body text-[14px] leading-[20px] font-semibold text-light-on-surface">
                    {item.name}
                  </span>
                  <p className="font-body text-[12px] leading-[16px] text-light-on-surface-variant">
                    ₹{item.unitPrice}/{item.unitLabel} · Min threshold: {item.minThreshold} {item.unitLabel}
                  </p>
                </div>
                <span className="font-mono text-[12px] leading-[18px] font-medium text-light-primary tabular-nums whitespace-nowrap">
                  {item.stock} in stock
                </span>
              </div>
            );
          })}
        </div>
      </article>
    </section>
  );
}
