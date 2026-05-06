"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

export type OrderListItem = {
  id: string;
  customer_name: string;
  product_name: string | null;
  status: string;
  tracking_number: string | null;
  memo: string | null;
  created_at: string;
};

type OrderStatus = {
  className: string;
  icon: string;
  label: string;
  value: string;
};

type OrderFiltersProps = {
  initialError?: string;
  initialOrders: OrderListItem[];
  orderStatuses: OrderStatus[];
  updateAction: (formData: FormData) => void;
};

function getStatus(statuses: OrderStatus[], status: string) {
  return statuses.find((item) => item.value === status) ?? statuses[0];
}

function getNextStatuses(statuses: OrderStatus[], status: string) {
  const currentIndex = statuses.findIndex((item) => item.value === status);
  const safeIndex = currentIndex >= 0 ? currentIndex : 0;

  return statuses.slice(safeIndex + 1);
}

export default function OrderFilters({
  initialError,
  initialOrders,
  orderStatuses,
  updateAction,
}: OrderFiltersProps) {
  const [orders, setOrders] = useState(initialOrders);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState(initialError ?? "");

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      let query = supabase
        .from("orders")
        .select(
          "id, customer_name, product_name, status, tracking_number, memo, created_at",
        )
        .order("created_at", { ascending: false });

      if (search.trim()) {
        const term = search.trim();

        query = query.or(
          `customer_name.ilike.%${term}%,product_name.ilike.%${term}%,tracking_number.ilike.%${term}%`,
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

      setOrders((data ?? []) as OrderListItem[]);
      setError("");
    }, 300);

    return () => window.clearTimeout(timer);
  }, [search, status]);

  const filteredOrders = useMemo(
    () =>
      orders.filter((order) => {
        const text = [
          order.customer_name,
          order.product_name ?? "",
          order.tracking_number ?? "",
        ]
          .join(" ")
          .toLowerCase();
        const matchesSearch = text.includes(search.trim().toLowerCase());
        const matchesStatus = status ? order.status === status : true;

        return matchesSearch && matchesStatus;
      }),
    [orders, search, status],
  );

  function resetFilters() {
    setSearch("");
    setStatus("");
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">주문 목록</h2>
      <div className="grid gap-3 rounded-lg border border-zinc-200 bg-white p-4 shadow-sm md:grid-cols-[1fr_200px_auto]">
        <input
          className="h-12 min-h-[48px] w-full rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
          onChange={(event) => setSearch(event.target.value)}
          placeholder="고객명, 상품명, 송장번호 검색"
          value={search}
        />
        <select
          className="h-12 min-h-[48px] w-full rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
          onChange={(event) => setStatus(event.target.value)}
          value={status}
        >
          <option value="">전체 상태</option>
          {orderStatuses.map((item) => (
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
      ) : filteredOrders.length === 0 ? (
        <p className="rounded-lg border border-zinc-200 bg-white p-4 text-zinc-600">
          조건에 맞는 주문이 없습니다.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-3">
          {filteredOrders.map((order) => {
            const currentStatus = getStatus(orderStatuses, order.status);
            const nextStatuses = getNextStatuses(orderStatuses, order.status);

            return (
              <li
                className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm"
                key={order.id}
              >
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <h3 className="font-semibold">{order.customer_name}</h3>
                      <p className="mt-1 text-sm text-zinc-600">
                        {order.product_name || "상품명 없음"}
                      </p>
                      {order.memo ? (
                        <p className="mt-2 text-sm text-zinc-600">
                          {order.memo}
                        </p>
                      ) : null}
                    </div>
                    <div className="text-sm sm:text-right">
                      <p
                        className={`inline-flex rounded-full border px-3 py-1 font-medium ${currentStatus.className}`}
                      >
                        {currentStatus.icon} · {currentStatus.label}
                      </p>
                      <p className="mt-2 text-zinc-500">
                        송장번호: {order.tracking_number || "없음"}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
                    {nextStatuses.length === 0 ? (
                      <p className="rounded-md bg-zinc-100 px-3 py-2 text-sm text-zinc-500">
                        모든 단계가 완료되었습니다.
                      </p>
                    ) : (
                      nextStatuses.map((nextStatus) => (
                        <form action={updateAction} key={nextStatus.value}>
                          <input name="order_id" type="hidden" value={order.id} />
                          <input
                            name="status"
                            type="hidden"
                            value={nextStatus.value}
                          />
                          <button
                            className={`h-12 min-h-[48px] w-full rounded-md border px-3 text-sm font-medium sm:w-auto ${nextStatus.className}`}
                            type="submit"
                          >
                            {nextStatus.label}
                          </button>
                        </form>
                      ))
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
