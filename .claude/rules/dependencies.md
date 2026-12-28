---
paths:
  - "**/{package.json,pnpm-workspace.yaml,bunfig.toml,.npmrc,Cargo.toml,pyproject.toml,requirements.txt,go.mod,composer.json,Gemfile}"
---

# Dependency rules

- Before installing, confirm the exact name and repository in the library's official documentation. Being on the registry does **not** prove a package is trustworthy.
- Be suspicious of a package that is brand new, has few downloads, has no repository or is named almost like a famous one.
- Do not install a version published only hours ago. In a new project, set a waiting period of a few days: `minimumReleaseAge` in `bunfig.toml` (seconds). In projects without Bun, `minimumReleaseAge` in pnpm (minutes) or `min-release-age` in npm (days). An urgent security fix is the exception: release only that package, with `minimumReleaseAgeExcludes` in Bun, and tell the user.
- Commit the lockfile and, in CI, install exactly what it says (`bun ci`, `cargo build --locked`).
- Allow install scripts only for packages that really need them.
- Run the ecosystem's audit (`bun audit`, `cargo audit`) when changing dependencies, and report what it finds.
