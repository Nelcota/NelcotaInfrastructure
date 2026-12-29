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
bun run login           # builds and starts the account application at http://localhost:4174
bun run build           # generates the TanStack route tree and the client and server bundles
bun run start           # starts the already built application
bun run fix             # formats and fixes what it can
bun run verify          # build, format, linter, types and fast tests
bun run verify:browser  # tests of the screens, in the installed Edge or Chrome
```

The examples are at `/agent-test/app/app`, `/agent-test/conversation/conversation`, `/agent-test/recording/agent-test` and `/ferry-booking/isometric`.

## Modular monolith

One Bun process serves the TanStack Start application, browser assets and API on the same origin. Deploy them together. Run `bun run build` after a fresh checkout to generate the route tree in `.tanstack/` and the bundles in `dist/` before running the type checker or individual HTTP tests.

- `src/app` owns startup, the database connection, HTTP transport, the page shell and routing. It initializes each module once and supplies it to the routes through the request context.
- `src/modules/identity` owns login, registration, sessions, recovery, email delivery and the SQLite tables managed by Better Auth. Its UI uses TanStack Form and Motion. Its private Zod contracts validate data in both the browser and the server.
- `tests` exercises the assembled application and checks runtime imports between modules. Unit tests live next to their subjects.

Add each business capability under `src/modules/<name>`. Expose only its public UI in `index.ts`, server operations in `index.server.ts` and page styles in `styles.css` when needed. Call other modules through their public operations in the same process. Keep data access, providers and validation details private. Modules must not import the application or read another module's tables.

## Email and password login

Run `bun run login` and open [the login page](http://localhost:4174). Choose **Criar conta** and enter an email and a password of 15 to 128 characters. Registration starts a session immediately. There is no second factor or email verification. Treat the email as a login identifier only. Anyone can register an unused address, so it cannot prove ownership or justify access to other records.

Better Auth creates the SQLite schema on first use in `.nelcota.sqlite`. Each account stores an Argon2id password hash. The login page uses a session cookie. Without a configured secret, restarting the development server invalidates sessions but preserves accounts. Sign out with **Sair da conta**.

Choose **Esqueci minha senha** and enter the account email. The page shows the same response for registered and unknown addresses. Registered users receive a single-use link valid for 15 minutes. Saving a new password ends existing sessions. Sign in again with the new password.

Set `RESEND_API_KEY` in a private `.env.local` file or the server environment. Use a sending-only Resend key scoped to the verified domain `nelcota.com`. Mail comes from `Nelcota <acesso@nelcota.com>`. The key is required in production. Local login still works without it, but requesting a reset returns a service error. Development links open on the machine running the local app. Production links use `BETTER_AUTH_URL`. The server allows three link requests and five reset attempts per minute per client address.

For a persistent installation, use a private environment file based on `.env.example`. Set `NODE_ENV=production`, `BETTER_AUTH_URL` to the public HTTPS origin without a trailing slash, and `BETTER_AUTH_SECRET` to a stable random secret of 32 to 256 characters. Serve the loopback listener through a local HTTPS reverse proxy. The listener uses the socket address for rate limits, so clients behind the same proxy share five attempts per minute per login or registration route. The server ignores forwarded IP headers. Keep the database on persistent storage and restrict access to it.

`bun run verify` tests validation, routes, cookies, throttling and the HTTP server against isolated in-memory databases. `bun run verify:browser` covers keyboard sign-in, registration, session restoration, sign-out and a 320px viewport.

## Use it in a new project

In PowerShell, from this folder, with the path of the new project in the first line:

```powershell
$project = "D:\my-project"
git init $project
git pull
bun kit/update-project.ts $project
```

Then, in the new project:

1. In `package.json`, change `name` and `dev`. Replace the account application's `build`, `start` and `login` scripts with the commands for the new project. Keep the build step in both verification scripts. Remove dependencies and compiler types that the new project does not use.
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
