import { Database } from "bun:sqlite";

import * as z from "zod";

import { resend } from "./auth/resend";
import { startServer } from "./server";

const port = 4174;
const localOrigin = `http://localhost:${port}`;

function configuration() {
  const production = Bun.env.NODE_ENV === "production";
  const configuredSecret = production
    ? Bun.env.BETTER_AUTH_SECRET
    : (Bun.env.BETTER_AUTH_SECRET ?? crypto.randomUUID());
  const secret = z.string().min(32).max(256).regex(/\S/).safeParse(configuredSecret);
  if (!secret.success) {
    throw new Error("Set BETTER_AUTH_SECRET to a random secret of 32 to 256 characters.");
  }

  if (!production) {
    return { origin: localOrigin, secret: secret.data };
  }

  const origin = z
    .string()
    .min(9)
    .max(2048)
    .pipe(z.url({ protocol: /^https$/ }))
    .safeParse(Bun.env.BETTER_AUTH_URL);
  if (!origin.success || new URL(origin.data).origin !== origin.data) {
    throw new Error("Set BETTER_AUTH_URL to the public HTTPS origin.");
  }

  return { origin: origin.data, secret: secret.data };
}

const { origin, secret } = configuration();
const key = Bun.env.RESEND_API_KEY;
const mail =
  key === undefined && Bun.env.NODE_ENV !== "production" ? {} : { sendReset: resend(key) };
const database = new Database(".nelcota.sqlite", { create: true });
const server = await startServer(database, secret, port, { origin, ...mail });
process.stdout.write(`Listening at ${origin}\n`);

function stop() {
  server
    .stop()
    .then(() => database.close())
    .catch((error: unknown) => {
      console.error("Shutdown failed", error instanceof Error ? error.name : "UnknownError");
      process.exitCode = 1;
    });
}

process.once("SIGINT", stop);
process.once("SIGTERM", stop);
