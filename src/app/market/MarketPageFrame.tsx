import type { ReactNode } from "react";

type MarketPageFrameProps = {
  children: ReactNode;
  description: string;
  errorMessage?: string | null;
  eyebrow: string;
  helperText?: string | null;
  logs: string[];
  successMessage?: string | null;
  title: string;
};

export default function MarketPageFrame({
  children,
  description,
  errorMessage,
  eyebrow,
  helperText,
  logs,
  successMessage,
  title,
}: MarketPageFrameProps) {
  return (
    <main className="px-4 py-6 sm:px-6 sm:py-8">
      <section className="mx-auto flex max-w-5xl flex-col gap-8">
        <div>
          <p className="text-sm font-medium text-emerald-700">{eyebrow}</p>
          <h1 className="mt-2 text-3xl font-semibold">{title}</h1>
          <p className="mt-2 text-zinc-600">{description}</p>
          {helperText ? (
            <p className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              {helperText}
            </p>
          ) : null}
        </div>

        {successMessage ? (
          <p className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-700">
            {successMessage}
          </p>
        ) : null}

        {errorMessage ? (
          <p className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
            에러: {errorMessage}
          </p>
        ) : null}

        {children}

        <section className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
          <h2 className="text-xl font-semibold">동기화 로그</h2>
          {logs.length === 0 ? (
            <p className="mt-4 rounded-md bg-zinc-50 p-3 text-sm text-zinc-600">
              아직 기록된 로그가 없습니다.
            </p>
          ) : (
            <ul className="mt-4 grid gap-2 text-sm text-zinc-600">
              {logs.map((log, index) => (
                <li className="rounded-md bg-zinc-50 p-3" key={`${log}-${index}`}>
                  {log}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-sm text-zinc-500">
            인증키와 비밀키는 화면에 표시하지 않습니다. 필요하면 설정 화면에서만
            갱신하세요.
          </p>
        </section>
      </section>
    </main>
  );
}
