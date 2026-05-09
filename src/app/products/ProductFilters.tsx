"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import {
  buildImageEditorHref,
  buildTextEditorHref,
  isLikelyImageUrl,
} from "./workspaceLinks";

export type ProductListItem = {
  attachment_name: string | null;
  attachment_url: string | null;
  image_url: string | null;
  id: string;
  name: string;
  price: number;
  origin_price_usd: number | null;
  sale_price_krw: number | null;
  status: string;
  memo: string | null;
  brand: string | null;
  category: string | null;
  group_name: string | null;
  source_market: string | null;
  source_url: string | null;
  created_at: string;
};

type ProductFiltersProps = {
  initialError?: string;
  initialProducts: ProductListItem[];
};

const productStatuses = [
  { label: "전체 상태", value: "" },
  { label: "판매중", value: "active" },
  { label: "품절", value: "soldout" },
  { label: "숨김", value: "hidden" },
];

function getStatusLabel(status: string) {
  return productStatuses.find((item) => item.value === status)?.label ?? status;
}

function normalizeSearchTerm(value: string) {
  return value.trim().replaceAll(",", " ").replaceAll("(", " ").replaceAll(")", " ");
}

export default function ProductFilters({
  initialError,
  initialProducts,
}: ProductFiltersProps) {
  const [products, setProducts] = useState(initialProducts);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState(initialError ?? "");

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      let query = supabase
        .from("products")
        .select(
          "id, name, price, origin_price_usd, sale_price_krw, status, memo, brand, category, group_name, source_market, source_url, image_url, attachment_name, attachment_url, created_at",
        )
        .order("created_at", { ascending: false });

      const term = normalizeSearchTerm(search);

        if (term) {
          query = query.or(
            `name.ilike.%${term}%,brand.ilike.%${term}%,category.ilike.%${term}%,group_name.ilike.%${term}%,source_market.ilike.%${term}%,source_url.ilike.%${term}%,image_url.ilike.%${term}%,memo.ilike.%${term}%,attachment_name.ilike.%${term}%`,
          );
        }

      if (status) {
        query = query.eq("status", status);
      }

      const { data, error: queryError } = await query;

      if (queryError) {
        setError(queryError.message);
        return;
      }

      setProducts((data ?? []) as ProductListItem[]);
      setError("");
    }, 300);

    return () => window.clearTimeout(timer);
  }, [search, status]);

  function resetFilters() {
    setSearch("");
    setStatus("");
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">상품 목록</h2>
      <p className="text-sm text-zinc-500">
        검색 조건에 맞는 상품만 보여줍니다. 상태는 판매중 / 품절 / 숨김으로 관리합니다.
      </p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <article className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm">
          <p className="text-sm text-zinc-500">현재 결과</p>
          <p className="mt-2 text-2xl font-semibold">
            {products.length.toLocaleString()}개
          </p>
        </article>
        <article className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm">
          <p className="text-sm text-zinc-500">검색 기준</p>
          <p className="mt-2 text-2xl font-semibold">이름 / 브랜드</p>
        </article>
        <article className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm">
          <p className="text-sm text-zinc-500">상태 필터</p>
          <p className="mt-2 text-2xl font-semibold">
            {status ? getStatusLabel(status) : "전체"}
          </p>
        </article>
        <article className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm">
          <p className="text-sm text-zinc-500">텍스트 검색</p>
          <p className="mt-2 text-2xl font-semibold">
            {normalizeSearchTerm(search) ? "검색 적용" : "전체"}
          </p>
        </article>
      </div>
      <div className="grid gap-3 rounded-lg border border-zinc-200 bg-white p-4 shadow-sm md:grid-cols-[1fr_180px_auto]">
        <input
          className="h-12 min-h-[48px] w-full rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
          onChange={(event) => setSearch(event.target.value)}
          placeholder="상품명, 그룹명, 브랜드 검색"
          value={search}
        />
        <select
          className="h-12 min-h-[48px] w-full rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
          onChange={(event) => setStatus(event.target.value)}
          value={status}
        >
          {productStatuses.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
        <button
          className="h-12 min-h-[48px] w-full rounded-md border border-zinc-300 px-4 font-medium hover:bg-zinc-100 md:w-auto"
          onClick={resetFilters}
          type="button"
        >
          초기화
        </button>
      </div>

      {error ? (
        <p className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
          목록 조회 에러: {error}
        </p>
      ) : products.length === 0 ? (
        <p className="rounded-lg border border-zinc-200 bg-white p-4 text-zinc-600">
          조건에 맞는 상품이 없습니다.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-3">
          {products.map((product) => (
            <li
              className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm"
              key={product.id}
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h3 className="font-semibold">{product.name}</h3>
                  <p className="mt-1 text-sm text-zinc-600">
                    원가: {Number(product.origin_price_usd ?? 0).toLocaleString()} USD
                  </p>
                  <p className="mt-1 text-sm text-zinc-500">
                    상태: {getStatusLabel(product.status)}
                  </p>
                  {product.source_market ? (
                    <p className="mt-1 text-sm text-zinc-500">
                      수집처: {product.source_market}
                      {product.brand ? ` / ${product.brand}` : ""}
                      {product.category ? ` / ${product.category}` : ""}
                    </p>
                  ) : null}
                  {product.group_name ? (
                    <p className="mt-1 text-sm text-zinc-500">
                      그룹: {product.group_name}
                    </p>
                  ) : null}
                  {product.memo ? (
                    <p className="mt-1 text-sm text-zinc-600">{product.memo}</p>
                  ) : null}
                  {product.source_url ? (
                    <a
                      className="mt-2 inline-flex text-sm font-medium text-emerald-700 hover:underline"
                      href={product.source_url}
                      rel="noreferrer"
                      target="_blank"
                    >
                      원본 URL 열기
                    </a>
                  ) : null}
                  {isLikelyImageUrl(product.image_url) ? (
                    <div className="mt-3 overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        alt={product.name}
                        className="h-40 w-full object-cover"
                        src={product.image_url ?? ""}
                      />
                    </div>
                  ) : null}
                  <div className="mt-2 flex flex-wrap gap-2">
                    <a
                      className="inline-flex h-10 min-h-[40px] items-center rounded-full border border-emerald-300 px-3 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
                      href={buildTextEditorHref({
                        mode: "product",
                        text: [
                          product.name,
                          product.brand ? `브랜드: ${product.brand}` : "",
                          product.category ? `카테고리: ${product.category}` : "",
                          product.group_name ? `그룹: ${product.group_name}` : "",
                          product.memo ? `메모: ${product.memo}` : "",
                          product.source_url ? `원본 URL: ${product.source_url}` : "",
                        ]
                          .filter(Boolean)
                          .join("\n"),
                        title: `${product.name} 설명 편집`,
                      })}
                    >
                      설명 편집
                    </a>
                    {isLikelyImageUrl(product.image_url) ? (
                      <a
                        className="inline-flex h-10 min-h-[40px] items-center rounded-full border border-blue-300 px-3 text-xs font-medium text-blue-700 hover:bg-blue-50"
                        href={buildImageEditorHref({
                          imageUrl: product.image_url,
                          instruction: [
                            `${product.name} 이미지를 정리합니다.`,
                            product.brand ? `브랜드: ${product.brand}` : "",
                            product.category ? `카테고리: ${product.category}` : "",
                          ]
                            .filter(Boolean)
                            .join("\n"),
                          overlayText: product.group_name ?? "BEST",
                          preset: "상품 이미지 정리",
                          title: `${product.name} 이미지 편집`,
                        })}
                      >
                        이미지 편집
                      </a>
                    ) : null}
                    {isLikelyImageUrl(product.attachment_url) ? (
                      <a
                        className="inline-flex h-10 min-h-[40px] items-center rounded-full border border-blue-300 px-3 text-xs font-medium text-blue-700 hover:bg-blue-50"
                        href={buildImageEditorHref({
                          imageUrl: product.attachment_url,
                          instruction: [
                            `${product.name} 첨부 이미지를 편집합니다.`,
                            product.brand ? `브랜드: ${product.brand}` : "",
                            product.category ? `카테고리: ${product.category}` : "",
                          ]
                            .filter(Boolean)
                            .join("\n"),
                          overlayText: product.group_name ?? "BEST",
                          preset: "상품 이미지 정리",
                          title: `${product.name} 이미지 편집`,
                        })}
                      >
                        이미지 편집
                      </a>
                    ) : null}
                  </div>
                  {product.attachment_url ? (
                    <a
                      className="mt-2 inline-flex text-sm font-medium text-blue-700 hover:underline"
                      href={product.attachment_url}
                      rel="noreferrer"
                      target="_blank"
                    >
                      첨부파일
                      {product.attachment_name ? `: ${product.attachment_name}` : ""}
                    </a>
                  ) : product.attachment_name ? (
                    <p className="mt-2 text-sm font-medium text-blue-700">
                      첨부파일: {product.attachment_name}
                    </p>
                  ) : null}
                </div>
                <div className="text-sm sm:text-right">
                  <p className="font-medium">
                    {Number(
                      product.sale_price_krw ?? product.price,
                    ).toLocaleString()}
                    원
                  </p>
                  <p className="mt-1 text-zinc-500">자동 계산가</p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
