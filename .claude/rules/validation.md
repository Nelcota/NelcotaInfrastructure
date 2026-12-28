---
paths:
  - "**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs,vue,svelte,astro,rs,go,py,java,kt,cs,php,rb,swift,dart,c,cpp}"
---

# Validation, types and errors

## Always check for missing values

Check every value that may not exist before using it: API response, database row, URL parameter, environment variable, list item, search result.

- **TypeScript:** compare with `=== null` or `=== undefined`. Use `== null` only to cover both at once.
- **TypeScript:** do not use `if (!value)` on numbers or strings: `0` and `""` are valid and would count as missing. For the same reason, use `??` instead of `||` for defaults.
- **TypeScript:** do not use `!` (non-null assertion) or `as` to silence the compiler.
- **Rust:** use `Option` and `Result` with `?`, `match` or `ok_or`. Outside tests, do not use `unwrap()`, `expect()` or `list[i]`; use `list.get(i)`.
- Do not hide a missing value behind a made-up one. If the data is required, return a clear error.

## Missing, empty and zero are different

Decide what each case means before writing the check:

| Value                       | Meaning                    | How to check              |
| --------------------------- | -------------------------- | ------------------------- |
| `null`, `undefined`, `None` | It does not exist          | `value === null`, `match` |
| `""` or only spaces         | The person left it blank   | `value.trim() === ""`     |
| `[]`, `{}`                  | It exists and has no items | `list.length === 0`       |
| `0`, `false`                | A real answer              | Do not treat it as empty  |
| `NaN`, invalid date         | A failed conversion        | `Number.isNaN(value)`     |

- An empty list from a search is a normal result. Show the empty state; do not return an error or `null`. Functions that return lists return an empty list.
- Check for empty before using the first item, an average, a maximum or a `reduce` without an initial value.
- Do not store the same meaning in two ways, such as `null` in one row and `""` in another. Choose one.

## Clean and validate outside data

Follow this order: **normalize, validate, use, encode on output**.

- **Normalize** only what does not change the meaning: trim the ends, lowercase an email's domain, keep only the digits of a phone number. Never trim or change a password.
- **Validate** the format and the meaning: an end date must come after the start date. Say what is accepted and reject the rest; do not try to list everything that is bad.
- **Do not "clean" silently.** If a value is wrong, reject it and explain. Names such as `D'Ávila` and `José` are valid: do not strip apostrophes, accents or other alphabets.
- **Encode for the place where it goes:** parameters in SQL, text in HTML, `encodeURIComponent` in URLs, a list of arguments in commands. There is no single "sanitize" that works for everything.
- **Rich HTML from users** is the only case for an HTML sanitizer. Use a maintained library such as DOMPurify. The browser's `setHTML()` still lacks support in some browsers; check before relying on it.
- **Links:** accept only `https:`, plus `mailto:` and `tel:` when needed. Block `javascript:`.
- **Files:** check the size and the real type, not only the extension. Create the stored name yourself.
- **Spreadsheets:** in an exported CSV, neutralize cells that start with `=`, `+`, `-` or `@`.
- Limit the length before running a regular expression on outside text.

## Always check minimum and maximum

Every number, string, list or file that comes from outside has a lower **and** an upper limit, checked before use.

- Give limits a name; no loose numbers in the code.
- Decide whether the limit itself is allowed (`<` or `<=`) and test the edges: minimum, maximum, one below and one above.
- In TypeScript, `NaN` slips through `<` and `>`. Check first with `Number.isInteger` or `Number.isFinite`.
- Check for zero before dividing, and check the length before using an index.
- In Rust, use `checked_add`, `checked_mul` and similar on outside values.
- Money is always an integer in the smallest unit of the currency, such as cents, never a float.

```ts
const MIN_QUANTITY = 1;
const MAX_QUANTITY = 100;

function parseQuantity(input: unknown): number {
  if (typeof input !== "number" || !Number.isInteger(input)) {
    throw new Error("Quantity must be a whole number");
  }

  if (input < MIN_QUANTITY || input > MAX_QUANTITY) {
    throw new Error(`Quantity must be between ${MIN_QUANTITY} and ${MAX_QUANTITY}`);
  }

  return input;
}
```

```rust
const MIN_QUANTITY: u32 = 1;
const MAX_QUANTITY: u32 = 100;

fn parse_quantity(input: &str) -> Result<u32, QuantityError> {
    let quantity: u32 = input.parse().map_err(|_| QuantityError::NotANumber)?;

    if !(MIN_QUANTITY..=MAX_QUANTITY).contains(&quantity) {
        return Err(QuantityError::OutOfRange);
    }

    Ok(quantity)
}
```

## Types and errors

- TypeScript with `strict` and `noUncheckedIndexedAccess` on. No `any` or `@ts-ignore`; use `unknown` and validate.
- Outside data only gets a type after runtime validation, with the validation library the project already uses.
- Model states with unions or `enum`, not with several booleans that can contradict each other.
- Never leave a `catch` empty, not even with a comment inside, and never ignore a `Result`. Handle the error or pass it on with context.
- Every `Promise` is awaited or has its error handled.
