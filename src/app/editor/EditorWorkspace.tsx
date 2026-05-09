"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

type JobItem = {
  createdAt: string;
  input: string;
  output: string;
  title: string;
  mode: string;
};

const rewriteModes = [
  { label: "원문 다듬기", value: "clean" },
  { label: "짧게 요약", value: "shorten" },
  { label: "상품 설명형", value: "product" },
  { label: "주문 안내형", value: "guide" },
  { label: "한국어 자연화", value: "ko" },
];

function createPreview(text: string, mode: string) {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (mode === "shorten") {
    return lines.map((line) => line.replace(/(입니다|합니다|합니다\.)/g, "입니다."));
  }

  if (mode === "product") {
    return lines.map((line) => `• ${line.replaceAll(" / ", " · ")}`);
  }

  if (mode === "guide") {
    return lines.map((line) => line.replaceAll("가능", "가능합니다"));
  }

  if (mode === "ko") {
    return lines.map((line) => line.replace(/\s+/g, " ").trim());
  }

  return lines;
}

export default function EditorWorkspace() {
  const searchParams = useSearchParams();
  const [title, setTitle] = useState(searchParams.get("title") ?? "상품 설명 편집");
  const [mode, setMode] = useState(searchParams.get("mode") ?? "clean");
  const [input, setInput] = useState(
    searchParams.get("text") ??
      "빠른 출고 가능 / 고퀄리티 상품입니다.\n사이즈 문의는 주문 전 확인해 주세요.",
  );
  const [replaceFrom, setReplaceFrom] = useState("");
  const [replaceTo, setReplaceTo] = useState("");
  const [aiError, setAiError] = useState("");
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [jobs, setJobs] = useState<JobItem[]>(() => {
    if (typeof window === "undefined") {
      return [];
    }

    const storedJobs = window.localStorage.getItem("daebagi-editor-jobs");

    if (!storedJobs) {
      return [];
    }

    try {
      return JSON.parse(storedJobs) as JobItem[];
    } catch {
      window.localStorage.removeItem("daebagi-editor-jobs");
      return [];
    }
  });

  useEffect(() => {
    window.localStorage.setItem("daebagi-editor-jobs", JSON.stringify(jobs));
  }, [jobs]);

  const preview = useMemo(() => {
    const replaced =
      replaceFrom && replaceTo ? input.replaceAll(replaceFrom, replaceTo) : input;

    return createPreview(replaced, mode);
  }, [input, mode, replaceFrom, replaceTo]);

  function saveJob() {
    setJobs((current) => [
      {
        createdAt: new Date().toISOString(),
        input,
        mode,
        output: preview.join("\n"),
        title,
      },
      ...current,
    ]);
  }

  async function runAiRewrite() {
    setAiError("");
    setIsAiLoading(true);

    try {
      const response = await fetch("/api/ai/rewrite", {
        body: JSON.stringify({ input, mode, title }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      const payload = (await response.json()) as {
        error?: string;
        output?: string;
      };

      if (!response.ok || !payload.output) {
        throw new Error(payload.error || "AI 편집 결과가 없습니다.");
      }

      const output = payload.output;

      setJobs((current) => [
        {
          createdAt: new Date().toISOString(),
          input,
          mode: `${mode}:ai`,
          output,
          title,
        },
        ...current,
      ]);
      setInput(output);
    } catch (error) {
      setAiError(error instanceof Error ? error.message : "AI 편집에 실패했습니다.");
    } finally {
      setIsAiLoading(false);
    }
  }

  return (
    <main className="px-4 py-6 sm:px-6 sm:py-8">
      <section className="mx-auto flex max-w-6xl flex-col gap-8">
        <div>
          <p className="text-sm font-medium text-emerald-700">에디터</p>
          <h1 className="mt-2 text-3xl font-semibold">텍스트 에디터 작업공간</h1>
          <p className="mt-2 text-zinc-600">
            상품명, 설명문, 주문 안내를 바로 다듬고 저장합니다.
          </p>
        </div>

        <section className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
          <article className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-3">
              <label className="grid gap-2">
                <span className="text-sm font-medium">작업 제목</span>
                <input
                  className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                  onChange={(event) => setTitle(event.target.value)}
                  value={title}
                />
              </label>

              <div className="flex flex-wrap gap-2">
                {rewriteModes.map((item) => (
                  <button
                    className={`h-10 rounded-full px-3 text-sm font-medium ${
                      mode === item.value
                        ? "bg-zinc-950 text-white"
                        : "border border-zinc-300 bg-white text-zinc-700"
                    }`}
                    onClick={() => setMode(item.value)}
                    key={item.value}
                    type="button"
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <label className="grid gap-2">
                  <span className="text-sm font-medium">찾을 문구</span>
                  <input
                    className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                    onChange={(event) => setReplaceFrom(event.target.value)}
                    value={replaceFrom}
                  />
                </label>
                <label className="grid gap-2">
                  <span className="text-sm font-medium">바꿀 문구</span>
                  <input
                    className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                    onChange={(event) => setReplaceTo(event.target.value)}
                    value={replaceTo}
                  />
                </label>
              </div>

              <label className="grid gap-2">
                <span className="text-sm font-medium">원문</span>
                <textarea
                  className="min-h-[240px] resize-y rounded-md border border-zinc-300 px-3 py-2 outline-none focus:border-zinc-500"
                  onChange={(event) => setInput(event.target.value)}
                  value={input}
                />
              </label>
            </div>
          </article>

          <article className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-xl font-semibold">미리보기</h2>
                <p className="mt-1 text-sm text-zinc-500">
                  치환 후 결과를 바로 확인하고 저장합니다.
                </p>
              </div>
              <button
                className="h-12 min-h-[48px] rounded-md bg-zinc-950 px-4 font-medium text-white hover:bg-zinc-800"
                onClick={saveJob}
                type="button"
              >
                편집 저장
              </button>
              <button
                className="h-12 min-h-[48px] rounded-md bg-emerald-600 px-4 font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-zinc-300"
                disabled={isAiLoading}
                onClick={runAiRewrite}
                type="button"
              >
                {isAiLoading ? "AI 편집 중" : "AI로 다듬기"}
              </button>
            </div>

            {aiError ? (
              <p className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {aiError}
              </p>
            ) : null}

            <div className="mt-4 grid gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
              {preview.length > 0 ? (
                preview.map((line, index) => (
                  <p className="text-sm leading-6 text-zinc-800" key={`${line}-${index}`}>
                    {line}
                  </p>
                ))
              ) : (
                <p className="text-sm text-zinc-500">표시할 문장이 없습니다.</p>
              )}
            </div>

            <div className="mt-4 grid gap-3">
              <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4">
                <p className="text-sm font-medium">저장된 작업</p>
                <p className="mt-1 text-sm text-zinc-500">
                  마지막 편집 결과는 로컬에 저장됩니다.
                </p>
              </div>
              {jobs.length === 0 ? (
                <p className="rounded-lg border border-zinc-200 bg-white p-4 text-sm text-zinc-600">
                  아직 저장된 편집이 없습니다.
                </p>
              ) : (
                jobs.slice(0, 5).map((job) => (
                  <article
                    className="rounded-lg border border-zinc-200 bg-white p-4"
                    key={`${job.createdAt}-${job.title}`}
                  >
                    <p className="font-medium">{job.title}</p>
                    <p className="mt-1 text-sm text-zinc-500">{job.mode}</p>
                    <p className="mt-2 line-clamp-3 text-sm text-zinc-700">
                      {job.output}
                    </p>
                  </article>
                ))
              )}
            </div>
          </article>
        </section>
      </section>
    </main>
  );
}
