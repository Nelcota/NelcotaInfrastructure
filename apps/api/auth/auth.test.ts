import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";

import { createAuthHandler } from "./auth";

const origin = "http://localhost:3000";
const sample = {
  email: "reader@example.test",
  password: " a long test passphrase ",
  rememberMe: true,
};

async function fixture() {
  const database = new Database(":memory:");
  const handle = await createAuthHandler(database, { origin, secret: crypto.randomUUID() });

  function request(path: string, body?: unknown, cookie = "", source = origin) {
    const headers = {
      "content-type": "application/json",
      origin: source,
      cookie,
      "x-forwarded-for": "192.0.2.80",
    };
    const options =
      body === undefined ? { headers } : { method: "POST", headers, body: JSON.stringify(body) };

    return handle(new Request(origin + "/api/" + path, options), "192.0.2.1");
  }

  return { database, request, [Symbol.dispose]: () => database.close() };
}

function sessionCookie(response: Response) {
  const cookie = response.headers
    .getSetCookie()
    .find((value) => value.includes("session_token="))
    ?.split(";")
    .at(0);
  if (cookie === undefined || cookie === "") {
    throw new Error("Expected session cookie, got status " + response.status);
  }

  return cookie;
}

test("registers without verification, persists only a password hash and revokes the session", async () => {
  using app = await fixture();
  const created = await app.request("register", sample);
  expect(created.status).toBe(200);
  expect(await created.json()).toEqual({ email: sample.email });
  const cookies = created.headers.getSetCookie().join(" ");
  expect(cookies).toMatch(/HttpOnly/i);
  expect(cookies).toMatch(/Secure;/i);
  expect(cookies).toMatch(/SameSite=Strict/i);
  expect(cookies).toMatch(/Max-Age=[1-9]/i);
  const stored = app.database
    .query<{ password: string }, []>("SELECT password FROM account LIMIT 1")
    .get();
  expect(stored?.password).toMatch(/^\$argon2id\$/);
  const cookie = sessionCookie(created);
  const profile = await app.request("session", undefined, cookie);
  expect(await profile.json()).toEqual({ email: sample.email });
  expect(profile.headers.get("cache-control")).toBe("no-store");
  expect((await app.request("logout", {}, cookie)).status).toBe(204);
  expect((await app.request("session", undefined, cookie)).status).toBe(401);
  const login = await app.request("login", {
    ...sample,
    email: " READER@example.test ",
    rememberMe: false,
  });
  expect(login.status).toBe(200);
  expect(
    login.headers.getSetCookie().find((value) => value.includes("session_token=")),
  ).not.toMatch(/Max-Age=/i);
  expect(sessionCookie(login)).not.toBe(cookie);
});

test("does not reveal whether a failed login belongs to a registered account", async () => {
  using app = await fixture();
  await app.request("register", sample);
  const wrong = await app.request("login", { ...sample, password: sample.password.trim() });
  const unknown = await app.request("login", { ...sample, email: "other@example.test" });
  expect(wrong.status).toBe(401);
  expect(unknown.status).toBe(401);
  expect(await wrong.json()).toEqual(await unknown.json());
  expect(wrong.headers.has("set-cookie")).toBe(false);
});

test("denies an expired session even with the original cookie", async () => {
  using app = await fixture();
  const cookie = sessionCookie(await app.request("register", sample));
  app.database.run("UPDATE session SET expiresAt = ?", ["2000-01-01T00:00:00.000Z"]);

  expect((await app.request("session", undefined, cookie)).status).toBe(401);
});

test("restores a remembered session after restarting with the same database and secret", async () => {
  using database = new Database(":memory:");
  const settings = { origin, secret: crypto.randomUUID() };
  const register = await createAuthHandler(database, settings);
  const response = await register(
    new Request(origin + "/api/register", {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body: JSON.stringify(sample),
    }),
    "192.0.2.1",
  );

  const restart = await createAuthHandler(database, settings);
  const request = new Request(origin + "/api/session", {
    headers: { cookie: sessionCookie(response) },
  });
  const profile = await restart(request, "192.0.2.1");

  expect(await profile.json()).toEqual({ email: sample.email });
  expect(database.query("PRAGMA user_version").get()).toEqual({ user_version: 1 });
});

test("keeps accounts separate and rejects duplicate registration", async () => {
  using app = await fixture();
  const first = sessionCookie(await app.request("register", sample));
  const other = { ...sample, email: "other@example.test" };
  const second = sessionCookie(await app.request("register", other));
  expect(
    (await app.request("register", { ...sample, email: sample.email.toUpperCase() })).status,
  ).toBe(422);
  expect(await (await app.request("session", undefined, second)).json()).toEqual({
    email: other.email,
  });
  expect((await app.request("session?userId=other", undefined, first)).status).toBe(400);
  await app.request("logout", {}, second);
  expect(await (await app.request("session", undefined, first)).json()).toEqual({
    email: sample.email,
  });
});

test("denies anonymous, tampered, cross-origin and unlisted operations", async () => {
  using app = await fixture();
  expect((await app.request("session")).status).toBe(401);
  const cookie = sessionCookie(await app.request("register", sample));
  expect((await app.request("session", undefined, cookie + "x")).status).toBe(401);
  expect((await app.request("logout", {}, cookie, "https://other.example")).status).toBe(403);
  expect((await app.request("session", undefined, cookie)).status).toBe(200);
  expect((await app.request("register", sample, "", "")).status).toBe(403);
  expect((await app.request("login")).status).toBe(405);
  expect((await app.request("auth/get-session", undefined, cookie)).status).toBe(404);
});

test("limits sign-in attempts independently of client-supplied headers", async () => {
  using app = await fixture();
  const results = await Promise.all(Array.from({ length: 6 }, () => app.request("login", sample)));
  expect(results.map((result) => result.status).sort((a, b) => a - b)).toEqual([
    401, 401, 401, 401, 401, 429,
  ]);
});

test.each([
  {},
  { ...sample, role: "admin" },
  { ...sample, password: "" },
  { ...sample, email: "' OR 1=1 --" },
  { ...sample, rememberMe: "true" },
])("rejects invalid credentials %# before creating an account", async (input) => {
  using app = await fixture();
  expect((await app.request("register", input)).status).toBe(400);
  expect(app.database.query("SELECT count(*) AS total FROM user").get()).toEqual({ total: 0 });
});
