import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { AIGuide } from "@/components/app/AIGuide";
import { guideHistoryOptions } from "@/lib/ai-guide-data";

// Keep the existing URL so saved links and external deployments remain compatible.
export const Route = createFileRoute("/_authenticated/study")({
  head: () => ({ meta: [
    { title: "AI Guide — GlobalMeet" },
    { name: "description", content: "General AI conversation with private account history and optional PDF, image and video text attachments." },
    { property: "og:title", content: "AI Guide — GlobalMeet" },
    { property: "og:description", content: "Chat with GlobalMeet AI Guide and continue your conversation across devices." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(guideHistoryOptions()),
  component: GuidePage,
});

function GuidePage() {
  const { data } = useSuspenseQuery(guideHistoryOptions());
  return <AIGuide key={data.userId} initialMessages={data.messages} userId={data.userId} />;
}