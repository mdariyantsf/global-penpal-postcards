import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ verifyOtp: vi.fn(), getUser: vi.fn(), resend: vi.fn(), resetPasswordForEmail: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth } }));
import { requestEmailCode, verifyEmailCode } from "@/lib/email-verification";

beforeEach(() => {
  vi.resetAllMocks();
  auth.verifyOtp.mockResolvedValue({ error: null });
  auth.getUser.mockResolvedValue({ data: { user: { id: "member", email_confirmed_at: "2026-12-05T03:05:00Z" } }, error: null });
});

describe("Hosted email-code verification", () => {
  it("verifies the submitted signup code, not a fixed code", async () => {
    await verifyEmailCode("student@example.com", "012345", "signup");
    await verifyEmailCode("student@example.com", "987654", "signup");
    expect(auth.verifyOtp).toHaveBeenNthCalledWith(1, { email: "student@example.com", token: "012345", type: "signup" });
    expect(auth.verifyOtp).toHaveBeenNthCalledWith(2, { email: "student@example.com", token: "987654", type: "signup" });
  });
  it("rejects invalid, expired or already-used codes without accepting a user", async () => {
    auth.verifyOtp.mockResolvedValue({ error: { message: "Token has expired or is invalid" } });
    await expect(verifyEmailCode("student@example.com", "123456", "signup")).rejects.toThrow("invalid or expired");
    expect(auth.getUser).not.toHaveBeenCalled();
  });
  it("requires confirmed identity after signup verification", async () => {
    auth.getUser.mockResolvedValue({ data: { user: { id: "member", email_confirmed_at: null } }, error: null });
    await expect(verifyEmailCode("student@example.com", "123456", "signup")).rejects.toThrow("could not be completed");
  });
  it("uses a recovery code rather than a signup code for password reset", async () => {
    await verifyEmailCode("student@example.com", "654321", "recovery");
    expect(auth.verifyOtp).toHaveBeenCalledWith({ email: "student@example.com", token: "654321", type: "recovery" });
  });
  it("does not allow recovery when the code is rejected", async () => {
    auth.verifyOtp.mockResolvedValue({ error: { message: "Invalid token" } });
    await expect(verifyEmailCode("student@example.com", "654321", "recovery")).rejects.toThrow();
    expect(auth.getUser).not.toHaveBeenCalled();
  });
  it("requests recovery using the current app address, never the old Lovable address", async () => {
    auth.resetPasswordForEmail.mockResolvedValue({ error: null });
    await requestEmailCode("student@example.com", "recovery");
    expect(auth.resetPasswordForEmail).toHaveBeenCalledWith("student@example.com", { redirectTo: `${window.location.origin}/reset-password` });
  });
});