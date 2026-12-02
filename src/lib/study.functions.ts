import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { studySchema, STUDY_INSTRUCTIONS } from "./study";

export const studyGuide = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => studySchema.parse(input))
  .handler(async ({ context, data }) => {
    // An owner-visible profile requires a confirmed, non-banned member via RLS.
    const member = await context.supabase.from("profiles").select("id").eq("id", context.userId).single();
    if (member.error || !member.data) throw new Error("Your account cannot use the Study Guide. Check email verification or contact the administrator.");
    const { streamResponse, GatewayError } = await import("@lovable.dev/ai-gateway");
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      async start(controller) {
        const emit = (event: { text?: string; error?: string; done?: boolean }) => controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
        try {
          const stream = await streamResponse({
            model: "openai/gpt-6-astra",
            instructions: STUDY_INSTRUCTIONS,
            input: [
              ...(data.pdf ? [{ role: "user" as const, content: [{ type: "input_file" as const, filename: data.pdf.name, file_data: `data:application/pdf;base64,${data.pdf.data}` }] }] : []),
              ...data.history.map((turn) => ({ role: turn.role, content: turn.content })),
              { role: "user", content: `Answer in ${data.language}. Mode: ${data.mode}.\n${data.question}` },
            ],
          });
          let completed = false;
          let hasOutput = false;
          for await (const event of stream) {
            if (event.type === "response.output_text.delta" || event.type === "response.refusal.delta") { emit({ text: event.delta }); hasOutput = true; }
            if (event.type === "response.completed") completed = true;
          }
          if (!completed || !hasOutput) emit({ error: "The lesson did not finish. Your input and any partial notes are preserved." });
          else emit({ done: true });
        } catch (error) {
          if (error instanceof GatewayError) {
            console.error("Study Guide failure", { code: error.code, outcome: error.outcome, ids: error.ids, httpStatus: error.httpStatus });
            const message = error.code === "payment_required" ? "AI credits are unavailable. The app owner needs to add credits before you can continue." : error.code === "rate_limited" ? "The tutor is busy. Please wait before trying again." : error.code === "permission_denied" ? "This AI service is not available under the workspace settings. Contact the app owner." : "The AI lesson could not finish. Your input is preserved; no request was automatically resent.";
            emit({ error: message });
          } else { console.error("Study Guide application failure"); emit({ error: "Could not prepare this lesson. Your input is preserved." }); }
        } finally { controller.close(); }
      },
    });
    return new Response(body, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
  });