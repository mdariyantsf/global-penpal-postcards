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
import { MAX_UPLOAD_BYTES, signOutEverywhere, useMe } from "@/lib/app-data";
import { Avatar } from "@/components/app/Avatar";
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
  const [deleting, setDeleting] = useState(false);
  const profile = useQuery({ queryKey: ["profile", me.data?.id], enabled: !!me.data, queryFn: async () => (await supabase.from("profiles").select("*").eq("id", me.data!.id).single()).data });
  const [form, setForm] = useState({ name: "", country: "", language: "", bio: "", interests: "" });
  useEffect(() => { if (profile.data) setForm({ name: profile.data.name, country: profile.data.country, language: profile.data.language, bio: profile.data.bio, interests: profile.data.interests }); }, [profile.data]);

  async function save() {
    const { error } = await supabase.from("profiles").update(form).eq("id", me.data!.id);
    if (error) return void toast.error("Could not save your profile");
    toast.success("Profile saved");
    qc.invalidateQueries();
  }
  async function uploadPhoto(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return void toast.error("Please choose an image");
    if (file.size > MAX_UPLOAD_BYTES) return void toast.error("Images must be 25 MB or smaller");
    const ext = (file.name.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
    const path = `${me.data!.id}/avatar-${crypto.randomUUID()}.${ext}`;
    const up = await supabase.storage.from("media").upload(path, file, { contentType: file.type });
    if (up.error) return void toast.error("Upload failed");
    const old = profile.data?.avatar_path;
    const { error } = await supabase.from("profiles").update({ avatar_path: path }).eq("id", me.data!.id);
    if (error) { await supabase.storage.from("media").remove([path]); return void toast.error("Could not save your photo"); }
    if (old) await supabase.storage.from("media").remove([old]);
    toast.success("Profile photo updated");
    qc.invalidateQueries();
  }
  async function deleteAccount() {
    if (deleting) return;
    if (!window.confirm("Delete your account and all your content? This cannot be undone.")) return;
    setDeleting(true);
    try { await del(); } catch (error) {
      setDeleting(false);
      return void toast.error(error instanceof Error ? error.message : "Could not delete your account");
    }
    await signOutEverywhere(qc);
    navigate({ to: "/auth", replace: true });
  }
  if (!me.data) return null;
  return (
    <div className="space-y-6">
      <form onSubmit={(e) => { e.preventDefault(); save(); }} className="space-y-4 rounded-xl border bg-card p-5 shadow-card">
        <h1 className="font-display text-2xl text-primary">My profile</h1>
        <div className="flex items-center gap-4">
          <Avatar path={profile.data?.avatar_path ?? null} name={form.name || "Me"} className="size-20 text-2xl" />
          <Label htmlFor="photo" className="cursor-pointer rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted">Change photo</Label>
          <input id="photo" type="file" accept="image/*" className="hidden" onChange={(e) => { uploadPhoto(e.target.files?.[0]); e.target.value = ""; }} />
        </div>
        {FIELDS.map(([k, label, max]) => (
          <div key={k} className="space-y-1.5"><Label htmlFor={k}>{label}</Label><Input id={k} maxLength={max} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} /></div>
        ))}
        <div className="space-y-1.5"><Label htmlFor="bio">Bio</Label><Textarea id="bio" maxLength={1000} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} /></div>
        <Button type="submit" className="w-full">Save</Button>
      </form>
      <Button variant="destructive" className="w-full" disabled={deleting} onClick={deleteAccount}>{deleting ? "Deleting…" : "Delete my account"}</Button>
    </div>
  );
}
