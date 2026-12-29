/* Brings the rules of this repository to a project and keeps what the project changed.
   Git does the merge. The project records the commit it received, so the next update
   knows which differences came from here and which ones the project made. */

import { existsSync } from "node:fs";
import { resolve } from "node:path";

import { listWithGit, runGit, tryGit } from "./git.ts";

const KIT_ROOT = resolve(import.meta.dir, "..");
const VERSION_FILE = ".claude/kit-version";
const COMMIT = /^[\da-f]{40}$/;

// The tree without files that Git always knows. Compared with it, every file is new.
const EMPTY_TREE = "4b825dc642cb6eb9a060e54bf8d69288fbee4904";

const KIT_PATHS = [
  ".claude/rules",
  ".claude/settings.json",
  ".gitattributes",
  ".github/pull_request_template.md",
  ".github/workflows/verify.yml",
  ".gitignore",
  "CLAUDE.md",
  "bunfig.toml",
  "design",
  "hooks",
  "lint",
  "package.json",
  "tsconfig.json",
];

export interface UpdateReport {
  firstTime: boolean;
  changed: string[];
  /** The project and the kit changed the same lines. Git left its marks in the file. */
  conflicts: string[];
  /** Different from the kit and left as they were. Someone has to compare them. */
  untouched: string[];
}

interface Plan {
  files: string[];
  untouched: string[];
}

async function assertCleanRepository(folder: string, label: string): Promise<void> {
  const prefix = await tryGit(folder, ["rev-parse", "--show-prefix"]);

  if (!prefix.succeeded || prefix.output.trim() !== "") {
    throw new Error(
      `${label} precisa ser a pasta principal de um repositório Git: ${folder}\nSe ainda não for um, rode "git init" e faça o primeiro commit.`,
    );
  }

  if ((await runGit(folder, ["status", "--porcelain"])) !== "") {
    throw new Error(`${label} tem mudanças sem commit: ${folder}\nFaça o commit delas antes.`);
  }
}

async function assertReady(kit: string, project: string): Promise<void> {
  if (resolve(kit) === resolve(project)) {
    throw new Error("Escolha a pasta de outro projeto, não a deste repositório.");
  }

  await Promise.all([
    assertCleanRepository(kit, "O repositório das regras"),
    assertCleanRepository(project, "O projeto"),
  ]);

  // A commit of another branch can disappear, and the project could not be updated from it.
  if ((await runGit(kit, ["branch", "--show-current"])).trim() !== "main") {
    throw new Error('O repositório das regras precisa estar no "main".');
  }
}

async function readReceivedCommit(project: string): Promise<string | null> {
  const file = Bun.file(`${project}/${VERSION_FILE}`);

  if (!(await file.exists())) {
    return null;
  }

  const commit = (await file.text()).trim();

  if (!COMMIT.test(commit)) {
    throw new Error(`${VERSION_FILE} não tem um commit válido.`);
  }

  return commit;
}

async function assertKnownCommit(project: string, received: string, latest: string): Promise<void> {
  const ancestor = await tryGit(project, ["merge-base", "--is-ancestor", received, latest]);

  if (!ancestor.succeeded) {
    throw new Error(
      `O projeto recebeu a versão ${received}, que não existe neste repositório. Rode "git pull" aqui e tente de novo.`,
    );
  }
}

async function listKitFiles(project: string, commit: string): Promise<string[]> {
  return listWithGit(project, ["ls-tree", "-r", "-z", "--name-only", commit, "--", ...KIT_PATHS]);
}

/** Only adds what is missing. Nobody knows yet why the other files are different. */
async function planFirstTime(project: string, latest: string): Promise<Plan> {
  const kitFiles = await listKitFiles(project, latest);
  const existing = kitFiles.filter((file) => existsSync(`${project}/${file}`));
  const different = new Set(
    await listWithGit(project, ["diff", "--name-only", "-z", latest, "--", ...KIT_PATHS]),
  );

  return {
    files: kitFiles.filter((file) => !existing.includes(file)),
    untouched: existing.filter((file) => different.has(file)),
  };
}

