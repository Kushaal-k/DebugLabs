import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const { DSA_PROBLEMS } = await import(
  path.join(rootDir, "server", "dist", "challenges", "dsa", "problems", "index.js")
);
const { submitProblem, runProblem } = await import(
  path.join(rootDir, "server", "dist", "controllers", "dsa.controller.js")
);

function getFreePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => {
      const address = s.address();
      if (!address || typeof address === "string") {
        reject(new Error("Failed to get port"));
        return;
      }
      s.close((err) => (err ? reject(err) : resolve(address.port)));
    });
    s.on("error", reject);
  });
}

async function waitForHealth(port, expectedService, timeoutMs = 10000) {
  const startTime = Date.now();
  while (Date.now() - startTime < timeoutMs) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/health`);
      if (res.ok) {
        const body = await res.json();
        if (body.service === expectedService && body.status === "ok") {
          return body;
        }
      }
    } catch {
      // Retry
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`Timed out waiting for ${expectedService} on port ${port}`);
}

const LANGUAGES = ["javascript", "python", "cpp", "java"];

const BUG_EXPOSING_CASE_ID = {
  "two-sum": "tc-1",
  "valid-anagram": "tc-3",
  "valid-parentheses": "tc-4",
  "binary-search": "tc-3",
  "reverse-linked-list": "tc-1",
  "merge-intervals": "tc-3",
  "coin-change": "tc-1",
};

const REFERENCE_FIXES = {
  "two-sum": {
    javascript: (code) =>
      code.replace("[seen.get(complement) + 1, i + 1]", "[seen.get(complement), i]"),
    python: (code) =>
      code.replace("[seen[complement] + 1, i + 1]", "[seen[complement], i]"),
    cpp: (code) =>
      code.replace("{seen[complement] + 1, i + 1}", "{seen[complement], i}"),
    java: (code) =>
      code.replace("seen.get(complement) + 1, i + 1", "seen.get(complement), i"),
  },
  "valid-anagram": {
    javascript: (code) =>
      code.replace(
        "isAnagram(s, t) {\n",
        "isAnagram(s, t) {\n    if (s.length !== t.length) return false;\n"
      ),
    python: (code) =>
      code.replace(
        "def isAnagram(self, s: str, t: str) -> bool:\n",
        "def isAnagram(self, s: str, t: str) -> bool:\n        if len(s) != len(t):\n            return False\n"
      ),
    cpp: (code) =>
      code.replace(
        "bool isAnagram(string s, string t) {\n",
        "bool isAnagram(string s, string t) {\n        if (s.size() != t.size()) return false;\n"
      ),
    java: (code) =>
      code.replace(
        "public boolean isAnagram(String s, String t) {\n",
        "public boolean isAnagram(String s, String t) {\n        if (s.length() != t.length()) return false;\n"
      ),
  },
  "valid-parentheses": {
    javascript: (code) =>
      code.replace("return ok;", "return ok && stack.length === 0;"),
    python: (code) =>
      code.replace("return ok", "return ok and len(stack) == 0"),
    cpp: (code) => code.replace("return ok;", "return ok && st.empty();"),
    java: (code) => code.replace("return ok;", "return ok && stack.isEmpty();"),
  },
  "binary-search": {
    javascript: (code) =>
      code.replace("while (left < right)", "while (left <= right)"),
    python: (code) =>
      code.replace("while left < right:", "while left <= right:"),
    cpp: (code) =>
      code.replace("while (left < right)", "while (left <= right)"),
    java: (code) =>
      code.replace("while (left < right)", "while (left <= right)"),
  },
  "reverse-linked-list": {
    javascript: (code) =>
      code.replace(
        "curr.next = prev;\n      prev = curr;\n      curr = curr.next;",
        "const next = curr.next;\n      curr.next = prev;\n      prev = curr;\n      curr = next;"
      ),
    python: (code) =>
      code.replace(
        "curr.next = prev\n            prev = curr\n            curr = curr.next",
        "next_node = curr.next\n            curr.next = prev\n            prev = curr\n            curr = next_node"
      ),
    cpp: (code) =>
      code.replace(
        "curr->next = prev;\n            prev = curr;\n            curr = curr->next;",
        "ListNode* next = curr->next;\n            curr->next = prev;\n            prev = curr;\n            curr = next;"
      ),
    java: (code) =>
      code.replace(
        "curr.next = prev;\n            prev = curr;\n            curr = curr.next;",
        "ListNode next = curr.next;\n            curr.next = prev;\n            prev = curr;\n            curr = next;"
      ),
  },
  "merge-intervals": {
    javascript: (code) =>
      code.replace(
        "if (intervals.length <= 1) return intervals;\n",
        "if (intervals.length <= 1) return intervals;\n    intervals.sort((a, b) => a[0] - b[0]);\n"
      ),
    python: (code) =>
      code.replace(
        "if len(intervals) <= 1:\n            return intervals\n",
        "if len(intervals) <= 1:\n            return intervals\n        intervals.sort(key=lambda x: x[0])\n"
      ),
    cpp: (code) =>
      code.replace(
        "if (intervals.empty()) return {};\n",
        "if (intervals.empty()) return {};\n        sort(intervals.begin(), intervals.end());\n"
      ),
    java: (code) =>
      code.replace(
        "List<int[]> merged = new ArrayList<>();",
        "Arrays.sort(intervals, (a, b) -> Integer.compare(a[0], b[0]));\n        List<int[]> merged = new ArrayList<>();"
      ),
  },
  "coin-change": {
    javascript: (code) =>
      code.replace(
        "new Array(amount + 1).fill(0)",
        "new Array(amount + 1).fill(amount + 1)"
      ),
    python: (code) =>
      code.replace("[0] * (amount + 1)", "[amount + 1] * (amount + 1)"),
    cpp: (code) =>
      code.replace(
        "vector<int> dp(amount + 1, 0);",
        "vector<int> dp(amount + 1, amount + 1);"
      ),
    java: (code) =>
      code.replace(
        "int[] dp = new int[amount + 1];",
        "int[] dp = new int[amount + 1];\n        Arrays.fill(dp, amount + 1);"
      ),
  },
};

function createMockResponse() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

test("controller rejects problems with missing or empty test sets", async () => {
  const target = DSA_PROBLEMS[0];
  const originalTestCases = target.testCases;
  const originalHiddenCases = target.hiddenTestCases;

  try {
    target.testCases = [];
    const runRes = createMockResponse();
    await runProblem(
      {
        params: { id: target.id },
        body: { language: "javascript", code: target.starterCode.javascript },
      },
      runRes
    );
    assert.equal(runRes.statusCode, 500);
    assert.ok(runRes.body.error);

    target.testCases = originalTestCases;
    target.hiddenTestCases = [];
    const submitRes = createMockResponse();
    await submitProblem(
      {
        params: { id: target.id },
        body: { language: "javascript", code: target.starterCode.javascript },
      },
      submitRes
    );
    assert.equal(submitRes.statusCode, 500);
    assert.ok(submitRes.body.error);
  } finally {
    target.testCases = originalTestCases;
    target.hiddenTestCases = originalHiddenCases;
  }
});

test("all 28 starter templates compile, fail the bug-exposing test, and pass with reference fix", async (t) => {
  const enginePort = await getFreePort();
  const serverPort = await getFreePort();

  const enginePath = path.join(rootDir, "execution-engine", "dist", "index.js");
  const serverPath = path.join(rootDir, "server", "dist", "index.js");

  const engineProcess = spawn(process.execPath, [enginePath], {
    env: { ...process.env, PORT: String(enginePort), HOST: "127.0.0.1" },
    stdio: ["ignore", "ignore", "ignore"],
  });

  const serverProcess = spawn(process.execPath, [serverPath], {
    env: {
      ...process.env,
      PORT: String(serverPort),
      HOST: "127.0.0.1",
      EXECUTION_ENGINE_URL: `http://127.0.0.1:${enginePort}`,
    },
    stdio: ["ignore", "ignore", "ignore"],
  });

  t.after(() => {
    engineProcess.kill("SIGKILL");
    serverProcess.kill("SIGKILL");
  });

  await waitForHealth(enginePort, "execution-engine");
  await waitForHealth(serverPort, "server");

  assert.equal(DSA_PROBLEMS.length, 7);

  const pairs = [];
  for (const problem of DSA_PROBLEMS) {
    assert.ok(problem.testCases.length > 0, `${problem.id} must have sample testCases`);
    assert.ok(
      problem.hiddenTestCases && problem.hiddenTestCases.length > 0,
      `${problem.id} must have hiddenTestCases`
    );
    for (const language of LANGUAGES) {
      pairs.push({ problem, language });
    }
  }
  assert.equal(pairs.length, 28);

  const concurrency = 4;
  let nextIdx = 0;

  async function worker() {
    while (nextIdx < pairs.length) {
      const { problem, language } = pairs[nextIdx++];
      const starterCode = problem.starterCode[language];
      assert.ok(starterCode, `Missing ${language} starter for ${problem.id}`);

      const bugCaseId = BUG_EXPOSING_CASE_ID[problem.id];
      assert.ok(bugCaseId, `Missing bug-exposing case mapping for ${problem.id}`);

      // 1. Starter compiles and fails the bug-exposing test
      const starterRes = await fetch(
        `http://127.0.0.1:${serverPort}/api/v1/dsa/problems/${problem.id}/submit`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            problemId: problem.id,
            language,
            code: starterCode,
          }),
        }
      );
      assert.equal(starterRes.status, 200, `${problem.id} (${language}) starter submit failed HTTP`);
      const starterResult = await starterRes.json();

      assert.equal(
        starterResult.status,
        "Wrong Answer",
        `${problem.id} (${language}) starter expected Wrong Answer, got ${starterResult.status}: ${JSON.stringify(starterResult.details)}`
      );
      assert.ok(
        starterResult.passedCount < starterResult.totalCount,
        `${problem.id} (${language}) starter unexpectedly passed all ${starterResult.totalCount} cases`
      );

      const bugCaseDetail = starterResult.details.find((d) => d.testCaseId === bugCaseId);
      assert.ok(bugCaseDetail, `${problem.id} (${language}) missing detail for ${bugCaseId}`);
      assert.equal(
        bugCaseDetail.passed,
        false,
        `${problem.id} (${language}) starter unexpectedly passed bug-exposing case ${bugCaseId}`
      );
      assert.equal(
        bugCaseDetail.verdict,
        "Wrong Answer",
        `${problem.id} (${language}) case ${bugCaseId} expected Wrong Answer, got ${bugCaseDetail.verdict}: ${bugCaseDetail.errorMessage}`
      );

      for (const detail of starterResult.details) {
        if (detail.hidden) {
          assert.equal("expectedOutput" in detail, false);
        }
      }

      // 2. Reference fix compiles and passes the full suite
      const fixFn = REFERENCE_FIXES[problem.id]?.[language];
      assert.ok(fixFn, `Missing reference fix for ${problem.id} (${language})`);
      const fixedCode = fixFn(starterCode);
      assert.notEqual(
        fixedCode,
        starterCode,
        `Reference fix did not modify starter for ${problem.id} (${language})`
      );

      const fixedRes = await fetch(
        `http://127.0.0.1:${serverPort}/api/v1/dsa/problems/${problem.id}/submit`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            problemId: problem.id,
            language,
            code: fixedCode,
          }),
        }
      );
      assert.equal(fixedRes.status, 200, `${problem.id} (${language}) fixed submit failed HTTP`);
      const fixedResult = await fixedRes.json();

      assert.equal(
        fixedResult.status,
        "Accepted",
        `${problem.id} (${language}) fix expected Accepted, got ${fixedResult.status}: ${JSON.stringify(fixedResult.details)}`
      );
      assert.equal(
        fixedResult.passedCount,
        fixedResult.totalCount,
        `${problem.id} (${language}) fix passed ${fixedResult.passedCount}/${fixedResult.totalCount}`
      );
      assert.equal(
        fixedResult.totalCount,
        problem.testCases.length + problem.hiddenTestCases.length
      );

      for (const detail of fixedResult.details) {
        if (detail.hidden) {
          assert.equal("expectedOutput" in detail, false);
        }
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
});
