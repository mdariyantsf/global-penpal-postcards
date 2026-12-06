import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ signUp: vi.fn(), resend: vi.fn(), verifyOtp: vi.fn() }));
const signInWithOAuth = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth } }));
vi.mock("@/integrations/lovable", () => ({ lovable: { auth: { signInWithOAuth } } }));

import { continueWithGoogle, signUpWithEmail } from "@/lib/auth-actions";

beforeEach(() => {
  vi.resetAllMocks();
});

describe("Signup and Google authentication", () => {
  it("creates an email/password account and returns its session without requesting OTP verification", async () => {
    const session = { access_token: "session" };
    auth.signUp.mockResolvedValue({ data: { session }, error: null });

    await expect(
      signUpWithEmail({ name: "Ariyan", email: "student@example.com", password: "password123" }),
    ).resolves.toBe(session);
    expect(auth.signUp).toHaveBeenCalledWith({
      email: "student@example.com",
      password: "password123",
      options: { data: { name: "Ariyan", accepted_rules: "true" } },
    });
    expect(auth.resend).not.toHaveBeenCalled();
    expect(auth.verifyOtp).not.toHaveBeenCalled();
  });

  it("does not hide an email/password signup error", async () => {
    auth.signUp.mockResolvedValue({ data: { session: null }, error: new Error("Signup failed") });
    await expect(
      signUpWithEmail({ name: "Ariyan", email: "student@example.com", password: "password123" }),
    ).rejects.toThrow("Signup failed");
  });

  it("starts managed Google sign-in with a same-origin public redirect", async () => {
    signInWithOAuth.mockResolvedValue({ redirected: true });
    await expect(continueWithGoogle()).resolves.toEqual({ redirected: true });
    expect(signInWithOAuth).toHaveBeenCalledWith("google", {
      redirect_uri: window.location.origin,
    });
  });

  it("surfaces Google sign-in errors instead of entering the app", async () => {
    signInWithOAuth.mockResolvedValue({ error: new Error("Google sign-in failed") });
    await expect(continueWithGoogle()).rejects.toThrow("Google sign-in failed");
  });
});
