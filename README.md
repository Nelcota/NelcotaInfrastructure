# Nelcota Infrastructure

Development rules for projects written with Claude Code, and the checks that enforce them.

The rules have two layers: the text guides the writing, and the checks block what a machine can see.

## What is here

| Path                         | What it does                                                       |
| ---------------------------- | ------------------------------------------------------------------ |
| `CLAUDE.md`                  | The rules that always apply                                        |
| `.claude/rules/`             | The details of each subject, loaded when they matter               |
| `.claude/settings.json`      | Blocks secrets, asks before destructive commands, runs the check   |
| `bunfig.toml`                | The linter and formatter rules                                     |
| `lint/`                      | The tests of the linter rules, and the checks of folders and CSS   |
| `hooks/`                     | Runs `bun run verify` when Claude finishes a turn                  |
| `design/`                    | Colors, sizes and base styles of the house, with the contrast test |
| `.github/`, `.gitattributes` | The same check on every pull request, and its template             |
| `kit/`                       | The command that brings these rules to a project and updates them  |
| `examples/`                  | Approved screens, to look at. Do not copy them to a product        |

## Commands

It needs [Bun](https://bun.com) 1.5 or later.

```sh
bun install             # once
bun run dev             # opens the examples at http://localhost:4173
bun run fix             # formats and fixes what it can
bun run verify          # format, linter, types and fast tests
bun run verify:browser  # tests of the screens, in the installed Edge or Chrome
```

The examples are at `/agent-test/app/app`, `/agent-test/conversation/conversation`, `/agent-test/recording/agent-test` and `/ferry-booking/isometric`.

## Use it in a new project

In PowerShell, from this folder, with the path of the new project in the first line:

```powershell
$project = "D:\my-project"
git init $project
git pull
bun kit/update-project.ts $project
```

Then, in the new project:

1. In `package.json`, change `name` and `dev`, and remove `lucide` if there are no icons.
2. Delete `design/` if the project has no screen or already has a design system.
3. Run `bun install` and `bun run verify`. It must pass before the first commit.

## Update a project

Run the same command again, from this folder:

```powershell
git pull
bun kit/update-project.ts D:\my-project
```

- It brings only what changed here since the last time and keeps what the project changed.
- What the project deleted stays deleted.
- When both changed the same lines, Git marks them with `<<<<<<<` in the file. Choose what stays.
- It never commits. Run `bun install` and `bun run verify` in the project, review and then commit. To give up before that, run `git restore --staged --worktree .` in the project. The project had no other change, because the command refuses to start when there is one.

The project keeps the version it received in `.claude/kit-version`. Commit that file and do not edit it.

## Use it in a project that already exists

Run the same command. The first time, it creates only the files that are missing and lists the ones that are different, without touching them. Join those by hand:

- **`package.json`:** add the `fix`, `verify` and `verify:browser` scripts and the development packages.
- **`bunfig.toml`:** start with a few rules and turn on the others little by little. All at once, old code gives hundreds of errors.
- **`lint/folders.ts`:** put the folders that the framework requires in the lists at the top.
- **Without Bun:** make `hooks/verify-on-stop.ts` run the project's own check.

With Tailwind, the classes use the tokens without naming them, so the test of unused tokens in `design/tokens.test.ts` does not work for its theme.

## On GitHub

The check only warns. By itself, it does not stop anyone from merging a pull request that failed or pushing straight to `main`.

To block that, open **Settings > Rules > Rulesets** in the repository, create a rule for `main`, require a pull request and require the `verify` check. GitHub offers this in public repositories, and in private ones only on a paid plan. Without it, wait for the check to pass before merging.

## Limits

- The permission rules stop the usual form of a command, not every way to write it. They reduce accidents and do not replace backups or branch protection.
- A script can still read a file that Claude cannot open. Keep production secrets out of the development computer.
- The checks run on TypeScript, JavaScript and CSS. For Rust, the commands are in `CLAUDE.md` and nothing runs them automatically yet.
