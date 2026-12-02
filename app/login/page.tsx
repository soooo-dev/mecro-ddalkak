import { Suspense } from "react";
import { connection } from "next/server";
import { appPassword, needsPasswordSetup } from "@/lib/auth";
import { LoginForm } from "./login-form";

export const metadata = { title: "로그인 · 매크로 딸깍" };

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-sm px-4 py-20 sm:px-6">
      <Suspense fallback={null}>
        <LoginBody />
      </Suspense>
    </div>
  );
}

async function LoginBody() {
  await connection();
  if (needsPasswordSetup()) {
    return (
      <section>
        <h1 className="text-2xl font-bold tracking-tight">접근 비밀번호를 먼저 정해 주세요</h1>
        <p className="mt-2 text-sm text-muted">
          지금은 주소를 아는 누구나 매크로를 볼 수 있는 상태라 잠가 두었어요. 배포한 곳의 환경 변수에{" "}
          <code className="rounded bg-surface-2 px-1 font-mono text-xs">DDALKAK_PASSWORD</code>를 넣고 다시 배포해 주세요.
        </p>
      </section>
    );
  }
  if (!appPassword()) {
    return <p className="text-center text-sm text-muted">이 웹앱은 비밀번호 없이 쓰도록 설정돼 있어요.</p>;
  }
  return (
    <section>
      <h1 className="text-2xl font-bold tracking-tight">비밀번호를 입력해 주세요</h1>
      <p className="mt-1.5 text-sm text-muted">내 매크로는 나만 볼 수 있게 잠겨 있어요.</p>
      <LoginForm />
    </section>
  );
}
