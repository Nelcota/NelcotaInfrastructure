# Documentation and deprecated code

## Documentation before memory

What AI learned in training is out of date. For any library, framework, API, CLI or external service, **look it up before writing**.

1. Find the real version in the lockfile, `package.json`, `Cargo.toml` or with `--version`.
2. Open the official documentation **for that version**. If there is none, read the types and source of the installed package.
3. For a new project or dependency, look up the current stable version. Do not use the number you remember.
4. Before a major upgrade, read the migration guide and the changelog.
5. Prefer the official source. For a blog, forum or AI answer, check its date and version.
6. When you finish, say which pages you used and for which version.

If you cannot reach the documentation, say so and mark what is unconfirmed. Never invent a function, option or parameter. If something fails twice, stop guessing and go back to the documentation. Stable language basics, such as `if` or `map`, need no lookup.

## Nothing deprecated

- Never write new code with a deprecated function, option, package or syntax, even if it still works.
- In the code you are changing, replace what is deprecated with the substitute named in the official documentation.
- Outside that code, do not touch it: list what you found at the end, with file and substitute.
- Read the warnings from the build, tests and install. A `deprecated` warning is a problem to solve; never hide it.
- Do not adopt an abandoned or archived package, or a language or framework version without support.
- When you replace a solution, remove the old one completely: code, dependency, configuration and types.
- If there is no substitute yet, explain why in a comment and tell the user.
- Let the tools enforce it: `bun lint` already blocks deprecated code in TypeScript. In Rust, run `cargo clippy -- -D deprecated`.
