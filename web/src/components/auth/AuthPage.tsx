import { useState, type ReactNode } from 'react';
import { ArrowRight, Bug, CircleX, Code2, FileCode2, FlaskConical, Loader2, Terminal } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { LabShell } from '../common/LabShell';
import { ThemeToggle } from '../common/theme';
import { useAuth } from '../../context/useAuth';
import './AuthPage.css';

type AuthMode = 'login' | 'signup';
type OAuthProvider = 'google' | 'github';

const AUTH_API_BASE = `${
  (import.meta.env.VITE_SERVER_URL as string | undefined)?.replace(/\/+$/, '') ||
  '/api'
}/v1/auth`;

function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 shrink-0">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.91 3.27-4.73 3.27-8.1Z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.65l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.15v2.84A11 11 0 0 0 12 23Z" />
      <path fill="#FBBC05" d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.15a11 11 0 0 0 0 9.9l3.69-2.84Z" />
      <path fill="#EA4335" d="M12 4.36c1.62 0 3.08.56 4.23 1.67l3.17-3.17C17.45 1.09 14.97 0 12 0a11 11 0 0 0-9.85 7.05l3.69 2.84C6.71 7.29 9.14 4.36 12 4.36Z" />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 shrink-0 fill-current">
      <path d="M12 .9a11.1 11.1 0 0 0-3.51 21.63c.56.1.76-.24.76-.54v-2.1c-3.1.68-3.76-1.32-3.76-1.32-.5-1.29-1.24-1.63-1.24-1.63-1.01-.7.08-.69.08-.69 1.12.08 1.7 1.15 1.7 1.15.99 1.69 2.6 1.2 3.23.91.1-.73.39-1.2.7-1.48-2.47-.28-5.07-1.23-5.07-5.5 0-1.21.43-2.2 1.15-2.97-.12-.28-.5-1.4.11-2.92 0 0 .94-.3 3.05 1.14a10.6 10.6 0 0 1 5.55 0c2.11-1.44 3.05-1.14 3.05-1.14.61 1.52.23 2.64.11 2.92.72.77 1.15 1.76 1.15 2.97 0 4.28-2.6 5.22-5.08 5.5.4.35.75 1.03.75 2.08v3.08c0 .3.2.65.77.54A11.1 11.1 0 0 0 12 .9Z" />
    </svg>
  );
}

const OAUTH_OPTIONS: {
  id: OAuthProvider;
  label: string;
  icon: ReactNode;
}[] = [
  { id: 'google', label: 'Continue with Google', icon: <GoogleIcon /> },
  { id: 'github', label: 'Continue with GitHub', icon: <GitHubIcon /> },
];

