import { useState } from "react";
import { Flag } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export function ReportDialog({ myId, target }: { myId: string; target: { postId: string } | { profileId: string } }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    const text = reason.trim();
    if (!text) return void toast.error("Please say what is wrong");
    setBusy(true);
    const { error } = await supabase.from("reports").insert({
      reporter_id: myId,
      reason: text.slice(0, 500),
      ...("postId" in target ? { post_id: target.postId } : { profile_id: target.profileId }),
    });
    setBusy(false);
    if (error) return void toast.error("Could not send the report");
    toast.success("Thanks — the report was sent");
    setReason("");
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-muted-foreground"><Flag className="size-4" /> Report</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Report {"postId" in target ? "post" : "profile"}</DialogTitle></DialogHeader>
        <Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} placeholder="What is wrong?" aria-label="Reason" />
        <DialogFooter>
          <Button onClick={submit} disabled={busy}>Send report</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
