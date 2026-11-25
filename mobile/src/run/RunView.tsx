// 앱 안 브라우저에서 매크로를 실행하는 화면. 실행 과정을 그대로 보여 줘요.
import { useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView, type WebViewHandle, type WebViewMessageEvent } from "../components/web-view";
import { macrosApi, rid } from "../api";
import { Button, Muted } from "../components/ui";
import { PLAYER_JS, SELECTOR_JS } from "../inject/page-scripts";
import { useColors } from "../theme";
import type { Macro, MacroRun, Step } from "../types";
import { runSteps, type PageDriver, type RunProgress } from "./runner";

const LOAD_TIMEOUT = 30000;
const EXEC_TIMEOUT = 25000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type ExecResult = { ok: boolean; error?: string; navigated?: boolean };

/** WebView 하나를 PageDriver 로 감쌉니다. */
function createWebViewDriver(getWeb: () => WebViewHandle | null) {
  let loading = true; // 처음 주소를 불러오는 중
  let started = false;
  const loadWaiters = new Set<() => void>();
  const execWaiters = new Map<string, (r: ExecResult) => void>();

  const waitLoad = () =>
    new Promise<void>((resolve, reject) => {
      if (!loading) return resolve();
      const timer = setTimeout(() => {
        loadWaiters.delete(done);
        reject(new Error("페이지 로딩 시간이 초과됐어요."));
      }, LOAD_TIMEOUT);
      const done = () => {
        clearTimeout(timer);
        resolve();
      };
      loadWaiters.add(done);
    });

  const driver: PageDriver = {
    async navigate(url) {
      if (!started) {
        started = true; // 첫 주소는 WebView source 로 이미 불러오는 중
      } else {
        loading = true;
        getWeb()?.injectJavaScript(`location.href = ${JSON.stringify(url)}; true;`);
      }
      await waitLoad();
    },
    exec(step: Step) {
      const id = rid("x");
      return new Promise<ExecResult>((resolve) => {
        const timer = setTimeout(() => finish({ ok: false, error: `응답이 없어요: ${step.label}` }), EXEC_TIMEOUT);
        function finish(r: ExecResult) {
          clearTimeout(timer);
          execWaiters.delete(id);
          resolve(r);
        }
        execWaiters.set(id, finish);
        getWeb()?.injectJavaScript(`${SELECTOR_JS}\n${PLAYER_JS}
(function(){
  var post = function(r){ window.ReactNativeWebView.postMessage(JSON.stringify({ source: "ddalkak", type: "RESULT", id: ${JSON.stringify(id)}, result: r })); };
  window.__ddalkakPlayer.exec(${JSON.stringify(step)}).then(post, function(e){ post({ ok: false, error: String(e && e.message || e) }); });
})();
true;`);
      });
    },
    async settle(ms) {
      await sleep(ms);
      if (loading) await waitLoad();
    },
  };

  return {
    driver,
    onLoadStart() {
      loading = true;
      // 실행 중 페이지가 넘어가면 그 단계는 끝난 걸로 봅니다.
      for (const finish of Array.from(execWaiters.values())) finish({ ok: false, navigated: true });
    },
    onLoadEnd() {
      loading = false;
      for (const w of Array.from(loadWaiters)) w();
      loadWaiters.clear();
    },
    onMessage(e: WebViewMessageEvent) {
      try {
        const msg = JSON.parse(e.nativeEvent.data);
        if (msg.source === "ddalkak" && msg.type === "RESULT") execWaiters.get(msg.id)?.(msg.result || { ok: true });
      } catch {}
    },
  };
}

export function RunView({
  macro,
  variables,
  onClose,
}: {
  macro: Macro;
  variables: Record<string, string>;
  onClose: (run: MacroRun | null) => void;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const webRef = useRef<WebViewHandle>(null);
  const stopped = useRef(false);
  const [progress, setProgress] = useState<RunProgress>({ status: "running", stepIndex: -1, total: macro.steps.length });
  const [result, setResult] = useState<MacroRun | null>(null);
  const page = useMemo(() => createWebViewDriver(() => webRef.current), []);

  useEffect(() => {
    let alive = true;
    (async () => {
      const runId = rid("run");
      await macrosApi.reportRun(macro.id, { id: runId, startedAt: new Date().toISOString(), status: "running" });
      const run = await runSteps(macro, variables, page.driver, (p) => alive && setProgress(p), () => stopped.current, runId);
      await macrosApi.reportRun(macro.id, run);
      if (alive) setResult(run);
    })();
    return () => {
      alive = false;
      stopped.current = true;
    };
  }, [macro, variables, page]);

  const done = progress.status !== "running";
  const shown = Math.max(0, Math.min(progress.stepIndex + 1, progress.total));
  const pct = progress.total ? (done && progress.status === "success" ? 1 : shown / progress.total) : 0;
  const tone = progress.status === "success" ? c.success : progress.status === "failed" ? c.danger : c.accent;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={[styles.top, { paddingTop: insets.top + 8, backgroundColor: c.surface, borderColor: c.border }]}>
        <Text style={{ color: c.fg, fontWeight: "700", flex: 1 }} numberOfLines={1}>
          {macro.name}
        </Text>
        <Text style={{ color: tone, fontWeight: "600", fontSize: 13 }}>
          {progress.status === "success" ? "완료" : progress.status === "failed" ? "실패" : `${shown}/${progress.total}`}
        </Text>
      </View>
      <View style={[styles.track, { backgroundColor: c.surface2 }]}>
        <View style={{ width: `${pct * 100}%`, height: "100%", backgroundColor: tone }} />
      </View>
      <WebView
        ref={webRef}
        source={{ uri: macro.targetUrl }}
        onLoadStart={page.onLoadStart}
        onLoadEnd={page.onLoadEnd}
        onMessage={page.onMessage}
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        setSupportMultipleWindows={false}
        style={{ flex: 1 }}
      />
      <View style={[styles.panel, { paddingBottom: insets.bottom + 16, backgroundColor: c.surface, borderColor: c.border }]}>
        {progress.status === "running" ? (
          <>
            <Muted style={{ fontSize: 12 }}>지금 하는 일</Muted>
            <Text style={{ color: c.fg, fontSize: 15, fontWeight: "600" }} numberOfLines={2}>
              {progress.label || "준비 중"}
            </Text>
            <Button title="중지" variant="secondary" onPress={() => (stopped.current = true)} />
          </>
        ) : (
          <>
            <Text style={{ color: tone, fontSize: 17, fontWeight: "700" }}>
              {progress.status === "success" ? "딸깍, 끝났어요" : `${progress.stepIndex + 1}단계에서 멈췄어요`}
            </Text>
            {progress.message ? <Muted>{progress.message}</Muted> : <Muted>위 화면에서 결과를 확인해 보세요.</Muted>}
            <Button title="닫기" onPress={() => onClose(result)} />
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  track: { height: 3 },
  panel: { gap: 8, paddingHorizontal: 16, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth },
});
