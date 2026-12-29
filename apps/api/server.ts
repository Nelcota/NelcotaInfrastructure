import type { Database } from "bun:sqlite";
import { join } from "node:path";

import start from "../../dist/server/server.js";
import { createAuthHandler } from "./auth/auth";
import type { Settings } from "./auth/provider";

const MAX_BODY_BYTES = 4096;
const policy = [
  "default-src 'self'",
  "style-src 'self' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "base-uri 'none'",
  "object-src 'none'",
].join("; ");

function assets() {
  const directory = join(import.meta.dir, "../../dist/client");
  const routes: Record<string, Response> = {};

  for (const path of new Bun.Glob("assets/*").scanSync(directory)) {
    const file = Bun.file(join(directory, path));
    routes["/" + path.replaceAll("\\", "/")] = new Response(file, {
      headers: {
        "cache-control": "public, max-age=31536000, immutable",
        "x-content-type-options": "nosniff",
      },
    });
  }

  return routes;
}

export async function startServer(
  database: Database,
  secret: string,
  port: number,
  options: Partial<Pick<Settings, "origin" | "sendReset">> = {},
) {
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port,
    development: false,
    maxRequestBodySize: MAX_BODY_BYTES,
    routes: assets(),
    async fetch(request, listener): Promise<Response> {
      const address = listener.requestIP(request)?.address;
      if (address === undefined || address === "") {
        return new Response(null, { status: 403 });
      }

      const handle = await ready;
      const nonce = crypto.randomUUID();
      const response = await start.fetch(request, {
        context: { nonce, authenticate: (incoming) => handle(incoming, address) },
      });

      response.headers.set(
        "content-security-policy",
        policy + "; script-src 'self' 'nonce-" + nonce + "'",
      );
      response.headers.set("referrer-policy", "no-referrer");
      response.headers.set("x-content-type-options", "nosniff");
      response.headers.set("x-frame-options", "DENY");
      response.headers.set("cache-control", "no-store");

      return response;
    },
  });

  const origin = options.origin ?? server.url.origin;
  const ready = createAuthHandler(database, { ...options, origin, secret });
  try {
    await ready;

    return server;
  } catch (error) {
    await server.stop(true);
    throw error;
  }
}
