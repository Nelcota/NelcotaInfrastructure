import type { Database } from "bun:sqlite";

import * as z from "zod";

import { createAuthHandler } from "./server/auth";
import type { Settings } from "./server/provider";
import { resend } from "./server/resend";

export type IdentityOptions = Omit<Settings, "origin">;

export function identityOptions(production: boolean): IdentityOptions {
  const configured = Bun.env.BETTER_AUTH_SECRET;
  const value = production ? configured : (configured ?? crypto.randomUUID());
  const secret = z.string().min(32).max(256).regex(/\S/).safeParse(value);
  if (!secret.success) {
    throw new Error("Set BETTER_AUTH_SECRET to a random secret of 32 to 256 characters.");
  }

  const key = Bun.env.RESEND_API_KEY;
  if (!production && key === undefined) {
    return { secret: secret.data };
  }

  return { secret: secret.data, sendReset: resend(key) };
}

export async function createIdentity(database: Database, origin: string, options: IdentityOptions) {
  const handle = await createAuthHandler(database, { ...options, origin });

  return { handle };
}

export type Identity = Awaited<ReturnType<typeof createIdentity>>;
