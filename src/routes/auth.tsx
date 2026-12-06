import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { EmailCodeForm } from "@/components/app/EmailCodeForm";
import { GoogleSignInButton } from "@/components/app/GoogleSignInButton";
import { emailSchema, signUpSchema } from "@/lib/auth-schemas";
import { continueWithGoogle, signUpWithEmail } from "@/lib/auth-actions";
import { requestEmailCode, verifyEmailCode } from "@/lib/email-verification";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { mode?: "signup" } =>
    s["mode"] === "signup" ? { mode: "signup" } : {},
  head: () => ({
    meta: [
      { title: "Sign in — GlobalMeet" },
      {
        name: "description",
        content: "Sign in or join GlobalMeet, the safe pen-pal community for students.",
      },
      { property: "og:title", content: "Sign in — GlobalMeet" },
      {
        property: "og:description",
        content: "Sign in or join GlobalMeet, the safe pen-pal community for students.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const search = Route.useSearch();
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">(search.mode ?? "signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [resendAt, setResendAt] = useState(0);

  async function verifyCode(code: string) {
    if (!sentTo || busy) return;
    setBusy(true);
    try {
      await verifyEmailCode(sentTo, code);
      qc.setQueryData(["password-recovery"], true);
      await navigate({ to: "/reset-password", replace: true });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not verify the code. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (!sentTo || busy) return;
    if (Date.now() < resendAt) {
      toast.error("Please wait a minute before requesting another email");
      return;
    }
    setBusy(true);
    try {
      await requestEmailCode(sentTo);
      setResendAt(Date.now() + 60000);
      toast.success("New recovery email requested");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not resend the email");
    } finally {
      setBusy(false);
    }
  }

  async function googleSignIn() {
    if (busy) return;
    setBusy(true);
    try {
      const result = await continueWithGoogle();
      if (result.redirected) return;
      await navigate({ to: "/feed", replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not continue with Google");
      setBusy(false);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      if (mode === "signup") {
        const parsed = signUpSchema.safeParse({ name, email, password });
        if (!parsed.success)
          return void toast.error(parsed.error.issues[0]?.message ?? "Check your details");
        if (!accepted)
          return void toast.error(
            "Please confirm you are 13 or older and accept the community rules",
          );
        const session = await signUpWithEmail(parsed.data);
        if (session) {
          await navigate({ to: "/feed", replace: true });
          return;
        }
        setMode("signin");
        setPassword("");
        toast.success("Account created. Sign in to continue.");
      } else if (mode === "forgot") {
        const parsed = emailSchema.safeParse(email);
        if (!parsed.success) return void toast.error("Enter a valid email");
        await requestEmailCode(parsed.data);
        setSentTo(parsed.data);
        setResendAt(Date.now() + 60000);
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) return void toast.error(error.message);
        await navigate({ to: "/feed", replace: true });
      }
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not complete the request. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="airmail-strip" />
      <main className="mx-auto flex max-w-md flex-col px-5 pt-14 pb-10">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
          Par avion · By airmail
        </p>
        <h1 className="mt-2 font-display text-5xl font-bold text-primary">GlobalMeet</h1>
        <p className="mt-3 text-muted-foreground">Write to students around the world. Safely.</p>

        {sentTo ? (
          <div className="mt-10 rounded-xl border bg-card p-6 shadow-card">
            <h2 className="font-display text-2xl text-primary">Check your email</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              If an account exists for <span className="font-medium text-foreground">{sentTo}</span>
              , a recovery email will be sent. Check your spam folder too.
            </p>
            <div className="mt-5 space-y-3">
              <EmailCodeForm busy={busy} onVerify={verifyCode} />
              <Button variant="ghost" disabled={busy} className="w-full" onClick={resend}>
                Resend recovery email
              </Button>
            </div>
            <Button
              variant="outline"
              className="mt-5 w-full"
              onClick={() => {
                setSentTo(null);
                setMode("signin");
              }}
            >
              Back to sign in
            </Button>
          </div>
        ) : (
          <form
            onSubmit={onSubmit}
            className="mt-10 space-y-4 rounded-xl border bg-card p-6 shadow-card"
          >
            <h2 className="font-display text-2xl text-primary">
              {mode === "signin"
                ? "Sign in"
                : mode === "forgot"
                  ? "Forgot password"
                  : "Create account"}
            </h2>
            {mode === "signup" && (
              <div className="space-y-1.5">
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={80}
                  required
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            {mode !== "forgot" && (
              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete={mode === "signin" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            )}
            {mode === "signup" && (
              <div className="flex items-start gap-3">
                <Checkbox
                  id="rules"
                  checked={accepted}
                  onCheckedChange={(v) => setAccepted(v === true)}
                  className="mt-0.5"
                />
                <Label htmlFor="rules" className="leading-snug font-normal">
                  I am 13 or older and accept the community rules
                </Label>
              </div>
            )}
            <Button
              type="submit"
              className="w-full"
              disabled={busy || (mode === "signup" && !accepted)}
            >
              {busy
                ? "Please wait…"
                : mode === "signin"
                  ? "Sign in"
                  : mode === "forgot"
                    ? "Send reset email"
                    : "Sign up"}
            </Button>
            {mode !== "forgot" && (
              <>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="h-px flex-1 bg-border" />
                  or
                  <span className="h-px flex-1 bg-border" />
                </div>
                <GoogleSignInButton busy={busy} onClick={googleSignIn} />
              </>
            )}
            {mode === "signin" && (
              <Button
                type="button"
                variant="link"
                className="w-full"
                onClick={() => setMode("forgot")}
              >
                Forgot password?
              </Button>
            )}
            <Button
              type="button"
              variant="link"
              className="w-full"
              onClick={() => {
                setMode(mode === "signin" ? "signup" : "signin");
                setPassword("");
              }}
            >
              {mode === "signin"
                ? "New here? Create an account"
                : "Already have an account? Sign in"}
            </Button>
            <Link
              to="/explore"
              className="block text-center text-sm text-muted-foreground underline-offset-4 hover:underline"
            >
              Look around without an account
            </Link>
          </form>
        )}
      </main>
    </div>
  );
}
