import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";

import { startServer } from "./server";

test("routes API requests through Start without trusting a foreign origin", async () => {
  using database = new Database(":memory:");
  const server = await startServer(database, crypto.randomUUID(), 0);
  const signal = AbortSignal.timeout(4000);
  try {
    const health = await fetch(new URL("/health", server.url), { signal });
    expect(health.status).toBe(204);

    const session = await fetch(new URL("/api/session", server.url), { signal });
    expect(session.status).toBe(401);
    expect(session.headers.get("cache-control")).toBe("no-store");
    expect(session.headers.has("x-request-id")).toBe(true);

    const denied = await fetch(new URL("/api/register", server.url), {
      method: "POST",
      headers: { origin: "https://other.example", "content-type": "application/json" },
      body: JSON.stringify({ email: "reader@example.test", password: "a sample passphrase" }),
      signal,
    });
    expect(denied.status).toBe(403);
    expect(denied.headers.has("set-cookie")).toBe(false);
    expect(database.query("SELECT count(*) AS total FROM user").get()).toEqual({ total: 0 });
  } finally {
    await server.stop(true);
  }
});

test("serves HTML and its assets with the correct content types and limits request size", async () => {
  using database = new Database(":memory:");
  const server = await startServer(database, crypto.randomUUID(), 0);
  const signal = AbortSignal.timeout(4000);
  try {
    const page = await fetch(server.url, { signal });
    expect(page.headers.get("content-type")).toContain("text/html");
    expect(page.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
    const html = await page.text();
    expect(html).toContain("Verificando sessão");
    const nonce = page.headers
      .get("content-security-policy")
      ?.match(/nonce-([\w-]+)/)
      ?.at(1);
    expect(nonce).toBeDefined();
    expect(html).toContain('nonce="' + String(nonce) + '"');
    const paths = Array.from(html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g), (match) =>
      String(match.at(1)),
    );
    const assets = await Promise.all(
      Array.from(new Set(paths), (path) => fetch(new URL(path, server.url), { signal })),
    );
    expect(
      assets
        .map((asset) => asset.headers.get("content-type")?.split(";").at(0))
        .sort((a, b) => String(a).localeCompare(String(b))),
    ).toEqual([
      "image/svg+xml",
      "image/svg+xml",
      "image/webp",
      "text/css",
      "text/javascript",
      "text/javascript",
    ]);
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
