import { useEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Clock, X } from 'lucide-react';
import { formatPassedTestsSummary } from '../../services/labCompletion';

interface Props {
  isOpen: boolean;
  problemTitle: string;
  passedCount: number;
  totalCount: number;
  executionTimeMs?: number;
  nextProblemTitle?: string | null;
  onNextQuestion?: () => void;
  onBackToLabs: () => void;
  onKeepWorking: () => void;
}

export function LabCompletionDialog({
  isOpen,
  problemTitle,
  passedCount,
  totalCount,
  executionTimeMs,
  nextProblemTitle,
  onNextQuestion,
  onBackToLabs,
  onKeepWorking,
}: Props) {
  const primaryButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    primaryButtonRef.current?.focus();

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
  const hasNextQuestion = Boolean(nextProblemTitle && onNextQuestion);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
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
        className="relative w-full max-w-[400px] overflow-hidden rounded-3xl border border-lab-line/[0.12] bg-lab-menu/95 p-7 text-lab-ink shadow-[0_24px_64px_rgba(0,0,0,0.65)] backdrop-blur-2xl"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-[radial-gradient(ellipse_85%_75%_at_50%_0%,rgba(16,185,129,0.18),transparent_72%)]"
        />

        <button
          type="button"
          onClick={onKeepWorking}
          aria-label="Keep working"
          title="Keep working"
          className="absolute right-4 top-4 z-10 flex size-8 cursor-pointer items-center justify-center rounded-full text-lab-muted/70 transition-colors hover:bg-lab-line/[0.08] hover:text-lab-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lab-positive"
        >
          <X aria-hidden="true" className="size-4 stroke-[1.75]" />
        </button>

        <div className="relative flex flex-col items-center text-center">
          <div className="flex size-16 items-center justify-center rounded-full border border-emerald-400/20 bg-emerald-500/10">
            <div className="flex size-11 items-center justify-center rounded-full border border-emerald-400/25 bg-emerald-500/15 text-lab-positive">
              <Check aria-hidden="true" className="size-5 stroke-[2.25]" />
            </div>
          </div>

          <h2
            id="lab-completion-title"
            className="mt-5 text-[24px] font-semibold tracking-tight text-lab-ink"
          >
            Lab complete!
          </h2>

          <p className="mt-1.5 text-sm text-lab-muted">{problemTitle}</p>
        </div>

        <div
          id="lab-completion-summary"
          className="relative mt-6 divide-y divide-lab-line/[0.08] overflow-hidden rounded-2xl border border-lab-line/[0.09] bg-lab-line/[0.03]"
        >
          <div className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
            <span className="flex items-center gap-2 text-lab-secondary">
              <CheckCircle2 aria-hidden="true" className="size-4 shrink-0 stroke-[1.5] text-lab-muted" />
              <span>Test results</span>
            </span>
            <span className="font-medium text-lab-positive tabular-nums">
              {summaryText}
            </span>
          </div>

          {executionTimeMs !== undefined && (
            <div className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
              <span className="flex items-center gap-2 text-lab-secondary">
                <Clock aria-hidden="true" className="size-4 shrink-0 stroke-[1.5] text-lab-muted" />
                <span>Execution time</span>
              </span>
              <span className="font-mono font-medium text-lab-ink tabular-nums">
                {executionTimeMs} ms
              </span>
            </div>
          )}
        </div>

        <div className="relative mt-6 space-y-3">
          {hasNextQuestion ? (
            <>
              <button
                ref={primaryButtonRef}
                type="button"
                onClick={onNextQuestion}
                className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-emerald-300/35 bg-emerald-400 px-4 py-3 text-left text-emerald-950 shadow-[0_8px_24px_rgba(16,185,129,0.28)] transition-colors hover:bg-emerald-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lab-positive"
              >
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold leading-tight text-emerald-950">
                    Next question
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-emerald-950/75">
                    {nextProblemTitle}
                  </span>
                </span>
                <ArrowRight aria-hidden="true" className="size-4 shrink-0 stroke-[2]" />
              </button>

              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={onBackToLabs}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-lab-secondary transition-colors hover:text-lab-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lab-positive"
                >
                  <ArrowLeft aria-hidden="true" className="size-3.5 stroke-[1.75]" />
                  Back to Labs
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                ref={primaryButtonRef}
                type="button"
                onClick={onBackToLabs}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-emerald-300/35 bg-emerald-400 px-4 py-3 text-[13px] font-semibold text-emerald-950 shadow-[0_8px_24px_rgba(16,185,129,0.28)] transition-colors hover:bg-emerald-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lab-positive"
              >
                <ArrowLeft aria-hidden="true" className="size-4 stroke-[2]" />
                Back to Labs
              </button>

              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={onKeepWorking}
                  className="inline-flex cursor-pointer items-center rounded-full px-3 py-1.5 text-xs font-medium text-lab-secondary transition-colors hover:text-lab-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lab-positive"
                >
                  Keep working
                </button>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
