import type { SignalTile } from "@/lib/dataSource/types";
import { Card } from "@/components/primitives/Card";
import { num } from "@/lib/format";

/** Secondary signal tiles — generic; labels come from the data, not hardcoded. */
export function SupplyTiles({ signals }: { signals: SignalTile[] }) {
  if (!signals || signals.length === 0) return null;
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
      {signals.map((t) => (
        <Card key={t.label} padding="md" hover>
          <p className="text-xs uppercase tracking-wide text-ink-faint">{t.label}</p>
          <p className="mt-1.5 text-2xl font-semibold text-ink">{num(t.value)}</p>
          {t.note && <p className="mt-1 text-xs text-ink-faint">{t.note}</p>}
        </Card>
      ))}
    </div>
  );
}