function WorkspacePreview() {
  return (
    <div className="auth-workspace relative hidden min-w-0 flex-col justify-center gap-8 p-9 md:flex lg:gap-9 lg:p-12">
      <div className="relative">
        <div aria-hidden="true" className="mb-5 flex h-11 items-center gap-4 text-emerald-300">
          <Code2 className="size-7" />
          <FlaskConical className="size-6" />
          <Terminal className="size-6" />
        </div>
        <p className="max-w-[13ch] text-[clamp(2rem,4vw,3.25rem)] leading-[1.08] font-semibold tracking-[-0.055em] text-white">
          Learn by debugging.
        </p>
        <p className="mt-4 max-w-sm text-sm leading-6 text-[#b5bed0]">
          Write code, run test cases, and use the results to track down what went wrong.
        </p>
      </div>

      <div aria-hidden="true" className="auth-preview relative overflow-hidden rounded-xl border border-[#303646] bg-[#10131c] text-xs text-[#bac2d4]">
        <div className="flex items-center justify-between gap-3 border-b border-[#2b3140] bg-[#1a1e2b] px-4 py-3">
          <span className="flex min-w-0 items-center gap-2 text-[#e7ebf4]">
            <FileCode2 className="size-3.5 shrink-0 text-[#aeb8ce]" />
            solution.js
          </span>
          <span className="truncate text-[#aeb8ce]">Two Sum</span>
        </div>
        <pre className="px-4 py-4 text-[11px] leading-6 lg:text-xs"><code>
          <span className="text-[#929db4]">1</span>{'   '}
          <span className="text-[#c6b5fa]">function</span>{' '}
          <span className="text-[#adc5f5]">twoSum</span>{'(nums, target) {'}{'\n'}
          <span className="text-[#929db4]">2</span>{'     '}
          <span className="text-[#c6b5fa]">const</span>{' seen = new '}
          <span className="text-[#adc5f5]">Map</span>{'();\n'}
          <span className="text-[#929db4]">3</span>{'     // Check each complement\n'}
          <span className="text-[#929db4]">4</span>{'   }'}
        </code></pre>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-[#2b3140] px-4 py-3">
          <span className="flex items-center gap-2"><Terminal className="size-3.5" /> Test results</span>
          <span className="flex items-center gap-1.5 rounded-full bg-rose-300/10 px-2 py-1 text-[11px] text-rose-200">
            <CircleX className="size-3" /> Case 1 failed
          </span>
        </div>
      </div>
    </div>
  );
}

export function AuthPage({ mode }: { mode: AuthMode }) {
  const { providers, isLoadingProviders, authError } = useAuth();
  const location = useLocation();
  const [pendingProvider, setPendingProvider] = useState<OAuthProvider | null>(null);
  const isSignup = mode === 'signup';
  const query = new URLSearchParams(location.search);
  const oauthFailed = query.get('error') === 'oauth_failed';

  function continueWith(provider: OAuthProvider) {
    setPendingProvider(provider);
    window.location.assign(`${AUTH_API_BASE}/${provider}`);
  }

  return (
    <LabShell>
      <div className="relative z-10 flex h-full flex-col overflow-y-auto px-4 sm:px-8">
        <header className="mx-auto flex min-h-17 w-full max-w-[1040px] shrink-0 items-center justify-between sm:min-h-20">
          <Link
            to="/"
            className="flex items-center rounded-lg text-base font-semibold tracking-tight text-lab-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lab-positive"
          >
            <span className="flex size-8 items-center justify-center text-lab-accent">
              <Bug aria-hidden="true" className="size-4" />
            </span>
            DebugLabs
          </Link>
          <div className="rounded-full border border-lab-line/15">
            <ThemeToggle />
          </div>
        </header>

        <main className="mx-auto grid w-full max-w-[1040px] flex-1 content-center py-6 sm:py-10">
          <div className="glass-panel grid overflow-hidden rounded-3xl md:grid-cols-[1.12fr_1fr]">
            <WorkspacePreview />

            <section aria-labelledby="auth-title" className="flex min-w-0 flex-col justify-center px-6 py-9 sm:px-10 md:px-8 lg:px-12 lg:py-12">
              <h1 id="auth-title" className="text-3xl leading-tight font-semibold tracking-[-0.045em] text-lab-ink lg:text-4xl">
                {isSignup ? 'Create your account' : 'Sign in'}
              </h1>
              <p className="mt-3 text-sm leading-6 text-lab-secondary">
                {isSignup
                  ? 'Choose a provider to get started with DebugLabs.'
                  : 'Continue to your debugging workspace.'}
              </p>

              {oauthFailed && (
                <p role="alert" className="mt-5 rounded-lg border border-lab-danger/25 bg-lab-danger/[0.08] px-3 py-2.5 text-sm leading-5 text-lab-danger">
                  Sign-in could not be completed. Please try again.
                </p>
              )}
              {authError && !oauthFailed && (
                <p role="alert" className="mt-5 rounded-lg border border-lab-warning/25 bg-lab-warning/[0.08] px-3 py-2.5 text-sm leading-5 text-lab-warning">
                  Sign-in services are currently unavailable. Please try again shortly.
                </p>
              )}

              <div className="mt-7 grid gap-3">
                {OAUTH_OPTIONS.map((option) => {
                  const isPending = pendingProvider === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => continueWith(option.id)}
                      disabled={isLoadingProviders || !providers[option.id] || pendingProvider !== null}
                      className="grid min-h-13 w-full cursor-pointer grid-cols-[1.25rem_minmax(0,1fr)_1rem] items-center gap-3 rounded-full border border-lab-line/15 bg-lab-menu/70 px-4 py-3 text-left text-sm font-medium text-lab-ink transition-colors enabled:hover:border-lab-line/35 enabled:hover:bg-lab-line/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lab-ink disabled:cursor-not-allowed disabled:opacity-55"
                    >
                      {isPending ? (
                        <Loader2 aria-hidden="true" className="size-4 text-lab-secondary motion-safe:animate-spin" />
                      ) : (
                        option.icon
                      )}
                      <span>{isPending ? 'Redirecting…' : option.label}</span>
                      <ArrowRight aria-hidden="true" className="size-4 text-lab-muted" />
                    </button>
                  );
                })}
              </div>

              <div role="status" className="text-xs leading-5 text-lab-secondary">
                {isLoadingProviders && <p className="mt-3">Loading sign-in options…</p>}
                {pendingProvider && <span className="sr-only">Redirecting to {pendingProvider === 'google' ? 'Google' : 'GitHub'}…</span>}
                {!isLoadingProviders && !authError && !providers.google && !providers.github && (
                  <p className="mt-3">No sign-in providers are configured yet.</p>
                )}
              </div>

              <p className="mt-7 flex flex-wrap items-baseline gap-x-1.5 gap-y-1 border-t border-lab-line/10 pt-5 text-sm leading-6 text-lab-secondary">
                {isSignup ? 'Already have an account?' : 'New to DebugLabs?'}
                <Link
                  to={isSignup ? '/login' : '/signup'}
                  className="rounded-sm font-semibold text-lab-accent underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lab-positive"
                >
                  {isSignup ? 'Sign in' : 'Create an account'}
                </Link>
              </p>
            </section>
          </div>
        </main>
      </div>
    </LabShell>
  );
}
