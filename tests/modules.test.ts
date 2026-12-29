import { expect, test } from "bun:test";

import { listProject, moduleImportProblem } from "../lint/folders";

test.each([
  ["src/app/main.ts", "../modules/identity/server/auth"],
  ["src/modules/orders/index.server.ts", "../identity/contracts"],
  ["src/modules/identity/ui/login.tsx", "../server/provider"],
  ["src/modules/identity/ui/login.tsx", "../index.server"],
  ["src/modules/identity/complex.ts", "../../app/router"],
])("rejects a private dependency from %s to %s", (file, specifier) => {
  expect(moduleImportProblem(file, specifier)).not.toBeNull();
});

test.each([
  ["src/app/routes/index.tsx", "../../modules/identity"],
  ["src/app/routes/index.tsx", "../../modules/identity/styles.css?url"],
  ["src/app/http.ts", "../modules/identity/index.server"],
  ["src/modules/identity/ui/login.tsx", "../contracts"],
  ["src/modules/identity/index.server.ts", "./server/auth"],
  ["src/modules/orders/index.server.ts", "../identity/index.server"],
])("accepts a public or local dependency from %s to %s", (file, specifier) => {
  expect(moduleImportProblem(file, specifier)).toBeNull();
});

test("application and module runtime imports respect module boundaries", async () => {
  const root = import.meta.dir + "/..";
  const files = (await listProject(root, "src/")).filter((path) => /\.tsx?$/.test(path));
  const parser = new Bun.Transpiler({ loader: "tsx" });
  const reports = await Promise.all(
    files.map(async (file) => {
      const source = await Bun.file(root + "/" + file).text();

      return parser.scanImports(source).map((item) => moduleImportProblem(file, item.path));
    }),
  );

  expect(files).toContain("src/app/main.ts");
  expect(reports.flat().filter((issue) => issue !== null)).toEqual([]);
});
