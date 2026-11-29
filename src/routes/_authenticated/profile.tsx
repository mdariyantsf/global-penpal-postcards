import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { signOutEverywhere, useMe } from "@/lib/app-data";
import { deleteMyAccount } from "@/lib/account.functions";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({ meta: [{ title: "My profile — GlobalMeet" }, { name: "description", content: "Edit your GlobalMeet profile." }, { property: "og:title", content: "My profile — GlobalMeet" }, { property: "og:description", content: "Edit your GlobalMeet profile." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: ProfilePage,
});

const FIELDS = [["name", "Name", 80], ["country", "Country", 80], ["language", "Language", 80], ["interests", "Interests", 500]] as const;

function ProfilePage() {
  const me = useMe();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const del = useServerFn(deleteMyAccount);
  const profile = useQuery({ queryKey: ["profile", me.data?.id], enabled: !!me.data, queryFn: async () => (await supabase.from("profiles").select("*").eq("id", me.data!.id).single()).data });
  const [form, setForm] = useState({ name: "", country: "", language: "", bio: "", interests: "" });
  useEffect(() => { if (profile.data) setForm({ name: profile.data.name, country: profile.data.country, language: profile.data.language, bio: profile.data.bio, interests: profile.data.interests }); }, [profile.data]);

  async function save() {
    const { error } = await supabase.from("profiles").update(form).eq("id", me.data!.id);
    if (error) return void toast.error("Could not save your profile");
    toast.success("Profile saved");
    qc.invalidateQueries();
  }
  async function deleteAccount() {
    if (!window.confirm("Delete your account and all your content? This cannot be undone.")) return;
    try { await del(); } catch { return void toast.error("Could not delete your account"); }
    await signOutEverywhere(qc);
    navigate({ to: "/auth", replace: true });
  }
  if (!me.data) return null;
  return (
    <div className="space-y-6">
      <form onSubmit={(e) => { e.preventDefault(); save(); }} className="space-y-4 rounded-xl border bg-card p-5 shadow-card">
        <h1 className="font-display text-2xl text-primary">My profile</h1>
        {FIELDS.map(([k, label, max]) => (
          <div key={k} className="space-y-1.5"><Label htmlFor={k}>{label}</Label><Input id={k} maxLength={max} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} /></div>
        ))}
        <div className="space-y-1.5"><Label htmlFor="bio">Bio</Label><Textarea id="bio" maxLength={1000} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} /></div>
        <Button type="submit" className="w-full">Save</Button>
      </form>
      <Button variant="destructive" className="w-full" onClick={deleteAccount}>Delete my account</Button>
    </div>
  );
}
