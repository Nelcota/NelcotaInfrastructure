import type { Database } from "bun:sqlite";

import * as z from "zod/mini";

import { account, credentials, passwordReset } from "../../../packages/contracts/account";
import { provider, type Settings } from "./provider";

const endpoints = new Map([
  ["/api/login", "/sign-in/email"],
  ["/api/register", "/sign-up/email"],
  ["/api/session", "/get-session"],
  ["/api/logout", "/sign-out"],
  ["/api/recover", "/request-password-reset"],
  ["/api/reset", "/reset-password"],
]);

const identity = z.object({ user: z.object({ email: account.shape.email }) });
const noFields = z.strictObject({});
const actions = new Map<string, z.ZodMiniType>([
  ["/sign-out", noFields],
  ["/request-password-reset", account],
  ["/reset-password", passwordReset],
]);

function failure(status: number, code: string, message: string, field: string | null = null) {
  return Response.json({ code, message, field }, { status });
}

async function readAction(request: Request, path: string) {
  if (request.headers.get("content-type")?.split(";").at(0) !== "application/json") {
    return failure(415, "FORMAT", "Send JSON.");
  }

  const input: unknown = await request.json().catch(() => null);
  const schema = actions.get(path);
  if (schema !== undefined) {
    const parsed = schema.safeParse(input);

    return parsed.success ? parsed.data : failure(400, "BODY", "Invalid request body.");
  }

  const parsed = credentials.safeParse(input);
  if (!parsed.success) {
    const field = parsed.error.issues.at(0)?.path?.at(0);

    return failure(
      400,
      "CREDENTIALS",
      "Check your email and password.",
      typeof field === "string" ? field : null,
    );
  }

  if (path === "/sign-up/email") {
    // Better Auth requires a display name. This application only collects the email.
    return { ...parsed.data, name: "Member" };
  }

  return parsed.data;
}

function providerFailure(response: Response, path: string) {
  if (response.status === 429) {
    return failure(429, "LIMIT", "Too many attempts. Try again in a minute.");
  }

  if (response.status === 401) {
    return failure(401, "DENIED", "Authentication failed.");
  }

  if (response.status === 422 && path === "/sign-up/email") {
    return failure(422, "REGISTRATION", "Cannot create this account.");
  }

  if (path === "/reset-password" && response.status === 400) {
    return failure(400, "RESET_LINK", "Invalid or expired reset link.");
  }

  return failure(503, "UNAVAILABLE", "Please try again later.");
}

async function filterResponse(response: Response, path: string) {
  if (!response.ok) {
    return providerFailure(response, path);
  }

  const headers = new Headers();
  for (const cookie of response.headers.getSetCookie()) {
    headers.append("set-cookie", cookie);
  }

  if (actions.has(path)) {
    return new Response(null, { status: 204, headers });
  }

  const result: unknown = await response.json();
  if (result === null) {
    return failure(401, "DENIED", "Authentication required.");
  }

  const { user } = identity.parse(result);

  return Response.json(user, { headers });
}

type Handler = Awaited<ReturnType<typeof provider>>;

async function dispatch(request: Request, address: string, origin: string, handler: Handler) {
  const url = new URL(request.url);
  const path = endpoints.get(url.pathname);
  if (path === undefined) {
    return failure(404, "ROUTE", "Unknown operation.");
  }

  if (url.search !== "") {
    return failure(400, "QUERY", "No query parameters allowed.");
  }

  const method = path === "/get-session" ? "GET" : "POST";
  if (request.method !== method) {
    return failure(405, "METHOD", "Method not allowed.");
  }

  const headers = new Headers({
    "x-client-ip": address,
    cookie: request.headers.get("cookie") ?? "",
  });
  const options: RequestInit = { method, headers };
  if (method === "POST") {
    if (request.headers.get("origin") !== origin) {
      return failure(403, "ORIGIN", "Request origin denied.");
    }

    const action = await readAction(request, path);
    if (action instanceof Response) {
      return action;
    }

    headers.set("origin", origin);
    headers.set("content-type", "application/json");
    options.body = JSON.stringify(action);
  }

  const response = await handler(new Request(origin + "/api/auth" + path, options));

  return filterResponse(response, path);
}

export async function createAuthHandler(database: Database, settings: Settings) {
  const handler = await provider(database, settings);

  return async (request: Request, address: string) => {
    const requestId = crypto.randomUUID();
    const response = await dispatch(request, address, settings.origin, handler).catch(
      (error: unknown) => {
        console.error(
          JSON.stringify({
            requestId,
            error: error instanceof Error ? error.name : "UnknownError",
          }),
        );

        return failure(503, "UNAVAILABLE", "Please try again later.");
      },
    );
    const operation = endpoints.get(new URL(request.url).pathname) ?? "unknown";
    console.warn(JSON.stringify({ requestId, operation, status: response.status }));
    response.headers.set("x-request-id", requestId);
    response.headers.set("cache-control", "no-store");
    response.headers.set("x-content-type-options", "nosniff");

    return response;
  };
}