/** A file that the project deleted stays deleted, such as design/ in an API. */
async function planUpdate(project: string, received: string, latest: string): Promise<Plan> {
  const [before, now, changedHere] = await Promise.all([
    listKitFiles(project, received),
    listKitFiles(project, latest),
    listWithGit(project, ["diff", "--name-only", "-z", received, "--", ...KIT_PATHS]),
  ]);
  const existing = before.filter((file) => existsSync(`${project}/${file}`));
  const untouched = existing.filter((file) => !now.includes(file) && changedHere.includes(file));
  const added = now.filter((file) => !before.includes(file));

  return {
    files: [...existing.filter((file) => !untouched.includes(file)), ...added],
    untouched,
  };
}

async function applyChanges(
  project: string,
  from: string,
  to: string,
  files: string[],
): Promise<string[]> {
  if (files.length === 0) {
    return [];
  }

  const patch = await runGit(project, [
    "diff-tree",
    "-r",
    "-p",
    "--binary",
    "--full-index",
    "--no-renames",
    from,
    to,
    "--",
    ...files,
  ]);
  // The formatter expects LF, and Git on Windows may be set to write CRLF.
  const applied = await tryGit(
    project,
    ["-c", "core.autocrlf=input", "apply", "--3way", "--allow-empty", "--whitespace=nowarn"],
    patch,
  );
  const conflicts = await listWithGit(project, ["diff", "--name-only", "-z", "--diff-filter=U"]);

  if (!applied.succeeded && conflicts.length === 0) {
    throw new Error(`O Git não conseguiu juntar as mudanças:\n${applied.problems.trim()}`);
  }

  return conflicts;
}

export async function updateProject(kit: string, project: string): Promise<UpdateReport> {
  await assertReady(kit, project);

  const latest = (await runGit(kit, ["rev-parse", "HEAD"])).trim();
  const received = await readReceivedCommit(project);

  if (received === latest) {
    return { firstTime: false, changed: [], conflicts: [], untouched: [] };
  }

  await runGit(project, ["fetch", "--quiet", "--no-tags", "--no-write-fetch-head", kit, "HEAD"]);

  if (received !== null) {
    await assertKnownCommit(project, received, latest);
  }

  const plan =
    received === null
      ? await planFirstTime(project, latest)
      : await planUpdate(project, received, latest);
  const conflicts = await applyChanges(project, received ?? EMPTY_TREE, latest, plan.files);
  const changed = await listWithGit(project, ["diff", "--cached", "--name-only", "-z"]);

  // Recording the version alone would leave a change to commit, and the next update refuses that.
  if (changed.length + conflicts.length + plan.untouched.length === 0) {
    return { firstTime: received === null, changed, conflicts, untouched: [] };
  }

  await Bun.write(`${project}/${VERSION_FILE}`, `${latest}\n`);
  await runGit(project, ["add", "--force", "--", VERSION_FILE]);

  return {
    firstTime: received === null,
    changed: changed.filter((file) => !conflicts.includes(file)),
    conflicts,
    untouched: plan.untouched,
  };
}

function describeFiles(title: string, files: string[]): string[] {
  return files.length === 0 ? [] : [`${title}\n${files.map((file) => `  ${file}`).join("\n")}`];
}

export function describeReport(report: UpdateReport): string {
  const { firstTime, changed, conflicts, untouched } = report;

  if (changed.length + conflicts.length + untouched.length === 0) {
    return "O projeto já está em dia.";
  }

  return [
    ...describeFiles(firstTime ? "Arquivos criados:" : "Arquivos atualizados:", changed),
    ...describeFiles(
      "Mudaram aqui e no projeto. Escolha o que fica em cada marca <<<<:",
      conflicts,
    ),
    ...describeFiles("Diferentes das regras atuais. Não mexi, compare à mão:", untouched),
    'Nada foi salvo no Git ainda. No projeto, rode "bun install" e "bun run verify", confira e faça o commit.',
  ].join("\n\n");
}

async function main(args: string[]): Promise<number> {
  const [project, ...others] = args;

  if (project === undefined || project.trim() === "" || others.length > 0) {
    process.stderr.write("Use: bun kit/update-project.ts <pasta do projeto>\n");

    return 2;
  }

  try {
    const report = await updateProject(KIT_ROOT, resolve(project));

    process.stdout.write(`${describeReport(report)}\n`);

    return report.conflicts.length === 0 ? 0 : 1;
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);

    return 2;
  }
}

if (import.meta.main) {
  process.exitCode = await main(Bun.argv.slice(2));
}
