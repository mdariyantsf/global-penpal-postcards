import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  verifyOtp: vi.fn(),
  getUser: vi.fn(),
  resetPasswordForEmail: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth } }));
import { requestEmailCode, verifyEmailCode } from "@/lib/email-verification";

beforeEach(() => {
  vi.resetAllMocks();
  auth.verifyOtp.mockResolvedValue({ error: null });
  auth.getUser.mockResolvedValue({
    data: { user: { id: "member", email_confirmed_at: "2026-12-05T03:05:00Z" } },
    error: null,
  });
  auth.resetPasswordForEmail.mockResolvedValue({ error: null });
});

describe("Hosted password-recovery codes", () => {
  it("verifies the submitted recovery code rather than a fixed code", async () => {
    await verifyEmailCode("student@example.com", "012345");
    await verifyEmailCode("student@example.com", "987654");
    expect(auth.verifyOtp).toHaveBeenNthCalledWith(1, {
      email: "student@example.com",
      token: "012345",
      type: "recovery",
    });
    expect(auth.verifyOtp).toHaveBeenNthCalledWith(2, {
      email: "student@example.com",
      token: "987654",
      type: "recovery",
    });
  });

  it("rejects invalid, expired or already-used recovery codes", async () => {
    auth.verifyOtp.mockResolvedValue({ error: { message: "Token has expired or is invalid" } });
    await expect(verifyEmailCode("student@example.com", "123456")).rejects.toThrow(
      "invalid or expired",
    );
    expect(auth.getUser).not.toHaveBeenCalled();
  });

  it("requires a confirmed identity after recovery verification", async () => {
    auth.getUser.mockResolvedValue({
      data: { user: { id: "member", email_confirmed_at: null } },
      error: null,
    });
    await expect(verifyEmailCode("student@example.com", "123456")).rejects.toThrow(
      "could not be completed",
    );
  });

  it("requests recovery using the current app's reset-password address", async () => {
    await requestEmailCode("student@example.com");
    expect(auth.resetPasswordForEmail).toHaveBeenCalledWith("student@example.com", {
      redirectTo: `${window.location.origin}/reset-password`,
    });
  });
});
