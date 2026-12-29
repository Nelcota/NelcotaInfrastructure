import { describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { findFolderProblems, listProject, MAX_FOLDER_DEPTH, MAX_LOOSE_FILES } from "./folders";

const PROJECT_ROOT = `${import.meta.dir}/..`;

function filesIn(folder: string, count: number): string[] {
  return Array.from({ length: count }, (_, index) => `${folder}/part-${index}.ts`);
}

function nestedFolder(depth: number): string {
  return `src/features/orders/${"inner/".repeat(depth)}price.ts`;
}

const BLOCKED: Record<string, { paths: string[]; problem: string }> = {
  "too many loose files": {
    paths: filesIn("src/orders", MAX_LOOSE_FILES + 1),
    problem: "src/orders: 11 loose files",
  },
  "too many folders inside a feature": {
    paths: [nestedFolder(MAX_FOLDER_DEPTH + 1)],
    problem: "src/features/orders/inner/inner/inner/inner: too deep",
  },
  "folder with capital letters": {
    paths: ["src/OrderList/price.ts"],
    problem: "src/OrderList: use lowercase",
  },
  "folder with spaces": {
    paths: ["src/order list/price.ts"],
    problem: "src/order list: use lowercase",
  },
  "folder named after nothing": {
    paths: ["src/utils/price.ts"],
    problem: "src/utils: name it after its subject",
  },
  "file named after nothing": {
    paths: ["src/orders/helpers.ts"],
    problem: "src/orders/helpers.ts: name it after its subject",
  },
  "empty folder": {
    paths: ["src/orders/", "src/price.ts"],
    problem: "src/orders: empty folder",
  },
  "test far from its file": {
    paths: ["src/orders/price.ts", "src/checks/price.test.ts"],
    problem: "src/checks/price.test.ts: put it beside the file it tests",
  },
  "code in the root": {
    paths: ["price.ts"],
    problem: "price.ts: move it out of the root",
  },
};

const ACCEPTED: Record<string, string[]> = {
  "the limit of loose files": filesIn("src/orders", MAX_LOOSE_FILES),
  "tests above the limit of loose files": [
    ...filesIn("src/orders", MAX_LOOSE_FILES),
    "src/orders/part-0.test.ts",
  ],
  "the limit of folders inside a feature": [nestedFolder(MAX_FOLDER_DEPTH)],
  "many migrations": filesIn("src/database/migrations", MAX_LOOSE_FILES + 1),
  "the route folders of a framework": [
    "src/app/[orderId]/page.tsx",
    "src/app/(shop)/page.tsx",
    "src/app/@modal/page.tsx",
  ],
  "a snake_case module": ["src/order_items/price.rs"],
  "a folder that only holds folders": ["src/", "src/orders/", "src/orders/price.ts"],
  "a test beside its file": ["src/price.ts", "src/price.test.ts"],
  "a browser test beside its screen": ["src/orders-page.tsx", "src/orders-page.browser.test.tsx"],
  "a test that crosses features": ["tests/checkout.test.ts"],
  "configuration in the root": ["package.json", "vite.config.ts", "README.md"],
};

describe("folders", () => {
  test("this project is organized", async () => {
    expect(findFolderProblems(await listProject(PROJECT_ROOT))).toEqual([]);
  });

  test("the list of the project has its files, without the installed packages", async () => {
    const paths = await listProject(PROJECT_ROOT);

    expect(paths).toContain("lint/folders.ts");
    expect(paths.filter((path) => path.startsWith("node_modules"))).toEqual([]);
  });

  test("the list of the project leaves out what a build creates", async () => {
    const folder = await mkdtemp(join(tmpdir(), "folders-"));

    try {
      await Promise.all(
        ["src/price.ts", "build/a_B.js", "out/a.js", "test-results/a.png"].map(async (file) =>
          Bun.write(join(folder, file), ""),
        ),
      );

      expect(await listProject(folder)).toEqual(["src/", "src/price.ts"]);
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  });

  test("an empty project has no problem", () => {
    expect(findFolderProblems([])).toEqual([]);
  });

  test.each(Object.entries(BLOCKED))("blocks: %s", (_name, { paths, problem }) => {
    const problems = findFolderProblems(paths);

    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain(problem);
  });

  test.each(Object.entries(ACCEPTED))("accepts: %s", (_name, paths) => {
    expect(findFolderProblems(paths)).toEqual([]);
  });
});
