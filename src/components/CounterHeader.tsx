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
    <header className="bg-gradient-to-r from-light-primary to-light-primary-container text-light-on-primary px-gutter-lg py-gutter-md shadow-md sticky top-0 z-10">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <div className="w-10 h-10 rounded-xl bg-white text-light-primary flex items-center justify-center shrink-0 shadow-sm">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              storefront
            </span>
          </div>
          <div>
            <h1 className="font-headline text-[20px] leading-[28px] tracking-[-0.15px] font-bold text-white">
              Shree Ganesh Kirana
            </h1>
            <p className="font-body text-[12px] leading-[16px] text-white/75">
              Counter 01 · Voice-First Khata &amp; Stock Console
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={onToggleNoise}
            aria-pressed={isNoiseOn}
            className={`inline-flex items-center justify-center gap-gutter-sm h-10 px-gutter-md py-gutter-sm rounded-full border transition-colors duration-150 ease-out cursor-pointer whitespace-nowrap shrink-0 ${
              isNoiseOn
                ? 'bg-light-error text-light-on-error border-light-error animate-pulse'
                : 'bg-white/15 text-white border-white/30 hover:bg-white/25'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              {isNoiseOn ? 'volume_up' : 'volume_off'}
            </span>
            <span className="font-body text-[12px] leading-[16px] tracking-[0.25px] font-semibold">
              {isNoiseOn ? 'Street Noise: ON' : 'Simulate Street Noise'}
            </span>
          </button>

          <div className="flex items-center gap-gutter-sm px-gutter-md py-gutter-xs rounded-full bg-white shadow-sm">
            <span className="font-body text-[11px] leading-[14px] tracking-[0.3px] font-semibold text-light-on-surface-variant whitespace-nowrap">
              Today&apos;s Sales
            </span>
            <span className="font-mono text-[14px] leading-[20px] font-bold text-light-primary tabular-nums whitespace-nowrap">
              ₹{todaySales.toLocaleString('en-IN')}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenTrace}
            className="inline-flex items-center justify-center gap-gutter-sm h-10 px-gutter-md py-gutter-sm rounded-xl bg-white/15 text-white border border-white/30 hover:bg-white/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white transition-colors duration-150 ease-out cursor-pointer whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              terminal
            </span>
            <span className="font-mono text-[12px] leading-[16px] tracking-[0.25px] font-semibold">
              Tool-Execution Trace
            </span>
            <span className="inline-flex items-center justify-center px-gutter-sm py-0.5 rounded-full bg-white text-light-primary">
              <span className="font-mono text-[11px] leading-[14px] font-bold tabular-nums">
                {traceCount}
              </span>
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
