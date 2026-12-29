import { Database } from "bun:sqlite";

import * as z from "zod";

import { identityOptions } from "../modules/identity/index.server";
import { startServer } from "./http";

const port = 4174;
const localOrigin = `http://localhost:${port}`;

const production = Bun.env.NODE_ENV === "production";

function publicOrigin() {
  if (!production) {
    return localOrigin;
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

  return origin.data;
}

const origin = publicOrigin();
const identity = identityOptions(production);
const database = new Database(".nelcota.sqlite", { create: true });
const server = await startServer(database, port, { origin, identity });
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
