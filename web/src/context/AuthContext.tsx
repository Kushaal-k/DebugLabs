import { createContext } from 'react';
import type { SolvedProblemRecord, SupportedLanguage } from '@debugLabs/shared';

export interface AuthUser {
  id: string;
  displayName: string;
  email: string | null;
  emailVerified: boolean;
  avatarUrl: string | null;
  createdAt?: string | null;
  solvedProblems?: SolvedProblemRecord[];
}

export interface OAuthProviders {
  google: boolean;
  github: boolean;
}

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'unavailable';

export interface AuthContextValue {
  user: AuthUser | null;
  status: AuthStatus;
  providers: OAuthProviders;
  isLoadingProviders: boolean;
  authError: string | null;
  refreshUser: () => Promise<boolean>;
  logout: () => Promise<void>;
  recordSolvedProblem: (problemId: string, language: SupportedLanguage) => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
