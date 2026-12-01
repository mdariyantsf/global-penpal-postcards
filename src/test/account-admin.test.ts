import { beforeEach, describe, expect, it, vi } from "vitest";

const spies = vi.hoisted(() => ({ list: vi.fn(), ban: vi.fn(), purge: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const chain = { middleware: () => chain, inputValidator: () => chain, handler: (fn: unknown) => fn };
    return chain;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/lib/account-admin.server", () => ({ listMembers: spies.list, banMember: spies.ban }));
vi.mock("@/lib/account.server", () => ({ purgeUser: spies.purge }));
import { adminListMembers, adminBanMember, adminRemoveProfile } from "@/lib/account.functions";

type Call = (args: { context: { userId: string; supabase: { rpc: ReturnType<typeof vi.fn> } }; data: { page?: number; userId?: string } }) => Promise<unknown>;
const list = adminListMembers as unknown as Call;
const ban = adminBanMember as unknown as Call;
const remove = adminRemoveProfile as unknown as Call;
const owner = "591821f0-6fe1-4c12-b7bb-15bdf8b8ddb3";
const target = "00000000-0000-4000-8000-000000000002";
function context(role: boolean, error: unknown = null) {
  return { userId: owner, supabase: { rpc: vi.fn().mockResolvedValue({ data: role, error }) } };
}
beforeEach(() => vi.clearAllMocks());
describe("Admin-only member controls", () => {
  it("does not expose emails to non-admins", async () => {
    await expect(list({ context: context(false), data: { page: 1 } })).rejects.toThrow("Not allowed");
    expect(spies.list).not.toHaveBeenCalled();
  });
  it("checks the database role before returning the admin directory", async () => {
    const ctx = context(true);
    spies.list.mockResolvedValue({ members: [{ email: "member@example.com" }], hasNext: false });
    await expect(list({ context: ctx, data: { page: 1 } })).resolves.toEqual({ members: [{ email: "member@example.com" }], hasNext: false });
    expect(ctx.supabase.rpc).toHaveBeenCalledWith("has_role", { _user_id: owner, _role: "admin" });
  });
  it("rejects banning by non-admins even through a direct call", async () => {
    await expect(ban({ context: context(false), data: { userId: target } })).rejects.toThrow("Not allowed");
    expect(spies.ban).not.toHaveBeenCalled();
  });
  it("rejects removal by non-admins", async () => {
    await expect(remove({ context: context(false), data: { userId: target } })).rejects.toThrow("Not allowed");
    expect(spies.purge).not.toHaveBeenCalled();
  });
  it("fails closed when role verification errors", async () => {
    await expect(list({ context: context(true, new Error("offline")), data: { page: 1 } })).rejects.toThrow("Not allowed");
    expect(spies.list).not.toHaveBeenCalled();
  });
  it("prevents the admin from banning their own account", async () => {
    await expect(ban({ context: context(true), data: { userId: owner } })).rejects.toThrow("own account");
    expect(spies.ban).not.toHaveBeenCalled();
  });
  it("lets the verified admin ban a member without a report", async () => {
    await expect(ban({ context: context(true), data: { userId: target } })).resolves.toEqual({ ok: true });
    expect(spies.ban).toHaveBeenCalledWith(target);
  });
});