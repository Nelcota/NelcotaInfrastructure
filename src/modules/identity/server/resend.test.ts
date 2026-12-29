import { expect, test } from "bun:test";

import { resend } from "./resend";

const address = "reader@example.test";
const link = "https://example.test/#reset=" + "a".repeat(24);
const key = "re_" + crypto.randomUUID();

test("sends a reset link through Resend with plain text and HTML", async () => {
  let body: unknown;
  let headers = new Headers();
  const provider = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    routes: {
      "/emails": {
        POST: async (request) => {
          headers = request.headers;
          body = await request.json();

          return Response.json({ id: crypto.randomUUID() });
        },
      },
    },
  });
  try {
    const send = resend(key, provider.url.origin);
    await send(address, link);
  } finally {
    await provider.stop(true);
  }

  expect(headers.get("authorization")).toBe("Bearer " + key);
  expect(headers.get("idempotency-key")).toBeString();

  expect(body).toMatchObject({
    from: "Nelcota <acesso@nelcota.com>",
    to: [address],
    subject: "Redefina sua senha da Nelcota",
  });
  expect(body).toHaveProperty("text", expect.stringContaining(link));
  expect(body).toHaveProperty("html", expect.stringContaining('href="' + link + '"'));
});

test("rejects missing and malformed Resend credentials", () => {
  expect(() => resend(undefined)).toThrow("RESEND_API_KEY");
  expect(() => resend("")).toThrow("RESEND_API_KEY");
  expect(() => resend("invalid")).toThrow("RESEND_API_KEY");
});

test("rejects failed deliveries and invalid success responses", async () => {
  const provider = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    routes: {
      "/denied/emails": new Response(null, { status: 403 }),
      "/malformed/emails": Response.json({}),
      "/redirect/emails": Response.redirect("/accepted"),
      "/accepted": Response.json({ id: crypto.randomUUID() }),
    },
  });
  try {
    const denied = resend(key, provider.url.origin + "/denied");
    const malformed = resend(key, provider.url.origin + "/malformed");
    const redirected = resend(key, provider.url.origin + "/redirect");

    await expect(redirected(address, link)).rejects.toThrow();
    await expect(denied(address, link)).rejects.toThrow("Resend rejected");
    await expect(malformed(address, link)).rejects.toThrow();
  } finally {
    await provider.stop(true);
  }
});
