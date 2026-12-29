import type { Database } from "bun:sqlite";

import { betterAuth } from "better-auth";
import { getMigrations } from "better-auth/db/migration";

import { MAX_PASSWORD, MIN_PASSWORD } from "../../../packages/contracts/account";

export interface Settings {
  origin: string;
  secret: string;
}

const attempts = { window: 60, max: 5 };

export async function provider(database: Database, settings: Settings) {
  database.run("PRAGMA foreign_keys = ON");
  const auth = betterAuth({
    database,
    baseURL: settings.origin,
    secret: settings.secret,
    telemetry: { enabled: false },
    // Provider diagnostics include email addresses. Log only the public operation and status.
    logger: { disabled: true },
    advanced: {
      cookiePrefix: "nelcota",
      useSecureCookies: true,
      defaultCookieAttributes: { httpOnly: true, sameSite: "strict" },
      ipAddress: { ipAddressHeaders: ["x-client-ip"] },
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      window: 60,
      max: 100,
      customRules: { "/sign-in/email": attempts, "/sign-up/email": attempts },
    },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
      autoSignIn: true,
      minPasswordLength: MIN_PASSWORD,
      maxPasswordLength: MAX_PASSWORD,
      password: {
        hash: (password) =>
          Bun.password.hash(password, { algorithm: "argon2id", memoryCost: 65536, timeCost: 2 }),
        verify: ({ password, hash }) => Bun.password.verify(password, hash, "argon2id"),
      },
    },
  });

  const schema = database.query<{ user_version: number }, []>("PRAGMA user_version").get();
  if (schema === null || ![0, 1].includes(schema.user_version)) {
    throw new Error("Unsupported account database version.");
  }

  if (schema.user_version === 0) {
    const plan = await getMigrations(auth.options);
    await plan.runMigrations();
    database.run("PRAGMA user_version = 1");
  }

  return auth.handler;
}
