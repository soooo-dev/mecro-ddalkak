// 첫 화면: 내 매크로 목록 + 녹화로 새 매크로 만들기
import { useCallback, useEffect, useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { formatDate, hostOf, macrosApi } from "../api";
import { Badge, Button, Card, Header, Logo, Muted, makeText } from "../components/ui";
import { useServer } from "../settings";
import { useColors } from "../theme";
import type { Macro } from "../types";
import type { Nav } from "../nav";

export function statusOf(m: Macro): { label: string; tone: "neutral" | "accent" | "success" | "danger" | "warning" } {
  if (m.status === "running") return { label: "실행 중", tone: "warning" };
  if (m.status === "error") return { label: "확인 필요", tone: "danger" };
  if (m.schedule?.enabled) return { label: "예약 실행", tone: "accent" };
  if (m.status === "draft") return { label: "임시 저장", tone: "neutral" };
  return { label: "준비됨", tone: "neutral" };
}

export function HomeScreen({ nav, refreshKey }: { nav: Nav; refreshKey: number }) {
  const c = useColors();
  const t = makeText(c);
  const insets = useSafeAreaInsets();
  const server = useServer();
  const [macros, setMacros] = useState<Macro[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(null);
      setMacros(await macrosApi.list());
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    if (server) load();
  }, [server, load, refreshKey]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Header
        title={<Logo />}
        right={
          <Pressable onPress={() => nav.push({ name: "settings" })} hitSlop={10} accessibilityLabel="설정">
            <Text style={{ color: c.muted, fontSize: 14, fontWeight: "600" }}>설정</Text>
          </Pressable>
        }
      />
      <FlatList
        data={macros ?? []}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 120, gap: 12 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.muted} />}
        ListHeaderComponent={
          <View style={{ gap: 6, marginBottom: 8 }}>
            <Text style={t.h1}>내 매크로</Text>
            <Muted>한 번 해 보이면, 다음부터는 딸깍.</Muted>
          </View>
        }
        ListEmptyComponent={
          error ? (
            <Card style={{ gap: 10 }}>
              <Text style={[t.h2, { color: c.danger }]}>목록을 불러오지 못했어요</Text>
              <Muted>{error}</Muted>
              <Muted>지금 주소: {server}</Muted>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Button title="다시 시도" size="sm" variant="secondary" onPress={load} />
                <Button title="주소 바꾸기" size="sm" variant="ghost" onPress={() => nav.push({ name: "settings" })} />
              </View>
            </Card>
          ) : macros ? (
            <Card style={{ alignItems: "center", paddingVertical: 36, gap: 8 }}>
              <Text style={{ fontSize: 30 }}>🧘</Text>
              <Text style={t.h2}>아직 매크로가 없어요</Text>
              <Muted style={{ textAlign: "center" }}>
                예약 사이트에서 평소처럼 한 번 눌러 보면{"\n"}그대로 매크로가 돼요.
              </Muted>
            </Card>
          ) : (
            <Muted>불러오는 중…</Muted>
          )
        }
        renderItem={({ item }) => {
          const st = statusOf(item);
          return (
            <Card onPress={() => nav.push({ name: "macro", id: item.id })} style={{ gap: 8 }}>
              <View style={styles.row}>
                <Text style={[t.h2, { flex: 1 }]} numberOfLines={1}>
                  {item.name}
                </Text>
                <Badge label={st.label} tone={st.tone} />
              </View>
              <Text style={t.small} numberOfLines={1}>
                {hostOf(item.targetUrl)} · {item.steps.length}단계
                {item.lastRun ? ` · 최근 ${formatDate(item.lastRun.startedAt)} ${item.lastRun.status === "success" ? "성공" : item.lastRun.status === "failed" ? "실패" : "실행 중"}` : ""}
              </Text>
            </Card>
          );
        }}
      />
      <View style={[styles.bottom, { paddingBottom: insets.bottom + 16, backgroundColor: c.bg, borderColor: c.border }]}>
        <Button
          title="녹화로 매크로 만들기"
          size="lg"
          left={<View style={styles.recDot} />}
          onPress={() => nav.push({ name: "record" })}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  bottom: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  recDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: "#fecaca" },
});
