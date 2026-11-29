import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function usePenPals() {
  return useQuery({
    queryKey: ["pen-pals"],
    queryFn: async () => {
      const { data, error } = await supabase.from("pen_pals").select("id, requester_id, addressee_id, status");
      if (error) throw error;
      return data;
    },
  });
}

export type PenPalLink = NonNullable<ReturnType<typeof usePenPals>["data"]>[number];

export function linkWith(links: PenPalLink[] | undefined, otherId: string) {
  return links?.find((l) => l.requester_id === otherId || l.addressee_id === otherId);
}
