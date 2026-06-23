import { getDataSource } from "@/lib/dataSource";
import { hasAgentAuth } from "@/lib/agent/client";
import { CHAT_AGENTS } from "@/lib/agent/chat";
import { PageHeader } from "@/components/primitives/Card";
import { ChatPanel } from "@/components/chat/ChatPanel";

export const dynamic = "force-dynamic";

export default async function ChatPage() {
  const org = await getDataSource().getOrg().catch(() => null);
  const roleById = new Map((org?.nodes ?? []).map((n) => [n.id, n.role]));
  const agents = CHAT_AGENTS.map((id) => ({ id, role: roleById.get(id) ?? id.toUpperCase() }));

  return (
    <>
      <PageHeader
        eyebrow="Boardroom chat"
        title="Talk to the C-suite"
        subtitle="Ask any exec a question. They read the live data and the repo to answer — read-only; they advise, they don't change anything here."
      />
      <ChatPanel agents={agents} authConfigured={hasAgentAuth()} />
    </>
  );
}
