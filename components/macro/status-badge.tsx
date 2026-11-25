import { Badge } from "@/components/ui/badge";
import { STATUS_LABEL, type DisplayStatus } from "@/lib/format";

const TONE = {
  draft: "neutral",
  ready: "neutral",
  scheduled: "accent",
  running: "warning",
  error: "danger",
} as const;

export function StatusBadge({ status }: { status: DisplayStatus }) {
  return (
    <Badge tone={TONE[status]} dot>
      {STATUS_LABEL[status]}
    </Badge>
  );
}
