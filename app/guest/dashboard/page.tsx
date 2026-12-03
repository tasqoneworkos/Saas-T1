import { ChatWorkspace } from "@/components/chat/ChatWorkspace";

export default function GuestDashboardPage() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-6 max-w-6xl mx-auto">
      <ChatWorkspace role="guest" />
    </div>
  );
}
