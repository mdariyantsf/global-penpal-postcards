import { useQueryClient } from "@tanstack/react-query";
import { Ban } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { blockMember } from "@/lib/app-data";

export function BlockButton({ myId, otherId, name, onBlocked }: { myId: string; otherId: string; name: string; onBlocked?: () => void }) {
  const qc = useQueryClient();
  async function block() {
    try {
      await blockMember(myId, otherId);
      toast.success(`${name || "Member"} is blocked`);
      await qc.invalidateQueries();
      onBlocked?.();
    } catch {
      toast.error("Could not block this member");
    }
  }
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-muted-foreground"><Ban className="size-4" /> Block</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Block {name || "this member"}?</AlertDialogTitle>
          <AlertDialogDescription>You will no longer see each other's posts, comments or profiles, and any pen-pal link ends.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={block}>Block</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
