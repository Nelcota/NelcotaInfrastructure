import { readdir } from "node:fs/promises";
import { basename, dirname, join } from "node:path/posix";

/* Checks the folder rules of .claude/rules/architecture.md.
   A path that ends with "/" is a folder; any other is a file. */

export const MAX_LOOSE_FILES = 10;
export const MAX_FOLDER_DEPTH = 3;

// Made by tools, so nobody organizes them by hand.
const IGNORED_FOLDERS = new Set([
  "node_modules",
  "dist",
  "build",
  "out",
  "coverage",
  "playwright-report",
  "test-results",
  "target",
  "vendor",
]);

// A tool requires all the files in the same place.
const FOLDERS_WITHOUT_LIMIT = new Set(["migrations"]);

// Each folder directly inside these ones is a feature.
const FEATURE_PARENTS = new Set(["features", "modules", "examples"]);

// Tests here do not belong to a single file.
const SHARED_TEST_FOLDERS = new Set(["tests", "e2e", "lint"]);

const EMPTY_NAME = /^(?:utils?|helpers?|common|misc)$/i;
const TEST_FILE = /[._](?:test|spec)\.\w+$/;
const ROOT_CODE = /(?<!\.config|\.d)\.(?:[cm]?[jt]sx?|css|vue|svelte)$/;

// Rust and Python modules use "_". Frameworks start route folders with a symbol, as in "[id]".
const FOLDER_NAME = /^(?:[a-z\d]+(?:[-_][a-z\d]+)*|[[(@_$].+)$/;

function parentsOf(path: string): string[] {
  const parts = path.split("/").slice(0, -1);

  return parts.map((_, index) => parts.slice(0, index + 1).join("/"));
}

function firstWordOf(file: string): string {
  return basename(file).replace(TEST_FILE, "").split(".", 1)[0] ?? "";
}

function depthInsideFeature(folder: string): number {
  const parts = folder.split("/");
  const parentIndex = parts.findIndex((part) => FEATURE_PARENTS.has(part));

  return parentIndex === -1 ? 0 : parts.length - parentIndex - 2;
}

function findFolderNameProblem(folder: string): string | null {
  const name = basename(folder);

  if (EMPTY_NAME.test(name)) {
    return `${folder}: name it after its subject, such as "money"`;
  }

  if (!FOLDER_NAME.test(name)) {
    return `${folder}: use lowercase words with hyphens, such as "order-list"`;
  }

  return null;
}

function findSizeProblem(folder: string, files: string[]): string | null {
  const looseFiles = files.filter((file) => dirname(file) === folder && !TEST_FILE.test(file));

  if (depthInsideFeature(folder) > MAX_FOLDER_DEPTH) {
    return `${folder}: too deep, go at most ${MAX_FOLDER_DEPTH} folders inside a feature`;
  }

  if (!files.some((file) => file.startsWith(`${folder}/`))) {
    return `${folder}: empty folder, remove it`;
  }

  if (looseFiles.length > MAX_LOOSE_FILES && !FOLDERS_WITHOUT_LIMIT.has(basename(folder))) {
    return `${folder}: ${looseFiles.length} loose files, divide them by subject (maximum ${MAX_LOOSE_FILES})`;
  }

  return null;
}

function isTestAlone(file: string, files: string[]): boolean {
  if (!TEST_FILE.test(file) || file.split("/").some((part) => SHARED_TEST_FOLDERS.has(part))) {
    return false;
  }

  return !files.some(
    (other) =>
      dirname(other) === dirname(file) &&
      !TEST_FILE.test(other) &&
      firstWordOf(other) === firstWordOf(file),
  );
}

function findFileProblem(file: string, files: string[]): string | null {
  if (EMPTY_NAME.test(firstWordOf(file))) {
    return `${file}: name it after its subject, such as "money.ts"`;
  }

  if (isTestAlone(file, files)) {
    return `${file}: put it beside the file it tests`;
  }

  if (!file.includes("/") && ROOT_CODE.test(file)) {
    return `${file}: move it out of the root`;
  }

  return null;
}

export function findFolderProblems(paths: string[]): string[] {
  const files = paths.filter((path) => !path.endsWith("/"));
  const folders = [...new Set(paths.flatMap(parentsOf))];

  return [
    ...folders.flatMap((folder) => [findFolderNameProblem(folder), findSizeProblem(folder, files)]),
    ...files.map((file) => findFileProblem(file, files)),
  ].filter((problem) => problem !== null);
}

const PUBLIC_ENTRIES = new Set(["", "index", "index.server", "styles.css"]);

function modulePath(file: string) {
  const [, name, entry = ""] = file.match(/^src\/modules\/([^/]+)(?:\/(.+))?$/) ?? [];

  return { name, entry };
}

export function moduleImportProblem(file: string, specifier: string): string | null {
  if (!specifier.startsWith(".")) {
    return null;
  }

  const path = join(dirname(file), specifier)
    .replace(/[?#].*$/, "")
    .replace(/\.tsx?$/, "");
  const source = modulePath(file);
  if (source.name !== undefined && path.startsWith("src/app/")) {
    return `${file}: a module cannot depend on the application`;
  }

  const target = modulePath(path);
  if (target.name === undefined) {
    return null;
  }

  if (target.name !== source.name && !PUBLIC_ENTRIES.has(target.entry)) {
    return `${file}: use a public entry point instead of ${path}`;
  }

  const client = /^(ui\/|index\.tsx?$|contracts\.ts$)/.test(source.entry);
  if (client && /^(server\/|index\.server$)/.test(target.entry)) {
    return `${file}: server code cannot be imported by the client`;
  }

  return null;
}

export async function listProject(root: string, folder = ""): Promise<string[]> {
  const entries = await readdir(`${root}/${folder}`, { withFileTypes: true });
  const paths = await Promise.all(
    entries.map(async (entry) => {
      const path = `${folder}${entry.name}`;

      if (!entry.isDirectory()) {
        return [path];
      }

      if (entry.name.startsWith(".") || IGNORED_FOLDERS.has(entry.name)) {
        return [];
      }

      return [`${path}/`, ...(await listProject(root, `${path}/`))];
    }),
  );

  return paths.flat();
}
