import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";

type OrderRow = {
  created_at: string;
  customer_name: string;
  origin_price_usd: number | null;
  product_name: string | null;
  sale_price_krw: number | null;
  status: string;
};

type ShipmentRow = {
  created_at: string;
  estimated_cost_krw: number;
  product_name: string;
  status: string;
  warehouse: string;
};

type SettingsRow = {
  deposit_balance: number | null;
  exchange_rate: number | null;
  ship_domestic: number | null;
};

export const dynamic = "force-dynamic";

function getMonthStart(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function formatKrw(value: number) {
  return `${Math.round(value).toLocaleString()}원`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}

function sum(values: number[]) {
  return values.reduce((total, value) => total + value, 0);
}

export default async function LedgerPage() {
  const monthStart = getMonthStart(new Date());
  const [ordersResult, shipmentsResult, settingsResult] = await Promise.all([
    supabase
      .from("orders")
      .select(
        "created_at, customer_name, origin_price_usd, product_name, sale_price_krw, status",
      )
      .gte("created_at", monthStart.toISOString())
      .order("created_at", { ascending: false }),
    supabase
      .from("shipments")
      .select("created_at, estimated_cost_krw, product_name, status, warehouse")
      .gte("created_at", monthStart.toISOString())
      .order("created_at", { ascending: false }),
    supabase
      .from("settings")
      .select("deposit_balance, exchange_rate, ship_domestic")
      .limit(1)
      .maybeSingle(),
  ]);

  const orders = (ordersResult.data ?? []) as OrderRow[];
  const shipments = (shipmentsResult.data ?? []) as ShipmentRow[];
  const settings = (settingsResult.data as SettingsRow | null) ?? {
    deposit_balance: 0,
    exchange_rate: 1350,
    ship_domestic: 3500,
  };

  const monthRevenue = sum(orders.map((order) => Number(order.sale_price_krw ?? 0)));
  const monthOriginCost = sum(
    orders.map((order) => Number(order.origin_price_usd ?? 0) * Number(settings.exchange_rate ?? 0)),
  );
  const monthShipmentCost = sum(shipments.map((shipment) => Number(shipment.estimated_cost_krw ?? 0)));
  const domesticHandlingCost = orders.length * Number(settings.ship_domestic ?? 0);
  const expectedProfit =
    monthRevenue - monthOriginCost - monthShipmentCost - domesticHandlingCost;
  const estimatedBalance = Number(settings.deposit_balance ?? 0) + expectedProfit;

  const recentEntries = [
    ...orders.map((order) => ({
      amount: Number(order.sale_price_krw ?? 0),
      created_at: order.created_at,
      label: order.product_name || order.customer_name,
      note: `${order.customer_name} / 주문`,
      type: "매출" as const,
    })),
    ...shipments.map((shipment) => ({
      amount: Number(shipment.estimated_cost_krw ?? 0),
      created_at: shipment.created_at,
      label: shipment.product_name,
      note: `${shipment.warehouse} / ${shipment.status}`,
      type: "지출" as const,
    })),
  ]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 12);

  return (
    <main className="px-4 py-6 sm:px-6 sm:py-8">
      <section className="mx-auto flex max-w-6xl flex-col gap-8">
        <div>
          <p className="text-sm font-medium text-emerald-700">장부</p>
          <h1 className="mt-2 text-3xl font-semibold">구매대행 장부</h1>
          <p className="mt-2 text-zinc-600">
            이번 달 매출, 원가, 배송비, 예치금 흐름을 한 번에 확인합니다.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              className="inline-flex h-11 min-h-[44px] items-center rounded-full border border-zinc-300 px-4 text-sm font-medium hover:bg-zinc-100"
              href="/orders"
            >
              주문 확인
            </Link>
            <Link
              className="inline-flex h-11 min-h-[44px] items-center rounded-full border border-zinc-300 px-4 text-sm font-medium hover:bg-zinc-100"
              href="/shipments"
            >
              배송대행 확인
            </Link>
            <Link
              className="inline-flex h-11 min-h-[44px] items-center rounded-full border border-zinc-300 px-4 text-sm font-medium hover:bg-zinc-100"
              href="/settlement"
            >
              정산 보기
            </Link>
            <Link
              className="inline-flex h-11 min-h-[44px] items-center rounded-full border border-zinc-300 px-4 text-sm font-medium hover:bg-zinc-100"
              href="/translate"
            >
              번역 작업
            </Link>
          </div>
        </div>

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {[
            { label: "이번 달 매출", value: formatKrw(monthRevenue) },
            { label: "원가", value: formatKrw(monthOriginCost) },
            { label: "배송대행비", value: formatKrw(monthShipmentCost) },
            { label: "예상 순이익", value: formatKrw(expectedProfit) },
            { label: "예상 잔액", value: formatKrw(estimatedBalance) },
          ].map((card) => (
            <article
              className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm"
              key={card.label}
            >
              <p className="text-sm text-zinc-500">{card.label}</p>
              <p className="mt-2 text-2xl font-semibold">{card.value}</p>
            </article>
          ))}
        </section>

        <section className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
          <article className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <h2 className="text-xl font-semibold">최근 장부 내역</h2>
            <div className="mt-5 grid gap-3">
              {recentEntries.length === 0 ? (
                <p className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-zinc-600">
                  이번 달 거래가 없습니다.
                </p>
              ) : (
                recentEntries.map((entry) => (
                  <div
                    className="flex flex-col gap-2 rounded-lg border border-zinc-200 bg-zinc-50 p-4 sm:flex-row sm:items-center sm:justify-between"
                    key={`${entry.type}-${entry.created_at}-${entry.label}`}
                  >
                    <div>
                      <p className="text-sm font-medium">
                        {entry.type} · {entry.label}
                      </p>
                      <p className="mt-1 text-sm text-zinc-500">{entry.note}</p>
                    </div>
                    <div className="text-sm text-zinc-600 sm:text-right">
                      <p className="font-medium">{formatKrw(entry.amount)}</p>
                      <p className="mt-1">{formatDate(entry.created_at)}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </article>

          <article className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <h2 className="text-xl font-semibold">운영 요약</h2>
            <div className="mt-5 grid gap-3">
              <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4">
                <p className="text-sm text-zinc-500">등록 주문</p>
                <p className="mt-2 text-2xl font-semibold">{orders.length.toLocaleString()}건</p>
              </div>
              <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4">
                <p className="text-sm text-zinc-500">배송대행 신청</p>
                <p className="mt-2 text-2xl font-semibold">{shipments.length.toLocaleString()}건</p>
              </div>
              <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4">
                <p className="text-sm text-zinc-500">현재 예치금</p>
                <p className="mt-2 text-2xl font-semibold">
                  {formatKrw(Number(settings.deposit_balance ?? 0))}
                </p>
              </div>
            </div>
          </article>
        </section>
      </section>
    </main>
  );
}
