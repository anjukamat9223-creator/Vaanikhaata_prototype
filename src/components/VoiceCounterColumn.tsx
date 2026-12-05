import { useState, type FormEvent } from 'react';
import type { LanguageMode, PendingVoiceCommand } from '../types';

interface VoiceCounterColumnProps {
  languageMode: LanguageMode;
  onChangeLanguage: (mode: LanguageMode) => void;
  isListening: boolean;
  isProcessing: boolean;
  noiseDb: number;
  meterLevel: number; // 0..10
  micError: string | null;
  parseError: string | null;
  onToggleListening: () => void;
  onSelectPreset: (presetKey: 'udhaar' | 'stock' | 'summary') => void;
  onSubmitTextCommand: (text: string) => Promise<void>;
  pendingCommand: PendingVoiceCommand;
  onConfirmCommand: () => void;
  onPlayReadback: () => void;
  isPlayingAudio: boolean;
}

export function VoiceCounterColumn({
  languageMode,
  onChangeLanguage,
  isListening,
  isProcessing,
  noiseDb,
  meterLevel,
  micError,
  parseError,
  onToggleListening,
  onSelectPreset,
  onSubmitTextCommand,
  pendingCommand,
  onConfirmCommand,
  onPlayReadback,
  isPlayingAudio,
}: VoiceCounterColumnProps) {
  const [customInput, setCustomInput] = useState('');
  const [isEditingTranscript, setIsEditingTranscript] = useState(false);
  const [editedTranscript, setEditedTranscript] = useState('');

  const handleCustomSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = customInput.trim();
    if (!trimmed || isProcessing) return;
    await onSubmitTextCommand(trimmed);
    setCustomInput('');
  };

  const handleStartEdit = () => {
    const raw = pendingCommand.transcript.replace(/^[“"]|[”"]$/g, '');
    setEditedTranscript(raw);
    setIsEditingTranscript(true);
  };

  const handleSubmitEdit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = editedTranscript.trim();
    if (!trimmed || isProcessing) return;
    setIsEditingTranscript(false);
    await onSubmitTextCommand(trimmed);
  };

  const segments = Array.from({ length: 10 }, (_, idx) => {
    if (idx < meterLevel) {
      if (idx >= 8) return 'bg-light-error';
      if (idx >= 6) return 'bg-warning';
      return 'bg-light-primary';
    }
    return 'bg-light-surface-container-highest';
  });

  return (
    <section className="lg:col-span-4 flex flex-col gap-gutter-md" aria-label="Voice Capture and Read-back">
      {/* Push-to-Talk + Counter-Noise Card */}
      <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl shadow-sm hover:shadow-md transition-shadow duration-200 p-gutter-md flex flex-col gap-gutter-md">
        <header className="flex items-center justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-[16px] leading-[22px] font-semibold text-light-on-surface">
              Voice Counter
            </h2>
            <p className="font-body text-[12px] leading-[16px] text-light-on-surface-variant">
              Push-to-talk with ambient noise filter
            </p>
          </div>

          <div
            className="inline-flex rounded-full bg-light-surface-container-low border border-light-outline-variant p-gutter-xs shrink-0"
            role="group"
            aria-label="Voice language mode"
          >
            <button
              type="button"
              onClick={() => onChangeLanguage('hinglish')}
              className={`px-gutter-sm py-gutter-xs rounded-full transition-colors duration-100 cursor-pointer whitespace-nowrap ${
                languageMode === 'hinglish'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              <span className="font-body text-[11px] leading-[14px] tracking-[0.3px] font-semibold">
                Hinglish
              </span>
            </button>
            <button
              type="button"
              onClick={() => onChangeLanguage('kanglish')}
              className={`px-gutter-sm py-gutter-xs rounded-full transition-colors duration-100 cursor-pointer whitespace-nowrap ${
                languageMode === 'kanglish'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              <span className="font-body text-[11px] leading-[14px] tracking-[0.3px] font-semibold">
                Kanglish
              </span>
            </button>
          </div>
        </header>

        {/* Prominent Push-to-Talk / Live Mic Control */}
        <div className="bg-light-surface-container-low border border-light-outline-variant rounded-xl p-gutter-md flex flex-col items-center gap-gutter-md text-center">
          <button
            type="button"
            aria-pressed={isListening}
            disabled={isProcessing}
            onClick={onToggleListening}
            className={`inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-md rounded-full transition-all duration-200 ease-out w-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary cursor-pointer disabled:opacity-60 hover:scale-[1.015] active:scale-[0.98] ${
              isListening
                ? 'bg-light-error text-light-on-error shadow-lg shadow-light-error/30 animate-pulse'
                : 'bg-light-primary text-light-on-primary hover:bg-light-primary-container shadow-md shadow-light-primary/25 hover:shadow-lg hover:shadow-light-primary/30'
            }`}
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              {isProcessing ? 'hourglass_top' : isListening ? 'stop_circle' : 'mic'}
            </span>
            <span className="font-headline text-[16px] leading-[22px] font-semibold whitespace-nowrap">
              {isProcessing
                ? 'Processing Voice...'
                : isListening
                  ? 'Listening... Tap to Stop'
                  : 'Hold to Talk (Space)'}
            </span>
          </button>

          {/* Counter-Noise Indicator */}
          <div className="w-full flex flex-col gap-gutter-xs">
            <div className="flex items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-xs">
                <span className="material-symbols-outlined text-[14px] text-light-primary" aria-hidden="true">
                  graphic_eq
                </span>
                <span className="font-body text-[12px] leading-[16px] tracking-[0.25px] font-semibold text-light-on-surface">
                  Counter Noise
                </span>
              </div>
              <span
                role="status"
                className="inline-flex items-center gap-gutter-xs px-gutter-sm py-0.5 rounded-full bg-success-container text-on-success-container"
              >
                <span className="font-mono text-[11px] leading-[16px] tabular-nums">
                  {noiseDb} dB · ANC +18 dB
                </span>
              </span>
            </div>

            <div className="grid grid-cols-10 gap-gutter-xs pt-gutter-xs" aria-hidden="true">
              {segments.map((colorClass, index) => (
                <div key={index} className={`h-1.5 rounded-full transition-colors duration-100 ${colorClass}`} />
              ))}
            </div>

            <div className="flex items-center justify-between">
              <span className="font-body text-[12px] leading-[16px] text-light-on-surface-variant">
                Street traffic &amp; grinder isolated
              </span>
              <span className="font-mono text-[11px] leading-[16px] text-light-on-surface-variant tabular-nums">
                {Math.round(pendingCommand.confidence * 100)}% ASR
              </span>
            </div>
          </div>
        </div>

        {(micError || parseError) && (
          <div
            role="alert"
            className="p-gutter-sm rounded-lg bg-light-error-container border border-light-error text-light-on-error-container text-[12px] leading-[16px]"
          >
            {micError || parseError}
          </div>
        )}

        {/* Sample Utterance Presets + Direct Voice Text Entry */}
        <div className="flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center gap-gutter-xs">
            <span className="font-body text-[11px] leading-[14px] tracking-[0.3px] font-semibold text-light-on-surface-variant mr-gutter-xs">
              Try:
            </span>
            <button
              type="button"
              onClick={() => onSelectPreset('udhaar')}
              className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container transition-colors duration-100 cursor-pointer whitespace-nowrap"
            >
              <span className="font-body text-[11px] leading-[14px] font-semibold">Add Udhaar</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectPreset('stock')}
              className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container transition-colors duration-100 cursor-pointer whitespace-nowrap"
            >
              <span className="font-body text-[11px] leading-[14px] font-semibold">Check Biscuit</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectPreset('summary')}
              className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container transition-colors duration-100 cursor-pointer whitespace-nowrap"
            >
              <span className="font-body text-[11px] leading-[14px] font-semibold">Daily Summary</span>
            </button>
          </div>

          <form onSubmit={handleCustomSubmit} className="flex items-center gap-gutter-xs">
            <input
              type="text"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              placeholder={
                languageMode === 'hinglish'
                  ? 'Type command (e.g. Anjali ne 500 jama kiye)'
                  : 'Type command (e.g. Anjali 500 kottru)'
              }
              aria-label="Type Hinglish or Kanglish voice command"
              className="flex-1 min-w-0 h-9 px-gutter-sm rounded-lg bg-light-surface-container-low border border-light-outline-variant text-[12px] text-light-on-surface placeholder:text-light-outline focus:outline-none focus:border-light-primary"
            />
            <button
              type="submit"
              disabled={!customInput.trim() || isProcessing}
              className="h-9 px-gutter-sm rounded-lg bg-light-surface-container-lowest border border-light-outline-variant text-light-primary hover:bg-light-surface-container-low disabled:opacity-50 font-body text-[12px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              Parse
            </button>
          </form>
        </div>
      </article>

      {/* Live Transcript + Read-Back Card */}
      <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl shadow-sm hover:shadow-md transition-shadow duration-200 p-gutter-md flex flex-col gap-gutter-md">
        <header className="flex items-center justify-between gap-gutter-sm">
          <div className="min-w-0">
            <h2 className="font-headline text-[16px] leading-[22px] font-semibold text-light-on-surface">
              Live Transcript &amp; Read-Back
            </h2>
            <p className="font-mono text-[11px] leading-[16px] text-light-on-surface-variant tabular-nums truncate">
              {pendingCommand.locale} · {pendingCommand.timestamp} · Confidence{' '}
              {pendingCommand.confidence.toFixed(2)}
            </p>
          </div>
          <button
            type="button"
            onClick={onPlayReadback}
            disabled={isPlayingAudio}
            aria-label="Play spoken read-back"
            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-surface-variant text-light-on-surface-variant hover:text-light-on-surface transition-colors duration-100 cursor-pointer whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-[12px]" aria-hidden="true">
              volume_up
            </span>
            <span className="font-body text-[11px] leading-[14px] font-semibold">
              {isPlayingAudio ? 'Speaking...' : 'Read-back'}
            </span>
          </button>
        </header>

        {/* Captured Utterance */}
        <div className="p-gutter-sm rounded-lg bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-gutter-xs">
          <span className="font-body text-[11px] leading-[14px] tracking-[0.3px] font-semibold text-light-on-surface-variant">
            Heard at counter
          </span>
          {isEditingTranscript ? (
            <form onSubmit={handleSubmitEdit} className="flex flex-col gap-gutter-xs">
              <textarea
                rows={2}
                value={editedTranscript}
                onChange={(e) => setEditedTranscript(e.target.value)}
                className="w-full p-gutter-xs rounded-lg bg-light-surface-container-lowest border border-light-outline text-[13px] text-light-on-surface focus:outline-none focus:border-light-primary"
              />
              <div className="flex items-center justify-end gap-gutter-xs">
                <button
                  type="button"
                  onClick={() => setIsEditingTranscript(false)}
                  className="px-gutter-sm py-1 rounded-xl text-[11px] font-semibold text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-gutter-sm py-1 rounded-xl bg-light-primary text-light-on-primary text-[11px] font-semibold cursor-pointer"
                >
                  Re-Parse
                </button>
              </div>
            </form>
          ) : (
            <p className="font-body text-[14px] leading-[20px] text-light-on-surface text-pretty">
              {pendingCommand.transcript}
            </p>
          )}
        </div>

        {/* Parsed Read-Back Confirmation */}
        <div className="p-gutter-sm rounded-lg bg-light-surface-variant border border-light-outline-variant flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between gap-gutter-sm">
            <span className="font-body text-[11px] leading-[14px] tracking-[0.3px] font-semibold text-light-on-surface-variant">
              Spoken Read-Back
            </span>
            <span className="font-body text-[14px] leading-[20px] font-semibold text-light-primary tabular-nums">
              {pendingCommand.summaryBadge}
            </span>
          </div>
          <p className="font-body text-[14px] leading-[20px] text-light-on-surface text-pretty">
            {pendingCommand.readbackText}
          </p>
        </div>

        <footer className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
          <button
            type="button"
            onClick={handleStartEdit}
            className="inline-flex items-center justify-center gap-gutter-sm h-10 px-gutter-md py-gutter-sm rounded-xl bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-100 ease-out cursor-pointer whitespace-nowrap"
          >
            <span className="font-body text-[12px] leading-[16px] tracking-[0.25px] font-semibold">
              Edit / Retry
            </span>
          </button>
          <button
            type="button"
            disabled={pendingCommand.committed || isProcessing}
            onClick={onConfirmCommand}
            className="inline-flex items-center justify-center gap-gutter-xs h-10 px-gutter-md py-gutter-xs rounded-xl bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-100 disabled:opacity-70 cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
              {pendingCommand.committed ? 'check_circle' : 'check'}
            </span>
            <span className="font-body text-[12px] leading-[16px] tracking-[0.25px] font-semibold">
              {pendingCommand.committed ? 'Committed' : 'Confirm Entry'}
            </span>
          </button>
        </footer>
      </article>
    </section>
  );
}
