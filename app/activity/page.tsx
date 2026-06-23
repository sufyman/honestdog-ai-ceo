import { getDataSource } from "@/lib/dataSource";
import { PageHeader } from "@/components/primitives/Card";
import { Card } from "@/components/primitives/Card";
import { ActivityFeed } from "@/components/activity/ActivityFeed";

export const dynamic = "force-dynamic";

export default async function ActivityPage() {
  const items = await getDataSource().getActivity();

  return (
    <>
      <PageHeader
        eyebrow="Activity"
        title="What the company shipped"
        subtitle="Merged PRs, CEO decisions, and standup reports — the autonomous trail, newest first."
      />
      <Card padding="lg">
        <ActivityFeed items={items} />
      </Card>
    </>
  );
}
