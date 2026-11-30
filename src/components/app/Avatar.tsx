import { useSignedUrl } from "@/lib/app-data";
import { cn } from "@/lib/utils";

export function Avatar({ path, name, className }: { path: string | null; name: string; className?: string }) {
  const url = useSignedUrl(path);
  return (
    <div className={cn("flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted font-semibold text-primary", className)}>
      {url.data ? <img src={url.data} alt={name} className="size-full object-cover" /> : (name.trim()[0] ?? "?").toUpperCase()}
    </div>
  );
}
