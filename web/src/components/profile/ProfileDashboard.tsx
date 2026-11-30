import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Bug,
  Calendar,
  CheckCircle2,
  Code2,
  Loader2,
  LogOut,
  Mail,
  Sparkles,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { LabShell } from '../common/LabShell';
import { ThemeToggle } from '../common/theme';
import { UserAvatar } from '../common/UserAvatar';
import { DEFAULT_DSA_PROBLEMS } from '../../data/dsaScenarios';
import { useAuth } from '../../context/useAuth';
import type { DsaDifficulty, DsaProblem, DsaProblemSummary } from '../../types/dsa';

interface Props {
  problems?: (DsaProblem | DsaProblemSummary)[];
  isLoading?: boolean;
}

interface SolvedProblemItem {
  id: string;
  title: string;
  difficulty: DsaDifficulty;
  category: string;
  description: string;
  language?: string;
  solvedAt?: string;
}

const difficultyTextStyles: Record<DsaDifficulty, string> = {
  Easy: 'text-lab-positive',
  Medium: 'text-lab-warning',
  Hard: 'text-lab-danger',
};

const difficultyPillStyles: Record<DsaDifficulty, string> = {
  Easy: 'border-emerald-500/20 bg-emerald-500/10 text-lab-success',
  Medium: 'border-amber-500/20 bg-amber-500/10 text-lab-warning',
  Hard: 'border-rose-500/20 bg-rose-500/10 text-lab-danger',
};

const difficultyBarStyles: Record<DsaDifficulty, string> = {
  Easy: 'bg-lab-positive',
  Medium: 'bg-lab-warning',
  Hard: 'bg-lab-danger',
};

const DIFFICULTIES: DsaDifficulty[] = ['Easy', 'Medium', 'Hard'];

function formatMonthYear(dateValue?: string | null): string | null {
  if (!dateValue) return null;
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString(undefined, {
    month: 'short',
    year: 'numeric',
  });
}

