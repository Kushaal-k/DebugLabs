import { useEffect, useRef } from 'react';
import { ArrowLeft, CheckCircle2, Clock } from 'lucide-react';
import { formatPassedTestsSummary } from '../../services/labCompletion';

interface Props {
  isOpen: boolean;
  problemTitle: string;
  passedCount: number;
  totalCount: number;
  executionTimeMs?: number;
  onBackToLabs: () => void;
  onKeepWorking: () => void;
}

export function LabCompletionDialog({
  isOpen,
  problemTitle,
  passedCount,
  totalCount,
  executionTimeMs,
  onBackToLabs,
  onKeepWorking,
}: Props) {
  const keepWorkingRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    keepWorkingRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onKeepWorking();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onKeepWorking]);

  if (!isOpen) {
    return null;
  }

  const summaryText = formatPassedTestsSummary(passedCount, totalCount);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onKeepWorking();
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="lab-completion-title"
        aria-describedby="lab-completion-summary"
        className="glass-panel w-full max-w-md rounded-3xl p-6 text-lab-ink sm:p-7"
      >
        <div className="flex items-start gap-3.5">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl border border-emerald-500/25 bg-emerald-500/12 text-lab-positive">
            <CheckCircle2 aria-hidden="true" className="size-5 stroke-[1.75]" />
          </div>

          <div className="min-w-0 flex-1">
            <p
              id="lab-completion-title"
              className="text-xs font-medium tracking-wide text-lab-positive"
            >
              Lab completed
            </p>
            <h2 className="mt-1 truncate text-lg font-semibold tracking-tight text-lab-ink">
              {problemTitle}
            </h2>
          </div>
        </div>

        <div
          id="lab-completion-summary"
          className="glass-inset mt-5 flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm"
        >
          <span className="font-medium text-lab-ink tabular-nums">
            {summaryText}
          </span>

          {executionTimeMs !== undefined && (
            <span className="flex shrink-0 items-center gap-1.5 font-mono text-xs text-lab-muted tabular-nums">
              <Clock aria-hidden="true" className="size-3.5 stroke-[1.5]" />
              {executionTimeMs} ms
            </span>
          )}
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            ref={keepWorkingRef}
            type="button"
            onClick={onKeepWorking}
            className="glass-inset flex h-10 cursor-pointer items-center justify-center rounded-full px-4 text-xs font-medium text-lab-ink transition-colors hover:bg-lab-line/[0.08] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lab-positive"
          >
            Keep working
          </button>

          <button
            type="button"
            onClick={onBackToLabs}
            className="flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-emerald-300/30 bg-emerald-400 px-4 text-xs font-medium text-emerald-950 shadow-[0_8px_24px_rgba(16,185,129,0.28)] transition-colors hover:bg-emerald-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lab-positive"
          >
            <ArrowLeft aria-hidden="true" className="size-3.5 stroke-[1.75]" />
            Back to Labs
          </button>
        </div>
      </section>
    </div>
  );
}
