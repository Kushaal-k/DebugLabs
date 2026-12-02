import type { DsaSubmissionResult } from '../types/dsa';

/**
 * Returns true only when a submission is Accepted and every test in a nonempty test set passed.
 */
export function isLabSubmissionCompleted(
  result: DsaSubmissionResult | null | undefined
): result is DsaSubmissionResult {
  if (!result) {
    return false;
  }

  if (result.status !== 'Accepted') {
    return false;
  }

  if (result.totalCount <= 0 || result.passedCount !== result.totalCount) {
    return false;
  }

  if (result.details && result.details.length > 0) {
    return result.details.every((detail) => detail.passed);
  }

  return true;
}

export function formatPassedTestsSummary(
  passedCount: number,
  totalCount: number
): string {
  const unit = totalCount === 1 ? 'test' : 'tests';
  return `${passedCount} of ${totalCount} ${unit} passed`;
}
