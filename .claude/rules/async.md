---
paths:
  - "**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs,vue,svelte,astro,rs,go,py,java,kt,cs,php,rb,swift,dart,c,cpp}"
---

# Async rules

## Do not make people wait for nothing

Run independent operations together. Use a sequence only when one needs the result of the other.

```ts
// Wrong: the second waits for the first for no reason
const user = await fetchUser(userId);
const orders = await fetchOrders(userId);

// Right
const [user, orders] = await Promise.all([fetchUser(userId), fetchOrders(userId)]);
```

- Use `Promise.allSettled` when one failure must not cancel the others, and handle each failure.
- Avoid `await` inside a loop, unless the order matters. For a long list, limit how many run at once; hundreds of calls together bring down the other side.
- Do not use `forEach` with an `async` function: it does not wait.
- Do not mark a function `async` if it never waits, and do not wrap a promise in `new Promise`.

## Never lose an error

- Every promise is awaited, returned or has its error handled. `void save()` and `.catch(() => {})` only hide the error.
- Use `finally` to release what you opened: connection, file, lock, timer, loading state.
- Remove listeners, timers and subscriptions when the screen or process ends.

## Timeout, cancel and retry

- Every external call has a timeout: `AbortSignal.timeout(ms)`, combined with other signals through `AbortSignal.any()`.
- Cancel work nobody needs anymore: the user left the screen or typed a new search. An old answer must never replace a newer one.
- Retry only temporary failures (network, `429`, `503`) and only operations that can repeat without duplicating. Limit the attempts, wait longer each time with some randomness, and respect `Retry-After`.

## Two things at the same time

- "Check, then write" fails when two requests arrive together. Let the database decide: unique constraint, transaction or atomic update.
- Work that takes longer than a request should last goes to a background job. Answer right away and show the progress.

## Rust

- Do not block inside `async`: use the async version, or `tokio::task::spawn_blocking` for blocking work.
- Do not hold a `std::sync::Mutex` guard across an `.await`.
- Use `tokio::try_join!` for a few operations and `JoinSet` for many. Do not drop a `JoinHandle` whose error matters.
