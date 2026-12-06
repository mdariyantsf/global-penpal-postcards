<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.

<!-- LOVABLE:END -->

## Project rules

- AI Guide uses an explicit key-free Pollinations Classic browser streaming adapter instead of Gateway/server streaming: the user requires Vercel without inference credentials; do not add keys, silently switch providers or automatically resend uncertain requests.
- AI Guide has one account-persisted UIMessage conversation with owner/active-member RLS and private attachment storage; this preserves cross-device history without exposing another member's material.
- Use AI Elements for chat rendering/composition, and browser-only lazy PDF/OCR extraction; the text-only provider receives extracted text, never pretend it understands images, video scenes or audio.
- Guests (signed out) see /explore: read-only feed; anon DB access limited to posts, profile name/country/photo, like/comment counts. Why: user wanted a guest preview without exposing private data.
- Auth-user directories and bans use authenticated server functions with a database role check before loading privileged helpers; this prevents email exposure and unauthorized moderation.
- Restrictive active-member policies recheck account confirmation and bans in the database, so existing tokens cannot bypass suspension.
- Email/password signup is auto-confirmed and Google sign-in is enabled; only password recovery uses the hosted-Auth code verifier. Never generate or store OTPs locally, and only customize auth emails through the managed scaffold, so recovery-code expiry and single-use validation remain server-enforced.
- Self-service account deletion uses the authenticated client to recursively remove both upload buckets through Storage API, then a no-argument caller-scoped database function; this avoids deployment-specific private keys and prevents orphaned uploads or deleting another user.
