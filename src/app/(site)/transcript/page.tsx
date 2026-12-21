import type { Metadata } from "next";
import { TranscriptView } from "@/components/transcript/transcript-view";

export const metadata: Metadata = { title: "Your transcript" };

export default function TranscriptPage() {
  return <TranscriptView />;
}
