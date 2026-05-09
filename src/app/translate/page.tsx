"use client";

"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { buildTextEditorHref } from "../products/workspaceLinks";

const glossary: Record<string, Record<string, string>> = {
  ko: {
    "长袖": "긴팔",
    "短袖": "반팔",
    "连衣裙": "원피스",
    "上衣": "상의",
    "裤子": "바지",
    "女装": "여성복",
    "男装": "남성복",
    "包邮": "무료배송",
    "现货": "즉시출고",
    "新品": "신상품",
    "纯棉": "면",
    "加绒": "기모",
    "黑色": "블랙",
    "白色": "화이트",
    "蓝色": "블루",
    "红色": "레드",
  },
  en: {
    긴팔: "long sleeve",
    반팔: "short sleeve",
    원피스: "dress",
    상의: "top",
    바지: "pants",
    여성복: "women's wear",
    남성복: "men's wear",
    무료배송: "free shipping",
    즉시출고: "ready to ship",
    신상품: "new arrival",
    면: "cotton",
    기모: "fleece",
    블랙: "black",
    화이트: "white",
    블루: "blue",
    레드: "red",
  },
};

function applyGlossary(text: string, target: "ko" | "en") {
  const map = glossary[target];
  let translated = text;

  for (const [source, destination] of Object.entries(map)) {
    translated = translated.replaceAll(source, destination);
  }

  return translated;
}

function splitLines(text: string) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export default function TranslatePage() {
  const [sourceText, setSourceText] = useState(
    "长袖 여성복 / 무료배송 / 신상품\n纯棉 블랙 상의",
  );
  const [target, setTarget] = useState<"ko" | "en">("ko");
  const [bulkInput, setBulkInput] = useState(
    "长袖, 긴팔\n短袖, 반팔\n连衣裙, 원피스",
  );

  const previewLines = useMemo(
    () => splitLines(sourceText).map((line) => applyGlossary(line, target)),
    [sourceText, target],
  );

  const bulkRows = useMemo(
    () =>
      splitLines(bulkInput).map((line) => {
        const [source, destination] = line.split(",").map((item) => item.trim());

        return {
          destination: destination || applyGlossary(source || "", target),
          source: source || "",
        };
      }),
    [bulkInput, target],
  );

  return (
    <main className="px-4 py-6 sm:px-6 sm:py-8">
      <section className="mx-auto flex max-w-6xl flex-col gap-8">
        <div>
          <p className="text-sm font-medium text-emerald-700">번역</p>
          <h1 className="mt-2 text-3xl font-semibold">브라우저 번역하기</h1>
          <p className="mt-2 text-zinc-600">
            외부 번역 API 없이, 상품명과 안내문을 빠르게 초안으로 바꾸는 작업공간입니다.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              className="inline-flex h-11 min-h-[44px] items-center rounded-full border border-zinc-300 px-4 text-sm font-medium hover:bg-zinc-100"
              href={buildTextEditorHref({
                mode: target === "en" ? "ko" : "product",
                text: sourceText,
                title: "번역 초안 편집",
              })}
            >
              에디터로 보내기
            </Link>
            <Link
              className="inline-flex h-11 min-h-[44px] items-center rounded-full border border-zinc-300 px-4 text-sm font-medium hover:bg-zinc-100"
              href={buildTextEditorHref({
                mode: "guide",
                text: previewLines.join("\n"),
                title: "주문 안내 번역",
              })}
            >
              주문 안내로 보내기
            </Link>
          </div>
        </div>

        <section className="grid gap-4 lg:grid-cols-2">
          <article className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <h2 className="text-xl font-semibold">문장 번역</h2>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                className={`h-10 rounded-full px-3 text-sm font-medium ${
                  target === "ko"
                    ? "bg-zinc-950 text-white"
                    : "border border-zinc-300 bg-white text-zinc-700"
                }`}
                onClick={() => setTarget("ko")}
                type="button"
              >
                한국어 초안
              </button>
              <button
                className={`h-10 rounded-full px-3 text-sm font-medium ${
                  target === "en"
                    ? "bg-zinc-950 text-white"
                    : "border border-zinc-300 bg-white text-zinc-700"
                }`}
                onClick={() => setTarget("en")}
                type="button"
              >
                영어 초안
              </button>
            </div>
            <textarea
              className="mt-4 min-h-[180px] w-full rounded-md border border-zinc-300 px-3 py-2 outline-none focus:border-zinc-500"
              onChange={(event) => setSourceText(event.target.value)}
              value={sourceText}
            />
            <div className="mt-4 grid gap-3">
              {previewLines.map((line, index) => (
                <div
                  className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-sm"
                  key={`${line}-${index}`}
                >
                  {line}
                </div>
              ))}
            </div>
          </article>

          <article className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <h2 className="text-xl font-semibold">일괄 번역</h2>
            <p className="mt-2 text-sm text-zinc-500">
              `원문, 번역문` 형식으로 넣으면 한 번에 치환표를 만들 수 있습니다.
            </p>
            <textarea
              className="mt-4 min-h-[180px] w-full rounded-md border border-zinc-300 px-3 py-2 outline-none focus:border-zinc-500"
              onChange={(event) => setBulkInput(event.target.value)}
              value={bulkInput}
            />
            <div className="mt-4 grid gap-3">
              {bulkRows.map((row, index) => (
                <div
                  className="grid gap-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-sm"
                  key={`${row.source}-${index}`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-medium">{row.source || "원문 없음"}</span>
                    <span className="text-zinc-500">→</span>
                    <span className="font-medium">{row.destination || "번역 없음"}</span>
                  </div>
                </div>
              ))}
            </div>
          </article>
        </section>

        <section className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
          <h2 className="text-xl font-semibold">자주 쓰는 치환 예시</h2>
          <p className="mt-2 text-sm text-zinc-500">
            타오바오, Tmall, 1688, AliExpress 수집 문구를 주문자용 표현으로 바꿀 때
            참고합니다.
          </p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {Object.entries(glossary.ko).map(([source, destination]) => (
              <div
                className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-sm"
                key={source}
              >
                <p className="font-medium">{source}</p>
                <p className="mt-1 text-zinc-500">{destination}</p>
              </div>
            ))}
          </div>
        </section>
      </section>
    </main>
  );
}
