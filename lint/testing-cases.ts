import type { LintCase } from "./lint-case";

export const testingCases: Record<string, LintCase> = {
  "two tests with the same name": {
    rule: "bun:test/no-identical-title",
    file: "case.test.ts",
    wrong:
      'import { expect, test } from "bun:test";\n\ntest("adds", () => {\n  expect(1 + 1).toBe(2);\n});\n\ntest("adds", () => {\n  expect(2 + 2).toBe(4);\n});\n',
    right:
      'import { expect, test } from "bun:test";\n\ntest("adds one", () => {\n  expect(1 + 1).toBe(2);\n});\n\ntest("adds two", () => {\n  expect(2 + 2).toBe(4);\n});\n',
  },
  "test without a name": {
    rule: "bun:test/valid-title",
    file: "case.test.ts",
    wrong:
      'import { expect, test } from "bun:test";\n\ntest("", () => {\n  expect(1 + 1).toBe(2);\n});\n',
    right:
      'import { expect, test } from "bun:test";\n\ntest("adds", () => {\n  expect(1 + 1).toBe(2);\n});\n',
  },
  "skipped test": {
    rule: "bun:test/no-disabled-tests",
    file: "case.test.ts",
    wrong:
      'import { expect, test } from "bun:test";\n\ntest.skip("adds", () => {\n  expect(1 + 1).toBe(2);\n});\n',
    right:
      'import { expect, test } from "bun:test";\n\ntest("adds", () => {\n  expect(1 + 1).toBe(2);\n});\n',
  },
  "test without a check": {
    rule: "bun:test/expect-expect",
    file: "case.test.ts",
    wrong: 'import { test } from "bun:test";\n\ntest("adds", () => {\n  Math.max(1, 1);\n});\n',
    right:
      'import { expect, test } from "bun:test";\n\ntest("adds", () => {\n  expect(1 + 1).toBe(2);\n});\n',
  },
  "only one test runs": {
    rule: "bun:test/no-focused-tests",
    file: "case.test.ts",
    wrong:
      'import { expect, test } from "bun:test";\n\ntest.only("adds", () => {\n  expect(1 + 1).toBe(2);\n});\n',
    right:
      'import { expect, test } from "bun:test";\n\ntest("adds", () => {\n  expect(1 + 1).toBe(2);\n});\n',
  },
  "test inside a comment": {
    rule: "bun:test/no-commented-out-tests",
    file: "case.test.ts",
    wrong:
      'import { expect, test } from "bun:test";\n\n// test("adds", () => {\n//   expect(1 + 1).toBe(2);\n// });\ntest("adds", () => {\n  expect(1 + 1).toBe(2);\n});\n',
    right:
      'import { expect, test } from "bun:test";\n\ntest("adds", () => {\n  expect(1 + 1).toBe(2);\n});\n',
  },
  "test that may check nothing": {
    rule: "bun:test/no-conditional-in-test",
    file: "case.test.ts",
    wrong:
      'import { expect, test } from "bun:test";\n\ntest("adds", () => {\n  if (Date.now() > 1) {\n    expect(1 + 1).toBe(2);\n  }\n});\n',
    right:
      'import { expect, test } from "bun:test";\n\ntest("adds", () => {\n  expect(1 + 1).toBe(2);\n});\n',
  },
};
