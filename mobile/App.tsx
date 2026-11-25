import { StatusBar } from "expo-status-bar";
import { useMemo, useState } from "react";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import type { Nav, Route } from "./src/nav";
import { HomeScreen } from "./src/screens/HomeScreen";
import { MacroScreen } from "./src/screens/MacroScreen";
import { RecordScreen } from "./src/screens/RecordScreen";
import { SettingsScreen } from "./src/screens/SettingsScreen";
import { useColors } from "./src/theme";

export default function App() {
  const c = useColors();
  const [stack, setStack] = useState<Route[]>([{ name: "home" }]);
  const [refreshKey, setRefreshKey] = useState(0);

  const nav: Nav = useMemo(
    () => ({
      push: (r) => setStack((s) => [...s, r]),
      back: () => {
        setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
        setRefreshKey((k) => k + 1);
      },
      replace: (r) => setStack((s) => [...s.slice(0, -1), r]),
    }),
    [],
  );

  const route = stack[stack.length - 1];

  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        {route.name === "home" && <HomeScreen nav={nav} refreshKey={refreshKey} />}
        {route.name === "record" && <RecordScreen nav={nav} />}
        {route.name === "macro" && <MacroScreen key={route.id} id={route.id} nav={nav} />}
        {route.name === "settings" && <SettingsScreen nav={nav} />}
      </View>
    </SafeAreaProvider>
  );
}
