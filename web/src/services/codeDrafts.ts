import type { SupportedLanguage } from '@debugLabs/shared';

const DRAFT_STORAGE_PREFIX = 'debuglabs-draft:';

export interface DraftStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getDefaultStorage(): DraftStorageLike | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

/**
 * Builds a deterministic localStorage key scoped to account, problem, and language.
 */
export function getCodeDraftKey(
  accountId: string,
  problemId: string,
  language: SupportedLanguage
): string {
  return `${DRAFT_STORAGE_PREFIX}${encodeURIComponent(accountId)}:${encodeURIComponent(problemId)}:${encodeURIComponent(language)}`;
}

export function readCodeDraft(
  accountId: string | null | undefined,
  problemId: string | null | undefined,
  language: SupportedLanguage,
  storage: DraftStorageLike | null = getDefaultStorage()
): string | null {
  if (!accountId || !problemId || !storage) {
    return null;
  }

  try {
    return storage.getItem(getCodeDraftKey(accountId, problemId, language));
  } catch {
    return null;
  }
}

export function writeCodeDraft(
  accountId: string | null | undefined,
  problemId: string | null | undefined,
  language: SupportedLanguage,
  code: string,
  storage: DraftStorageLike | null = getDefaultStorage()
): void {
  if (!accountId || !problemId || !storage) {
    return;
  }

  try {
    storage.setItem(getCodeDraftKey(accountId, problemId, language), code);
  } catch {
    // Ignore storage quota or privacy restrictions.
  }
}

export function clearCodeDraft(
  accountId: string | null | undefined,
  problemId: string | null | undefined,
  language: SupportedLanguage,
  storage: DraftStorageLike | null = getDefaultStorage()
): void {
  if (!accountId || !problemId || !storage) {
    return;
  }

  try {
    storage.removeItem(getCodeDraftKey(accountId, problemId, language));
  } catch {
    // Ignore storage quota or privacy restrictions.
  }
}

export function resolveProblemCode(
  accountId: string | null | undefined,
  problemId: string,
  language: SupportedLanguage,
  starterCode: string,
  storage: DraftStorageLike | null = getDefaultStorage()
): string {
  const draft = readCodeDraft(accountId, problemId, language, storage);
  return draft !== null ? draft : starterCode;
}
