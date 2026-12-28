---
paths:
  - "**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs,vue,svelte,astro,rs,go,py,java,kt,cs,php,rb,swift,dart,c,cpp}"
  - "**/*.{sql,prisma,html,css,scss}"
---

# Performance rules

Think about performance while designing, and measure before optimizing. Avoiding waste is always right. Making code harder to read for speed needs a number that proves it.

## Before writing

- Ask how it behaves with 10 items, 10 thousand and 1 million. Design for the size this product can really reach.
- Find the slowest part first. It is almost always the network, the database or a large image, not a small function.

## Everywhere

- Do not repeat work inside a loop: queries, API calls, parsing, date formatters or regular expressions.
- Use a `Map` or `Set` to look things up instead of searching a list inside another loop.
- Do not load everything to use a part. Filter and paginate at the source, and stream large files.
- Cache only what is slow and repeated. Every cache has a size limit, an expiry and a clear way to be cleared. Never share one user's private data with another.

## Database

- No N+1: do not run one query per item of a list. Use a join or load everything in one query.
- Fetch only the needed columns, always with a limit. For large lists, use cursor pagination.
- Create indexes for what is filtered, joined and sorted, and confirm with `EXPLAIN`. Every index makes writes slower, so do not index everything.
- Write in batches and reuse connections from a pool.

## Server

- Do not block the main thread with heavy work, such as large JSON, images or password hashing. Use the async version, a worker or a background job.
- Use compression and cache headers. Keep responses small.

## Screen

Targets, for 75% of visits, on mobile and on desktop: LCP up to 2.5 s, INP up to 200 ms and CLS up to 0.1.

- Send less JavaScript: split by route, load heavy parts only when needed, and import only what is used.
- Images have a modern format, the right size, and `width` and `height`. Use `loading="lazy"` below the first screen, never on the main image.
- Reserve space for what arrives later, so nothing jumps.
- Avoid requests in a chain. Load data in parallel, and on the server when the framework allows it.
- Wait for a pause in typing before searching. Show only the visible part of very long lists.
- Animate only `transform` and `opacity`. Do not redraw the whole screen for a small change.
- Test on a slow network and a simple phone, not only on your computer.

## Rust

- Borrow instead of cloning when the owner lives long enough. Reserve space with `with_capacity` when the size is known.
- Measure in release mode. A debug build proves nothing about speed.

## When you optimize

Measure before and after, in the same conditions, and give both numbers. If there is no clear gain, undo it. Say when you could not measure.
