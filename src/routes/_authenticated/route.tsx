import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut, Newspaper, Shield, User, Users, MessageCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { signOutEverywhere, useIsAdmin } from "@/lib/app-data";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
  },
  component: AppShell,
});

function AppShell() {
  const isAdmin = useIsAdmin();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function handleSignOut() {
    await signOutEverywhere(queryClient);
    navigate({ to: "/auth", replace: true });
  }

  const items = [
    { to: "/feed", label: "Feed", icon: Newspaper },
    { to: "/members", label: "Pen pals", icon: Users },
    { to: "/messages", label: "Messages", icon: MessageCircle },
    { to: "/profile", label: "Profile", icon: User },
    ...(isAdmin.data ? [{ to: "/admin", label: "Admin", icon: Shield }] : []),
  ] as const;

  return (
    <div className="min-h-screen bg-background pb-20">
      <div className="airmail-strip" />
      <header className="sticky top-0 z-20 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <Link to="/feed" className="font-display text-2xl font-bold text-primary">GlobalMeet</Link>
          <button onClick={handleSignOut} className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:bg-muted">
            <LogOut className="size-4" /> Log out
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-5">
        <Outlet />
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t bg-card">
        <ul className="mx-auto flex max-w-2xl">
          {items.map((item) => (
            <li key={item.to} className="flex-1">
              <Link
                to={item.to}
                className="flex flex-col items-center gap-0.5 py-2.5 text-xs text-muted-foreground"
                activeProps={{ className: "text-primary font-semibold" }}
              >
                <item.icon className="size-5" />
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
