import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";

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

const signUpSchema = z.object({
  name: z.string().trim().min(1, "Please enter your name").max(80),
  email: z.string().trim().email("Enter a valid email").max(255),
  password: z.string().min(8, "Password must be at least 8 characters").max(72),
});

function AuthPage() {
  const navigate = useNavigate();
  const search = Route.useSearch();
  const [mode, setMode] = useState<"signin" | "signup">(search.mode ?? "signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        const parsed = signUpSchema.safeParse({ name, email, password });
        if (!parsed.success) return void toast.error(parsed.error.issues[0]?.message ?? "Check your details");
        if (!accepted) return void toast.error("Please confirm you are 13 or older and accept the community rules");
        const { error } = await supabase.auth.signUp({
          email: parsed.data.email,
          password: parsed.data.password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { name: parsed.data.name, accepted_rules: "true" },
          },
        });
        if (error) return void toast.error(error.message);
        setSentTo(parsed.data.email);
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) return void toast.error(error.message);
        navigate({ to: "/feed", replace: true });
      }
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
              We sent a confirmation link to <span className="font-medium text-foreground">{sentTo}</span>. Open it to finish joining GlobalMeet.
            </p>
            <Button variant="outline" className="mt-5 w-full" onClick={() => { setSentTo(null); setMode("signin"); }}>
              Back to sign in
            </Button>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-10 space-y-4 rounded-xl border bg-card p-6 shadow-card">
            <h2 className="font-display text-2xl text-primary">{mode === "signin" ? "Sign in" : "Create account"}</h2>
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
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            {mode === "signup" && (
              <div className="flex items-start gap-3">
                <Checkbox id="rules" checked={accepted} onCheckedChange={(v) => setAccepted(v === true)} className="mt-0.5" />
                <Label htmlFor="rules" className="leading-snug font-normal">I am 13 or older and accept the community rules</Label>
              </div>
            )}
            <Button type="submit" className="w-full" disabled={busy || (mode === "signup" && !accepted)}>
              {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Sign up"}
            </Button>
            <button type="button" className="w-full text-sm text-muted-foreground underline-offset-4 hover:underline" onClick={() => setMode(mode === "signin" ? "signup" : "signin")}>
              {mode === "signin" ? "New here? Create an account" : "Already have an account? Sign in"}
            </button>
            <Link to="/explore" className="block text-center text-sm text-muted-foreground underline-offset-4 hover:underline">Look around without an account</Link>
          </form>
        )}
      </main>
    </div>
  );
}
