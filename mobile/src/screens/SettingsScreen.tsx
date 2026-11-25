// 설정: 매크로를 저장할 웹앱 주소
import { useEffect, useState } from "react";
import { BackHandler, ScrollView, Text, View } from "react-native";
import { Button, Card, Field, Header, Muted, makeText } from "../components/ui";
import { DEFAULT_SERVER, normalizeServer, setServer, useServer } from "../settings";
import { useColors } from "../theme";
import type { Nav } from "../nav";

export function SettingsScreen({ nav }: { nav: Nav }) {
  const c = useColors();
  const t = makeText(c);
  const server = useServer();
  const [value, setValue] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (server) setValue(server);
  }, [server]);

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      nav.back();
      return true;
    });
    return () => sub.remove();
  }, [nav]);

  const save = async () => {
    setChecking(true);
    setStatus(null);
    const url = normalizeServer(value) || DEFAULT_SERVER;
    try {
      const res = await fetch(url + "/api/macros");
      if (!res.ok) throw new Error();
      await setServer(url);
      setStatus("연결됐어요. 이 주소에 저장된 매크로를 보여 드릴게요.");
    } catch {
      setStatus("이 주소에 연결하지 못했어요. 매크로 딸깍 웹앱 주소가 맞는지 확인해 주세요.");
    } finally {
      setChecking(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title="설정" onBack={nav.back} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }} keyboardShouldPersistTaps="handled">
        <Field
          label="웹앱 주소"
          value={value}
          onChangeText={setValue}
          placeholder={DEFAULT_SERVER}
          keyboardType="url"
          hint="웹에서 쓰는 매크로 딸깍과 같은 주소를 넣으면 매크로가 함께 보여요."
        />
        <Button title="저장" onPress={save} loading={checking} />
        {status ? <Muted>{status}</Muted> : null}
        <Card style={{ gap: 6, backgroundColor: c.surface2 }}>
          <Text style={[t.body, { fontWeight: "600" }]}>웹과 앱, 이렇게 나눠 써요</Text>
          <Muted>앱: 휴대폰에서 바로 녹화하고 실행해요. 로그인은 앱 안 브라우저에 남아요.</Muted>
          <Muted>웹(PC 크롬): 정해진 시각 예약 실행까지 해요.</Muted>
        </Card>
      </ScrollView>
    </View>
  );
}
