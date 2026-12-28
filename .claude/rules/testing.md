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
- Many fast tests for the rules, some for the parts working together and a few complete ones for what cannot break, such as login and payment.
- **Never** delete, skip or loosen a test just to make it pass. If the test is wrong, explain why before changing it.
- Do not write tests only to raise the coverage number.
- Use invented data, never copies from production.
