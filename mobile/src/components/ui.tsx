// 공통 UI 조각. 웹앱의 components/ui 와 같은 모양(둥근 모서리, 포인트 색 하나)으로 맞췄어요.
import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { useColors, type Colors } from "../theme";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "record";

export function Button({
  title,
  onPress,
  variant = "primary",
  size = "md",
  disabled,
  loading,
  left,
  style,
}: {
  title: string;
  onPress?: () => void;
  variant?: Variant;
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
  loading?: boolean;
  left?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const palette: Record<Variant, { bg: string; fg: string; border?: string }> = {
    primary: { bg: c.accent, fg: c.accentFg },
    secondary: { bg: c.surface, fg: c.fg, border: c.border },
    ghost: { bg: "transparent", fg: c.muted },
    danger: { bg: "transparent", fg: c.danger },
    record: { bg: c.danger, fg: "#ffffff" },
  };
  const p = palette[variant];
  const height = size === "sm" ? 34 : size === "lg" ? 52 : 44;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        {
          height,
          paddingHorizontal: size === "sm" ? 12 : 18,
          backgroundColor: p.bg,
          borderColor: p.border ?? "transparent",
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={p.fg} size="small" /> : left}
      <Text style={{ color: p.fg, fontSize: size === "lg" ? 16 : 15, fontWeight: "600" }}>{title}</Text>
    </Pressable>
  );
}

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const c = useColors();
  const base = [styles.card, { backgroundColor: c.surface, borderColor: c.border }, style];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [base, pressed && { backgroundColor: c.surface2 }]}>
      {children}
    </Pressable>
  );
}

export function Badge({ label, tone = "neutral" }: { label: string; tone?: "neutral" | "accent" | "success" | "danger" | "warning" }) {
  const c = useColors();
  const map = {
    neutral: [c.surface2, c.muted],
    accent: [c.accentSoft, c.accent],
    success: [c.successSoft, c.success],
    danger: [c.dangerSoft, c.danger],
    warning: [c.warningSoft, c.warning],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={{ color: fg, fontSize: 12, fontWeight: "600" }}>{label}</Text>
    </View>
  );
}

export function Field({ label, hint, ...props }: TextInputProps & { label?: string; hint?: string }) {
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      {label ? <Text style={[styles.label, { color: c.fg }]}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={c.muted}
        autoCapitalize="none"
        autoCorrect={false}
        {...props}
        style={[styles.input, { backgroundColor: c.surface, borderColor: c.border, color: c.fg }, props.style]}
      />
      {hint ? <Text style={{ color: c.muted, fontSize: 12 }}>{hint}</Text> : null}
    </View>
  );
}

/** 화면 위쪽 막대: 뒤로 / 제목 / 오른쪽 버튼 */
export function Header({ title, onBack, right }: { title?: ReactNode; onBack?: () => void; right?: ReactNode }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: insets.top, borderColor: c.border, backgroundColor: c.bg }]}>
      <View style={styles.headerRow}>
        {onBack ? (
          <View style={styles.headerSide}>
            <Pressable onPress={onBack} hitSlop={12} accessibilityRole="button" accessibilityLabel="뒤로">
              <Text style={{ color: c.fg, fontSize: 26, lineHeight: 28 }}>‹</Text>
            </Pressable>
          </View>
        ) : null}
        <View style={{ flex: 1, alignItems: onBack ? "center" : "flex-start" }}>
          {typeof title === "string" ? (
            <Text numberOfLines={1} style={{ color: c.fg, fontSize: 16, fontWeight: "700" }}>
              {title}
            </Text>
          ) : (
            title
          )}
        </View>
        <View style={[styles.headerSide, { alignItems: "flex-end" }]}>{right}</View>
      </View>
    </View>
  );
}

export function Logo() {
  const c = useColors();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <View style={[styles.logoMark, { backgroundColor: c.accent }]}>
        <Svg width={13} height={13} viewBox="0 0 24 24">
          <Path d="M5 2.5l15 7.2-6.5 2-2 6.5L5 2.5z" fill={c.accentFg} />
        </Svg>
      </View>
      <Text style={{ color: c.fg, fontSize: 17, fontWeight: "700" }}>
        매크로 딸깍
      </Text>
    </View>
  );
}

export function StepNumber({ n, color, filled = true }: { n: number; color?: string; filled?: boolean }) {
  const c = useColors();
  const col = color ?? c.accent;
  return (
    <View
      style={[
        styles.stepNum,
        filled ? { backgroundColor: col } : { borderWidth: 1, borderStyle: "dashed", borderColor: col },
      ]}
    >
      <Text style={{ color: filled ? "#fff" : col, fontSize: 12, fontWeight: "600" }}>{n}</Text>
    </View>
  );
}

export function Muted({ children, style }: { children: ReactNode; style?: object }) {
  const c = useColors();
  return <Text style={[{ color: c.muted, fontSize: 14, lineHeight: 20 }, style]}>{children}</Text>;
}

export function makeText(c: Colors) {
  return StyleSheet.create({
    h1: { color: c.fg, fontSize: 24, fontWeight: "700", letterSpacing: -0.3 },
    h2: { color: c.fg, fontSize: 17, fontWeight: "700" },
    body: { color: c.fg, fontSize: 15, lineHeight: 21 },
    small: { color: c.muted, fontSize: 13 },
  });
}

const styles = StyleSheet.create({
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  card: { borderWidth: 1, borderRadius: 16, padding: 16 },
  badge: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3, alignSelf: "flex-start" },
  label: { fontSize: 14, fontWeight: "600" },
  input: { height: 46, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, fontSize: 15 },
  header: { borderBottomWidth: StyleSheet.hairlineWidth },
  headerRow: { height: 52, flexDirection: "row", alignItems: "center", paddingHorizontal: 16, gap: 8 },
  headerSide: { minWidth: 40 },
  logoMark: { width: 26, height: 26, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  stepNum: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center" },
});
