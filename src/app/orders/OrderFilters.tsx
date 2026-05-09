"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { buildTextEditorHref } from "../products/workspaceLinks";

export type OrderListItem = {
  id: string;
  customer_name: string;
  customer_phone: string | null;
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

function normalizeSearchTerm(value: string) {
  return value.trim().replaceAll(",", " ").replaceAll("(", " ").replaceAll(")", " ");
}

function getNextStatuses(statuses: OrderStatus[], status: string) {
  const exceptionFlow: Record<string, string[]> = {
    cancel_requested: ["cancel_completed"],
    exchange_requested: ["exchange_completed"],
    return_requested: ["return_completed"],
  };
  const exceptionStatuses = exceptionFlow[status];

  if (exceptionStatuses) {
    return statuses.filter((item) => exceptionStatuses.includes(item.value));
  }

  if (
    [
      "cancel_completed",
      "exchange_completed",
      "return_completed",
      "completed",
    ].includes(status)
  ) {
    return [];
  }

  const currentIndex = statuses.findIndex((item) => item.value === status);
  const safeIndex = currentIndex >= 0 ? currentIndex : 0;

  return statuses
    .slice(safeIndex + 1)
    .filter(
      (item) =>
        ![
          "cancel_requested",
          "cancel_completed",
          "exchange_requested",
          "exchange_completed",
          "return_requested",
          "return_completed",
        ].includes(item.value),
    );
}

function getRequestStatuses(statuses: OrderStatus[], status: string) {
  if (
    [
      "cancel_requested",
      "cancel_completed",
      "exchange_requested",
      "exchange_completed",
      "return_requested",
      "return_completed",
      "completed",
    ].includes(status)
  ) {
    return [];
  }

  return statuses.filter((item) =>
    ["cancel_requested", "exchange_requested", "return_requested"].includes(
      item.value,
    ),
  );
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
          "id, customer_name, customer_phone, product_name, status, tracking_number, memo, created_at",
        )
        .order("created_at", { ascending: false });

      const term = normalizeSearchTerm(search);

      if (term) {
        query = query.or(
          `customer_name.ilike.%${term}%,customer_phone.ilike.%${term}%,product_name.ilike.%${term}%,tracking_number.ilike.%${term}%`,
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

  function resetFilters() {
    setSearch("");
    setStatus("");
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">주문 목록</h2>
      <div className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-zinc-700">상태 흐름</p>
            <p className="mt-1 text-sm text-zinc-500">
              주문접수 → 결제완료 → 해외배송 → 국내도착 → 배송완료 → 완료 순으로
              진행합니다. 취소/교환/반품은 별도 요청 상태를 씁니다.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {orderStatuses.slice(0, 6).map((item) => (
              <span
                className={`inline-flex h-10 items-center rounded-full border px-3 text-sm font-medium ${item.className}`}
                key={item.value}
              >
                {item.icon} {item.label}
              </span>
            ))}
          </div>
        </div>
      </div>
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

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <article className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm">
          <p className="text-sm text-zinc-500">현재 결과</p>
          <p className="mt-2 text-2xl font-semibold">
            {orders.length.toLocaleString()}건
          </p>
        </article>
        <article className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm">
          <p className="text-sm text-zinc-500">검색어</p>
          <p className="mt-2 text-2xl font-semibold">
            {normalizeSearchTerm(search) ? normalizeSearchTerm(search) : "전체"}
          </p>
        </article>
        <article className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm">
          <p className="text-sm text-zinc-500">상태</p>
          <p className="mt-2 text-2xl font-semibold">
            {status ? getStatus(orderStatuses, status).label : "전체"}
          </p>
        </article>
        <article className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm">
          <p className="text-sm text-zinc-500">다음 작업</p>
          <p className="mt-2 text-2xl font-semibold">상태 변경</p>
        </article>
      </div>

      {error ? (
        <p className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
          목록 조회 에러: {error}
        </p>
      ) : orders.length === 0 ? (
        <p className="rounded-lg border border-zinc-200 bg-white p-4 text-zinc-600">
          조건에 맞는 주문이 없습니다.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-3">
          {orders.map((order) => {
            const currentStatus = getStatus(orderStatuses, order.status);
            const nextStatuses = getNextStatuses(orderStatuses, order.status);
            const requestStatuses = getRequestStatuses(
              orderStatuses,
              order.status,
            );

            return (
              <li
                className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm"
                key={order.id}
              >
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <h3 className="font-semibold">{order.customer_name}</h3>
                      {order.customer_phone ? (
                        <p className="mt-1 text-sm text-zinc-600">
                          {order.customer_phone}
                        </p>
                      ) : null}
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
                      <div className="mt-3 flex flex-wrap justify-start gap-2 sm:justify-end">
                        <Link
                          className="inline-flex h-10 min-h-[40px] items-center rounded-full border border-emerald-300 px-3 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
                          href={buildTextEditorHref({
                            mode: "guide",
                            text: [
                              `고객: ${order.customer_name}`,
                              order.customer_phone ? `연락처: ${order.customer_phone}` : "",
                              order.product_name ? `상품명: ${order.product_name}` : "",
                              order.tracking_number ? `송장번호: ${order.tracking_number}` : "",
                              order.memo ? `메모: ${order.memo}` : "",
                            ]
                              .filter(Boolean)
                              .join("\n"),
                            title: `${order.customer_name} 주문 메모 편집`,
                          })}
                        >
                          주문 메모 편집
                        </Link>
                      </div>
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

                  {requestStatuses.length > 0 ? (
                    <div className="grid grid-cols-1 gap-2 border-t border-zinc-100 pt-3 sm:flex sm:flex-wrap">
                      {requestStatuses.map((requestStatus) => (
                        <form action={updateAction} key={requestStatus.value}>
                          <input name="order_id" type="hidden" value={order.id} />
                          <input
                            name="status"
                            type="hidden"
                            value={requestStatus.value}
                          />
                          <button
                            className={`h-12 min-h-[48px] w-full rounded-md border px-3 text-sm font-medium sm:w-auto ${requestStatus.className}`}
                            type="submit"
                          >
                            {requestStatus.label}
                          </button>
                        </form>
                      ))}
                    </div>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
