import { useLayoutEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight, Check, CircleCheck, Clock, X } from 'lucide-react';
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
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog) return;

    dialog.showModal();
    titleRef.current?.focus();
    return () => dialog.close();
  }, [isOpen]);

  if (!isOpen) return null;

  const hasNextQuestion = Boolean(nextProblemTitle && onNextQuestion);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="lab-completion-title"
      aria-describedby="lab-completion-problem lab-completion-summary"
      onCancel={(event) => {
        event.preventDefault();
        onKeepWorking();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onKeepWorking();
      }}
      className="lab-completion-dialog m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-3xl border border-lab-line/12 bg-lab-menu p-0 text-lab-ink shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-[2px]"
    >
      <div className="relative">
        <button
          type="button"
          aria-label="Close completion dialog"
          onClick={onKeepWorking}
          className="absolute top-3 right-3 z-10 grid size-9 cursor-pointer place-items-center rounded-full text-lab-secondary transition-colors hover:bg-lab-line/8 hover:text-lab-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lab-positive"
        >
          <X aria-hidden="true" className="size-4" />
        </button>

        <div className="bg-[radial-gradient(ellipse_at_top,color-mix(in_srgb,var(--lab-positive)_15%,transparent),transparent_72%)] px-5 pt-7 pb-5 text-center sm:px-8 sm:pt-8">
          <div
            aria-hidden="true"
            className="lab-completion-mark mx-auto mb-5 grid size-20 place-items-center rounded-full border border-lab-positive/15 bg-lab-positive/5"
          >
            <div className="grid size-14 place-items-center rounded-full border border-lab-positive/25 bg-lab-positive/12 text-lab-positive">
              <Check className="size-8 stroke-[2.25]" />
            </div>
          </div>

          <h2
            ref={titleRef}
            id="lab-completion-title"
            tabIndex={-1}
            className="text-2xl leading-tight font-semibold tracking-tight sm:text-3xl"
          >
            Lab complete!
          </h2>
          <p
            id="lab-completion-problem"
            className="mt-2 text-sm leading-relaxed break-words text-lab-secondary"
          >
            {problemTitle}
          </p>
        </div>

        <div className="px-5 pb-5 sm:px-8 sm:pb-7">
          <dl
            id="lab-completion-summary"
            className="glass-inset overflow-hidden rounded-2xl text-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3.5 py-3">
              <dt className="flex items-center gap-2 text-lab-secondary">
                <CircleCheck aria-hidden="true" className="size-4 text-lab-positive" />
                Test results
              </dt>
              <dd className="font-medium text-lab-positive tabular-nums">
                {formatPassedTestsSummary(passedCount, totalCount)}
              </dd>
            </div>

            {executionTimeMs !== undefined && (
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-lab-line/8 px-3.5 py-3">
                <dt className="flex items-center gap-2 text-lab-secondary">
                  <Clock aria-hidden="true" className="size-4" />
                  Execution time
                </dt>
                <dd className="font-mono text-xs text-lab-ink tabular-nums">
                  {executionTimeMs} ms
                </dd>
              </div>
            )}
          </dl>

          <div className="mt-5 grid gap-2">
            {hasNextQuestion && (
              <button
                type="button"
                onClick={onNextQuestion}
                className="flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-xl bg-emerald-400 px-4 py-2.5 text-left text-emerald-950 transition-colors hover:bg-emerald-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lab-positive"
              >
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">Next question</span>
                  <span className="block text-xs break-words">{nextProblemTitle}</span>
                </span>
                <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
              </button>
            )}

            <button
              type="button"
              onClick={onBackToLabs}
              className={`flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lab-positive ${
                hasNextQuestion
                  ? 'text-lab-secondary hover:bg-lab-line/8 hover:text-lab-ink'
                  : 'bg-emerald-400 text-emerald-950 hover:bg-emerald-300'
              }`}
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
              Back to Labs
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
