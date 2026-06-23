import { PageHeader, Card } from "@/components/primitives/Card";

/** First-run state: no workspace data yet. Guides the user to onboard. */
export function Welcome() {
  return (
    <>
      <PageHeader
        eyebrow="Welcome"
        title="No company onboarded yet"
        subtitle="Spin up your AI C-suite in one command — it reads your repo and website and writes a first board report."
      />
      <Card padding="lg" className="max-w-2xl">
        <p className="text-sm text-ink-soft">Run the onboarding:</p>
        <pre className="mt-3 overflow-x-auto rounded-2xl border border-hairline bg-panel-2/60 p-4 text-sm text-brand-bright">
          <code>npx ai-ceo --website yoursite.com --github you/your-repo</code>
        </pre>
        <p className="mt-4 text-xs leading-relaxed text-ink-faint">
          This dashboard then fills in automatically. Bring your own AI — Claude (local subscription),
          OpenAI, or Gemini. Your code and keys stay on your machine.
        </p>
      </Card>
    </>
  );
}
