import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";

type RecentOrder = {
  id: string;
  customer_name: string;
  product_name: string | null;
  status: string;
  tracking_number: string | null;
  created_at: string;
};

const activeOrderStatuses = [
  "pending",
  "paid",
  "shipped_intl",
  "arrived_kr",
  "delivered",
];

const orderStatusLabels: Record<string, string> = {
  pending: "주문접수",
  paid: "결제완료",
  shipped_intl: "해외배송",
  arrived_kr: "국내도착",
  delivered: "배송완료",
  completed: "완료",
};

export const dynamic = "force-dynamic";

function getStatusLabel(status: string) {
  return orderStatusLabels[status] ?? status;
}

function isMissingOrdersTableError(message: string) {
  const normalized = message.toLowerCase();

  return (
    normalized.includes("could not find the table") ||
    normalized.includes("schema cache") ||
    normalized.includes("relation \"public.orders\" does not exist") ||
    normalized.includes("table 'public.orders'")
  );
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export default async function Home() {
  const [
    productsCountResult,
    ordersCountResult,
    activeOrdersCountResult,
    recentOrdersResult,
  ] = await Promise.all([
    supabase.from("products").select("id", { count: "exact", head: true }),
    supabase.from("orders").select("id", { count: "exact", head: true }),
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .in("status", activeOrderStatuses),
    supabase
      .from("orders")
      .select("id, customer_name, product_name, status, tracking_number, created_at")
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  const orderTableError =
    ordersCountResult.error ??
    activeOrdersCountResult.error ??
    recentOrdersResult.error;
  const showOrderSetupWarning = Boolean(
    orderTableError?.message && isMissingOrdersTableError(orderTableError.message),
  );
  const firstError =
    productsCountResult.error ??
    (showOrderSetupWarning ? null : orderTableError);
  const errorMessage = firstError?.message || "Supabase 연결 정보를 확인해 주세요.";

  const recentOrders = (recentOrdersResult.data ?? []) as RecentOrder[];

  const summaryCards = [
    {
      label: "총상품",
      value: productsCountResult.count ?? 0,
      description: "등록된 상품 수",
    },
    {
      label: "총주문",
      value: ordersCountResult.count ?? 0,
      description: "전체 주문 수",
    },
    {
      label: "진행중",
      value: activeOrdersCountResult.count ?? 0,
      description: "완료 전 주문",
    },
  ];

  return (
    <main className="px-4 py-6 sm:px-6 sm:py-8">
      <section className="mx-auto flex max-w-5xl flex-col gap-8">
        <div>
          <p className="text-sm font-medium text-emerald-700">Daebagi MVP</p>
          <h1 className="mt-2 text-3xl font-semibold">대시보드</h1>
          <p className="mt-2 text-zinc-600">
            오늘 확인해야 할 상품과 주문 흐름을 한눈에 봅니다.
          </p>
        </div>

        {showOrderSetupWarning ? (
          <p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-800">
            주문 테이블이 아직 DB에 적용되지 않았습니다. `supabase/schema.sql`을 실행한
            뒤 새로고침하세요.
          </p>
        ) : null}

        {firstError ? (
          <p className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
            대시보드 조회 에러: {errorMessage}
          </p>
        ) : null}

        <section className="grid gap-4 md:grid-cols-3">
          {summaryCards.map((card) => (
            <article
              className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm"
              key={card.label}
            >
              <p className="text-sm text-zinc-500">{card.label}</p>
              <p className="mt-2 text-3xl font-semibold">
                {card.value.toLocaleString()}
              </p>
              <p className="mt-3 text-sm leading-6 text-zinc-600">
                {card.description}
              </p>
            </article>
          ))}
        </section>

        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              description: "상품 등록, 수집, 첨부파일 업로드로 바로 이동합니다.",
              href: "/products",
              label: "상품 등록",
            },
            {
              description: "등록 상품의 상태, 그룹, 업로드 상태를 한 번에 정리합니다.",
              href: "/products/manage",
              label: "상품 관리",
            },
            {
              description: "주문 등록, 상태 변경, 통관 조회를 바로 처리합니다.",
              href: "/orders",
              label: "주문 관리",
            },
            {
              description: "고객 주소록과 주문 연결을 빠르게 확인합니다.",
              href: "/customers",
              label: "고객 주소록",
            },
            {
              description: "장부, 배송대행, 정산을 운영 흐름으로 봅니다.",
              href: "/ledger",
              label: "장부/정산",
            },
            {
              description: "소싱, 업로드, 마켓 설정으로 이어집니다.",
              href: "/products/sourcing",
              label: "소싱 작업",
            },
            {
              description: "텍스트 편집과 이미지 편집 작업공간으로 보냅니다.",
              href: "/editor",
              label: "텍스트 에디터",
            },
            {
              description: "번역, 애널리틱스, 통계 화면으로 이어집니다.",
              href: "/analytics",
              label: "운영 분석",
            },
          ].map((item) => (
            <Link
              className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50"
              href={item.href}
              key={item.label}
            >
              <p className="text-sm font-medium text-emerald-700">{item.label}</p>
              <p className="mt-2 text-sm leading-6 text-zinc-600">{item.description}</p>
            </Link>
          ))}
        </section>

        <section className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold">최근 주문 5개</h2>
              <p className="mt-1 text-sm text-zinc-500">
                최근 들어온 주문부터 확인합니다.
              </p>
            </div>
          </div>

          {showOrderSetupWarning ? (
            <p className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-600">
              주문 테이블이 준비되면 최근 주문이 여기에 표시됩니다.
            </p>
          ) : recentOrders.length === 0 ? (
            <p className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-600">
              아직 등록된 주문이 없습니다.
            </p>
          ) : (
            <ul className="mt-4 grid gap-3">
              {recentOrders.map((order) => (
                <li
                  className="rounded-lg border border-zinc-200 bg-zinc-50 p-4"
                  key={order.id}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="font-semibold">{order.customer_name}</p>
                      <p className="mt-1 text-sm text-zinc-600">
                        {order.product_name || "상품명 없음"}
                      </p>
                    </div>
                    <div className="text-sm sm:text-right">
                      <p className="font-medium">
                        {getStatusLabel(order.status)}
                      </p>
                      <p className="mt-1 text-zinc-500">
                        {order.tracking_number || "송장 없음"}
                      </p>
                      <p className="mt-1 text-zinc-400">
                        {formatDate(order.created_at)}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </section>
    </main>
  );
}
