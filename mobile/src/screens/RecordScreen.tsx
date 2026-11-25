// 녹화: 시작 주소 입력 → 앱 안 브라우저에서 평소처럼 조작 → 단계 확인 후 저장
import { useEffect, useRef, useState } from "react";
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView, type WebViewHandle, type WebViewMessageEvent } from "../components/web-view";
import { hostOf, macrosApi, normalizeUrl, rid } from "../api";
import { Button, Card, Field, Header, Muted, StepNumber, makeText } from "../components/ui";
import { RECORDER_JS, SELECTOR_JS } from "../inject/page-scripts";
import { useColors } from "../theme";
import type { Step } from "../types";
import type { Nav } from "../nav";

type Phase = "url" | "recording" | "review";

const RECORD_SCRIPT = `${SELECTOR_JS}\n${RECORDER_JS}\ntrue;`;

const EXAMPLES = ["studio.example.kr", "m.booking.naver.com"];

export function RecordScreen({ nav }: { nav: Nav }) {
  const c = useColors();
  const t = makeText(c);
  const insets = useSafeAreaInsets();
  const [phase, setPhase] = useState<Phase>("url");
  const [address, setAddress] = useState("");
  const [startUrl, setStartUrl] = useState("");
  const [steps, setSteps] = useState<Step[]>([]);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pageLoading, setPageLoading] = useState(false);
  const webRef = useRef<WebViewHandle>(null);
  const canGoBack = useRef(false);
  const flushWait = useRef<(() => void) | null>(null);

  // 안드로이드 뒤로 버튼: 녹화 중이면 웹페이지 뒤로
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (phase === "recording" && canGoBack.current) {
        webRef.current?.goBack();
        return true;
      }
      if (phase === "review") {
        setPhase("url");
        return true;
      }
      nav.back();
      return true;
    });
    return () => sub.remove();
  }, [phase, nav]);

  const start = () => {
    const url = normalizeUrl(address);
    if (!url) {
      setError("주소를 확인해 주세요. 예: studio.example.kr");
      return;
    }
    setError(null);
    setStartUrl(url);
    setSteps([{ id: rid("st"), type: "navigate", label: `${hostOf(url)} 열기`, value: url, pageUrl: url }]);
    setName(`${hostOf(url)} 매크로`);
    setPhase("recording");
  };

  const onMessage = (e: WebViewMessageEvent) => {
    let msg: { source?: string; type?: string; step?: Step };
    try {
      msg = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    if (msg.source !== "ddalkak") return;
    if (msg.type === "REC_STEP" && msg.step) setSteps((s) => [...s, msg.step!]);
    if (msg.type === "REC_FLUSHED") flushWait.current?.();
  };

  const finish = async () => {
    // 입력 중이던 값까지 받고 나서 확인 화면으로 넘어갑니다.
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 800);
      flushWait.current = () => {
        clearTimeout(timer);
        resolve();
      };
      webRef.current?.injectJavaScript("window.__ddalkakFlush && window.__ddalkakFlush(); true;");
    });
    flushWait.current = null;
    setPhase("review");
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const variables = steps.some((s) => s.variable === "비밀번호")
        ? [{ name: "비밀번호", label: "비밀번호", defaultValue: "", secret: true }]
        : [];
      const macro = await macrosApi.create({
        name: name.trim() || `${hostOf(startUrl)} 매크로`,
        targetUrl: startUrl,
        steps,
        variables,
        status: "ready",
      });
      nav.replace({ name: "macro", id: macro.id });
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };

  if (phase === "recording") {
    const count = steps.length - 1;
    return (
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <View style={[styles.recBar, { paddingTop: insets.top + 8, backgroundColor: c.surface, borderColor: c.border }]}>
          <View style={styles.recDot} />
          <Text style={{ color: c.fg, fontWeight: "600", flex: 1 }} numberOfLines={1}>
            녹화 중 · {hostOf(startUrl)}
          </Text>
          {pageLoading ? <Muted style={{ fontSize: 12 }}>불러오는 중</Muted> : null}
        </View>
        <WebView
          ref={webRef}
          source={{ uri: startUrl }}
          injectedJavaScriptBeforeContentLoaded={RECORD_SCRIPT}
          injectedJavaScript={RECORD_SCRIPT}
          onMessage={onMessage}
          onLoadStart={() => setPageLoading(true)}
          onLoadEnd={() => setPageLoading(false)}
          onNavigationStateChange={(s: { canGoBack: boolean }) => (canGoBack.current = s.canGoBack)}
          sharedCookiesEnabled
          thirdPartyCookiesEnabled
          setSupportMultipleWindows={false}
          style={{ flex: 1 }}
        />
        <View style={[styles.recFooter, { paddingBottom: insets.bottom + 12, backgroundColor: "#111" }]}>
          <Text style={{ color: "#fff", flex: 1, fontSize: 14 }}>
            평소처럼 눌러 보세요 · <Text style={{ fontWeight: "700" }}>{count}</Text>단계
          </Text>
          <Pressable onPress={() => setPhase("url")} hitSlop={8} style={styles.pill}>
            <Text style={{ color: "#aaa", fontWeight: "600" }}>취소</Text>
          </Pressable>
          <Pressable onPress={finish} style={[styles.pill, { backgroundColor: "#fff" }]}>
            <Text style={{ color: "#111", fontWeight: "700" }}>완료</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (phase === "review") {
    return (
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Header title="단계 확인" onBack={() => setPhase("url")} />
        <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 120 }}>
          <Field label="매크로 이름" value={name} onChangeText={setName} placeholder="예: 목요일 저녁 필라테스" />
          <View style={{ gap: 4 }}>
            <Text style={t.h2}>기록된 단계 {steps.length}개</Text>
            <Muted>필요 없는 단계는 지워 주세요. 비밀번호는 저장하지 않고 실행할 때마다 물어봐요.</Muted>
          </View>
          <Card style={{ padding: 0 }}>
            {steps.map((s, i) => (
              <View key={s.id} style={[styles.stepRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border }]}>
                <StepNumber n={i + 1} />
                <Text style={[t.body, { flex: 1 }]} numberOfLines={2}>
                  {s.label}
                </Text>
                {i > 0 ? (
                  <Pressable onPress={() => setSteps((all) => all.filter((x) => x.id !== s.id))} hitSlop={8}>
                    <Text style={{ color: c.muted, fontSize: 13 }}>삭제</Text>
                  </Pressable>
                ) : null}
              </View>
            ))}
          </Card>
          {steps.length < 2 ? <Muted>아직 기록된 동작이 없어요. 다시 녹화해 보세요.</Muted> : null}
          {error ? <Text style={{ color: c.danger }}>{error}</Text> : null}
        </ScrollView>
        <View style={[styles.bottom, { paddingBottom: insets.bottom + 16, backgroundColor: c.bg, borderColor: c.border }]}>
          <Button title="다시 녹화" variant="secondary" size="lg" style={{ flex: 1 }} onPress={() => {
              setSteps((all) => all.slice(0, 1));
              setPhase("recording");
            }}
          />
          <Button title="저장" size="lg" style={{ flex: 2 }} loading={saving} disabled={steps.length < 2} onPress={save} />
        </View>
      </KeyboardAvoidingView>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Header title="새 매크로" onBack={nav.back} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 20 }} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 6 }}>
          <Text style={t.h1}>어디서 시작할까요?</Text>
          <Muted>예약 사이트 주소를 넣으면 앱 안에서 열려요. 로그인부터 예약 버튼까지 평소처럼 눌러 주세요.</Muted>
        </View>
        <Field
          label="시작 주소"
          value={address}
          onChangeText={setAddress}
          placeholder="studio.example.kr/reserve"
          keyboardType="url"
          returnKeyType="go"
          onSubmitEditing={start}
          autoFocus
        />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {EXAMPLES.map((ex) => (
            <Pressable key={ex} onPress={() => setAddress(ex)} style={[styles.chip, { borderColor: c.border, backgroundColor: c.surface }]}>
              <Text style={{ color: c.muted, fontSize: 13 }}>{ex}</Text>
            </Pressable>
          ))}
        </View>
        {error ? <Text style={{ color: c.danger }}>{error}</Text> : null}
        <Button title="녹화 시작" variant="record" size="lg" onPress={start} left={<View style={[styles.recDot, { backgroundColor: "#fff" }]} />} />
        <Card style={{ gap: 6, backgroundColor: c.surface2 }}>
          <Text style={[t.body, { fontWeight: "600" }]}>이렇게 기록돼요</Text>
          <Muted>탭, 글자 입력, 목록 선택, 엔터를 단계로 남겨요. 화면을 찍는 게 아니라 버튼을 기억해서, 사이트가 조금 바뀌어도 찾아가요.</Muted>
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  recBar: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  recDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: "#ef4444" },
  recFooter: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingTop: 12 },
  pill: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 999 },
  stepRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 13 },
  bottom: { position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", gap: 10, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
});
