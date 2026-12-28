---
paths:
  - ".github/**"
  - "CONTRIBUTING.md"
---

# Git and GitHub rules

If the repository has a `CONTRIBUTING.md`, a pull request template or a clear pattern in its history, follow that first.

## When to open a pull request

- One pull request per finished, self-contained change: one feature, one fix or one refactor, with its tests. Not one per message or per file.
- When the change is done and the checks pass, open it without waiting to be asked. Then send the user the link and a short summary in Portuguese.
- Follow-up fixes to an open pull request go to the same branch. Unrelated work gets its own branch and pull request.
- Keep it small. Around 100 changed lines is comfortable to review and 1,000 is usually too many. Split a large task into steps that each work on their own.
- If something is missing or failing, open it as a draft and say what is left.
- Never merge, push to the default branch or force-push a shared branch without the user's approval.
- If there is no Git repository or GitHub remote, tell the user. Do not create one on your own.

## Branches

Start from the updated default branch. Use `<type>/<short-description>`, in lowercase with hyphens, plus the issue number if there is one.

- Types: `feat`, `fix`, `hotfix`, `release`, `chore`.
- Right: `feat/add-pix-payment`, `fix/issue-123-duplicate-order`.
- Wrong: `update`, `new-branch`, `claude/changes`, `fix/fixes`.

## Commits

Use [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/): `<type>(<optional scope>): <description>`.

- Types: `feat`, `fix`, `docs`, `refactor`, `perf`, `test`, `build`, `ci`, `style`, `chore`.
- Write the description as an order, in lowercase, without a final period and under 72 characters: `fix(cart): prevent duplicate orders on double click`.
- Add a body only when the reason is not obvious. Explain why, not which lines changed.
- Mark a breaking change with `!` and a `BREAKING CHANGE:` footer.
- Each commit is one complete change that leaves the project working. No `wip`, `fix again` or `address comments` in the final history.

## Formatting

- Run the project's formatter and linter before each commit. With Bun: `bun run fix` and then `bun run verify`.
- Do not reformat files you did not change. A formatting-only change gets its own pull request.

## Before opening

Read the whole diff as a reviewer would. Remove secrets, debug code, unrelated files and unexpected lockfile changes. Update the docs if behavior changed.

## Title and description

The title follows the commit format, because it often becomes the commit message on merge. The description uses only the sections that have something to say:

```md
## What and why

Double clicking "Pay" created two orders. The endpoint now accepts an idempotency key and returns the first order when the key repeats.

## How to test

1. Open the cart and double click "Pay".
2. Check that only one order was created.

Closes #123
```

- Add a screenshot or video when the screen changes.
- State risks, limits and anything that was not tested.
- Only claim a test passed if you ran it.
- Reply to each review comment with what changed, or why it did not.

## Avoid AI habits in the text

- No emoji, hype or filler: `comprehensive`, `robust`, `seamless`, `enhance`, `leverage`, "This PR aims to".
- No list that repeats the diff file by file, and no bold on every line.
- No vague titles: `update code`, `improvements`, `various fixes`, `phase 1`.
- No checklist items that were not really done.
- No mention of AI in commits, branches or pull requests: no `Co-Authored-By` for an AI, no "Generated with" line and no session link.
