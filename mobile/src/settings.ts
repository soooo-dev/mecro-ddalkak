// 앱 설정: 매크로를 저장하는 웹앱 주소. 웹과 앱이 같은 주소를 쓰면 매크로 목록이 공유돼요.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";

export const DEFAULT_SERVER = "https://mecro-ddalkak.vercel.app";
const KEY = "ddalkak.server";

let current: string | null = null;
const listeners = new Set<(v: string) => void>();

export function normalizeServer(input: string): string {
  let s = input.trim().replace(/\/+$/, "");
  if (s && !/^https?:\/\//i.test(s)) s = "https://" + s;
  return s;
}

export async function getServer(): Promise<string> {
  if (current) return current;
  const saved = await AsyncStorage.getItem(KEY).catch(() => null);
  current = saved || DEFAULT_SERVER;
  return current;
}

export async function setServer(value: string): Promise<void> {
  current = normalizeServer(value) || DEFAULT_SERVER;
  await AsyncStorage.setItem(KEY, current);
  listeners.forEach((l) => l(current!));
}

export function useServer(): string | null {
  const [v, setV] = useState<string | null>(current);
  useEffect(() => {
    getServer().then(setV);
    listeners.add(setV);
    return () => {
      listeners.delete(setV);
    };
  }, []);
  return v;
}
