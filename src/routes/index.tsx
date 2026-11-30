import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "GlobalMeet — student pen pals" },
      { name: "description", content: "GlobalMeet is a safe pen-pal community for students around the world." },
      { property: "og:title", content: "GlobalMeet — student pen pals" },
      { property: "og:description", content: "GlobalMeet is a safe pen-pal community for students around the world." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    throw redirect({ to: data.user ? "/feed" : "/explore" });
  },
});
