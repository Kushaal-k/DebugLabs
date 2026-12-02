import test from "node:test";
import assert from "node:assert/strict";
import {
  formatPassedTestsSummary,
  isLabSubmissionCompleted,
} from "../web/src/services/labCompletion.ts";

test("isLabSubmissionCompleted returns true only for Accepted nonempty full passes", () => {
  assert.equal(
    isLabSubmissionCompleted({
      submissionId: "sub-1",
      problemId: "two-sum",
      status: "Accepted",
      passedCount: 6,
      totalCount: 6,
      executionTimeMs: 42,
      details: [
        { testCaseId: "1", passed: true, actualOutput: "0 1", executionTimeMs: 10 },
        { testCaseId: "2", passed: true, actualOutput: "1 2", executionTimeMs: 12 },
      ],
    }),
    true
  );

  assert.equal(
    isLabSubmissionCompleted({
      submissionId: "sub-2",
      problemId: "two-sum",
      status: "Accepted",
      passedCount: 1,
      totalCount: 1,
      executionTimeMs: 15,
    }),
    true
  );
});

test("isLabSubmissionCompleted rejects null, non-Accepted, empty, or partial passes", () => {
  assert.equal(isLabSubmissionCompleted(null), false);
  assert.equal(isLabSubmissionCompleted(undefined), false);

  assert.equal(
    isLabSubmissionCompleted({
      submissionId: "sub-empty",
      problemId: "two-sum",
      status: "Accepted",
      passedCount: 0,
      totalCount: 0,
      executionTimeMs: 0,
    }),
    false
  );

  assert.equal(
    isLabSubmissionCompleted({
      submissionId: "sub-partial",
      problemId: "two-sum",
      status: "Accepted",
      passedCount: 5,
      totalCount: 6,
      executionTimeMs: 30,
    }),
    false
  );

  assert.equal(
    isLabSubmissionCompleted({
      submissionId: "sub-wa",
      problemId: "two-sum",
      status: "Wrong Answer",
      passedCount: 5,
      totalCount: 6,
      executionTimeMs: 30,
    }),
    false
  );

  assert.equal(
    isLabSubmissionCompleted({
      submissionId: "sub-detail-fail",
      problemId: "two-sum",
      status: "Accepted",
      passedCount: 2,
      totalCount: 2,
      executionTimeMs: 25,
      details: [
        { testCaseId: "1", passed: true, actualOutput: "0 1", executionTimeMs: 10 },
        { testCaseId: "2", passed: false, actualOutput: "0 0", executionTimeMs: 15 },
      ],
    }),
    false
  );
});

test("formatPassedTestsSummary formats singular and plural test counts", () => {
  assert.equal(formatPassedTestsSummary(6, 6), "6 of 6 tests passed");
  assert.equal(formatPassedTestsSummary(1, 1), "1 of 1 test passed");
});
