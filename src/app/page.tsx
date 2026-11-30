import { Chat } from "@/components/chat/Chat";

// This page is a Server Component (the default in the App Router).
// It renders the Chat client component, which holds all interactive logic.
export default function Home() {
  return <Chat />;
}
