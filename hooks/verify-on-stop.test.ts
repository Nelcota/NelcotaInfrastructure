import { expect, test } from "bun:test";

import { answerFor, wasSentBack } from "./verify-on-stop.ts";

const FAILURE = { passed: false, timedOut: false, report: "case.ts:1:1: No else." };

test("lets the turn end when the check passes", () => {
  expect(answerFor({ ...FAILURE, passed: true, report: "" }, false)).toBeNull();
});

test("sends Claude back with the report when the check fails", () => {
  const answer = answerFor(FAILURE, false);

  expect(answer?.decision).toBe("block");
  expect(answer?.reason).toContain(FAILURE.report);
});

test("warns the user instead of repeating forever when it fails again", () => {
  const answer = answerFor(FAILURE, true);

  expect(answer?.decision).toBeUndefined();
  expect(answer?.systemMessage).toContain("bun run verify");
});

test("says that the check took too long, instead of asking for a fix", () => {
  const answer = answerFor({ ...FAILURE, timedOut: true }, false);

  expect(answer?.decision).toBe("block");
  expect(answer?.reason).toContain("did not finish");
  expect(answer?.reason).not.toContain("Fix the code");
  expect(answer?.reason).toContain(FAILURE.report);
});

test("keeps the end of a long report, where the summary is", () => {
  const answer = answerFor({ ...FAILURE, report: `${"x".repeat(20_000)} 3 fail` }, false);

  expect(answer?.reason).toEndWith("3 fail");
  expect(answer?.reason?.length).toBeLessThan(7000);
});

test("knows when Claude was already sent back", () => {
  expect(wasSentBack({ stop_hook_active: true })).toBe(true);
});

test.each([null, "text", {}, { stop_hook_active: false }, { stop_hook_active: "true" }])(
  "treats %p as a first attempt",
  (hookInput) => {
    expect(wasSentBack(hookInput)).toBe(false);
  },
);
