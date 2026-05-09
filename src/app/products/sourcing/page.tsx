import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import ProductQueryBar from "../ProductQueryBar";
import ProductWorkspaceTabs from "../ProductWorkspaceTabs";
import ProductSummaryCards from "../ProductSummaryCards";
import {
  buildImageEditorHref,
  buildTextEditorHref,
} from "../workspaceLinks";

type SearchParams = Promise<{
  band?: string;
  market?: string;
  q?: string;
}>;

type SourcingRow = {
  brand: string | null;
  category: string | null;
  group_name: string | null;
  id: string;
  image_url: string | null;
  memo: string | null;
  name: string;
  sale_price_krw: number | null;
  source_market: string | null;
  source_url: string | null;
  status: string;
};

export const dynamic = "force-dynamic";

function scoreProduct(row: SourcingRow, keyword: string) {
  const terms = keyword
    .split(/\s+/)
    .map((term) => term.trim().toLowerCase())
    .filter(Boolean);
  const haystack = [
    row.name,
    row.brand,
    row.category,
    row.group_name,
    row.memo,
    row.source_market,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  let score = 0;
  const reasons: string[] = [];

  for (const term of terms) {
    if (!term) continue;

    if (haystack.includes(term)) {
      score += 3;
      reasons.push(`키워드 "${term}" 일치`);
    }
  }

  if (row.group_name) {
    score += 1;
    reasons.push("그룹 지정됨");
  }

  if (row.status === "active") {
    score += 1;
  }

  if (row.image_url) {
    score += 1;
    reasons.push("이미지 있음");
  }

  if (row.source_url) {
    score += 1;
    reasons.push("원본 URL 있음");
  }

  if (row.sale_price_krw && row.sale_price_krw > 0) {
    score += 1;
    reasons.push("판매가 산정됨");
  }

  return { reasons, score };
}

function getPriorityBand(score: number) {
  if (score >= 6) {
    return "high";
  }

  if (score >= 3) {
    return "medium";
  }

  return "low";
}

function getPriorityLabel(band: string) {
  if (band === "high") return "즉시 추천";
  if (band === "medium") return "검토";
  return "보류";
}

export default async function ProductSourcingPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const keyword = String(params.q ?? "").trim();
  const market = String(params.market ?? "").trim();
  const band = String(params.band ?? "").trim();

  const { data, error } = await supabase
    .from("products")
    .select(
      "id, name, brand, category, group_name, image_url, memo, sale_price_krw, source_market, source_url, status",
    )
    .order("created_at", { ascending: false })
    .limit(120);

  let rows = (data ?? []) as SourcingRow[];

  if (market) {
    rows = rows.filter((row) => row.source_market === market);
  }

  if (keyword) {
    const lower = keyword.toLowerCase();
    rows = rows.filter((row) =>
      [row.name, row.brand, row.category, row.group_name, row.memo, row.source_market]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(lower)),
    );
  }

  const scored = rows
    .map((row) => ({ ...row, ...scoreProduct(row, keyword) }))
    .sort((left, right) => right.score - left.score)
    .slice(0, 24);

  const prioritized = scored.map((row) => ({
    ...row,
    band: getPriorityBand(row.score),
  }));

  const filtered =
    band && band !== "all"
      ? prioritized.filter((row) => row.band === band)
      : prioritized;

  const highPriority = filtered.filter((row) => row.band === "high");
  const mediumPriority = filtered.filter((row) => row.band === "medium");
  const lowPriority = filtered.filter((row) => row.band === "low");
  const prioritySections = [
    { tone: "emerald" as const, title: "즉시 추천", rows: highPriority },
    { tone: "amber" as const, title: "검토", rows: mediumPriority },
    { tone: "zinc" as const, title: "보류", rows: lowPriority },
  ];

  function buildRegistrationHref(row: SourcingRow) {
    const params = new URLSearchParams();

    for (const [key, value] of [
      ["name", row.name],
      ["brand", row.brand],
      ["category", row.category],
      ["group_name", row.group_name],
      ["image_url", row.image_url],
      ["source_market", row.source_market],
      ["source_url", row.source_url],
      ["memo", row.memo],
    ] as const) {
      if (value) {
        params.set(key, value);
      }
    }

    return `/products?${params.toString()}`;
  }

  function buildFilterHref(nextBand: string) {
    const params = new URLSearchParams();

    if (keyword) params.set("q", keyword);
    if (market) params.set("market", market);
    if (nextBand && nextBand !== "all") params.set("band", nextBand);

    const query = params.toString();

    return query ? `/products/sourcing?${query}` : "/products/sourcing";
  }

  return (
    <main className="px-4 py-6 sm:px-6 sm:py-8">
      <section className="mx-auto flex max-w-6xl flex-col gap-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-medium text-emerald-700">상품 관리</p>
            <h1 className="mt-2 text-3xl font-semibold">AI 상품 소싱</h1>
            <p className="mt-2 text-zinc-600">
              상품명, 카테고리, 그룹명 기준으로 소싱 후보를 추천합니다.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              className="flex h-12 min-h-[48px] items-center rounded-md border border-zinc-300 px-4 font-medium hover:bg-zinc-100"
              href="/products/manage"
            >
              등록 상품 관리
            </Link>
            <Link
              className="flex h-12 min-h-[48px] items-center rounded-md bg-zinc-950 px-4 font-medium text-white hover:bg-zinc-800"
              href="/products/groups"
            >
              그룹 관리
            </Link>
          </div>
        </div>

        <ProductWorkspaceTabs active="sourcing" />

        {error ? (
          <p className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
            에러: {error.message}
          </p>
        ) : null}

        <ProductQueryBar
          fields={[
            {
              defaultValue: keyword,
              name: "q",
              placeholder: "소싱 키워드 입력",
              type: "text",
            },
            {
              defaultValue: market,
              name: "market",
              options: [
                { label: "전체 마켓", value: "" },
                { label: "Taobao", value: "taobao" },
                { label: "Tmall", value: "tmall" },
                { label: "AliExpress", value: "aliexpress" },
                { label: "1688", value: "1688" },
                { label: "VVIC", value: "vvic" },
                { label: "Taoworld", value: "taoworld" },
                { label: "Amazon US", value: "amazon_us" },
              ],
              type: "select",
            },
          ]}
          gridClassName="md:grid-cols-[1fr_180px_auto]"
          helpText="키워드와 마켓을 고르고, 즉시 추천 / 검토 / 보류로 나눠 소싱 후보를 확인합니다."
          resetHref="/products/sourcing"
          submitLabel="소싱 추천"
        />

        <div className="flex flex-wrap gap-2">
          <Link
            className={`inline-flex h-11 min-h-[44px] items-center rounded-full px-4 text-sm font-medium ${
              !band
                ? "bg-zinc-950 text-white"
                : "border border-zinc-300 bg-white hover:bg-zinc-100"
            }`}
            href={buildFilterHref("all")}
          >
            전체
          </Link>
          <Link
            className={`inline-flex h-11 min-h-[44px] items-center rounded-full px-4 text-sm font-medium ${
              band === "high"
                ? "bg-emerald-600 text-white"
                : "border border-zinc-300 bg-white hover:bg-zinc-100"
            }`}
            href={buildFilterHref("high")}
          >
            즉시 추천
          </Link>
          <Link
            className={`inline-flex h-11 min-h-[44px] items-center rounded-full px-4 text-sm font-medium ${
              band === "medium"
                ? "bg-amber-500 text-white"
                : "border border-zinc-300 bg-white hover:bg-zinc-100"
            }`}
            href={buildFilterHref("medium")}
          >
            검토
          </Link>
          <Link
            className={`inline-flex h-11 min-h-[44px] items-center rounded-full px-4 text-sm font-medium ${
              band === "low"
                ? "bg-zinc-700 text-white"
                : "border border-zinc-300 bg-white hover:bg-zinc-100"
            }`}
            href={buildFilterHref("low")}
          >
            보류
          </Link>
        </div>

        <ProductSummaryCards
          columns="sm:grid-cols-2 xl:grid-cols-4"
          items={[
            {
              label: "후보 수",
              value: `${filtered.length.toLocaleString()}개`,
            },
            {
              label: "추천 기준",
              tone: "emerald",
              value: "키워드 + 그룹 + 이미지",
            },
            {
              label: "빠른 이동",
              tone: "blue",
              value: "관리 화면으로 연결",
              note: "선택한 후보는 등록 상품 관리에서 바로 그룹/상태를 정리할 수 있습니다.",
            },
            {
              label: "추천 분포",
              tone: "zinc",
              value: `${highPriority.length.toLocaleString()} / ${mediumPriority.length.toLocaleString()} / ${lowPriority.length.toLocaleString()}`,
              note: "즉시 추천 / 검토 / 보류 순으로 보입니다.",
            },
          ]}
        />

        {filtered.length === 0 ? (
          <p className="rounded-lg border border-zinc-200 bg-white p-4 text-zinc-600">
            조건에 맞는 소싱 후보가 없습니다.
          </p>
        ) : (
          <section className="grid gap-6">
            {prioritySections.map(({ title, rows, tone }) => {
              const list = rows;

              return (
                <section className="grid gap-3" key={title}>
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <h2 className="text-lg font-semibold">{title}</h2>
                      <p className="text-sm text-zinc-500">
                        {list.length.toLocaleString()}개
                      </p>
                    </div>
                  </div>

                  {list.length === 0 ? (
                    <p className="rounded-lg border border-zinc-200 bg-white p-4 text-zinc-500">
                      항목이 없습니다.
                    </p>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      {list.map((row) => {
                        const recommendation = scoreProduct(row, keyword);

                        return (
                          <article
                            className="overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-sm"
                            key={row.id}
                          >
                            <div className="aspect-[4/3] bg-zinc-100">
                              {row.image_url ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  alt={row.name}
                                  className="h-full w-full object-cover"
                                  src={row.image_url}
                                />
                              ) : (
                                <div className="flex h-full items-center justify-center text-sm text-zinc-500">
                                  이미지 없음
                                </div>
                              )}
                            </div>
                            <div className="grid gap-2 p-4">
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <h3 className="font-semibold">{row.name}</h3>
                                  <p className="mt-1 text-sm text-zinc-500">
                                    {row.brand || "브랜드 없음"}
                                    {row.category ? ` · ${row.category}` : ""}
                                  </p>
                                </div>
                                <p
                                  className={`rounded-full px-2 py-1 text-xs font-medium ${
                                    tone === "emerald"
                                      ? "bg-emerald-50 text-emerald-700"
                                      : tone === "amber"
                                        ? "bg-amber-50 text-amber-700"
                                        : "bg-zinc-100 text-zinc-700"
                                  }`}
                                >
                                  {row.score}점
                                </p>
                              </div>
                              <p className="text-sm text-zinc-500">
                                상태: {getPriorityLabel(row.band)}
                              </p>
                              {row.group_name ? (
                                <p className="text-sm text-zinc-500">그룹: {row.group_name}</p>
                              ) : null}
                              <p className="text-sm text-zinc-500">
                                수집처: {row.source_market || "미지정"}
                              </p>
                              <p className="text-sm text-zinc-500">
                                추천 사유: {recommendation.reasons.join(", ") || "기본 후보"}
                              </p>
                              <p className="text-sm font-medium">
                                {Number(row.sale_price_krw ?? 0).toLocaleString()}원
                              </p>
                              <div className="flex flex-wrap gap-2 pt-2">
                                <Link
                                  className="inline-flex h-12 min-h-[48px] items-center rounded-md bg-zinc-950 px-4 text-sm font-medium text-white hover:bg-zinc-800"
                                  href={buildRegistrationHref(row)}
                                >
                                  등록 폼으로 보내기
                                </Link>
                                <Link
                                  className="inline-flex h-12 min-h-[48px] items-center rounded-md border border-emerald-300 px-4 text-sm font-medium text-emerald-700 hover:bg-emerald-50"
                                  href={buildTextEditorHref({
                                    mode: "product",
                                    text: [
                                      row.name,
                                      row.brand ? `브랜드: ${row.brand}` : "",
                                      row.category ? `카테고리: ${row.category}` : "",
                                      row.memo ? `메모: ${row.memo}` : "",
                                      row.source_url ? `원본 URL: ${row.source_url}` : "",
                                    ]
                                      .filter(Boolean)
                                      .join("\n"),
                                    title: `${row.name} 설명 편집`,
                                  })}
                                >
                                  설명 편집
                                </Link>
                                <Link
                                  className="inline-flex h-12 min-h-[48px] items-center rounded-md border border-blue-300 px-4 text-sm font-medium text-blue-700 hover:bg-blue-50"
                                  href={buildImageEditorHref({
                                    imageUrl: row.image_url,
                                    instruction: [
                                      `${row.name} 상품 이미지를 정리합니다.`,
                                      row.brand ? `브랜드: ${row.brand}` : "",
                                      row.category ? `카테고리: ${row.category}` : "",
                                    ]
                                      .filter(Boolean)
                                      .join("\n"),
                                    overlayText: row.group_name ?? "BEST",
                                    preset: row.image_url ? "상품 이미지 정리" : "원본 유지",
                                    title: `${row.name} 이미지 편집`,
                                  })}
                                >
                                  이미지 편집
                                </Link>
                                {row.source_url ? (
                                  <Link
                                    className="inline-flex h-12 min-h-[48px] items-center rounded-md border border-zinc-300 px-4 text-sm font-medium hover:bg-zinc-100"
                                    href={row.source_url}
                                    rel="noreferrer"
                                    target="_blank"
                                  >
                                    원본 보기
                                  </Link>
                                ) : null}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </section>
        )}
      </section>
    </main>
  );
}
