// react-native-webview 의 타입 선언(WebView<P = undefined>)이 최신 TypeScript 에서
// props 를 never 로 만들어서, 같은 컴포넌트를 올바른 타입으로 다시 내보냅니다.
import type { ForwardRefExoticComponent, RefAttributes } from "react";
import { WebView as RNWebView, type WebViewProps } from "react-native-webview";

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export type WebViewHandle = RNWebView<{}>;
export const WebView = RNWebView as unknown as ForwardRefExoticComponent<WebViewProps & RefAttributes<WebViewHandle>>;
export type { WebViewMessageEvent } from "react-native-webview";
