import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { purgeUser } = await import("./account.server");
    await purgeUser(context.userId);
    return { ok: true };
  });

export const adminRemoveProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const { data: isAdmin, error } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (error || isAdmin !== true) throw new Error("Not allowed");
    if (data.userId === context.userId) throw new Error("Use Delete my account for your own profile");
    const { purgeUser } = await import("./account.server");
    await purgeUser(data.userId);
    return { ok: true };
  });
