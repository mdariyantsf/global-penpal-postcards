import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { deleteOwnAccount } from "@/lib/account-deletion";

const userId = "00000000-0000-4000-8000-000000000002";
function setup() {
  const media = { list: vi.fn().mockResolvedValue({ data: [], error: null }), remove: vi.fn().mockResolvedValue({ error: null }) };
  const guide = { list: vi.fn().mockResolvedValue({ data: [], error: null }), remove: vi.fn().mockResolvedValue({ error: null }) };
  const rpc = vi.fn().mockResolvedValue({ error: null });
  const getUser = vi.fn().mockResolvedValue({ data: { user: { id: userId } }, error: null });
  const from = vi.fn((bucket: string) => bucket === "media" ? media : guide);
  const client = { auth: { getUser }, storage: { from }, rpc } as unknown as SupabaseClient<Database>;
  return { client, media, guide, rpc, getUser, from };
}

describe("Self-service account deletion", () => {
  it("refuses signed-out callers before accessing files or deleting accounts", async () => {
    const s = setup();
    s.getUser.mockResolvedValue({ data: { user: null }, error: null });
    await expect(deleteOwnAccount(s.client)).rejects.toThrow("sign in");
    expect(s.from).not.toHaveBeenCalled();
    expect(s.rpc).not.toHaveBeenCalled();
  });
  it("cleans only the verified user's media and nested private AI attachments", async () => {
    const s = setup();
    s.media.list.mockResolvedValueOnce({ data: [{ id: "file", name: "photo.jpg" }], error: null });
    s.guide.list
      .mockResolvedValueOnce({ data: [{ id: null, name: "attachment" }], error: null })
      .mockResolvedValueOnce({ data: [{ id: "file", name: "book.pdf" }], error: null });
    await deleteOwnAccount(s.client);
    expect(s.media.remove).toHaveBeenCalledWith([`${userId}/photo.jpg`]);
    expect(s.guide.remove).toHaveBeenCalledWith([`${userId}/attachment/book.pdf`]);
    expect(s.rpc).toHaveBeenCalledExactlyOnceWith("delete_own_account");
    expect(s.guide.remove.mock.invocationCallOrder[0]).toBeLessThan(s.rpc.mock.invocationCallOrder[0] ?? 0);
  });
  it("keeps the account if upload removal fails", async () => {
    const s = setup();
    s.media.list.mockResolvedValueOnce({ data: [{ id: "file", name: "photo.jpg" }], error: null });
    s.media.remove.mockResolvedValue({ error: new Error("denied") });
    await expect(deleteOwnAccount(s.client)).rejects.toThrow("not been deleted");
    expect(s.rpc).not.toHaveBeenCalled();
  });
  it("keeps the account if private attachments cannot be listed", async () => {
    const s = setup();
    s.guide.list.mockResolvedValue({ data: null, error: new Error("offline") });
    await expect(deleteOwnAccount(s.client)).rejects.toThrow("not been deleted");
    expect(s.rpc).not.toHaveBeenCalled();
  });
  it("stops instead of looping forever when file removal makes no progress", async () => {
    const s = setup();
    s.media.list.mockResolvedValue({ data: [{ id: "file", name: "photo.jpg" }], error: null });
    await expect(deleteOwnAccount(s.client)).rejects.toThrow("could not be removed");
    expect(s.rpc).not.toHaveBeenCalled();
  });
  it("reports database rejection without treating it as a deleted account", async () => {
    const s = setup();
    s.rpc.mockResolvedValue({ error: new Error("remaining uploads") });
    await expect(deleteOwnAccount(s.client)).rejects.toThrow("Could not delete");
  });
});