function formatSolvedDate(dateValue?: string): string | null {
  if (!dateValue) return null;
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function SolvedProgressRing({
  solved,
  total,
  percent,
}: {
  solved: number;
  total: number;
  percent: number;
}) {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (percent / 100) * circumference;

  return (
    <div className="glass-inset flex shrink-0 items-center gap-4 rounded-2xl px-4 py-3.5 sm:px-5">
      <div className="relative flex size-16 items-center justify-center">
        <svg
          aria-hidden="true"
          viewBox="0 0 64 64"
          className="size-16 -rotate-90"
        >
          <circle
            cx="32"
            cy="32"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="5"
            className="text-lab-line/[0.08]"
          />
          <circle
            cx="32"
            cy="32"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="text-lab-positive transition-[stroke-dashoffset] duration-500"
          />
        </svg>
        <span className="absolute font-mono text-xs font-semibold text-lab-ink">
          {percent}%
        </span>
      </div>

      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-lab-muted">
          Questions Solved
        </p>
        <p className="mt-0.5 font-mono text-2xl font-semibold leading-tight tracking-tight text-lab-ink">
          {solved}
          <span className="text-sm font-normal text-lab-muted">/{total}</span>
        </p>
      </div>
    </div>
  );
}

export function ProfileDashboard({
  problems = DEFAULT_DSA_PROBLEMS,
  isLoading = false,
}: Props) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [difficultyFilter, setDifficultyFilter] = useState<'All' | DsaDifficulty>('All');
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  const problemList = problems.length > 0 ? problems : DEFAULT_DSA_PROBLEMS;

  const solvedItems = useMemo<SolvedProblemItem[]>(() => {
    const solvedById = new Map(
      (user?.solvedProblems ?? []).map((entry) => [entry.problemId, entry])
    );

    const matched: SolvedProblemItem[] = [];
    for (const problem of problemList) {
      const record = solvedById.get(problem.id);
      if (record || ('solved' in problem && problem.solved)) {
        matched.push({
          id: problem.id,
          title: problem.title,
          difficulty: problem.difficulty,
          category: problem.category,
          description: (problem.description || '')
            .replace(/[`*]/g, '')
            .replace(/\s+/g, ' ')
            .trim(),
          language: record?.language,
          solvedAt: record?.solvedAt,
        });
      }
    }

    return matched.sort((a, b) => {
      const timeA = a.solvedAt ? new Date(a.solvedAt).getTime() : 0;
      const timeB = b.solvedAt ? new Date(b.solvedAt).getTime() : 0;
      return timeB - timeA;
    });
  }, [problemList, user?.solvedProblems]);

  const filteredSolved = useMemo(() => {
    if (difficultyFilter === 'All') return solvedItems;
    return solvedItems.filter((item) => item.difficulty === difficultyFilter);
  }, [solvedItems, difficultyFilter]);

  const difficultyStats = useMemo(() => {
    const solvedIds = new Set(solvedItems.map((item) => item.id));
    return DIFFICULTIES.map((level) => {
      const total = problemList.filter((p) => p.difficulty === level).length;
      const solved = problemList.filter(
        (p) => p.difficulty === level && solvedIds.has(p.id)
      ).length;
      return { level, solved, total };
    });
  }, [problemList, solvedItems]);

  const totalCount = problemList.length;
  const solvedCount = solvedItems.length;
  const completionPct =
    totalCount > 0 ? Math.round((solvedCount / totalCount) * 100) : 0;
  const joinedLabel = formatMonthYear(user?.createdAt);

  async function handleLogout() {
    setIsLoggingOut(true);
    setLogoutError(null);
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch (error) {
      setLogoutError(
        error instanceof Error
          ? error.message
          : 'Could not sign out. Please try again.'
      );
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <LabShell>
      <div className="relative z-10 h-full overflow-y-auto">
        <header className="sticky top-0 z-20 px-4 pt-3 sm:px-6">
          <div className="glass mx-auto flex h-12 max-w-3xl items-center justify-between rounded-full px-5">
            <div className="flex items-center gap-2.5">
              <Link
                to="/"
                className="flex items-center gap-2 rounded-full py-1 text-[13px] font-medium tracking-tight text-lab-ink transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lab-positive"
              >
                <Bug
                  aria-hidden="true"
                  className="h-4 w-4 stroke-[1.75] text-lab-accent"
                />
                <span>DebugLabs</span>
              </Link>

              <div className="h-4 w-px bg-lab-line/10" />

              <Link
                to="/"
                className="flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs text-lab-secondary transition-colors hover:bg-lab-line/[0.08] hover:text-lab-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lab-positive"
              >
                <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5 stroke-[1.75]" />
                <span>Labs</span>
              </Link>
            </div>

            <div className="flex items-center gap-2">
              <ThemeToggle />
              <button
                type="button"
                onClick={() => void handleLogout()}
                disabled={isLoggingOut}
                className="flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-xs text-lab-muted transition-colors hover:bg-lab-line/10 hover:text-lab-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lab-positive disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isLoggingOut ? (
                  <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                ) : (
                  <LogOut aria-hidden="true" className="size-4" />
                )}
                Logout
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-3xl px-4 pb-16 pt-10 sm:px-6">
          {logoutError && (
            <p
              role="alert"
              className="mb-4 rounded-xl border border-rose-400/20 bg-rose-400/10 px-3 py-2 text-sm text-lab-danger"
            >
              {logoutError}
            </p>
          )}

          {/* Profile Hero Card */}
          <section
            aria-labelledby="profile-heading"
            className="glass relative overflow-hidden rounded-3xl p-6 sm:p-7"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-20 -right-16 size-56 rounded-full bg-emerald-400/[0.08] blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -left-16 size-56 rounded-full bg-indigo-500/[0.08] blur-3xl"
            />

            <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-4 sm:gap-5">
                <div className="rounded-full border border-lab-line/15 bg-lab-line/[0.03] p-1 shadow-sm">
                  <UserAvatar
                    name={user?.displayName}
                    avatarUrl={user?.avatarUrl}
                    size="lg"
                  />
                </div>

                <div className="min-w-0">
                  <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-lab-muted">
                    Profile
                  </p>
                  <h1
                    id="profile-heading"
                    className="mt-1 truncate text-2xl font-semibold tracking-tight text-lab-ink sm:text-[28px]"
                  >
                    {user?.displayName || 'DebugLabs User'}
                  </h1>

                  <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-lab-secondary">
                    {user?.email && (
                      <span className="glass-inset inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1">
                        <Mail aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-lab-muted" />
                        <span className="truncate">{user.email}</span>
                        {user.emailVerified && (
                          <span
                            title="Verified email"
                            className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 px-1.5 py-0.5 text-[10px] font-medium text-lab-positive"
                          >
                            <BadgeCheck aria-hidden="true" className="h-3 w-3" />
                            Verified
                          </span>
                        )}
                      </span>
                    )}

                    {joinedLabel && (
                      <span className="glass-inset inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-lab-muted">
                        <Calendar aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                        Joined {joinedLabel}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <SolvedProgressRing
                solved={solvedCount}
                total={totalCount}
                percent={completionPct}
              />
            </div>

            {/* Difficulty Breakdown */}
            <div className="relative mt-6 border-t border-lab-line/[0.08] pt-5">
              <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                {difficultyStats.map(({ level, solved, total }) => {
                  const pct = total > 0 ? Math.round((solved / total) * 100) : 0;
                  return (
                    <div
                      key={level}
                      className="glass-inset rounded-2xl px-3.5 py-3 transition-colors hover:border-lab-line/15"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-xs font-medium">
                          <span
                            aria-hidden="true"
                            className={`size-1.5 rounded-full ${difficultyBarStyles[level]}`}
                          />
                          <span className={difficultyTextStyles[level]}>
                            {level}
                          </span>
                        </span>
                        <span className="font-mono text-xs font-medium text-lab-ink">
                          {solved}
                          <span className="font-normal text-lab-muted">
                            /{total}
                          </span>
                        </span>
                      </div>
                      <div
                        aria-hidden="true"
                        className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-lab-line/[0.08]"
                      >
                        <div
                          className={`h-full rounded-full transition-[width] duration-500 ${difficultyBarStyles[level]}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Solved Questions List */}
          <section aria-labelledby="solved-heading" className="mt-10">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2.5">
                  <h2
                    id="solved-heading"
                    className="text-lg font-semibold tracking-tight text-lab-ink"
                  >
                    Solved Questions
                  </h2>
                  {!isLoading && (
                    <span className="rounded-full border border-lab-line/[0.08] bg-lab-line/[0.05] px-2 py-0.5 font-mono text-[11px] text-lab-secondary">
                      {solvedCount}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-lab-muted">
                  {isLoading
                    ? 'Loading solved questions'
                    : solvedCount === 0
                      ? 'Questions you pass with Accepted submissions will appear here.'
                      : `Showing ${filteredSolved.length} of ${solvedCount} solved ${
                          solvedCount === 1 ? 'question' : 'questions'
                        }`}
                </p>
              </div>

              {solvedCount > 0 && (
                <div
                  role="group"
                  aria-label="Filter solved questions by difficulty"
                  className="glass-inset flex items-center gap-1 rounded-full p-1"
                >
                  {(['All', ...DIFFICULTIES] as const).map((option) => {
                    const isActive = difficultyFilter === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setDifficultyFilter(option)}
                        className={`cursor-pointer rounded-full px-3 py-1 text-xs transition-colors ${
                          isActive
                            ? 'bg-lab-line/[0.12] font-medium text-lab-ink'
                            : 'text-lab-muted hover:text-lab-ink'
                        }`}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {isLoading ? (
              <div className="glass flex flex-col items-center justify-center space-y-3 rounded-2xl px-6 py-16 text-center">
                <Loader2 className="h-6 w-6 animate-spin text-lab-accent" />
                <p className="text-sm font-medium text-lab-ink">Loading profile</p>
                <p className="text-xs text-lab-muted">Fetching solved questions</p>
              </div>
            ) : filteredSolved.length > 0 ? (
              <ul className="space-y-2.5">
                {filteredSolved.map((item) => {
                  const solvedDate = formatSolvedDate(item.solvedAt);

                  return (
                    <li key={item.id}>
                      <Link
                        to={`/?problem=${encodeURIComponent(item.id)}`}
                        aria-label={`Open ${item.title} workspace`}
                        className="glass glass-interactive group flex w-full items-center gap-4 rounded-2xl px-4 py-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lab-positive sm:px-5"
                      >
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-lab-positive">
                          <CheckCircle2
                            aria-hidden="true"
                            className="h-4 w-4 stroke-[1.75]"
                          />
                        </span>

                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-lab-ink">
                            {item.title}
                          </span>
                          {item.description && (
                            <span className="mt-0.5 block truncate text-xs leading-5 text-lab-secondary">
                              {item.description}
                            </span>
                          )}
                          <span className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-lab-muted">
                            <span>{item.category}</span>
                            {item.language && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 rounded-md border border-lab-line/[0.08] bg-lab-line/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-lab-secondary">
                                  <Code2 aria-hidden="true" className="h-3 w-3" />
                                  {item.language}
                                </span>
                              </>
                            )}
                            {solvedDate && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>Solved {solvedDate}</span>
                              </>
                            )}
                          </span>
                        </span>

                        <span
                          className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                            difficultyPillStyles[item.difficulty]
                          }`}
                        >
                          {item.difficulty}
                        </span>

                        <ArrowRight
                          aria-hidden="true"
                          className="h-4 w-4 shrink-0 text-lab-faint transition-transform group-hover:translate-x-0.5 group-hover:text-lab-accent"
                        />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="glass flex flex-col items-center rounded-3xl px-6 py-14 text-center">
                <div className="flex size-11 items-center justify-center rounded-2xl border border-emerald-500/20 bg-emerald-500/10 text-lab-positive">
                  <Sparkles aria-hidden="true" className="h-5 w-5 stroke-[1.75]" />
                </div>
                <p className="mt-4 text-sm font-medium text-lab-ink">
                  {solvedCount === 0
                    ? 'No solved questions yet'
                    : `No ${difficultyFilter} questions solved yet`}
                </p>
                <p className="mt-1.5 max-w-sm text-xs leading-6 text-lab-muted">
                  {solvedCount === 0
                    ? 'Open a lab, fix the bug, and submit an Accepted solution to track your progress.'
                    : 'Try switching the difficulty filter or solve more labs.'}
                </p>
                <Link
                  to="/"
                  className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-full border border-emerald-300/30 bg-emerald-400 px-4 text-xs font-medium text-emerald-950 shadow-[0_8px_24px_rgba(16,185,129,0.24)] transition-colors hover:bg-emerald-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lab-positive"
                >
                  Explore Labs
                  <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}
          </section>
        </main>
      </div>
    </LabShell>
  );
}
