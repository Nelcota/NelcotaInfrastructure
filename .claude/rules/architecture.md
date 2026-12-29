---
paths:
  - "**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs,vue,svelte,astro,rs,go,py,java,kt,cs,php,rb,swift,dart,c,cpp}"
---

# Architecture rules

Use the simplest structure that keeps each part easy to find, read, test and change.

## Single responsibility (SRP)

- Each function, file and module has one reason to change. Keep together what changes together; separate what changes for different reasons.
- If a function's name needs "and", split it. Keep business rules apart from screen, database and external API code.
- Limits that the linter blocks: 4 parameters, 60 lines per function, 10 paths through it and 3 levels of nesting. When a function passes one, separate a part that has its own meaning; do not cut it in the middle.
- A file has at most 400 lines, without counting blank lines and comments. Divide it by subject before that.
- SRP is not one function per file. Do not split pieces that always change together or that only make sense when read together.

## No overengineering

- Build only what today's task needs. No interface, factory, wrapper, layer or option without a problem that exists now.
- A business rule lives in exactly one place. Code that only looks alike can repeat until the third use.
- Start with one application split into modules. A microservice, queue or cache needs a measured reason.
- Between two solutions that work, pick the one with fewer parts. If you think the bigger one is needed, explain why and ask first.
- When there is a real problem to solve, `patterns.md` goes from the problem to the simplest solution.

## Organization

- Group by feature, not by file type: `orders/` holds its own screen, rules, data access and tests.
- One feature uses another only through what it offers for that, never through its inner files, with no circular dependencies.
- Authentication, logging, error handling and configuration live in one shared place. Everything else stays inside its feature until it really has to be shared.
- No dumping grounds such as `utils`, `common` or `misc`. Name the file after its subject: `money.ts`, `dates.ts`.
- In an existing project, keep its structure. Suggest a reorganization; do not do it without approval.

## Folders

First look up the folder structure in the official documentation of the framework, for the installed version. What it requires comes first. Use the models below for the rest, and create only the folders that today's task needs.

**Front end**

```text
src/
  app/              entry point, routes, page frame
  features/
    orders/         screen, components, rules, API calls, styles and tests of orders
    customers/
  components/       used by two or more features: button, dialog, table
design/             tokens and base styles, at the root
```

**Back end**

```text
src/
  main.ts           starts the server
  features/
    orders/         routes, validation, rules, database access and tests of orders
    customers/
  auth/             login, sessions and permissions
  database/         connection and migrations
  config.ts         reads and validates the environment variables
```

**Both in one repository**

```text
apps/
  web/              front end, with the structure above
  api/              back end, with the structure above
packages/
  contracts/        request and response schemas that both sides use to validate
```

- List the files before creating them. If a feature will have more than 10, divide it from the start: moving files later breaks the imports.
- Create `packages/` only when two apps really share something.
- One file needs no folder. Create the folder at the second file about the same subject. Small screens with a single file each can share `pages/`.
- With more than 10 loose files, divide the folder by subject. Tests do not count. This does not apply to a folder that a tool requires, such as `migrations/`.
- Go at most 3 folders deep inside a feature.
- What only one feature uses stays inside it, style included. Move it up when a second one needs it, to the closest folder that holds both.
- The test sits beside the file it tests: `price.ts` and `price.test.ts`. A test that opens a browser ends in `.browser.test.ts`. Tests that cross several features go in `tests/`, at the root.
- Name folders in lowercase, with hyphens, after the subject. Follow the language or the framework when it asks for something else, such as `order_items` in Rust or `[id]` in a route. The name must say what is inside without opening it.
- The root holds only configuration, documentation and the main folders.
- When you move files, update every import, script, configuration and document that names the old path, and leave no empty folder behind.

`lint/folders.test.ts` blocks what a machine can see: loose files, depth, names, empty folders, tests far from their file and code in the root. If a tool requires a different folder, add it to the lists at the top of `lint/folders.ts`, with the reason. Never raise a limit just to pass.

`examples/agent-test/` shows this in practice: `agent/` is shared by the three screens, and `app/` divides a complete system into `cases/`, `pages/`, `layout/`, `state/` and `elements/`.
