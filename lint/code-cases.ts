import type { LintCase } from "./lint-case";

const BRANCHES = "  if (count > 9) {\n    return 1;\n  }\n\n";

export const codeCases: Record<string, LintCase> = {
  else: {
    rule: "no-restricted-syntax",
    wrong:
      "export function size(count: number) {\n  if (count > 9) {\n    return 1;\n  } else {\n    return 2;\n  }\n}\n",
    right:
      "export function size(count: number) {\n  if (count > 9) {\n    return 1;\n  }\n\n  return 2;\n}\n",
  },
  "no blank line after a block": {
    rule: "@stylistic/padding-line-between-statements",
    wrong:
      "export function size(count: number) {\n  if (count > 9) {\n    return 1;\n  }\n  return 2;\n}\n",
    right:
      "export function size(count: number) {\n  if (count > 9) {\n    return 1;\n  }\n\n  return 2;\n}\n",
  },
  "if without braces": {
    rule: "curly",
    wrong: "export function size(count: number) {\n  if (count > 9) return 1;\n\n  return 2;\n}\n",
    right:
      "export function size(count: number) {\n  if (count > 9) {\n    return 1;\n  }\n\n  return 2;\n}\n",
  },
  "nested ternary": {
    rule: "no-nested-ternary",
    wrong: "export const size = (count: number) => (count > 9 ? 1 : count > 5 ? 2 : 3);\n",
    right: "export const size = (count: number) => (count > 9 ? 1 : 2);\n",
  },
  "zero treated as missing": {
    rule: "@typescript-eslint/strict-boolean-expressions",
    wrong:
      "export function hasPrice(cents: number) {\n  if (!cents) {\n    return false;\n  }\n\n  return true;\n}\n",
    right:
      "export function hasPrice(cents: number | null) {\n  if (cents === null) {\n    return false;\n  }\n\n  return true;\n}\n",
  },
  "default that swallows zero": {
    rule: "@typescript-eslint/prefer-nullish-coalescing",
    wrong: "export const port = (value: number | undefined) => value || 3000;\n",
    right: "export const port = (value: number | undefined) => value ?? 3000;\n",
  },
  "non-null assertion": {
    rule: "@typescript-eslint/no-non-null-assertion",
    wrong: "export const first = (names: string[]) => names[0]!;\n",
    right: 'export const first = (names: string[]) => names[0] ?? "";\n',
  },
  any: {
    rule: "@typescript-eslint/no-explicit-any",
    wrong: "export const same = (value: any): unknown => value;\n",
    right: "export const same = (value: unknown): unknown => value;\n",
  },
  "outside data used without validation": {
    rule: "@typescript-eslint/no-unsafe-type-assertion",
    wrong: "export const readAge = (text: unknown) => text as number;\n",
    right: 'export const isAge = (text: unknown): text is number => typeof text === "number";\n',
  },
  "empty catch": {
    rule: "no-empty",
    wrong: "export function run(save: () => void) {\n  try {\n    save();\n  } catch {}\n}\n",
    right:
      "export function run(save: () => void) {\n  try {\n    save();\n  } catch (error) {\n    console.error(error);\n  }\n}\n",
  },
  "catch with only a comment": {
    rule: "no-restricted-syntax",
    wrong:
      "export function run(save: () => void) {\n  try {\n    save();\n  } catch {\n    // Nothing to do\n  }\n}\n",
    right:
      "export function run(save: () => void) {\n  try {\n    save();\n  } catch (error) {\n    console.error(error);\n  }\n}\n",
  },
  "promise error thrown away": {
    rule: "no-restricted-syntax",
    wrong:
      "export async function run(save: () => Promise<void>) {\n  await save().catch(() => {});\n}\n",
    right:
      "export async function run(save: () => Promise<void>) {\n  await save().catch((error: unknown) => {\n    console.error(error);\n  });\n}\n",
  },
  "promise hidden with void": {
    rule: "@typescript-eslint/no-floating-promises",
    wrong: "export function run(save: () => Promise<void>) {\n  void save();\n}\n",
    right: "export async function run(save: () => Promise<void>) {\n  await save();\n}\n",
  },
  "forgotten promise": {
    rule: "@typescript-eslint/no-floating-promises",
    wrong: "export function run(save: () => Promise<void>) {\n  save();\n}\n",
    right: "export async function run(save: () => Promise<void>) {\n  await save();\n}\n",
  },
  "async function inside forEach": {
    rule: "@typescript-eslint/no-misused-promises",
    wrong:
      "export function run(ids: string[], save: (id: string) => Promise<void>) {\n  ids.forEach(async (id) => {\n    await save(id);\n  });\n}\n",
    right:
      "export async function run(ids: string[], save: (id: string) => Promise<void>) {\n  await Promise.all(ids.map((id) => save(id)));\n}\n",
  },
  "one by one for no reason": {
    rule: "no-await-in-loop",
    wrong:
      "export async function run(ids: string[], save: (id: string) => Promise<void>) {\n  for (const id of ids) {\n    await save(id);\n  }\n}\n",
    right:
      "export async function run(ids: string[], save: (id: string) => Promise<void>) {\n  await Promise.all(ids.map((id) => save(id)));\n}\n",
  },
  "deprecated API": {
    rule: "@typescript-eslint/no-deprecated",
    wrong: 'export const year = "2026-01-01".substr(0, 4);\n',
    right: 'export const year = "2026-01-01".slice(0, 4);\n',
  },
  "package that does not exist": {
    rule: "import/no-unresolved",
    wrong: 'import { pad } from "left-pad-ultra";\n\nexport const padded = pad;\n',
    right: 'import { expect } from "bun:test";\n\nexport const check = expect;\n',
  },
  "package missing from package.json": {
    rule: "import/no-extraneous-dependencies",
    wrong: 'import picomatch from "picomatch";\n\nexport const match: unknown = picomatch;\n',
    right: 'import { expect } from "bun:test";\n\nexport const check = expect;\n',
  },
  "name that says nothing": {
    rule: "no-restricted-syntax",
    wrong:
      "export function total(cents: number[]) {\n  const data = cents.length;\n\n  return data;\n}\n",
    right:
      "export function total(cents: number[]) {\n  const count = cents.length;\n\n  return count;\n}\n",
  },
  "empty name taken from an object": {
    rule: "no-restricted-syntax",
    wrong:
      "export function total(answer: { data: number }) {\n  const { data } = answer;\n\n  return data;\n}\n",
    right:
      "export function total(answer: { data: number }) {\n  const { data: cents } = answer;\n\n  return cents;\n}\n",
  },
  "empty name in an arrow function": {
    rule: "no-restricted-syntax",
    wrong: "export const handleData = (cents: number) => cents;\n",
    right: "export const roundCents = (cents: number) => Math.round(cents);\n",
  },
  "name with the history of the change": {
    rule: "no-restricted-syntax",
    wrong: "export function saveOrderV2() {\n  return 1;\n}\n",
    right: "export function saveOrder() {\n  return 1;\n}\n",
  },
  "banner comment": {
    rule: "bun/no-restricted-text",
    wrong: "// ========== Orders ==========\nexport const limit = 1;\n",
    right: "// The bank rejects more than one order per minute.\nexport const limit = 1;\n",
  },
  "comment that numbers the steps": {
    rule: "bun/no-restricted-text",
    wrong: "// Step 1: set the limit\nexport const limit = 1;\n",
    right: "// The bank rejects more than one order per minute.\nexport const limit = 1;\n",
  },
  "rule turned off without a reason": {
    rule: "bun/no-restricted-text",
    wrong: "// eslint-disable-next-line no-console\nconsole.log(1);\n",
    right:
      "// eslint-disable-next-line no-console -- the command prints its version\nconsole.log(1);\n",
  },
  "too many paths in one function": {
    rule: "complexity",
    wrong: `export function size(count: number) {\n${BRANCHES.repeat(10)}  return 0;\n}\n`,
    right: `export function size(count: number) {\n${BRANCHES.repeat(9)}  return 0;\n}\n`,
  },
  "if inside if inside if": {
    rule: "max-depth",
    wrong:
      "export function f(a: boolean, b: boolean, c: boolean, d: boolean) {\n  if (a) {\n    if (b) {\n      if (c) {\n        if (d) {\n          return 1;\n        }\n      }\n    }\n  }\n\n  return 0;\n}\n",
    right:
      "export function f(a: boolean, b: boolean, c: boolean, d: boolean) {\n  if (a && b && c && d) {\n    return 1;\n  }\n\n  return 0;\n}\n",
  },
  "too many parameters": {
    rule: "max-params",
    wrong:
      "export const sum = (a: number, b: number, c: number, d: number, e: number) => a + b + c + d + e;\n",
    right: "export const sum = (a: number, b: number, c: number, d: number) => a + b + c + d;\n",
  },
  "function that is too long": {
    rule: "max-lines-per-function",
    wrong: `export function total(count: number) {\n  let sum = count;\n\n${"  sum += 1;\n".repeat(60)}\n  return sum;\n}\n`,
    right: `export function total(count: number) {\n  let sum = count;\n\n${"  sum += 1;\n".repeat(50)}\n  return sum;\n}\n`,
  },
  "parseInt without a base": {
    rule: "radix",
    wrong: "export const read = (text: string) => Number.parseInt(text);\n",
    right: "export const read = (text: string) => Number.parseInt(text, 10);\n",
  },
  "isNaN that converts without saying": {
    rule: "unicorn/prefer-number-properties",
    wrong: "export const isBad = (cents: number) => isNaN(cents);\n",
    right: "export const isBad = (cents: number) => Number.isNaN(cents);\n",
  },
  "error that escapes the catch": {
    rule: "@typescript-eslint/return-await",
    wrong:
      "export async function run(save: () => Promise<number>) {\n  try {\n    return save();\n  } catch (error) {\n    console.error(error);\n\n    return 0;\n  }\n}\n",
    right:
      "export async function run(save: () => Promise<number>) {\n  try {\n    return await save();\n  } catch (error) {\n    console.error(error);\n\n    return 0;\n  }\n}\n",
  },
  "whole list copied on each turn": {
    rule: "oxc/no-accumulating-spread",
    wrong:
      "export const names = (ids: string[]) =>\n  ids.reduce<string[]>((all, id) => [...all, id.trim()], []);\n",
    right: "export const names = (ids: string[]) => ids.map((id) => id.trim());\n",
  },
  "file named after nothing": {
    rule: "no-restricted-imports",
    wrong: 'import { round } from "./shared/utils";\n\nexport const cents = round(1);\n',
    right: 'import { expect } from "bun:test";\n\nexport const check = expect;\n',
  },
  "todo left behind": {
    rule: "no-warning-comments",
    wrong: "// TODO: check the limit\nexport const limit = 1;\n",
    right: "// The port accepts one ferry at a time.\nexport const limit = 1;\n",
  },
  "old code in a comment": {
    rule: "bun/no-restricted-text",
    wrong: "// const total = price * 2;\nexport const limit = 1;\n",
    right: "// Let the captain return first; the ramp closes later.\nexport const limit = 1;\n",
  },
  "file that is too long": {
    rule: "max-lines",
    wrong: Array.from(
      { length: 401 },
      (_, index) => `export const part${index} = ${index};\n`,
    ).join(""),
    right: Array.from(
      { length: 400 },
      (_, index) => `export const part${index} = ${index};\n`,
    ).join(""),
  },
  "class that only holds functions": {
    rule: "@typescript-eslint/no-extraneous-class",
    wrong:
      "export class Money {\n  static double(cents: number) {\n    return cents * 2;\n  }\n}\n",
    right: "export const double = (cents: number) => cents * 2;\n",
  },
  "return that does nothing": {
    rule: "no-useless-return",
    wrong: "export function run(save: () => void) {\n  save();\n\n  return;\n}\n",
    right: "export function run(save: () => void) {\n  save();\n}\n",
  },
  "let that never changes": {
    rule: "prefer-const",
    wrong: "export function total() {\n  let sum = 1;\n\n  return sum;\n}\n",
    right: "export function total() {\n  const sum = 1;\n\n  return sum;\n}\n",
  },
  "parameter that changes": {
    rule: "no-param-reassign",
    wrong: "export function next(count: number) {\n  count += 1;\n\n  return count;\n}\n",
    right: "export function next(count: number) {\n  return count + 1;\n}\n",
  },
  "debug log left behind": {
    rule: "no-console",
    wrong: "export function run(count: number) {\n  console.log(count);\n}\n",
    right: "export function run(count: number) {\n  console.warn(count);\n}\n",
  },
  "async function inside new Promise": {
    rule: "no-async-promise-executor",
    wrong:
      "export const run = (save: () => Promise<void>) =>\n  new Promise<void>(async (resolve) => {\n    await save();\n    resolve();\n  });\n",
    right: "export const run = async (save: () => Promise<void>) => {\n  await save();\n};\n",
  },
  "timeout made by hand": {
    rule: "bun/prefer-timeout-signal",
    wrong:
      'export function load() {\n  const controller = new AbortController();\n  setTimeout(() => controller.abort(), 5000);\n\n  return fetch("https://example.com", { signal: controller.signal });\n}\n',
    right:
      'export const load = () => fetch("https://example.com", { signal: AbortSignal.timeout(5000) });\n',
  },
  "every rule turned off at once": {
    rule: "unicorn/no-abusive-eslint-disable",
    wrong: "// eslint-disable-next-line -- the command prints its version\nconsole.log(1);\n",
    right:
      "// eslint-disable-next-line no-console -- the command prints its version\nconsole.log(1);\n",
  },
};
