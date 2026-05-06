"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

export type ProductListItem = {
  id: string;
  name: string;
  price: number;
  origin_price_usd: number | null;
  sale_price_krw: number | null;
  status: string;
  memo: string | null;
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
          "id, name, price, origin_price_usd, sale_price_krw, status, memo, created_at",
        )
        .order("created_at", { ascending: false });

      if (search.trim()) {
        query = query.ilike("name", `%${search.trim()}%`);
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

  const filteredProducts = useMemo(
    () =>
      products.filter((product) => {
        const matchesName = product.name
          .toLowerCase()
          .includes(search.trim().toLowerCase());
        const matchesStatus = status ? product.status === status : true;

        return matchesName && matchesStatus;
      }),
    [products, search, status],
  );

  function resetFilters() {
    setSearch("");
    setStatus("");
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">상품 목록</h2>
      <div className="grid gap-3 rounded-lg border border-zinc-200 bg-white p-4 shadow-sm md:grid-cols-[1fr_180px_auto]">
        <input
          className="h-12 min-h-[48px] w-full rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
          onChange={(event) => setSearch(event.target.value)}
          placeholder="상품명 검색"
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
      ) : filteredProducts.length === 0 ? (
        <p className="rounded-lg border border-zinc-200 bg-white p-4 text-zinc-600">
          조건에 맞는 상품이 없습니다.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-3">
          {filteredProducts.map((product) => (
            <li
              className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm"
              key={product.id}
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h3 className="font-semibold">{product.name}</h3>
                  <p className="mt-1 text-sm text-zinc-600">
                    원가: ${Number(product.origin_price_usd ?? 0).toLocaleString()}
                  </p>
                  <p className="mt-1 text-sm text-zinc-500">
                    상태: {getStatusLabel(product.status)}
                  </p>
                  {product.memo ? (
                    <p className="mt-1 text-sm text-zinc-600">{product.memo}</p>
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
