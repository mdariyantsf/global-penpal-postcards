import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EmailCodeForm } from "@/components/app/EmailCodeForm";
import { passwordSchema } from "@/lib/auth-schemas";
import { requestEmailCode, verifyEmailCode } from "@/lib/email-verification";
import { signOutEverywhere } from "@/lib/app-data";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Reset password — GlobalMeet" },
      {
        name: "description",
        content: "Securely recover your GlobalMeet account and set a new password.",
      },
      { property: "og:title", content: "Reset password — GlobalMeet" },
      {
        property: "og:description",
        content: "Securely recover your GlobalMeet account and set a new password.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [ready, setReady] = useState(false);
  const [checking, setChecking] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [resendAt, setResendAt] = useState(0);
  const recoveryEvent = useQuery({
    queryKey: ["password-recovery"],
    queryFn: () => false,
    enabled: false,
    initialData: false,
  });
  useEffect(() => {
    let cancelled = false;
    const recovery =
      recoveryEvent.data ||
      new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery";
    async function check() {
      try {
        if (recovery) {
          const { data, error } = await supabase.auth.getUser();
          if (!cancelled) setReady(!error && Boolean(data.user));
          if (error) toast.error("This recovery link is invalid or expired. Request a new one.");
        }
      } catch {
        if (!cancelled) toast.error("Could not check the recovery link");
      } finally {
        if (!cancelled) setChecking(false);
      }
    }
    void check();
    return () => {
      cancelled = true;
    };
  }, [recoveryEvent.data]);

  async function verify(code: string) {
    if (busy) return;
    setBusy(true);
    try {
      await verifyEmailCode(email, code);
      qc.setQueryData(["password-recovery"], true);
      setReady(true);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not verify the recovery code");
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (busy) return;
    if (Date.now() < resendAt) {
      toast.error("Please wait a minute before requesting another email");
      return;
    }
    setBusy(true);
    try {
      await requestEmailCode(email);
      setResendAt(Date.now() + 60000);
      toast.success("If an account exists, a recovery email has been requested.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not request the recovery email");
    } finally {
      setBusy(false);
    }
  }

  async function reset(event: FormEvent) {
    event.preventDefault();
    if (!ready || busy) return;
    const parsed = passwordSchema.safeParse(password);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Check your password");
      return;
    }
    if (password !== confirm) {
      toast.error("Passwords do not match");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: parsed.data });
      if (error) {
        toast.error(error.message);
        return;
      }
      await signOutEverywhere(qc);
      toast.success("Password updated. Sign in with your new password.");
      await navigate({ to: "/auth", replace: true });
    } catch {
      toast.error("Could not update your password");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="airmail-strip" />
      <main className="mx-auto max-w-md space-y-6 px-5 py-14">
        <h1 className="font-display text-3xl text-primary">Reset password</h1>
        {checking ? (
          <p className="text-muted-foreground">Checking recovery link…</p>
        ) : ready ? (
          <form onSubmit={reset} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-password">New password</Label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={72}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirm new password</Label>
              <Input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
              />
            </div>
            <Button disabled={busy} className="w-full">
              {busy ? "Please wait…" : "Save new password"}
            </Button>
          </form>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Enter your email and recovery code to reset your password.
            </p>
            <div className="space-y-2">
              <Label htmlFor="recovery-email">Email</Label>
              <Input
                id="recovery-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <EmailCodeForm busy={busy} onVerify={verify} />
            <Button variant="ghost" disabled={busy} className="w-full" onClick={resend}>
              Request a new recovery email
            </Button>
          </div>
        )}
        <Link to="/auth" className="block text-sm text-primary underline">
          Back to sign in
        </Link>
      </main>
    </div>
  );
}
