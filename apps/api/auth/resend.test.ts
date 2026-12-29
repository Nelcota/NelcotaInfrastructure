import { expect, test } from "bun:test";

import { resend } from "./resend";

const address = "reader@example.test";
const link = "https://example.test/#reset=" + "a".repeat(24);
const key = "re_" + crypto.randomUUID();

test("sends a reset link through Resend with plain text and HTML", async () => {
  const send = resend(key, async (request) => {
    expect(request.url).toBe("https://api.resend.com/emails");
    expect(request.method).toBe("POST");
    expect(request.headers.get("authorization")).toBe("Bearer " + key);
    expect(request.redirect).toBe("error");
    const body: unknown = await request.json();
    expect(body).toMatchObject({
      from: "Nelcota <acesso@nelcota.com>",
      to: [address],
      subject: "Redefina sua senha da Nelcota",
    });
    expect(body).toHaveProperty("text", expect.stringContaining(link));
    expect(body).toHaveProperty("html", expect.stringContaining('href="' + link + '"'));

    return Response.json({ id: crypto.randomUUID() });
  });

  await send(address, link);
});

test("rejects missing and malformed Resend credentials", () => {
  expect(() => resend(undefined)).toThrow("RESEND_API_KEY");
  expect(() => resend("")).toThrow("RESEND_API_KEY");
  expect(() => resend("invalid")).toThrow("RESEND_API_KEY");
});

test("rejects failed deliveries and invalid success responses", async () => {
  const denied = resend(key, () => Promise.resolve(new Response(null, { status: 403 })));
  const malformed = resend(key, () => Promise.resolve(Response.json({})));

  await expect(denied(address, link)).rejects.toThrow("Resend rejected");
  await expect(malformed(address, link)).rejects.toThrow();
});
