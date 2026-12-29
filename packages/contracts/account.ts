import * as z from "zod/mini";

export const MIN_PASSWORD = 15;
export const MAX_PASSWORD = 128;
export const MAX_EMAIL = 254;

export const email = z.pipe(
  z.string().check(z.maxLength(MAX_EMAIL), z.trim(), z.toLowerCase()),
  z.email(),
);

export const password = z
  .string()
  .check(z.minLength(MIN_PASSWORD), z.maxLength(MAX_PASSWORD), z.regex(/\S/));

export const credentials = z.strictObject({ email, password, rememberMe: z.boolean() });
export const account = z.strictObject({ email });
