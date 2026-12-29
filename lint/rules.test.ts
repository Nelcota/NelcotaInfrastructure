import { describe, expect, test } from "bun:test";

import { codeCases } from "./code-cases";
import { safetyCases } from "./safety-cases";
import { screenCases } from "./screen-cases";
import { testingCases } from "./testing-cases";
import { typeCases } from "./type-cases";

const PROJECT_ROOT = `${import.meta.dir}/..`;

const CASES = { ...codeCases, ...safetyCases, ...screenCases, ...testingCases, ...typeCases };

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

// These need more than one file, or a package that this project does not have.
const WITHOUT_CASE = ["no-cycle", "axios-no-unbounded-requests"];

// The linter reports some plugins with another name, such as jsx-a11y for jsx_a11y.
function withoutPlugin(rule: string): string {
  return rule.slice(rule.lastIndexOf("/") + 1);
}

async function readRuleNames(): Promise<string[]> {
  const settings = await Bun.file(`${PROJECT_ROOT}/bunfig.toml`).text();

  return [...settings.matchAll(/^"([^"]+)" = /gm)].map(([, name = ""]) => withoutPlugin(name));
}

describe("lint rules", () => {
  test("every rule has an example", async () => {
    const shown = Object.values(CASES).map(({ rule }) => withoutPlugin(rule));
    const covered = new Set([...shown, ...WITHOUT_CASE]);
    const names = await readRuleNames();

    expect(names).toContain("curly");
    expect(names.filter((name) => !covered.has(name))).toEqual([]);
  });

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
