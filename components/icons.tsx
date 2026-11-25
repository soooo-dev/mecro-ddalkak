// 의존성 없이 쓰는 최소 아이콘 세트 (24px 그리드, stroke 아이콘)
import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Base({ size = 18, children, ...rest }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const IconPlus = (p: IconProps) => (
  <Base {...p}><path d="M12 5v14M5 12h14" /></Base>
);
export const IconPlay = (p: IconProps) => (
  <Base {...p}><path d="M7 4.5v15l12-7.5-12-7.5z" fill="currentColor" stroke="none" /></Base>
);
export const IconStop = (p: IconProps) => (
  <Base {...p}><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none" /></Base>
);
export const IconRecord = (p: IconProps) => (
  <Base {...p}><circle cx="12" cy="12" r="6" fill="currentColor" stroke="none" /></Base>
);
export const IconClock = (p: IconProps) => (
  <Base {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Base>
);
export const IconCheck = (p: IconProps) => (
  <Base {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></Base>
);
export const IconX = (p: IconProps) => (
  <Base {...p}><path d="M6 6l12 12M18 6L6 18" /></Base>
);
export const IconAlert = (p: IconProps) => (
  <Base {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5M12 16.5v.01" /></Base>
);
export const IconArrowLeft = (p: IconProps) => (
  <Base {...p}><path d="M19 12H5M11 6l-6 6 6 6" /></Base>
);
export const IconArrowRight = (p: IconProps) => (
  <Base {...p}><path d="M5 12h14M13 6l6 6-6 6" /></Base>
);
export const IconTrash = (p: IconProps) => (
  <Base {...p}><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13" /></Base>
);
export const IconDownload = (p: IconProps) => (
  <Base {...p}><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></Base>
);
export const IconGlobe = (p: IconProps) => (
  <Base {...p}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" /></Base>
);
export const IconCursor = (p: IconProps) => (
  <Base {...p}><path d="M5 3.5l13 6.2-5.6 1.7-1.7 5.6L5 3.5z" /><path d="M12.6 12.6l5.4 5.4" /></Base>
);
export const IconKeyboard = (p: IconProps) => (
  <Base {...p}><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M7 10h.01M11 10h.01M15 10h.01M7 14h10" /></Base>
);
export const IconList = (p: IconProps) => (
  <Base {...p}><path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" /></Base>
);
export const IconHourglass = (p: IconProps) => (
  <Base {...p}><path d="M7 3h10M7 21h10M8 3c0 4 8 5 8 9s-8 5-8 9M16 3c0 4-8 5-8 9s8 5 8 9" /></Base>
);
export const IconCommand = (p: IconProps) => (
  <Base {...p}><rect x="4" y="8" width="16" height="9" rx="2" /><path d="M8 12.5h8" /></Base>
);
export const IconPuzzle = (p: IconProps) => (
  <Base {...p}><path d="M9 4h4v2.5a1.5 1.5 0 003 0V4h4v6h-2.5a1.5 1.5 0 000 3H20v7h-6v-2.5a1.5 1.5 0 00-3 0V20H4v-7h2.5a1.5 1.5 0 000-3H4V4h5z" /></Base>
);
export const IconVariable = (p: IconProps) => (
  <Base {...p}><path d="M8 4C5 6 5 18 8 20M16 4c3 2 3 14 0 16M10 9l4 6M14 9l-4 6" /></Base>
);
export const IconEdit = (p: IconProps) => (
  <Base {...p}><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" /></Base>
);
export const IconMonitor = (p: IconProps) => (
  <Base {...p}><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></Base>
);
export const IconPhone = (p: IconProps) => (
  <Base {...p}><rect x="7" y="2.5" width="10" height="19" rx="2.5" /><path d="M11 18.5h2" /></Base>
);
export const IconTouch = (p: IconProps) => (
  <Base {...p}><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11m0-1.5a1.5 1.5 0 0 1 3 0V11m0-.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-.5a5 5 0 0 1-4-2l-2.8-3.7a1.5 1.5 0 0 1 2.3-1.9L9 15" /></Base>
);
export const IconSwipe = (p: IconProps) => (
  <Base {...p}><path d="M12 20V4M7 9l5-5 5 5" /></Base>
);
export const IconUsb = (p: IconProps) => (
  <Base {...p}><path d="M12 3v14M9 6l3-3 3 3M7 11v2a2 2 0 0 0 2 2h3m5-6v2a2 2 0 0 1-2 2h-3" /><circle cx="12" cy="19" r="2" /></Base>
);
