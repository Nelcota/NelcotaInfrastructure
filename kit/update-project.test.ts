import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { existsSync } from "node:fs";
import { cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runGit } from "./git.ts";
import { describeReport, updateProject } from "./update-project.ts";

const RULES = ".claude/rules/style.md";
const TEN_LINES = Array.from({ length: 10 }, (_, index) => `line ${index}`);

// Each test starts many Git processes, which take long on a busy computer.
setDefaultTimeout(30_000);

let folder = "";

function withLine(index: number, text: string): string {
  return `${TEN_LINES.with(index, text).join("\n")}\n`;
}

async function commit(repository: string, files: Record<string, string>): Promise<void> {
  await Promise.all(
    Object.entries(files).map(async ([file, text]) => Bun.write(join(repository, file), text)),
  );
  await runGit(repository, ["add", "--all"]);
  await runGit(repository, [
    "-c",
    "user.name=Test",
    "-c",
    "user.email=test@example.com",
    "-c",
    "commit.gpgsign=false",
    "commit",
    "--quiet",
    "--message",
    "change",
  ]);
}

/** Git takes long to start on Windows, so each test copies repositories that are ready. */
async function copyOf(state: "empty" | "updated"): Promise<{ kit: string; project: string }> {
  const copy = await mkdtemp(join(folder, "test-"));
  const [kit, project] = [join(copy, "kit"), join(copy, "project")];

  await Promise.all([
    cp(join(folder, "kit"), kit, { recursive: true }),
    cp(join(folder, state), project, { recursive: true }),
  ]);

  return { kit, project };
}

async function read(project: string, file: string): Promise<string> {
  return Bun.file(join(project, file)).text();
}

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), "kit-"));

  const [kit, empty, updated] = [
    join(folder, "kit"),
    join(folder, "empty"),
    join(folder, "updated"),
  ];

  await Promise.all(
    [kit, empty, updated].map(async (repository) =>
      runGit(folder, ["init", "--quiet", "--initial-branch=main", repository]),
    ),
  );
  await commit(kit, {
    [RULES]: withLine(0, "line 0"),
    "design/tokens.css": ":root {}\n",
    "examples/screen.html": "<p>Example</p>\n",
  });
  await updateProject(kit, updated);
  await commit(updated, {});
});

afterAll(async () => {
  await rm(folder, { recursive: true, force: true });
});

describe.concurrent("first time", () => {
  test("adds the rules to an empty project, without the examples", async () => {
    const { kit, project } = await copyOf("empty");

    const report = await updateProject(kit, project);

    expect(report).toEqual({
      firstTime: true,
      changed: [RULES, "design/tokens.css"],
      conflicts: [],
      untouched: [],
    });
    expect(existsSync(join(project, "examples"))).toBe(false);
  });

  test("keeps a file that the project already has and says that it is different", async () => {
    const { kit, project } = await copyOf("empty");

    await commit(project, { [RULES]: "own rules\n" });

    const report = await updateProject(kit, project);

    expect(report.untouched).toEqual([RULES]);
    expect(await read(project, RULES)).toBe("own rules\n");
  });

  test("does not mention a file that is already equal", async () => {
    const { kit, project } = await copyOf("empty");

    await commit(project, { [RULES]: withLine(0, "line 0") });

    expect((await updateProject(kit, project)).untouched).toEqual([]);
  });

  test("writes LF even when Git is set to write CRLF", async () => {
    const { kit, project } = await copyOf("empty");

    await runGit(project, ["config", "core.autocrlf", "true"]);
    await updateProject(kit, project);

    expect(await read(project, RULES)).not.toContain("\r");
  });
});

