import { describe, expect, test } from "bun:test";

import { codeCases } from "./code-cases";
import { safetyCases } from "./safety-cases";
import { screenCases } from "./screen-cases";
import { testingCases } from "./testing-cases";

const PROJECT_ROOT = `${import.meta.dir}/..`;

const CASES = { ...codeCases, ...safetyCases, ...screenCases, ...testingCases };

async function lint(code: string, file = "case.ts"): Promise<string> {
  const linter = Bun.spawn(
    [process.execPath, "lint", "--stdin", `--stdin-filename=lint/${file}`, "--format=unix"],
    { cwd: PROJECT_ROOT, stdin: new Blob([code]), stdout: "pipe", stderr: "pipe" },
  );
  const [report, problem] = await Promise.all([
    new Response(linter.stdout).text(),
    new Response(linter.stderr).text(),
  ]);

  await linter.exited;

  return report + problem;
}

describe("lint rules", () => {
  test.concurrent.each(Object.entries(CASES))(
    "blocks: %s",
    async (_name, { rule, file, wrong }) => {
      expect(await lint(wrong, file)).toContain(rule);
    },
  );

  test.concurrent.each(Object.entries(CASES))(
    "accepts the right way: %s",
    async (_name, { file, right }) => {
      expect(await lint(right, file)).not.toMatch(/error|warning/i);
    },
  );
});
