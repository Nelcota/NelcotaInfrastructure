import { expect, test } from "bun:test";

import { email, password } from "./contracts";

test.each([
  { length: 14, valid: false },
  { length: 15, valid: true },
  { length: 128, valid: true },
  { length: 129, valid: false },
])("checks the password boundary at $length characters", ({ length, valid }) => {
  expect(password.safeParse("a".repeat(length)).success).toBe(valid);
});

test("requires a nonblank password without trimming it", () => {
  expect(password.safeParse(" ".repeat(20)).success).toBe(false);
  expect(password.parse("  letters and spaces  ")).toBe("  letters and spaces  ");
});

test.each([254, 255])("bounds e-mail length at %i characters", (length) => {
  const address = "a@" + "a".repeat(length - 5) + ".br";
  expect(email.safeParse(address).success).toBe(length === 254);
});
