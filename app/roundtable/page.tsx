import { providerLabel } from "@/lib/agent/provider";
import { PageHeader } from "@/components/primitives/Card";
import { RoundtablePanel } from "@/components/roundtable/RoundtablePanel";

export const dynamic = "force-dynamic";

export default function RoundtablePage() {
  return (
    <>
      <PageHeader
        eyebrow="Roundtable"
        title="Convene the C-suite"
        subtitle="Pose an issue. Each exec weighs in from their domain — grounded in live data — then the CEO synthesizes one decision you can save to the log."
      />
      <RoundtablePanel provider={providerLabel()} />
    </>
  );
}
