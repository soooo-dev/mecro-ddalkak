import { redirect } from "next/navigation";

// 랜딩 페이지는 UI 작업에서 채워집니다. 그전까지는 매크로 목록으로 보냅니다.
export default function Home() {
  redirect("/macros");
}
