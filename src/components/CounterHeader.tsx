interface CounterHeaderProps {
  todaySales: number;
  traceCount: number;
  onOpenTrace: () => void;
  isNoiseOn: boolean;
  onToggleNoise: () => void;
}

export function CounterHeader({
  todaySales,
  traceCount,
  onOpenTrace,
  isNoiseOn,
  onToggleNoise,
}: CounterHeaderProps) {
  return (
    <header className="bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-lg py-gutter-md">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <div className="w-10 h-10 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              storefront
            </span>
          </div>
          <div>
            <h1 className="font-headline text-[20px] leading-[28px] tracking-[-0.15px] font-semibold text-light-on-surface">
              Shree Ganesh Kirana
            </h1>
            <p className="font-body text-[12px] leading-[16px] text-light-on-surface-variant">
              Counter 01 · Voice-First Khata &amp; Stock Console
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={onToggleNoise}
            aria-pressed={isNoiseOn}
            className={`inline-flex items-center justify-center gap-gutter-sm h-10 px-gutter-md py-gutter-sm rounded-full border transition-colors duration-100 ease-out cursor-pointer whitespace-nowrap shrink-0 ${
              isNoiseOn
                ? 'bg-light-error text-light-on-error border-light-error animate-pulse'
                : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-low'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              {isNoiseOn ? 'volume_up' : 'volume_off'}
            </span>
            <span className="font-body text-[12px] leading-[16px] tracking-[0.25px] font-semibold">
              {isNoiseOn ? 'Street Noise: ON' : 'Simulate Street Noise'}
            </span>
          </button>

          <div className="flex items-center gap-gutter-sm px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-low border border-light-outline-variant">
            <span className="font-body text-[11px] leading-[14px] tracking-[0.3px] font-semibold text-light-on-surface-variant whitespace-nowrap">
              Today&apos;s Sales
            </span>
            <span className="font-body text-[14px] leading-[20px] font-semibold text-light-on-surface tabular-nums whitespace-nowrap">
              ₹{todaySales.toLocaleString('en-IN')}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenTrace}
            className="inline-flex items-center justify-center gap-gutter-sm h-10 px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-100 ease-out cursor-pointer whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-[16px] text-light-primary" aria-hidden="true">
              terminal
            </span>
            <span className="font-body text-[12px] leading-[16px] tracking-[0.25px] font-semibold">
              Tool-Execution Trace
            </span>
            <span className="inline-flex items-center justify-center px-gutter-sm py-0.5 rounded-full bg-light-primary text-light-on-primary">
              <span className="font-body text-[11px] leading-[14px] font-semibold tabular-nums">
                {traceCount}
              </span>
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
