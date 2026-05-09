"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { buildTextEditorHref } from "../products/workspaceLinks";

export type CustomerListItem = {
  id: string;
  name: string;
  phone: string;
  address: string | null;
  customs_number: string | null;
  memo: string | null;
  order_count: number;
  tags: string[] | null;
  created_at: string;
};

type CustomerFiltersProps = {
  initialCustomers: CustomerListItem[];
  initialError?: string;
  tagOptions: string[];
};

export default function CustomerFilters({
  initialCustomers,
  initialError,
  tagOptions,
}: CustomerFiltersProps) {
  const [customers, setCustomers] = useState(initialCustomers);
  const [search, setSearch] = useState("");
  const [tag, setTag] = useState("");
  const [error, setError] = useState(initialError ?? "");

  function normalizeSearchTerm(value: string) {
    return value.trim().replaceAll(",", " ").replaceAll("(", " ").replaceAll(")", " ");
  }

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      let query = supabase
        .from("customers")
        .select(
          "id, name, phone, address, customs_number, memo, order_count, tags, created_at",
        )
        .order("created_at", { ascending: false });

      const term = normalizeSearchTerm(search);

      if (term) {

        query = query.or(`name.ilike.%${term}%,phone.ilike.%${term}%`);
      }

      if (tag) {
        query = query.contains("tags", [tag]);
      }

      const { data, error: queryError } = await query;

      if (queryError) {
        setError(queryError.message);
        return;
      }

      setCustomers((data ?? []) as CustomerListItem[]);
      setError("");
    }, 300);

    return () => window.clearTimeout(timer);
  }, [search, tag]);

  function resetFilters() {
    setSearch("");
    setTag("");
  }

  return (
    <section className="grid gap-4 rounded-lg border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
      <h2 className="text-xl font-semibold">고객 목록</h2>
      <p className="text-sm text-zinc-500">
        이름과 연락처를 검색하고, 태그로 빠르게 좁힙니다. 주문 버튼을 누르면 주문
        등록 화면으로 이어집니다.
      </p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <article className="rounded-lg border border-zinc-200 bg-zinc-50 p-4">
          <p className="text-sm text-zinc-500">현재 결과</p>
          <p className="mt-2 text-2xl font-semibold">{customers.length.toLocaleString()}명</p>
        </article>
        <article className="rounded-lg border border-zinc-200 bg-zinc-50 p-4">
          <p className="text-sm text-zinc-500">검색어</p>
          <p className="mt-2 text-2xl font-semibold">
            {normalizeSearchTerm(search) ? normalizeSearchTerm(search) : "전체"}
          </p>
        </article>
        <article className="rounded-lg border border-zinc-200 bg-zinc-50 p-4">
          <p className="text-sm text-zinc-500">태그</p>
          <p className="mt-2 text-2xl font-semibold">
            {tag || "전체"}
          </p>
        </article>
        <article className="rounded-lg border border-zinc-200 bg-zinc-50 p-4">
          <p className="text-sm text-zinc-500">연결</p>
          <p className="mt-2 text-2xl font-semibold">주문 화면</p>
        </article>
      </div>
      <div className="grid gap-3 md:grid-cols-[1fr_220px_auto]">
        <input
          className="h-12 min-h-[48px] w-full rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
          onChange={(event) => setSearch(event.target.value)}
          placeholder="이름, 연락처 검색"
          value={search}
        />
        <select
          className="h-12 min-h-[48px] w-full rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
          onChange={(event) => setTag(event.target.value)}
          value={tag}
        >
          <option value="">전체 태그</option>
          {tagOptions.map((item) => (
            <option key={item} value={item}>
              {item}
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
      ) : customers.length === 0 ? (
        <p className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-zinc-600">
          조건에 맞는 고객이 없습니다.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-3">
          {customers.map((customer) => (
            <li
              className="rounded-lg border border-zinc-200 bg-zinc-50 p-4"
              key={customer.id}
            >
              <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div>
                  <h3 className="font-semibold">{customer.name}</h3>
                  <p className="mt-1 text-sm text-zinc-600">{customer.phone}</p>
                  <p className="mt-1 text-sm text-zinc-600">
                    {customer.address || "주소 없음"}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {(customer.tags ?? []).map((item) => (
                      <span
                        className="rounded-full bg-white px-2 py-1 text-xs text-zinc-600"
                        key={item}
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>

                    <div className="flex flex-wrap items-center gap-2 md:justify-end">
                      <span className="text-sm text-zinc-500">
                        주문 {customer.order_count.toLocaleString()}회
                      </span>
                      <Link
                        className="flex h-12 min-h-[48px] items-center rounded-md border border-emerald-300 px-3 text-sm font-medium text-emerald-700 hover:bg-emerald-50"
                        href={buildTextEditorHref({
                          mode: "guide",
                          text: [
                            `고객: ${customer.name}`,
                            `연락처: ${customer.phone}`,
                            customer.address ? `주소: ${customer.address}` : "",
                            customer.customs_number
                              ? `통관번호: ${customer.customs_number}`
                              : "",
                            customer.memo ? `메모: ${customer.memo}` : "",
                            (customer.tags ?? []).length > 0
                              ? `태그: ${(customer.tags ?? []).join(", ")}`
                              : "",
                          ]
                            .filter(Boolean)
                            .join("\n"),
                          title: `${customer.name} 고객 메모 편집`,
                        })}
                      >
                        메모 편집
                      </Link>
                      <Link
                        className="flex h-12 min-h-[48px] items-center rounded-md border border-zinc-300 px-3 text-sm font-medium hover:bg-white"
                        href={`/customers?editId=${customer.id}`}
                      >
                        편집
                  </Link>
                  <Link
                    className="flex h-12 min-h-[48px] items-center rounded-md bg-zinc-950 px-3 text-sm font-medium text-white hover:bg-zinc-800"
                    href={`/orders?customerName=${encodeURIComponent(
                      customer.name,
                    )}&customerPhone=${encodeURIComponent(
                      customer.phone,
                    )}&customerAddress=${encodeURIComponent(
                      customer.address ?? "",
                    )}&customerCustomsNumber=${encodeURIComponent(
                      customer.customs_number ?? "",
                    )}&customerMemo=${encodeURIComponent(customer.memo ?? "")}`}
                  >
                    주문
                  </Link>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
