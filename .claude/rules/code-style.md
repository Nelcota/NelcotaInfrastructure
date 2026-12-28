---
paths:
  - "**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs,vue,svelte,astro,rs,go,py,java,kt,cs,php,rb,swift,dart,c,cpp}"
---

# Code style rules

Examples use TypeScript and Rust; elsewhere, apply the same idea with that language's own features.

## Never use `else`

This includes `else if` and Rust's `let ... else`. Handle invalid cases first, exit early, and leave the main path last, without nesting.

- **Invalid case:** `if` with `return`, `throw`, `continue` or `break`.
- **Several possible values:** `switch`, `match` or a lookup map.
- **Simple choice between two values:** a ternary in TypeScript, `match` in Rust. Never nest ternaries.

```ts
// Wrong
function getDiscount(user: User | null): number {
  if (user) {
    if (user.isPremium) {
      return 20;
    } else {
      return 5;
    }
  } else {
    return 0;
  }
}

// Right
function getDiscount(user: User | null): number {
  if (user === null) {
    return 0;
  }

  if (user.isPremium) {
    return 20;
  }

  return 5;
}
```

```rust
fn get_discount(user: Option<&User>) -> u8 {
    match user {
        None => 0,
        Some(user) if user.is_premium => 20,
        Some(_) => 5,
    }
}
```

## Always separate code with blank lines

Leave one blank line between functions, types and classes; after the imports; after each `if`, `for`, `while`, `switch` or `match` block; before a `return` that has code above it in the same block; and between steps such as fetch, validate, calculate and save.

One statement per line. Always use braces, even for a one-line `if`. Never leave two blank lines in a row. If the project has a formatter, the formatter has the last word.

## Names and clean code

- Names say what the value is: `isActive`, `totalCents`, `timeoutMs`. Follow the casing of the language and the project.
- Do not use empty names: `data`, `temp`, `info`, `handleData`, `processItem`, `Helper`, `Manager`.
- Do not put the history of the change in a name: `newUser`, `improvedSearch`, `enhancedButton`, `userServiceV2`, `page-final.tsx`. Replace the old one and keep the plain name.
- Use one word per concept. Do not mix `fetch`, `get` and `load` for the same thing.
- Comments explain **why**. Do not narrate the code, number the steps, draw banners or describe what changed.
- Prefer `const` and immutable data. Leave no dead code, commented-out code or debug logs.
- Do not create summary files such as `IMPLEMENTATION_SUMMARY.md`.
