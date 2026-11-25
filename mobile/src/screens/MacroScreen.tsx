// 매크로 상세: 단계 보기, 실행에 쓸 값 입력, 실행/삭제
import { useCallback, useEffect, useState } from "react";
import { Alert, BackHandler, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { formatDate, hostOf, macrosApi } from "../api";
import { Badge, Button, Card, Field, Header, Muted, StepNumber, makeText } from "../components/ui";
import { RunView } from "../run/RunView";
import { useColors } from "../theme";
import type { Macro } from "../types";
import type { Nav } from "../nav";
import { statusOf } from "./HomeScreen";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

function scheduleText(m: Macro): string | null {
  const s = m.schedule;
  if (!s?.enabled) return null;
  if (s.kind === "once") return `${s.date ?? ""} ${s.time} 한 번`;
  if (s.kind === "daily") return `매일 ${s.time}`;
  return `매주 ${(s.weekdays ?? []).map((d) => WEEKDAYS[d]).join("·")} ${s.time}`;
}

export function MacroScreen({ id, nav }: { id: string; nav: Nav }) {
  const c = useColors();
  const t = makeText(c);
  const insets = useSafeAreaInsets();
  const [macro, setMacro] = useState<Macro | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [running, setRunning] = useState<Record<string, string> | null>(null);

  const load = useCallback(async () => {
    try {
      const m = await macrosApi.get(id);
      setMacro(m);
      setValues((prev) => {
        const next: Record<string, string> = {};
        for (const v of m.variables) next[v.name] = prev[v.name] ?? (v.secret ? "" : v.defaultValue);
        return next;
      });
    } catch (e) {
      setError((e as Error).message);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (running) return true; // 실행 중에는 닫기 버튼으로만
      nav.back();
      return true;
    });
    return () => sub.remove();
  }, [running, nav]);

  if (running && macro) {
    return (
      <RunView
        macro={macro}
        variables={running}
        onClose={() => {
          setRunning(null);
          load();
        }}
      />
    );
  }

  const missingSecret = macro?.variables.some((v) => v.secret && !values[v.name]);

  const run = () => {
    if (!macro) return;
    setRunning({ ...values });
  };

  const remove = () => {
    if (!macro) return;
    Alert.alert("매크로 삭제", `'${macro.name}'을(를) 지울까요? 웹에서도 사라져요.`, [
      { text: "취소", style: "cancel" },
      {
        text: "삭제",
        style: "destructive",
        onPress: async () => {
          await macrosApi.remove(macro.id).catch(() => {});
          nav.back();
        },
      },
    ]);
  };

  const sched = macro ? scheduleText(macro) : null;
  const st = macro ? statusOf(macro) : null;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Header title="매크로" onBack={nav.back} right={macro ? <Button title="삭제" variant="danger" size="sm" onPress={remove} /> : null} />
      {!macro ? (
        <View style={{ padding: 16 }}>{error ? <Text style={{ color: c.danger }}>{error}</Text> : <Muted>불러오는 중…</Muted>}</View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 120 }}>
          <View style={{ gap: 8 }}>
            {st ? <Badge label={st.label} tone={st.tone} /> : null}
            <Text style={t.h1}>{macro.name}</Text>
            <Muted>
              {hostOf(macro.targetUrl)} · {macro.steps.length}단계
            </Muted>
          </View>

          {macro.lastRun ? (
            <Card style={{ gap: 4 }}>
              <Text style={[t.body, { fontWeight: "600", color: macro.lastRun.status === "failed" ? c.danger : macro.lastRun.status === "success" ? c.success : c.warning }]}>
                최근 실행 {macro.lastRun.status === "success" ? "성공" : macro.lastRun.status === "failed" ? "실패" : "중"}
              </Text>
              <Muted>
                {formatDate(macro.lastRun.startedAt)}
                {macro.lastRun.message ? ` · ${macro.lastRun.message}` : ""}
              </Muted>
            </Card>
          ) : null}

          {sched ? (
            <Card style={{ gap: 4, backgroundColor: c.accentSoft, borderColor: c.accentSoft }}>
              <Text style={[t.body, { fontWeight: "600", color: c.accent }]}>예약: {sched}</Text>
              <Muted>예약 실행은 PC 크롬 확장이 맡아요. 앱에서는 지금 바로 실행할 수 있어요.</Muted>
            </Card>
          ) : null}

          {macro.variables.length ? (
            <View style={{ gap: 12 }}>
              <Text style={t.h2}>실행할 때 쓸 값</Text>
              {macro.variables.map((v) => (
                <Field
                  key={v.name}
                  label={v.label}
                  value={values[v.name] ?? ""}
                  onChangeText={(x) => setValues((all) => ({ ...all, [v.name]: x }))}
                  secureTextEntry={v.secret}
                  placeholder={v.secret ? "저장하지 않아요" : v.defaultValue}
                />
              ))}
            </View>
          ) : null}

          <View style={{ gap: 8 }}>
            <Text style={t.h2}>단계</Text>
            <Card style={{ padding: 0 }}>
              {macro.steps.map((s, i) => {
                const failed = macro.lastRun?.status === "failed" && macro.lastRun.failedStep === i;
                return (
                  <View key={s.id} style={[styles.stepRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border }]}>
                    <StepNumber n={i + 1} color={failed ? c.danger : undefined} />
                    <Text style={[t.body, { flex: 1 }, failed && { color: c.danger }]} numberOfLines={2}>
                      {s.label}
                    </Text>
                    {s.variable ? <Badge label={s.variable} tone="accent" /> : null}
                  </View>
                );
              })}
            </Card>
          </View>
        </ScrollView>
      )}
      {macro ? (
        <View style={[styles.bottom, { paddingBottom: insets.bottom + 16, backgroundColor: c.bg, borderColor: c.border }]}>
          <Button title={missingSecret ? "비밀번호를 넣어 주세요" : "지금 실행"} size="lg" disabled={missingSecret} onPress={run} />
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  stepRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 13 },
  bottom: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
});
