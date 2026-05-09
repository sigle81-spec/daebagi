import { supabase } from "@/lib/supabaseClient";
import SettlementCsvButton from "./SettlementCsvButton";

type OrderForSettlement = {
  created_at: string;
  origin_price_usd: number | string | null;
  sale_price_krw: number | string | null;
};

type Settings = {
  exchange_rate: number | string;
  fee_rate: number | string;
  ship_domestic: number | string;
};

type MonthlySummary = {
  fee: number;
  month: string;
  netProfit: number;
  orderCount: number;
  revenue: number;
  shipping: number;
  sourceCost: number;
};

const defaultSettings = {
  exchange_rate: 1350,
  fee_rate: 0.05,
  ship_domestic: 3500,
};

export const dynamic = "force-dynamic";

function getMonthStart(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function addMonths(date: Date, amount: number) {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1);
}

function formatMonth(date: Date) {
  return new Intl.DateTimeFormat("ko-KR", {
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

function formatKrw(value: number) {
  return `${Math.round(value).toLocaleString()}원`;
}

function normalizeSettings(settings: Settings | null) {
  return {
    exchange_rate: Number(settings?.exchange_rate ?? defaultSettings.exchange_rate),
    fee_rate: Number(settings?.fee_rate ?? defaultSettings.fee_rate),
    ship_domestic: Number(settings?.ship_domestic ?? defaultSettings.ship_domestic),
  };
}

function summarizeOrders(
  month: string,
  orders: OrderForSettlement[],
  settings: ReturnType<typeof normalizeSettings>,
): MonthlySummary {
  const revenue = orders.reduce(
    (sum, order) => sum + Number(order.sale_price_krw ?? 0),
    0,
  );
  const sourceCost = orders.reduce(
    (sum, order) =>
      sum + Number(order.origin_price_usd ?? 0) * settings.exchange_rate,
    0,
  );
  const fee = revenue * settings.fee_rate;
  const shipping = orders.length * settings.ship_domestic;

  return {
    fee,
    month,
    netProfit: revenue - fee - sourceCost,
    orderCount: orders.length,
    revenue,
    shipping,
    sourceCost,
  };
}

export default async function SettlementPage() {
  const today = new Date();
  const currentMonthStart = getMonthStart(today);
  const nextMonthStart = addMonths(currentMonthStart, 1);
  const sixMonthsStart = addMonths(currentMonthStart, -5);

  const [settingsResult, currentOrdersResult, recentOrdersResult] =
    await Promise.all([
      supabase
        .from("settings")
        .select("exchange_rate, fee_rate, ship_domestic")
        .limit(1)
        .maybeSingle(),
      supabase
        .from("orders")
        .select("created_at, sale_price_krw, origin_price_usd")
        .gte("created_at", currentMonthStart.toISOString())
        .lt("created_at", nextMonthStart.toISOString()),
      supabase
        .from("orders")
        .select("created_at, sale_price_krw, origin_price_usd")
        .gte("created_at", sixMonthsStart.toISOString())
        .lt("created_at", nextMonthStart.toISOString()),
    ]);

  const firstError =
    settingsResult.error ??
    currentOrdersResult.error ??
    recentOrdersResult.error;
  const settings = normalizeSettings((settingsResult.data as Settings | null) ?? null);
  const currentOrders = (currentOrdersResult.data ?? []) as OrderForSettlement[];
  const recentOrders = (recentOrdersResult.data ?? []) as OrderForSettlement[];
  const currentSummary = summarizeOrders(
    formatMonth(currentMonthStart),
    currentOrders,
    settings,
  );
  const monthlySummaries = Array.from({ length: 6 }, (_, index) => {
    const monthStart = addMonths(sixMonthsStart, index);
    const nextStart = addMonths(monthStart, 1);
    const orders = recentOrders.filter((order) => {
      const createdAt = new Date(order.created_at);

      return createdAt >= monthStart && createdAt < nextStart;
    });

    return summarizeOrders(formatMonth(monthStart), orders, settings);
  });
  const maxRevenue = Math.max(
    ...monthlySummaries.map((summary) => summary.revenue),
    1,
  );

  const cards = [
    { label: "총주문", value: `${currentSummary.orderCount.toLocaleString()}건` },
    { label: "총매출", value: formatKrw(currentSummary.revenue) },
    { label: "수수료", value: formatKrw(currentSummary.fee) },
    { label: "배송비", value: formatKrw(currentSummary.shipping) },
    { label: "원가", value: formatKrw(currentSummary.sourceCost) },
    { label: "순수익", tone: "emerald" as const, value: formatKrw(currentSummary.netProfit) },
  ];

  return (
    <main className="px-4 py-6 sm:px-6 sm:py-8">
      <section className="mx-auto flex max-w-5xl flex-col gap-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-medium text-emerald-700">정산</p>
            <h1 className="mt-2 text-3xl font-semibold">월별 정산</h1>
            <p className="mt-2 text-zinc-600">
              현재월 수익과 최근 6개월 매출 흐름을 확인합니다.
            </p>
          </div>
          <SettlementCsvButton rows={monthlySummaries} />
        </div>

        {firstError ? (
          <p className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
            정산 조회 에러:{" "}
            {firstError.message || "Supabase 연결 정보를 확인해 주세요."}
          </p>
        ) : null}

        <section className="rounded-lg border border-emerald-200 bg-emerald-50 p-6 text-emerald-800 shadow-sm">
          <p className="text-sm font-medium">예상 순수익</p>
          <p className="mt-2 text-4xl font-semibold">
            {formatKrw(currentSummary.netProfit)}
          </p>
          <p className="mt-2 text-sm">
            {currentSummary.month} 기준, 총매출에서 수수료와 원가를 뺀 값입니다.
          </p>
        </section>

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {cards.map((card) => (
            <article
              className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm"
              key={card.label}
            >
              <p className="text-sm text-zinc-500">{card.label}</p>
              <p className="mt-2 text-2xl font-semibold">{card.value}</p>
            </article>
          ))}
        </section>

        <section className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
          <h2 className="text-xl font-semibold">최근 6개월 매출</h2>
          <div className="mt-5 grid gap-4">
            {monthlySummaries.map((summary) => (
              <div className="grid gap-2" key={summary.month}>
                <div className="flex items-center justify-between gap-4 text-sm">
                  <span className="font-medium">{summary.month}</span>
                  <span className="text-zinc-600">
                    {formatKrw(summary.revenue)}
                  </span>
                </div>
                <div className="h-4 overflow-hidden rounded-full bg-zinc-100">
                  <div
                    className="h-full rounded-full bg-emerald-500"
                    style={{
                      width: `${Math.max(
                        (summary.revenue / maxRevenue) * 100,
                        summary.revenue > 0 ? 4 : 0,
                      )}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </section>
    </main>
  );
}
