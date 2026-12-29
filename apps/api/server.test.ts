import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";

import { startServer } from "./server";

test("serves HTML and its assets with the correct content types and limits request size", async () => {
  using database = new Database(":memory:");
  const server = await startServer(database, crypto.randomUUID(), 0);
  const signal = AbortSignal.timeout(4000);
  try {
    const page = await fetch(server.url, { signal });
    expect(page.headers.get("content-type")).toContain("text/html");
    expect(page.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
    const html = await page.text();
    const paths = Array.from(html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g), (match) =>
      String(match.at(1)),
    );
    const assets = await Promise.all(
      Array.from(new Set(paths), (path) => fetch(new URL(path, server.url), { signal })),
    );
    expect(
      assets
        .map((asset) => asset.headers.get("content-type")?.split(";").at(0))
        .sort((a, b) => String(a).localeCompare(String(b))),
    ).toEqual(["image/svg+xml", "image/svg+xml", "image/webp", "text/css", "text/javascript"]);
    const large = await fetch(new URL("/api/login", server.url), {
      method: "POST",
      body: "x".repeat(4097),
      signal,
    });
    expect(large.status).toBe(413);
  } finally {
    await server.stop(true);
  }
});
