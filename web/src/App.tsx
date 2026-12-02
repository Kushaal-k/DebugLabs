import { useState, useCallback, useEffect, useRef } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { DsaDashboard } from './components/dsa/DsaDashboard';
import { ProfileDashboard } from './components/profile/ProfileDashboard';
import { AuthPage } from './components/auth/AuthPage';
import {
  OAuthCallback,
  RedirectAuthenticated,
  RequireAuthenticated,
} from './components/auth/AuthRoutes';
import { DEFAULT_DSA_PROBLEMS } from './data/dsaScenarios';
import type { ProjectFile } from './types/workspace';
import type {
  DsaProblem,
  DsaProblemSummary,
  DsaTestCase,
  DsaRunSummary,
  DsaSubmissionResult,
} from './types/dsa';
import type { SupportedLanguage } from '@debugLabs/shared';
import { LabShell } from './components/common/LabShell';
import { CodeEditor } from './components/editor/CodeEditor';
import { EditorToolbar } from './components/editor/EditorToolbar';
import {
  OutputTerminal,
  type BottomPanelTab,
} from './components/terminal/OutputTerminal';
import { DsaProblemTab } from './components/dsa/DsaProblemTab';
import { LabCompletionDialog } from './components/dsa/LabCompletionDialog';
import {
  fetchDsaProblems,
  fetchDsaProblem,
  runDsaTestCases,
  submitDsaSolution,
} from './services/dsaService';
import {
  clearCodeDraft,
  resolveProblemCode,
  writeCodeDraft,
} from './services/codeDrafts';
import { isLabSubmissionCompleted } from './services/labCompletion';
import { useAuth } from './context/useAuth';

interface CompletionDialogState {
  problemTitle: string;
  passedCount: number;
  totalCount: number;
  executionTimeMs?: number;
}

const INITIAL_LANGUAGE: SupportedLanguage = 'javascript';

const FILE_NAMES: Record<SupportedLanguage, string> = {
  javascript: 'solution.js',
  python: 'solution.py',
  cpp: 'solution.cpp',
  java: 'Solution.java',
  c: 'solution.c',
  csharp: 'Solution.cs',
};

function buildSolutionFile(
  problem: DsaProblem,
  language: SupportedLanguage,
  accountId: string | null | undefined
): ProjectFile {
  const starterCode = problem.starterCode[language] || '';
  return {
    id: 'dsa-solution',
    name: FILE_NAMES[language] || 'solution.js',
    folder: 'root',
    language,
    content: resolveProblemCode(accountId, problem.id, language, starterCode),
  };
}

