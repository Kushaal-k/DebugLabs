import { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  BadgeCheck,
  Calendar,
  Check,
  Code2,
  List,
  ListChecks,
  Loader2,
  Mail,
  Pencil,
  Search,
  SignalHigh,
  SignalLow,
  SignalMedium,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { DashboardHeader } from '../common/DashboardHeader';
import { LabShell } from '../common/LabShell';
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
  topics: string[];
  language?: string;
  solvedAt?: string;
  solvedTimestamp: number | null;
}

interface SolvedSort {
  column: 'difficulty' | 'solvedAt';
  direction: 'ascending' | 'descending';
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
const difficultyFilterIcons = {
  All: List,
  Easy: SignalLow,
  Medium: SignalMedium,
  Hard: SignalHigh,
};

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

function compareSolvedDates(
  a: SolvedProblemItem,
  b: SolvedProblemItem,
  direction: SolvedSort['direction'] = 'descending'
) {
  if (a.solvedTimestamp === null) return b.solvedTimestamp === null ? 0 : 1;
  if (b.solvedTimestamp === null) return -1;
  return direction === 'ascending'
    ? a.solvedTimestamp - b.solvedTimestamp
    : b.solvedTimestamp - a.solvedTimestamp;
}

function SolvedProgressRing({ solved, total }: { solved: number; total: number }) {
  const radius = 48;
  const circumference = 2 * Math.PI * radius;
  const completion = total > 0 ? solved / total : 0;
  const dashOffset = (1 - completion) * circumference;

  return (
    <div className="relative grid size-28 shrink-0 place-items-center sm:size-32">
      <svg
        aria-hidden="true"
        viewBox="0 0 112 112"
        className="absolute inset-0 size-full -rotate-90"
      >
        <circle
          cx="56"
          cy="56"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="9"
          className="text-lab-line/20"
        />
        <circle
          cx="56"
          cy="56"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          opacity={solved > 0 ? 1 : 0}
          className="text-lab-positive motion-safe:transition-[stroke-dashoffset] motion-safe:duration-500"
        />
      </svg>
      <div className="relative text-center">
        <p className="text-2xl leading-none font-semibold tracking-tight text-lab-ink tabular-nums sm:text-3xl">
          {Math.round(completion * 100)}%
          <span className="sr-only"> complete</span>
        </p>
        <p className="mt-1.5 text-xs text-lab-secondary tabular-nums">{solved} / {total} solved</p>
      </div>
    </div>
  );
}

function SolvedQuestionsTable({
  items,
  sort,
  onSort,
}: {
  items: SolvedProblemItem[];
  sort: SolvedSort;
  onSort: (column: SolvedSort['column']) => void;
}) {
  return (
    <table role="table" aria-labelledby="solved-heading" className="block w-full text-left sm:table sm:table-fixed">
      <colgroup className="hidden sm:table-column-group">
        <col />
        <col className="w-28" />
        <col className="w-40" />
      </colgroup>
      <thead role="rowgroup" className="block border-y border-lab-line/10 bg-lab-line/[0.035] text-xs text-lab-secondary sm:table-header-group">
        <tr role="row" className="flex items-center gap-3 px-4 sm:table-row">
          <th scope="col" role="columnheader" className="mr-auto font-medium sm:py-2 sm:pl-13">Question</th>
          {([
            { column: 'difficulty', label: 'Difficulty' },
            { column: 'solvedAt', label: 'Solved on' },
          ] as const).map(({ column, label }) => {
            const direction = sort.column === column ? sort.direction : undefined;
            const Icon = direction === 'ascending' ? ArrowUp : direction === 'descending' ? ArrowDown : ArrowUpDown;

            return (
              <th key={column} scope="col" role="columnheader" aria-sort={direction} className="font-medium">
                <button
                  type="button"
                  onClick={() => onSort(column)}
                  className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-md hover:text-lab-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lab-positive sm:gap-1.5"
                >
                  {label}
                  <Icon aria-hidden="true" className={`size-3 shrink-0 ${direction ? 'text-lab-positive' : 'text-lab-secondary'}`} />
                </button>
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody role="rowgroup" className="block divide-y divide-lab-line/10 sm:table-row-group">
        {items.map((item) => {
          const solvedDate = formatSolvedDate(item.solvedAt);

          return (
            <tr
              key={item.id}
              role="row"
              className="group relative grid grid-cols-[auto_1fr] items-center gap-x-2.5 gap-y-2 px-4 py-3 hover:bg-lab-line/5 focus-within:bg-lab-line/5 sm:table-row"
            >
              <td role="cell" className="col-span-2 sm:py-3 sm:pr-2 sm:pl-6">
                <div className="flex items-start gap-3">
                  <Check aria-hidden="true" strokeWidth={2.25} className="mt-0.5 hidden size-4 shrink-0 text-lab-positive sm:block" />
                  <div className="min-w-0">
                    <Link
                      to={`/?problem=${encodeURIComponent(item.id)}`}
                      className="block text-sm font-semibold text-lab-ink wrap-anywhere group-hover:text-lab-accent after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-lab-positive"
                    >
                      {item.title}
                    </Link>
                    <div className="mt-1.5 flex flex-wrap gap-1 text-[11px] leading-4">
                      {item.topics.map((topic) => (
                        <span key={topic} className="rounded-full border border-lab-line/15 px-2 text-lab-secondary wrap-anywhere">
                          {topic}
                        </span>
                      ))}
                      {item.language && (
                        <span className="inline-flex min-w-0 items-center gap-1 rounded-full bg-lab-recess/65 px-2 font-mono text-lab-ink">
                          <Code2 aria-hidden="true" className="size-3 shrink-0" />
                          <span className="wrap-anywhere">{item.language}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </td>
              <td role="cell">
                <span className={`inline-block rounded-full border px-1.5 py-0.5 text-xs font-medium sm:px-2.5 ${difficultyPillStyles[item.difficulty]}`}>
                  {item.difficulty}
                </span>
              </td>
              <td role="cell" className="text-xs text-lab-secondary sm:pr-6">
                <div className="flex items-center justify-between gap-2">
                  {solvedDate ? (
                    <time dateTime={item.solvedAt}>{solvedDate}</time>
                  ) : (
                    <span><span aria-hidden="true">—</span><span className="sr-only">Date unavailable</span></span>
                  )}
                  <ArrowRight
                    aria-hidden="true"
                    className="hidden size-4 shrink-0 text-lab-faint group-hover:text-lab-accent motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5 sm:block"
                  />
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function ProfileDashboard({
  problems = DEFAULT_DSA_PROBLEMS,
  isLoading = false,
}: Props) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [difficultyFilter, setDifficultyFilter] = useState<'All' | DsaDifficulty>('All');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SolvedSort>({ column: 'solvedAt', direction: 'descending' });
  const allFilterRef = useRef<HTMLButtonElement>(null);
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
        const solvedTimestamp = record?.solvedAt ? Date.parse(record.solvedAt) : NaN;
        const topics = new Map<string, string>();
        for (const label of [problem.category, ...(problem.tags ?? [])]) {
          const topic = label?.trim();
          if (!topic) continue;
          const key = topic.toLowerCase();
          if (!topics.has(key)) topics.set(key, topic);
        }
        matched.push({
          id: problem.id,
          title: problem.title,
          difficulty: problem.difficulty,
          topics: [...topics.values()],
          language: record?.language,
          solvedAt: record?.solvedAt,
          solvedTimestamp: Number.isFinite(solvedTimestamp) ? solvedTimestamp : null,
        });
      }
    }

    return matched;
  }, [problemList, user?.solvedProblems]);

  const searchTerm = search.trim().toLowerCase();
  const filteredSolved = useMemo(() => {
    return solvedItems
      .filter((item) => (
        (difficultyFilter === 'All' || item.difficulty === difficultyFilter) &&
        (!searchTerm || [item.title, ...item.topics].some(
          (text) => text.toLowerCase().includes(searchTerm)
        ))
      ))
      .sort((a, b) => {
        if (sort.column === 'solvedAt') return compareSolvedDates(a, b, sort.direction);

        const byDifficulty = DIFFICULTIES.indexOf(a.difficulty) - DIFFICULTIES.indexOf(b.difficulty);
        if (byDifficulty === 0) return compareSolvedDates(a, b);
        return sort.direction === 'ascending' ? byDifficulty : -byDifficulty;
      });
  }, [solvedItems, difficultyFilter, searchTerm, sort]);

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
  const joinedLabel = formatMonthYear(user?.createdAt);

  function handleSort(column: SolvedSort['column']) {
    setSort((previous) => ({
      column,
      direction: previous.column === column
        ? previous.direction === 'ascending' ? 'descending' : 'ascending'
        : column === 'difficulty' ? 'ascending' : 'descending',
    }));
  }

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
      <div className="relative z-10 h-full overflow-y-auto scroll-pt-20">
        <DashboardHeader page="profile" isLoggingOut={isLoggingOut} onLogout={handleLogout} />

        <main className="mx-auto max-w-6xl px-4 pt-7 pb-12 sm:px-8 sm:pt-10 sm:pb-16">
          <h1 className="mb-5 text-3xl font-semibold tracking-tight text-lab-ink sm:mb-6 sm:text-4xl">
            Your profile
          </h1>

          {logoutError && (
            <p
              role="alert"
              className="mb-4 rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-lab-danger"
            >
              {logoutError}
            </p>
          )}

          <div className="grid gap-4 md:grid-cols-[minmax(0,4fr)_minmax(0,5fr)] lg:gap-6">
            <section
              aria-labelledby="profile-heading"
              className="glass relative overflow-hidden rounded-2xl px-5 pt-9 pb-5 sm:px-6 sm:pt-10 sm:pb-6"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-20 border-b border-lab-line/10 bg-[linear-gradient(110deg,color-mix(in_srgb,var(--lab-positive)_17%,transparent),color-mix(in_srgb,var(--lab-line)_4%,transparent)_60%),linear-gradient(to_right,color-mix(in_srgb,var(--lab-line)_7%,transparent)_1px,transparent_1px),linear-gradient(to_bottom,color-mix(in_srgb,var(--lab-line)_7%,transparent)_1px,transparent_1px)] bg-size-[auto,24px_24px,24px_24px]"
              />
              <span className="absolute top-4 right-5 z-10 sm:right-6" title="Profile editing is unavailable">
                <button
                  type="button"
                  disabled
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-lab-line/15 bg-lab-menu/45 px-2.5 text-xs font-medium text-lab-muted disabled:cursor-not-allowed"
                >
                  <Pencil aria-hidden="true" className="size-3.5" />
                  Edit profile
                </button>
              </span>
              <div className="relative">
                <div className="mb-3 inline-flex shrink-0 rounded-full border border-lab-line/15 bg-[color-mix(in_srgb,var(--lab-menu)_88%,var(--lab-line))] p-1 shadow-sm">
                  <UserAvatar
                    name={user?.displayName}
                    avatarUrl={user?.avatarUrl}
                    size="lg"
                  />
                </div>
                <h2
                  id="profile-heading"
                  className="text-2xl font-semibold tracking-tight text-lab-ink wrap-anywhere"
                >
                  {user?.displayName || 'DebugLabs User'}
                </h2>

                <div className="mt-3 flex flex-col items-start gap-2 text-sm text-lab-secondary">
                  {user?.email && (
                    <div className="flex max-w-full flex-wrap items-center gap-x-2.5 gap-y-1">
                      <span className="flex min-w-0 items-center gap-2">
                        <Mail aria-hidden="true" className="size-4 shrink-0 text-lab-muted" />
                        <span className="min-w-0 wrap-anywhere">{user.email}</span>
                      </span>
                      {user.emailVerified && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-lab-positive/10 px-1.5 py-0.5 text-xs font-medium text-lab-positive">
                          <BadgeCheck aria-hidden="true" className="size-3.5" />
                          Verified
                        </span>
                      )}
                    </div>
                  )}
                  {joinedLabel && (
                    <p className="flex items-center gap-2">
                      <Calendar aria-hidden="true" className="size-4 shrink-0 text-lab-muted" />
                      Joined {joinedLabel}
                    </p>
                  )}
                </div>
              </div>
            </section>

            <section
              aria-labelledby="progress-heading"
              aria-busy={isLoading}
              className="glass flex flex-col rounded-2xl p-5 sm:p-6"
            >
              <h2 id="progress-heading" className="text-lg font-semibold text-lab-ink">
                Solving progress
              </h2>
              {isLoading ? (
                <div className="flex min-h-40 flex-1 items-center justify-center gap-2 text-sm text-lab-secondary">
                  <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin text-lab-accent" />
                  Loading progress…
                </div>
              ) : (
                <>
                  <div className="mt-4 flex flex-1 flex-col items-center justify-center gap-5 min-[320px]:flex-row min-[320px]:gap-4 sm:gap-6 lg:gap-8">
                    <SolvedProgressRing solved={solvedCount} total={totalCount} />

                    <ul className="grid w-full min-w-0 flex-1 gap-3.5">
                      {difficultyStats.map(({ level, solved, total }) => (
                        <li key={level}>
                          <div className="flex items-center justify-between gap-2 text-sm">
                            <span className={`font-medium ${difficultyTextStyles[level]}`}>
                              {level}
                            </span>
                            <span className="shrink-0 font-medium text-lab-ink tabular-nums">
                              {solved}<span className="font-normal text-lab-muted"> / {total}</span>
                            </span>
                          </div>
                          <div aria-hidden="true" className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-lab-line/10">
                            <div
                              className={`h-full rounded-full ${difficultyBarStyles[level]}`}
                              style={{ width: `${total > 0 ? (solved / total) * 100 : 0}%` }}
                            />
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                </>
              )}
            </section>
          </div>

          <section
            aria-labelledby="solved-heading"
            aria-busy={isLoading}
            className="glass mt-6 rounded-2xl sm:mt-8"
          >
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-5 py-4 sm:px-6 sm:py-5">
              <div className="flex items-center gap-2.5">
                <h2 id="solved-heading" className="text-lg font-semibold tracking-tight text-lab-ink">
                  Solved questions
                </h2>
                {!isLoading && (
                  <span aria-hidden="true" className="rounded-full border border-lab-line/10 bg-lab-line/5 px-2 py-0.5 text-xs font-medium text-lab-secondary tabular-nums">
                    {difficultyFilter === 'All' && !searchTerm ? solvedCount : `${filteredSolved.length} / ${solvedCount}`}
                  </span>
                )}
              </div>

              {!isLoading && solvedCount > 0 && (
                <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">
                  <label className="flex h-9 flex-1 basis-40 items-center gap-2 rounded-full border border-lab-line/15 bg-lab-recess/25 px-2.5 text-lab-secondary focus-within:ring-1 focus-within:ring-lab-positive sm:max-w-48">
                    <Search aria-hidden="true" className="size-4 shrink-0" />
                    <span className="sr-only">Search solved questions by title or topic</span>
                    <input
                      type="search"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Search title or topic"
                      className="w-full min-w-0 bg-transparent text-xs text-lab-ink outline-none placeholder:text-lab-secondary"
                    />
                  </label>

                  <div
                    role="group"
                    aria-label="Filter by difficulty"
                    className="flex items-center gap-0.5 rounded-full border border-lab-line/[0.08] bg-lab-recess/20 p-0.5"
                  >
                    {(['All', ...DIFFICULTIES] as const).map((option) => {
                      const Icon = difficultyFilterIcons[option];
                      return (
                        <button
                          key={option}
                          ref={option === 'All' ? allFilterRef : undefined}
                          type="button"
                          aria-pressed={difficultyFilter === option}
                          onClick={() => setDifficultyFilter(option)}
                          className="flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-xs text-lab-detail transition-colors hover:text-lab-ink focus-visible:outline-2 focus-visible:outline-lab-positive aria-pressed:bg-lab-line/[0.14] aria-pressed:font-medium aria-pressed:text-lab-ink aria-pressed:shadow-[inset_0_1px_0_color-mix(in_srgb,var(--lab-line)_14%,transparent)] sm:h-7 sm:px-3"
                        >
                          <Icon aria-hidden="true" className="hidden size-3.5 shrink-0 stroke-[1.5] min-[390px]:block" />
                          {option}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {!isLoading && (
              <p role="status" className="sr-only">
                Showing {filteredSolved.length} of {solvedCount} solved questions
              </p>
            )}

            {isLoading ? (
              <div role="status" className="flex min-h-40 items-center justify-center gap-2 border-t border-lab-line/10 px-5 text-sm text-lab-secondary">
                <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin text-lab-accent" />
                Loading solved questions…
              </div>
            ) : filteredSolved.length > 0 ? (
              <SolvedQuestionsTable items={filteredSolved} sort={sort} onSort={handleSort} />
            ) : (
              <div className="flex flex-col items-center border-t border-lab-line/10 px-5 py-10 text-center sm:py-12">
                <span className="grid size-12 place-items-center rounded-xl border border-lab-positive/15 bg-lab-positive/10 text-lab-positive">
                  <ListChecks aria-hidden="true" className="size-5" />
                </span>
                <p className="mt-3 text-base font-semibold text-lab-ink">
                  {solvedCount === 0
                    ? 'No solved questions yet'
                    : searchTerm ? 'No matching questions' : `No ${difficultyFilter.toLowerCase()} questions solved yet`}
                </p>
                <p className="mt-1.5 max-w-sm text-sm leading-6 text-lab-secondary">
                  {solvedCount === 0
                    ? 'Fix a bug and submit an accepted solution to see it here.'
                    : searchTerm ? 'Try a different title, topic, or difficulty.' : 'Choose another difficulty to see the questions you’ve solved.'}
                </p>
                {solvedCount === 0 ? (
                  <Link
                    to="/"
                    className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-400 px-4 text-sm font-semibold text-emerald-950 transition-colors hover:bg-emerald-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lab-positive"
                  >
                    Explore labs
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setDifficultyFilter('All');
                      setSearch('');
                      allFilterRef.current?.focus();
                    }}
                    className="mt-4 min-h-10 cursor-pointer rounded-lg border border-lab-line/15 px-4 text-sm font-medium text-lab-ink transition-colors hover:bg-lab-line/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lab-positive"
                  >
                    {searchTerm ? 'Clear filters' : 'Clear filter'}
                  </button>
                )}
              </div>
            )}
          </section>
        </main>
      </div>
    </LabShell>
  );
}
