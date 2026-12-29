---
paths:
  - "**/*.{test,spec}.*"
  - "**/*_test.*"
  - "**/{test,tests,__tests__,e2e}/**"
---

# Testing rules

- Test what the code does for whoever uses it, not how it is written inside. Changing the inside without changing the result must not break a test.
- Cover the main path, the edges (minimum, maximum, empty, missing), the errors and what must be forbidden: signed out, as another user, repeated request.
- See the test fail before trusting it. A test that never failed may be testing nothing.
- When fixing a bug, first write the test that reproduces it.
- Each test runs alone and in any order. No real clock, network or randomness: control them in the test.
- Replace only what is outside your control, such as a payment API. Prefer a real test database to a fake one.
- The name says the situation and the result: `rejects a booking when the ferry is full`.
- **Never** delete, skip or loosen a test just to make it pass. If the test is wrong, explain why before changing it.
- Do not write tests only to raise the coverage number.
- Use invented data, never copies from production.
- A test that sometimes fails has a bug, in it or in the code. Find the cause; do not repeat the test until it passes.

## Which test for which part

Choose the fastest test that would fail if that part broke. Many tests of rules, some of parts working together and a few of the whole path. What a fast test already proves is not repeated in the browser.

| Part                                       | Test                                                                              | File                 |
| ------------------------------------------ | --------------------------------------------------------------------------------- | -------------------- |
| Business rule, calculation, validation     | Calls the function, without screen, network or database                           | `price.test.ts`      |
| Route, permission, query, queue            | Calls the real route, with a real test database                                   | `orders-api.test.ts` |
| Screen                                     | Opens it in a browser and uses it as a person would                               | `*.browser.test.ts`  |
| Path that crosses features, such as buying | The same, from the first page to the last                                         | in `tests/`          |
| Service of another company                 | A small server in the test gives its answers: right, wrong, slow and down         | with who calls it    |
| Answer written by AI                       | A fixed answer tests the code around it; the quality of the model is tested apart | with who calls it    |

## Test data

- One function creates each record with valid values, and the test changes only what matters to it: `createOrder({ status: "paid" })`.
- It lives in the feature, in a file such as `order-sample.ts`. Create it at the second test that needs the same record. The product never imports it.
- No big shared file of records: a change for one test breaks the others.

## Database

- Use the same database and version as production, created by the project's own migrations.
- Its address comes from a variable only for tests. Before cleaning anything, confirm that the name says it is a test database, and stop if it does not.
- Each test creates its own records and leaves nothing behind: a transaction undone at the end or, when the code opens its own transactions, a separate database or schema.

## Screens

Use `Bun.WebView`, which comes with Bun and opens the Edge or Chrome already installed. It is experimental: read its page in the documentation of the installed version. When the project needs Firefox, Safari on Windows or a recording of each step, suggest Playwright. The model is `examples/agent-test/app/app.browser.test.ts`, in the repository of the rules. A project that copied only the rules does not have it.

- Cover the main path, an empty or error state, the keyboard and a phone 320px wide.
- Find things as a person does: text, label, address, keyboard. Without any of these, use an `id`, never a style class.
- Wait for what should appear, with a limit. Never wait a fixed time. When the page has a timer, move its clock.
- Close the network to other sites, and never use the browser that the person has open: pass `argv`, or `url: false`.
- Fail when the page throws an error, even if it looks right.
- Set the size with `resize()` and confirm `innerWidth`: the constructor does not go as narrow as a phone. Look for elements past the edge, because a page that hides them never scrolls sideways.

## When each one runs

- `bun run verify` runs all but the browser tests, at each turn. It must stay fast.
- `bun run verify:browser` runs the browser tests. Run it when the change reaches a screen, and before opening a pull request.
- GitHub runs both on every pull request.
- Tests that call a paid service or a real AI model have their own command and never block a pull request.
