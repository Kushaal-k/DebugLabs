import test from "node:test";
import assert from "node:assert/strict";
import {
  clearCodeDraft,
  getCodeDraftKey,
  readCodeDraft,
  resolveProblemCode,
  writeCodeDraft,
} from "../web/src/services/codeDrafts.ts";

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
    size() {
      return store.size;
    },
  };
}

test("stores separate drafts per account, question, and language", () => {
  const storage = createMemoryStorage();

  writeCodeDraft("user-a", "two-sum", "javascript", "js-a-two-sum", storage);
  writeCodeDraft("user-a", "two-sum", "python", "py-a-two-sum", storage);
  writeCodeDraft("user-a", "coin-change", "javascript", "js-a-coin-change", storage);
  writeCodeDraft("user-b", "two-sum", "javascript", "js-b-two-sum", storage);

  assert.equal(readCodeDraft("user-a", "two-sum", "javascript", storage), "js-a-two-sum");
  assert.equal(readCodeDraft("user-a", "two-sum", "python", storage), "py-a-two-sum");
  assert.equal(readCodeDraft("user-a", "coin-change", "javascript", storage), "js-a-coin-change");
  assert.equal(readCodeDraft("user-b", "two-sum", "javascript", storage), "js-b-two-sum");
  assert.equal(readCodeDraft("user-b", "two-sum", "python", storage), null);
});

test("restores saved draft including empty string and falls back to starter code", () => {
  const storage = createMemoryStorage();

  assert.equal(
    resolveProblemCode("user-a", "two-sum", "javascript", "starter-js", storage),
    "starter-js"
  );

  writeCodeDraft("user-a", "two-sum", "javascript", "edited-js", storage);
  assert.equal(
    resolveProblemCode("user-a", "two-sum", "javascript", "starter-js", storage),
    "edited-js"
  );

  // Empty draft should still be treated as an intentional draft rather than falling back.
  writeCodeDraft("user-a", "two-sum", "javascript", "", storage);
  assert.equal(
    resolveProblemCode("user-a", "two-sum", "javascript", "starter-js", storage),
    ""
  );
});

test("clearCodeDraft removes only the targeted draft", () => {
  const storage = createMemoryStorage();

  writeCodeDraft("user-a", "two-sum", "javascript", "js-a-two-sum", storage);
  writeCodeDraft("user-a", "two-sum", "python", "py-a-two-sum", storage);
  writeCodeDraft("user-a", "coin-change", "javascript", "js-a-coin-change", storage);
  writeCodeDraft("user-b", "two-sum", "javascript", "js-b-two-sum", storage);

  clearCodeDraft("user-a", "two-sum", "javascript", storage);

  assert.equal(
    resolveProblemCode("user-a", "two-sum", "javascript", "starter-js", storage),
    "starter-js"
  );
  assert.equal(readCodeDraft("user-a", "two-sum", "python", storage), "py-a-two-sum");
  assert.equal(readCodeDraft("user-a", "coin-change", "javascript", storage), "js-a-coin-change");
  assert.equal(readCodeDraft("user-b", "two-sum", "javascript", storage), "js-b-two-sum");
  assert.equal(storage.size(), 3);
});

test("handles delimiter characters and missing or failing storage safely", () => {
  const keyA = getCodeDraftKey("user:1", "prob:2", "javascript");
  const keyB = getCodeDraftKey("user", "1:prob:2", "javascript");
  assert.notEqual(keyA, keyB);

  const throwingStorage = {
    getItem() {
      throw new Error("blocked");
    },
    setItem() {
      throw new Error("quota");
    },
    removeItem() {
      throw new Error("blocked");
    },
  };

  assert.doesNotThrow(() => writeCodeDraft("user-a", "two-sum", "javascript", "abc", throwingStorage));
  assert.doesNotThrow(() => clearCodeDraft("user-a", "two-sum", "javascript", throwingStorage));
  assert.equal(
    resolveProblemCode("user-a", "two-sum", "javascript", "starter-js", throwingStorage),
    "starter-js"
  );
  assert.equal(
    resolveProblemCode(undefined, "two-sum", "javascript", "starter-js", createMemoryStorage()),
    "starter-js"
  );
});
