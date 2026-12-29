import type { LintCase } from "./lint-case";

export const typeCases: Record<string, LintCase> = {
  "unknown value given to a function": {
    rule: "@typescript-eslint/no-unsafe-argument",
    wrong: "export const encode = (text: string) => encodeURIComponent(JSON.parse(text));\n",
    right:
      'export function readName(text: string): string | null {\n  const saved: unknown = JSON.parse(text);\n\n  return typeof saved === "string" ? saved : null;\n}\n',
  },
  "unknown value kept in a variable": {
    rule: "@typescript-eslint/no-unsafe-assignment",
    wrong:
      "export function read(text: string) {\n  const saved = JSON.parse(text);\n\n  return String(saved);\n}\n",
    right:
      'export function readName(text: string): string | null {\n  const saved: unknown = JSON.parse(text);\n\n  return typeof saved === "string" ? saved : null;\n}\n',
  },
  "unknown value called as a function": {
    rule: "@typescript-eslint/no-unsafe-call",
    wrong: "export function run(text: string) {\n  JSON.parse(text)();\n}\n",
    right: "export function run(save: () => void) {\n  save();\n}\n",
  },
  "field read from an unknown value": {
    rule: "@typescript-eslint/no-unsafe-member-access",
    wrong: "export const read = (text: string): unknown => JSON.parse(text).name;\n",
    right:
      'export function readName(text: string): string | null {\n  const saved: unknown = JSON.parse(text);\n\n  return typeof saved === "string" ? saved : null;\n}\n',
  },
  "unknown value returned as a known one": {
    rule: "@typescript-eslint/no-unsafe-return",
    wrong: "export const read = (text: string): string => JSON.parse(text);\n",
    right:
      'export function readName(text: string): string | null {\n  const saved: unknown = JSON.parse(text);\n\n  return typeof saved === "string" ? saved : null;\n}\n',
  },
  "switch that forgets a value": {
    rule: "@typescript-eslint/switch-exhaustiveness-check",
    wrong:
      'export function size(kind: "car" | "truck") {\n  switch (kind) {\n    case "car":\n      return 1;\n  }\n\n  return 2;\n}\n',
    right:
      'export function size(kind: "car" | "truck") {\n  switch (kind) {\n    case "car":\n      return 1;\n    case "truck":\n      return 2;\n  }\n}\n',
  },
  "type error hidden by a comment": {
    rule: "@typescript-eslint/ban-ts-comment",
    wrong: '// @ts-ignore\nexport const count: number = "1";\n',
    right: "export const count: number = 1;\n",
  },
  "text thrown as an error": {
    rule: "@typescript-eslint/only-throw-error",
    wrong: 'export function run() {\n  throw "failed";\n}\n',
    right: 'export function run() {\n  throw new Error("failed");\n}\n',
  },
  "caught error without a type": {
    rule: "@typescript-eslint/use-unknown-in-catch-callback-variable",
    wrong:
      "export const run = async (save: () => Promise<void>) =>\n  save().catch((error) => {\n    console.error(error);\n  });\n",
    right:
      "export const run = async (save: () => Promise<void>) =>\n  save().catch((error: unknown) => {\n    console.error(error);\n  });\n",
  },
  "waiting for what is not a promise": {
    rule: "@typescript-eslint/await-thenable",
    wrong: "export async function run(count: number) {\n  await count;\n}\n",
    right: "export async function run(save: () => Promise<void>) {\n  await save();\n}\n",
  },
  "async function that never waits": {
    rule: "@typescript-eslint/require-await",
    wrong: "export async function run() {\n  return 1;\n}\n",
    right: "export function run() {\n  return 1;\n}\n",
  },
  "comparison that converts without saying": {
    rule: "eqeqeq",
    wrong: "export const isSame = (one: string, other: string) => one == other;\n",
    right: "export const isSame = (one: string, other: string) => one === other;\n",
  },
};
