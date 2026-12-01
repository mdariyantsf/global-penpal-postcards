import { describe, expect, it } from "vitest";
import { otpSchema, passwordSchema } from "@/lib/auth-schemas";

describe("Email verification", () => {
  it("accepts a six-digit OTP and rejects other lengths and non-digits", () => {
    expect(otpSchema.safeParse("012345").success).toBe(true);
    for (const value of ["12345", "1234567", "abcdef"]) expect(otpSchema.safeParse(value).success).toBe(false);
  });
  it("requires at least eight characters for the new password", () => {
    expect(passwordSchema.safeParse("1234567").success).toBe(false);
    expect(passwordSchema.safeParse("12345678").success).toBe(true);
  });
});