describe.concurrent("update", () => {
  test("brings what changed and leaves a project that can be committed", async () => {
    const { kit, project } = await copyOf("updated");

    await commit(kit, { [RULES]: withLine(0, "new"), ".claude/rules/more.md": "more\n" });

    const report = await updateProject(kit, project);
    await commit(project, {});
    await runGit(project, ["fsck", "--strict"]);

    expect(report.changed).toEqual([".claude/rules/more.md", RULES]);
    expect(await read(project, ".claude/kit-version")).toBe(
      await runGit(kit, ["rev-parse", "HEAD"]),
    );
    expect(await read(project, RULES)).toBe(withLine(0, "new"));
  });

  test("keeps what the project changed in the same file", async () => {
    const { kit, project } = await copyOf("updated");

    await commit(project, { [RULES]: withLine(9, "own") });
    await commit(kit, { [RULES]: withLine(0, "new") });

    const report = await updateProject(kit, project);

    expect(report.conflicts).toEqual([]);
    expect(await read(project, RULES)).toBe(
      `${TEN_LINES.with(0, "new").with(9, "own").join("\n")}\n`,
    );
  });

  test("marks the lines that both changed", async () => {
    const { kit, project } = await copyOf("updated");

    await commit(project, { [RULES]: withLine(0, "own") });
    await commit(kit, { [RULES]: withLine(0, "new") });

    const report = await updateProject(kit, project);
    const text = await read(project, RULES);

    expect(report.conflicts).toEqual([RULES]);
    expect(report.changed).toEqual([]);
    expect(text).toContain("own");
    expect(text).toContain("new");
    expect(text).toContain("<<<<<<<");
  });

  test("does not bring back what the project deleted", async () => {
    const { kit, project } = await copyOf("updated");

    await rm(join(project, "design"), { recursive: true });
    await commit(project, {});
    await commit(kit, { "design/tokens.css": ":root { --a: 1; }\n" });

    const report = await updateProject(kit, project);

    expect(report.changed).toEqual([]);
    expect(existsSync(join(project, "design"))).toBe(false);
  });

  test("leaves nothing to commit when only the examples changed", async () => {
    const { kit, project } = await copyOf("updated");

    await commit(kit, { "examples/screen.html": "<p>Other</p>\n" });

    expect(describeReport(await updateProject(kit, project))).toBe("O projeto já está em dia.");
    expect(await runGit(project, ["status", "--porcelain"])).toBe("");
  });

  test("does nothing the second time", async () => {
    const { kit, project } = await copyOf("updated");

    await commit(kit, { [RULES]: withLine(0, "new") });
    await updateProject(kit, project);
    await commit(project, {});

    expect(describeReport(await updateProject(kit, project))).toBe("O projeto já está em dia.");
    expect(await runGit(project, ["status", "--porcelain"])).toBe("");
  });
});

describe.concurrent("a file that left the rules", () => {
  test("leaves the project too", async () => {
    const { kit, project } = await copyOf("updated");
    await rm(join(kit, "design"), { recursive: true });
    await commit(kit, {});

    await updateProject(kit, project);

    expect(existsSync(join(project, "design/tokens.css"))).toBe(false);
  });

  test("stays when the project had changed it", async () => {
    const { kit, project } = await copyOf("updated");
    await rm(join(kit, "design"), { recursive: true });
    await commit(kit, {});

    await commit(project, { "design/tokens.css": ":root { --own: 1; }\n" });

    const report = await updateProject(kit, project);

    expect(report.untouched).toEqual(["design/tokens.css"]);
    expect(await read(project, "design/tokens.css")).toBe(":root { --own: 1; }\n");
  });
});

describe.concurrent("refuses", () => {
  test("a project with changes that were not committed", async () => {
    const { kit, project } = await copyOf("empty");

    await Bun.write(join(project, "work.ts"), "unsaved\n");

    await expect(updateProject(kit, project)).rejects.toThrow("mudanças sem commit");
  });

  test("a folder that is not a repository", async () => {
    const { kit, project } = await copyOf("empty");

    await expect(updateProject(kit, join(project, ".."))).rejects.toThrow("repositório Git");
  });

  test("a folder inside a repository", async () => {
    const { kit, project } = await copyOf("empty");

    await commit(project, { "src/main.ts": "\n" });

    await expect(updateProject(kit, join(project, "src"))).rejects.toThrow("repositório Git");
  });

  test("this repository as the project", async () => {
    const { kit } = await copyOf("empty");

    await expect(updateProject(kit, kit)).rejects.toThrow("outro projeto");
  });

  test("rules that are not in main", async () => {
    const { kit, project } = await copyOf("empty");

    await runGit(kit, ["switch", "--quiet", "--create", "draft"]);

    await expect(updateProject(kit, project)).rejects.toThrow("main");
  });

  test.each([
    { problem: "text that is not a commit", version: "--upload-pack=x", message: "commit válido" },
    { problem: "a commit that does not exist", version: "a".repeat(40), message: "git pull" },
  ])("a recorded version with $problem", async ({ version, message }) => {
    const { kit, project } = await copyOf("empty");

    await commit(project, { ".claude/kit-version": version });

    await expect(updateProject(kit, project)).rejects.toThrow(message);
  });
});
