// 웹앱(app/globals.css)과 같은 색 토큰. 색은 여기서만 정의합니다.
import { useColorScheme } from "react-native";

const light = {
  bg: "#f7f7f8",
  surface: "#ffffff",
  surface2: "#f1f1f3",
  border: "#e4e4e7",
  fg: "#18181b",
  muted: "#71717a",
  accent: "#3b5bfd",
  accentSoft: "#eef1ff",
  accentFg: "#ffffff",
  success: "#16a34a",
  successSoft: "#ecfdf3",
  danger: "#dc2626",
  dangerSoft: "#fef2f2",
  warning: "#d97706",
  warningSoft: "#fffbeb",
};

const dark: typeof light = {
  bg: "#0c0c0e",
  surface: "#16161a",
  surface2: "#1f1f24",
  border: "#2a2a31",
  fg: "#f4f4f5",
  muted: "#a1a1aa",
  accent: "#6b85ff",
  accentSoft: "#1c2240",
  accentFg: "#0c0c0e",
  success: "#4ade80",
  successSoft: "#11251a",
  danger: "#f87171",
  dangerSoft: "#2a1414",
  warning: "#fbbf24",
  warningSoft: "#2a2110",
};

export type Colors = typeof light;

export function useColors(): Colors {
  return useColorScheme() === "dark" ? dark : light;
}
