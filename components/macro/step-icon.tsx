import type { StepType } from "@/lib/types";
import { IconArrowLeft, IconCommand, IconCursor, IconGlobe, IconHourglass, IconKeyboard, IconList, IconPhone, IconSwipe, IconTouch } from "@/components/icons";

const MAP = {
  navigate: IconGlobe,
  click: IconCursor,
  type: IconKeyboard,
  select: IconList,
  press: IconCommand,
  wait: IconHourglass,
  launch: IconPhone,
  tap: IconTouch,
  longpress: IconTouch,
  swipe: IconSwipe,
  back: IconArrowLeft,
} as const;

export function StepIcon({ type, size = 16 }: { type: StepType; size?: number }) {
  const Icon = MAP[type];
  return <Icon size={size} />;
}
