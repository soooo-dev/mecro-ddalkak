import type { StepType } from "@/lib/types";
import { IconCommand, IconCursor, IconGlobe, IconHourglass, IconKeyboard, IconList } from "@/components/icons";

const MAP = {
  navigate: IconGlobe,
  click: IconCursor,
  type: IconKeyboard,
  select: IconList,
  press: IconCommand,
  wait: IconHourglass,
} as const;

export function StepIcon({ type, size = 16 }: { type: StepType; size?: number }) {
  const Icon = MAP[type];
  return <Icon size={size} />;
}
