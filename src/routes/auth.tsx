import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { EmailCodeForm } from "@/components/app/EmailCodeForm";
import { emailSchema, signUpSchema } from "@/lib/auth-schemas";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { mode?: "signup" } => (s["mode"] === "signup" ? { mode: "signup" } : {}),
  head: () => ({
    meta: [
      { title: "Sign in — GlobalMeet" },
      { name: "description", content: "Sign in or join GlobalMeet, the safe pen-pal community for students." },
      { property: "og:title", content: "Sign in — GlobalMeet" },
      { property: "og:description", content: "Sign in or join GlobalMeet, the safe pen-pal community for students." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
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
    if (!sentTo) return;
    setBusy(true);
    try {
      const { error } = await supabase.auth.verifyOtp({ email: sentTo, token: code, type: "signup" });
      if (error) { toast.error("The code is invalid or expired. Request a new email."); return; }
      const { data, error: userError } = await supabase.auth.getUser();
      if (userError || !data.user) { toast.error("Verification could not be completed"); return; }
      await navigate({ to: "/feed", replace: true });
    } catch { toast.error("Could not verify the code. Please try again."); }
    finally { setBusy(false); }
  }

  async function resend() {
    if (!sentTo || busy) return;
    if (Date.now() < resendAt) { toast.error("Please wait a minute before requesting another email"); return; }
    setBusy(true);
    try {
      const { error } = await supabase.auth.resend({ type: "signup", email: sentTo, options: { emailRedirectTo: window.location.origin } });
      if (error) { toast.error(error.message); return; }
      setResendAt(Date.now() + 60000);
      toast.success("Confirmation email requested");
    } catch { toast.error("Could not resend the email"); }
    finally { setBusy(false); }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        const parsed = signUpSchema.safeParse({ name, email, password });
        if (!parsed.success) return void toast.error(parsed.error.issues[0]?.message ?? "Check your details");
        if (!accepted) return void toast.error("Please confirm you are 13 or older and accept the community rules");
        const { data, error } = await supabase.auth.signUp({
          email: parsed.data.email,
          password: parsed.data.password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { name: parsed.data.name, accepted_rules: "true" },
          },
        });
        if (error) return void toast.error(error.message);
        if (data.session) { await navigate({ to: "/feed", replace: true }); return; }
        setSentTo(parsed.data.email);
        setResendAt(Date.now() + 60000);
      } else if (mode === "forgot") {
        const parsed = emailSchema.safeParse(email);
        if (!parsed.success) return void toast.error("Enter a valid email");
        const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) return void toast.error(error.message);
        setSentTo(parsed.data);
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) return void toast.error(error.message);
        navigate({ to: "/feed", replace: true });
      }
    } catch {
      toast.error("Could not complete the request. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="airmail-strip" />
      <main className="mx-auto flex max-w-md flex-col px-5 pt-14 pb-10">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Par avion · By airmail</p>
        <h1 className="mt-2 font-display text-5xl font-bold text-primary">GlobalMeet</h1>
        <p className="mt-3 text-muted-foreground">Write to students around the world. Safely.</p>

        {sentTo ? (
          <div className="mt-10 rounded-xl border bg-card p-6 shadow-card">
            <h2 className="font-display text-2xl text-primary">Check your email</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {mode === "forgot" ? "If an account exists for " : "Check the email sent to "}<span className="font-medium text-foreground">{sentTo}</span>{mode === "forgot" ? ", you will receive password-reset instructions. Check your spam folder too." : ". Open the confirmation link, or enter the code if your email includes one."}
            </p>
            {mode === "signup" && <div className="mt-5 space-y-3"><EmailCodeForm busy={busy} onVerify={verifyCode} /><Button variant="ghost" disabled={busy} className="w-full" onClick={resend}>Resend confirmation email</Button></div>}
            {mode === "forgot" && <Button variant="outline" className="mt-5 w-full" onClick={() => navigate({ to: "/reset-password" })}>Enter a recovery code</Button>}
            <Button variant="outline" className="mt-5 w-full" onClick={() => { setSentTo(null); setMode("signin"); }}>
              Back to sign in
            </Button>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-10 space-y-4 rounded-xl border bg-card p-6 shadow-card">
            <h2 className="font-display text-2xl text-primary">{mode === "signin" ? "Sign in" : mode === "forgot" ? "Forgot password" : "Create account"}</h2>
            {mode === "signup" && (
              <div className="space-y-1.5">
                <Label htmlFor="name">Name</Label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            {mode !== "forgot" && <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>}
            {mode === "signup" && (
              <div className="flex items-start gap-3">
                <Checkbox id="rules" checked={accepted} onCheckedChange={(v) => setAccepted(v === true)} className="mt-0.5" />
                <Label htmlFor="rules" className="leading-snug font-normal">I am 13 or older and accept the community rules</Label>
              </div>
            )}
            <Button type="submit" className="w-full" disabled={busy || (mode === "signup" && !accepted)}>
              {busy ? "Please wait…" : mode === "signin" ? "Sign in" : mode === "forgot" ? "Send reset email" : "Sign up"}
            </Button>
            {mode === "signin" && <Button type="button" variant="link" className="w-full" onClick={() => setMode("forgot")}>Forgot password?</Button>}
            <Button type="button" variant="link" className="w-full" onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setPassword(""); }}>
              {mode === "signin" ? "New here? Create an account" : "Already have an account? Sign in"}
            </Button>
            <Link to="/explore" className="block text-center text-sm text-muted-foreground underline-offset-4 hover:underline">Look around without an account</Link>
          </form>
        )}
      </main>
    </div>
  );
}
