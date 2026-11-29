import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/app-data";
import { usePenPals, linkWith } from "@/components/app/pals";
import { PalActions } from "@/components/app/PalActions";

export const Route = createFileRoute("/_authenticated/members/")({
  head: () => ({ meta: [{ title: "Pen pals — GlobalMeet" }, { name: "description", content: "Find pen pals on GlobalMeet." }, { property: "og:title", content: "Pen pals — GlobalMeet" }, { property: "og:description", content: "Find pen pals on GlobalMeet." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: MembersPage,
});

function MembersPage() {
  const me = useMe();
  const pals = usePenPals();
  const members = useQuery({ queryKey: ["members"], queryFn: async () => (await supabase.from("profiles").select("id, name, country, language").order("created_at", { ascending: false }).limit(200)).data ?? [] });
  if (!me.data) return null;
  const others = (members.data ?? []).filter((m) => m.id !== me.data!.id);
  const incoming = others.filter((m) => { const l = linkWith(pals.data, m.id); return l?.status === "pending" && l.addressee_id === me.data!.id; });
  const accepted = others.filter((m) => linkWith(pals.data, m.id)?.status === "accepted");
  const Row = ({ m }: { m: (typeof others)[number] }) => (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border bg-card p-3 shadow-card">
      <Link to="/members/$id" params={{ id: m.id }} className="min-w-0">
        <p className="truncate font-semibold text-primary">{m.name || "Member"}</p>
        <p className="truncate text-xs text-muted-foreground">{[m.country, m.language].filter(Boolean).join(" · ")}</p>
      </Link>
      <PalActions myId={me.data!.id} otherId={m.id} link={linkWith(pals.data, m.id)} />
    </li>
  );
  const Section = ({ title, list, empty }: { title: string; list: typeof others; empty: string }) => (
    <section className="space-y-2">
      <h2 className="font-display text-xl text-primary">{title}</h2>
      {list.length === 0 ? <p className="text-sm text-muted-foreground">{empty}</p> : <ul className="space-y-2">{list.map((m) => <Row key={m.id} m={m} />)}</ul>}
    </section>
  );
  return (
    <div className="space-y-6">
      <Section title="Requests" list={incoming} empty="No pending requests." />
      <Section title="My pen pals" list={accepted} empty="No pen pals yet." />
      <Section title="Browse members" list={others} empty="No other members yet." />
    </div>
  );
}
