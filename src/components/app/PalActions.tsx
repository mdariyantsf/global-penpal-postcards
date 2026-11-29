import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import type { PenPalLink } from "./pals";

export function PalActions({ myId, otherId, link }: { myId: string; otherId: string; link: PenPalLink | undefined }) {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["pen-pals"] });

  async function run(p: PromiseLike<{ error: unknown }>, ok: string) {
    const { error } = await p;
    if (error) return void toast.error("Something went wrong");
    toast.success(ok);
    refresh();
  }

  if (!link)
    return <Button size="sm" onClick={() => run(supabase.from("pen_pals").insert({ requester_id: myId, addressee_id: otherId }), "Request sent")}>Send request</Button>;
  if (link.status === "accepted")
    return <Button size="sm" variant="outline" onClick={() => window.confirm("Remove this pen pal?") && run(supabase.from("pen_pals").delete().eq("id", link.id), "Pen pal removed")}>Remove pen pal</Button>;
  if (link.addressee_id === myId)
    return (
      <div className="flex gap-2">
        <Button size="sm" onClick={() => run(supabase.from("pen_pals").update({ status: "accepted" }).eq("id", link.id), "You are now pen pals")}>Accept</Button>
        <Button size="sm" variant="outline" onClick={() => run(supabase.from("pen_pals").delete().eq("id", link.id), "Request declined")}>Decline</Button>
      </div>
    );
  return <Button size="sm" variant="outline" disabled>Request sent</Button>;
}
