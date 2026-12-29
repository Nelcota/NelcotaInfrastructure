import type { Database } from "bun:sqlite";
import { basename } from "node:path";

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

async function buildPage() {
  const bundle = await Bun.build({
    entrypoints: [`${import.meta.dir}/../web/login.html`],
    minify: true,
    target: "browser",
  });

  const routes: Record<string, Response> = {};
  for (const file of bundle.outputs) {
    const path = file.path.endsWith(".html") ? "/" : "/" + basename(file.path);
    routes[path] = new Response(file, {
      headers: {
        "content-security-policy": policy,
        "referrer-policy": "no-referrer",
        "x-content-type-options": "nosniff",
        "x-frame-options": "DENY",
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
  const routes = await buildPage();
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port,
    development: false,
    maxRequestBodySize: MAX_BODY_BYTES,
    routes,
    async fetch(request, listener): Promise<Response> {
      const address = listener.requestIP(request)?.address;
      if (address === undefined || address === "") {
        return new Response(null, { status: 403 });
      }

      if (new URL(request.url).pathname === "/health") {
        return new Response(null, { status: 204 });
      }

      const handle = await ready;

      return handle(request, address);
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