function ProfileRoute() {
  const [problems, setProblems] = useState<DsaProblemSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    void fetchDsaProblems()
      .then((list) => {
        if (isMounted) setProblems(list);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  return <ProfileDashboard problems={problems} isLoading={isLoading} />;
}

function LabApp() {
  const { user, recordSolvedProblem } = useAuth();
  const accountId = user?.id;
  const [showDashboard, setShowDashboard] = useState(true);

  const [currentProblem, setCurrentProblem] = useState<DsaProblem>(
    DEFAULT_DSA_PROBLEMS[0]
  );

  const [selectedLanguage, setSelectedLanguage] =
    useState<SupportedLanguage>(INITIAL_LANGUAGE);

  const [files, setFiles] = useState<ProjectFile[]>(() => [
    buildSolutionFile(DEFAULT_DSA_PROBLEMS[0], INITIAL_LANGUAGE, accountId),
  ]);

  const accountIdRef = useRef(accountId);
  const selectedLanguageRef = useRef(selectedLanguage);
  const problemRequestRef = useRef(0);
  const hasUserSelectedProblemRef = useRef(false);
  const prevAccountIdRef = useRef(accountId);

  useEffect(() => {
    accountIdRef.current = accountId;
  }, [accountId]);

  useEffect(() => {
    selectedLanguageRef.current = selectedLanguage;
  }, [selectedLanguage]);

  const [bottomTab, setBottomTab] =
    useState<BottomPanelTab>('testcases');

  const [problems, setProblems] = useState<DsaProblemSummary[]>([]);
  const [isLoadingProblems, setIsLoadingProblems] = useState<boolean>(true);

  const [testCases, setTestCases] = useState<DsaTestCase[]>(
    DEFAULT_DSA_PROBLEMS[0].testCases
  );

  const [dsaRunSummary, setDsaRunSummary] =
    useState<DsaRunSummary | null>(null);

  const [dsaSubmissionResult, setDsaSubmissionResult] =
    useState<DsaSubmissionResult | null>(null);

  const [isDsaRunning, setIsDsaRunning] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [completionDialog, setCompletionDialog] =
    useState<CompletionDialogState | null>(null);
  const currentProblemIdRef = useRef(currentProblem.id);

  useEffect(() => {
    currentProblemIdRef.current = currentProblem.id;
  }, [currentProblem.id]);

  // Panel sizing and resizer states
  const [leftWidth, setLeftWidth] = useState<number>(520);
  const [bottomHeight, setBottomHeight] = useState<number>(300);
  const [isDraggingH, setIsDraggingH] = useState<boolean>(false);
  const [isDraggingV, setIsDraggingV] = useState<boolean>(false);

  const startDraggingH = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsDraggingH(true);
  }, []);

  const startDraggingV = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsDraggingV(true);
  }, []);

  useEffect(() => {
    if (!isDraggingH && !isDraggingV) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (isDraggingH) {
        const minW = 260;
        const maxW = Math.max(minW, window.innerWidth * 0.65);
        const newWidth = Math.max(minW, Math.min(e.clientX, maxW));
        setLeftWidth(newWidth);
      }
      if (isDraggingV) {
        const minH = 120;
        const maxH = Math.max(minH, window.innerHeight - 180);
        const newHeight = Math.max(
          minH,
          Math.min(window.innerHeight - e.clientY, maxH)
        );
        setBottomHeight(newHeight);
      }
    };

    const handleMouseUp = () => {
      setIsDraggingH(false);
      setIsDraggingV(false);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDraggingH, isDraggingV]);

  // Fetch problems list from backend API on mount
  useEffect(() => {
    let isMounted = true;
    async function loadProblems() {
      setIsLoadingProblems(true);
      try {
        const list = await fetchDsaProblems();
        if (!isMounted) return;
        if (list && list.length > 0) {
          setProblems(list);
          const firstProblem = await fetchDsaProblem(list[0].id);
          if (
            isMounted &&
            firstProblem &&
            !hasUserSelectedProblemRef.current
          ) {
            const language = selectedLanguageRef.current;
            setCurrentProblem(firstProblem);
            setTestCases(firstProblem.testCases);
            setFiles([
              buildSolutionFile(
                firstProblem,
                language,
                accountIdRef.current
              ),
            ]);
          }
        }
      } catch (err) {
        console.warn('Could not load problems from backend on initial mount:', err);
      } finally {
        if (isMounted) setIsLoadingProblems(false);
      }
    }
    loadProblems();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (prevAccountIdRef.current === accountId) {
      return;
    }
    prevAccountIdRef.current = accountId;
    setFiles([buildSolutionFile(currentProblem, selectedLanguage, accountId)]);
  }, [accountId, currentProblem, selectedLanguage]);

  const activeFile = files[0];

  const handleCodeChange = useCallback(
    (newValue: string | undefined) => {
      if (newValue === undefined) {
        return;
      }

      writeCodeDraft(accountId, currentProblem.id, selectedLanguage, newValue);

      setFiles((previous) =>
        previous.map((file) =>
          file.id === 'dsa-solution'
            ? { ...file, content: newValue }
            : file
        )
      );
    },
    [accountId, currentProblem.id, selectedLanguage]
  );

  const handleReset = () => {
    clearCodeDraft(accountId, currentProblem.id, selectedLanguage);
    setFiles([
      {
        id: 'dsa-solution',
        name: FILE_NAMES[selectedLanguage] || 'solution.js',
        folder: 'root',
        language: selectedLanguage,
        content: currentProblem.starterCode[selectedLanguage] || '',
      },
    ]);
    setTestCases(currentProblem.testCases);
    setDsaRunSummary(null);
    setDsaSubmissionResult(null);
    setCompletionDialog(null);
  };

  const handleSelectLanguage = (newLanguage: SupportedLanguage) => {
    setSelectedLanguage(newLanguage);
    selectedLanguageRef.current = newLanguage;

    setFiles([buildSolutionFile(currentProblem, newLanguage, accountId)]);
  };

  const handleSelectProblem = async (problemId: string) => {
    hasUserSelectedProblemRef.current = true;
    const requestId = ++problemRequestRef.current;

    try {
      const problem = await fetchDsaProblem(problemId);
      if (requestId !== problemRequestRef.current) {
        return;
      }

      const language = selectedLanguageRef.current;
      setCurrentProblem(problem);
      setTestCases(problem.testCases);
      setDsaRunSummary(null);
      setDsaSubmissionResult(null);
      setCompletionDialog(null);

      setFiles([
        buildSolutionFile(problem, language, accountIdRef.current),
      ]);
    } catch (err: unknown) {
      console.error('Failed to load problem:', err);
    }
  };

  const handleUpdateTestCase = (updated: DsaTestCase) => {
    setTestCases((previous) =>
      previous.map((testCase) =>
        testCase.id === updated.id ? updated : testCase
      )
    );
  };

  const handleAddTestCase = () => {
    const newCase: DsaTestCase = {
      id: `custom-tc-${Date.now()}`,
      name: `Case ${testCases.length + 1}`,
      input: '',
      expectedOutput: '',
      isCustom: true,
    };

    setTestCases((previous) => [...previous, newCase]);
  };

  const handleRemoveTestCase = (id: string) => {
    setTestCases((previous) =>
      previous.filter((testCase) => testCase.id !== id)
    );
  };

  const handleRunTestCases = useCallback(async () => {
    const solutionFile = files[0];

    if (!solutionFile) {
      return;
    }

    setIsDsaRunning(true);
    setDsaSubmissionResult(null);
    setCompletionDialog(null);
    setBottomTab('results');

    try {
      const summary = await runDsaTestCases(
        currentProblem.id,
        selectedLanguage,
        solutionFile.content,
        testCases
      );

      setDsaRunSummary(summary);
    } catch (error) {
      console.error('Test evaluation error:', error);
    } finally {
      setIsDsaRunning(false);
    }
  }, [
    currentProblem.id,
    files,
    selectedLanguage,
    testCases,
  ]);

  const handleSubmitSolution = useCallback(async () => {
    const solutionFile = files[0];

    if (!solutionFile) {
      return;
    }

    const submittedProblemId = currentProblem.id;
    const submittedProblemTitle = currentProblem.title;

    setIsSubmitting(true);
    setDsaRunSummary(null);
    setCompletionDialog(null);
    setBottomTab('results');

    try {
      const result = await submitDsaSolution(
        submittedProblemId,
        selectedLanguage,
        solutionFile.content
      );

      if (currentProblemIdRef.current !== submittedProblemId) {
        return;
      }

      setDsaSubmissionResult(result);
      if (result.status === 'Accepted') {
        recordSolvedProblem(submittedProblemId, selectedLanguage);
      }
      if (isLabSubmissionCompleted(result)) {
        setCompletionDialog({
          problemTitle: submittedProblemTitle,
          passedCount: result.passedCount,
          totalCount: result.totalCount,
          executionTimeMs: result.executionTimeMs,
        });
      }
    } catch (error) {
      console.error('Submission error:', error);
    } finally {
      setIsSubmitting(false);
    }
  }, [
    currentProblem.id,
    currentProblem.title,
    files,
    recordSolvedProblem,
    selectedLanguage,
  ]);

  if (showDashboard) {
    return (
      <DsaDashboard
        problems={problems}
        isLoading={isLoadingProblems}
        onOpenProblem={(problem) => {
          if (problem.id !== currentProblem.id) {
            void handleSelectProblem(problem.id);
          }

          setShowDashboard(false);
        }}
      />
    );
  }

  const problemList = problems.length > 0 ? problems : DEFAULT_DSA_PROBLEMS;
  const currentProblemIndex = problemList.findIndex(
    (problem) => problem.id === currentProblem.id
  );
  const nextProblem =
    currentProblemIndex >= 0 && currentProblemIndex + 1 < problemList.length
      ? problemList[currentProblemIndex + 1]
      : null;

  return (
    <LabShell>
      <div className="relative z-10 flex h-full flex-col gap-2.5 p-2.5 select-none">
        <EditorToolbar
          onBack={() => setShowDashboard(true)}
          problemTitle={currentProblem.title}
          difficulty={currentProblem.difficulty}
          selectedLanguage={selectedLanguage}
          onSelectLanguage={handleSelectLanguage}
          onReset={handleReset}
          onRunTestCases={handleRunTestCases}
          isDsaRunning={isDsaRunning}
          onSubmitSolution={handleSubmitSolution}
          isSubmitting={isSubmitting}
        />

        <div className="flex min-h-0 flex-1">
          <aside
            style={{ width: `${leftWidth}px` }}
            className="glass-panel flex h-full min-h-0 shrink-0 flex-col overflow-hidden rounded-2xl"
          >
            <DsaProblemTab
              currentProblem={currentProblem}
              problems={problems}
              onSelectProblem={handleSelectProblem}
            />
          </aside>

          <div
            onMouseDown={startDraggingH}
            className="lab-resize-col z-20"
            title="Drag to resize panel"
          />

          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
            <main className="glass-panel relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl">
              <CodeEditor
                file={activeFile}
                onChange={handleCodeChange}
              />
            </main>

            <div
              onMouseDown={startDraggingV}
              className="lab-resize-row z-20"
              title="Drag to resize panel"
            />

            <OutputTerminal
              height={bottomHeight}
              activeTab={bottomTab}
              onTabChange={setBottomTab}
              testCases={testCases}
              onUpdateTestCase={handleUpdateTestCase}
              onAddTestCase={handleAddTestCase}
              onRemoveTestCase={handleRemoveTestCase}
              dsaRunSummary={dsaRunSummary}
              isDsaRunning={isDsaRunning}
              dsaSubmissionResult={dsaSubmissionResult}
              isSubmitting={isSubmitting}
            />
          </div>
        </div>
      </div>

      {(isDraggingH || isDraggingV) && (
        <div
          className={`fixed inset-0 z-50 select-none ${
            isDraggingH ? 'cursor-col-resize' : 'cursor-row-resize'
          }`}
        />
      )}

      <LabCompletionDialog
        isOpen={completionDialog !== null}
        problemTitle={completionDialog?.problemTitle ?? currentProblem.title}
        passedCount={completionDialog?.passedCount ?? 0}
        totalCount={completionDialog?.totalCount ?? 0}
        executionTimeMs={completionDialog?.executionTimeMs}
        nextProblemTitle={nextProblem?.title ?? null}
        onNextQuestion={
          nextProblem
            ? () => {
                setCompletionDialog(null);
                void handleSelectProblem(nextProblem.id);
              }
            : undefined
        }
        onBackToLabs={() => {
          setCompletionDialog(null);
          setShowDashboard(true);
        }}
        onKeepWorking={() => setCompletionDialog(null)}
      />
    </LabShell>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<RequireAuthenticated />}>
        <Route path="/" element={<LabApp />} />
        <Route path="/profile" element={<ProfileRoute />} />
      </Route>
      <Route path="/auth/callback" element={<OAuthCallback />} />
      <Route element={<RedirectAuthenticated />}>
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/signup" element={<AuthPage mode="signup" />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
