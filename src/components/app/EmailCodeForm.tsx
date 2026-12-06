import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { otpSchema } from "@/lib/auth-schemas";

export function EmailCodeForm({
  busy,
  onVerify,
}: {
  busy: boolean;
  onVerify: (code: string) => Promise<void>;
}) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const parsed = otpSchema.safeParse(code);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your code");
      return;
    }
    setError("");
    await onVerify(parsed.data);
  }
  return (
    <form onSubmit={submit} className="space-y-3">
      <Label htmlFor="email-code">Password recovery code</Label>
      <Input
        id="email-code"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        minLength={6}
        maxLength={6}
        disabled={busy}
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
        aria-describedby={error ? "code-error" : undefined}
        required
      />
      {error && (
        <p id="code-error" role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={busy || code.length !== 6} className="w-full">
        {busy ? "Please wait…" : "Verify code"}
      </Button>
    </form>
  );
}
