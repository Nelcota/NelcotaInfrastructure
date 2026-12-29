import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm } from "node:fs/promises";

import { codeCases } from "./code-cases";
import { safetyCases } from "./safety-cases";
import { screenCases } from "./screen-cases";
import { testingCases } from "./testing-cases";
import { typeCases } from "./type-cases";

const PROJECT_ROOT = `${import.meta.dir}/..`;
const LINT_LIMIT_MS = 60_000;

const CASES = Object.entries({
  ...codeCases,
  ...safetyCases,
  ...screenCases,
  ...testingCases,
  ...typeCases,
});

// Inside the project, because the linter needs its settings and types. Git and the linter ignore it.
const CASES_ROOT = `${PROJECT_ROOT}/.lint-cases`;

type Side = "wrong" | "right";

let folder = "";
let wrongReports: Map<string, string>;
let rightReports: Map<string, string>;

function folderNameOf(name: string): string {
  return name.replaceAll(/\W/g, "-");
}

async function runLinter(side: Side): Promise<string> {
  const linter = Bun.spawn([process.execPath, "lint", "--format=unix", `${folder}/${side}`], {
    cwd: PROJECT_ROOT,
    stdout: "pipe",
    stderr: "pipe",
  });
  const [report, problem] = await Promise.all([
    new Response(linter.stdout).text(),
    new Response(linter.stderr).text(),
  ]);

  await linter.exited;

  // Without this line, the linter stopped before looking, and "no problem" would prove nothing.
  if (!`${report}${problem}`.includes(` ${CASES.length} files`)) {
    throw new Error(`The linter did not read every example:\n${report}\n${problem}`);
  }

  return report.replaceAll("\\", "/");
}

/** One run for all the examples. One process for each made the test fail on a busy computer. */
async function lintAll(side: Side): Promise<Map<string, string>> {
  await Promise.all(
    CASES.map(async ([name, example]) =>
      Bun.write(
        `${folder}/${side}/${folderNameOf(name)}/${example.file ?? "case.ts"}`,
        example[side],
      ),
    ),
  );

  const lines = (await runLinter(side)).split("\n");

  return new Map(
    CASES.map(([name]) => [
      name,
      lines.filter((line) => line.includes(`/${side}/${folderNameOf(name)}/`)).join("\n"),
    ]),
  );
}

beforeAll(async () => {
  await mkdir(CASES_ROOT, { recursive: true });
  folder = await mkdtemp(`${CASES_ROOT}/run-`);
  [wrongReports, rightReports] = await Promise.all([lintAll("wrong"), lintAll("right")]);
}, LINT_LIMIT_MS);

afterAll(async () => rm(folder, { recursive: true, force: true }));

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
    const shown = CASES.map(([, { rule }]) => withoutPlugin(rule));
    const covered = new Set([...shown, ...WITHOUT_CASE]);
    const names = await readRuleNames();

    expect(names).toContain("curly");
    expect(names.filter((name) => !covered.has(name))).toEqual([]);
  });

  test("every example has its own folder", () => {
    expect(new Set(CASES.map(([name]) => folderNameOf(name))).size).toBe(CASES.length);
  });

  test.each(CASES)("blocks: %s", (name, { rule }) => {
    expect(wrongReports.get(name)).toContain(rule);
  });

  test.each(CASES)("accepts the right way: %s", (name) => {
    expect(rightReports.get(name)).toBe("");
  });
});
