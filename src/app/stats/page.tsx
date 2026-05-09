import { supabase } from "@/lib/supabaseClient";
import StatsCsvButton from "./StatsCsvButton";

type OrderForStats = {
  created_at: string;
  customer_name: string;
  product_name: string | null;
  sale_price_krw: number | string | null;
  status: string;
};

type StatItem = {
  label: string;
  value: number;
};

const orderStatusLabels: Record<string, string> = {
  pending: "주문접수",
  paid: "결제완료",
  shipped_intl: "해외배송",
  arrived_kr: "국내도착",
  delivered: "배송완료",
  completed: "완료",
};

export const dynamic = "force-dynamic";

function addMonths(date: Date, amount: number) {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1);
}

function getMonthStart(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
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

function sumByLabel(items: string[]) {
  const map = new Map<string, number>();

  for (const item of items) {
    map.set(item, (map.get(item) ?? 0) + 1);
  }

  return Array.from(map.entries())
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);
}

function getMonthlyRevenue(orders: OrderForStats[]) {
  const currentMonthStart = getMonthStart(new Date());
  const sixMonthsStart = addMonths(currentMonthStart, -5);

  return Array.from({ length: 6 }, (_, index) => {
    const monthStart = addMonths(sixMonthsStart, index);
    const nextMonthStart = addMonths(monthStart, 1);
    const value = orders
      .filter((order) => {
        const createdAt = new Date(order.created_at);

        return createdAt >= monthStart && createdAt < nextMonthStart;
      })
      .reduce((sum, order) => sum + Number(order.sale_price_krw ?? 0), 0);

    return {
      label: formatMonth(monthStart),
      value,
    };
  });
}

function getStatusDistribution(orders: OrderForStats[]) {
  return sumByLabel(
    orders.map((order) => orderStatusLabels[order.status] ?? order.status),
  );
}

function getStatusCounts(orders: OrderForStats[]) {
  const counts = new Map<string, number>();

  for (const order of orders) {
    const label = orderStatusLabels[order.status] ?? order.status;
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }

  return Object.entries(orderStatusLabels).map(([status, label]) => ({
    label,
    value: counts.get(label) ?? 0,
    status,
  }));
}

function EmptyState() {
  return (
    <p className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-600">
      표시할 데이터가 없습니다.
    </p>
  );
}

function RankedList({ items }: { items: StatItem[] }) {
  const maxValue = Math.max(...items.map((item) => item.value), 1);

  if (items.length === 0) {
    return <EmptyState />;
  }

  return (
    <ul className="grid gap-3">
      {items.map((item, index) => (
        <li className="grid gap-2" key={item.label}>
          <div className="flex items-center justify-between gap-4 text-sm">
            <span className="font-medium">
              {index + 1}. {item.label}
            </span>
            <span className="text-zinc-600">{item.value.toLocaleString()}건</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-zinc-100">
            <div
              className="h-full rounded-full bg-emerald-500"
              style={{
                width: `${Math.max((item.value / maxValue) * 100, 4)}%`,
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

function RevenueBars({ items }: { items: StatItem[] }) {
  const maxValue = Math.max(...items.map((item) => item.value), 1);

  return (
    <div className="grid gap-4">
      {items.map((item) => (
        <div className="grid gap-2" key={item.label}>
          <div className="flex items-center justify-between gap-4 text-sm">
            <span className="font-medium">{item.label}</span>
            <span className="text-zinc-600">{formatKrw(item.value)}</span>
          </div>
          <div className="h-4 overflow-hidden rounded-full bg-zinc-100">
            <div
              className="h-full rounded-full bg-emerald-500"
              style={{
                width: `${Math.max(
                  (item.value / maxValue) * 100,
                  item.value > 0 ? 4 : 0,
                )}%`,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function StatusPie({ items }: { items: StatItem[] }) {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  const colors = ["#10b981", "#0ea5e9", "#6366f1", "#a855f7", "#f59e0b", "#71717a"];
  const gradient = items.reduce(
    (result, item, index) => {
      const start = result.current;
      const end = start + (item.value / total) * 100;

      return {
        current: end,
        parts: [
          ...result.parts,
          `${colors[index % colors.length]} ${start}% ${end}%`,
        ],
      };
    },
    { current: 0, parts: [] as string[] },
  ).parts.join(", ");

  if (items.length === 0 || total === 0) {
    return <EmptyState />;
  }

  return (
    <div className="grid gap-5 sm:grid-cols-[160px_1fr] sm:items-center">
      <div
        className="h-40 w-40 rounded-full border border-zinc-200"
        style={{ background: `conic-gradient(${gradient})` }}
      />
      <ul className="grid gap-2">
        {items.map((item, index) => (
          <li
            className="flex items-center justify-between gap-3 text-sm"
            key={item.label}
          >
            <span className="flex items-center gap-2">
              <span
                className="h-3 w-3 rounded-full"
                style={{ backgroundColor: colors[index % colors.length] }}
              />
              {item.label}
            </span>
            <span className="text-zinc-600">
              {Math.round((item.value / total) * 100)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function StatsPage() {
  const today = new Date();
  const sixMonthsStart = addMonths(getMonthStart(today), -5);
  const { data, error } = await supabase
    .from("orders")
    .select("created_at, customer_name, product_name, sale_price_krw, status")
    .gte("created_at", sixMonthsStart.toISOString())
    .order("created_at", { ascending: false });

  const orders = (data ?? []) as OrderForStats[];
  const bestSellers = sumByLabel(
    orders.map((order) => order.product_name || "상품명 없음"),
  ).slice(0, 5);
  const statusDistribution = getStatusDistribution(orders);
  const monthlyRevenue = getMonthlyRevenue(orders);
  const topCustomers = sumByLabel(orders.map((order) => order.customer_name)).slice(
    0,
    10,
  );
  const totalOrders = orders.length;
  const totalRevenue = orders.reduce(
    (sum, order) => sum + Number(order.sale_price_krw ?? 0),
    0,
  );
  const completedOrders = orders.filter((order) => order.status === "completed").length;
  const activeCustomers = new Set(orders.map((order) => order.customer_name)).size;
  const topSeller = bestSellers[0];
  const topCustomer = topCustomers[0];
  const statusCounts = getStatusCounts(orders);
  const csvRows = [
    ...bestSellers.map((item) => ({
      category: "베스트셀러",
      label: item.label,
      value: item.value,
    })),
    ...statusDistribution.map((item) => ({
      category: "상태별 주문",
      label: item.label,
      value: item.value,
    })),
    ...monthlyRevenue.map((item) => ({
      category: "월별 매출",
      label: item.label,
      value: item.value,
    })),
    ...topCustomers.map((item) => ({
      category: "고객 순위",
      label: item.label,
      value: item.value,
    })),
  ];

  return (
    <main className="px-4 py-6 sm:px-6 sm:py-8">
      <section className="mx-auto flex max-w-5xl flex-col gap-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-medium text-emerald-700">통계</p>
            <h1 className="mt-2 text-3xl font-semibold">운영 통계</h1>
            <p className="mt-2 text-zinc-600">
              많이 팔린 상품, 주문 상태, 매출 흐름, 주요 고객을 확인합니다.
            </p>
          </div>
          <StatsCsvButton rows={csvRows} />
        </div>

        {error ? (
          <p className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
            통계 조회 에러:{" "}
            {error.message || "Supabase 연결 정보를 확인해 주세요."}
          </p>
        ) : null}

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <article className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-zinc-500">총주문</p>
            <p className="mt-2 text-2xl font-semibold">{totalOrders.toLocaleString()}건</p>
          </article>
          <article className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-zinc-500">총매출</p>
            <p className="mt-2 text-2xl font-semibold">{formatKrw(totalRevenue)}</p>
          </article>
          <article className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-zinc-500">완료 주문</p>
            <p className="mt-2 text-2xl font-semibold">{completedOrders.toLocaleString()}건</p>
          </article>
          <article className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-zinc-500">활성 고객</p>
            <p className="mt-2 text-2xl font-semibold">{activeCustomers.toLocaleString()}명</p>
          </article>
        </section>

        <section className="grid gap-4 md:grid-cols-2">
          <article className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-zinc-500">최다 판매 상품</p>
            <p className="mt-2 text-2xl font-semibold">
              {topSeller ? topSeller.label : "데이터 없음"}
            </p>
            {topSeller ? (
              <p className="mt-1 text-sm text-zinc-500">
                {topSeller.value.toLocaleString()}건 판매
              </p>
            ) : null}
          </article>
          <article className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-zinc-500">최다 주문 고객</p>
            <p className="mt-2 text-2xl font-semibold">
              {topCustomer ? topCustomer.label : "데이터 없음"}
            </p>
            {topCustomer ? (
              <p className="mt-1 text-sm text-zinc-500">
                {topCustomer.value.toLocaleString()}건 주문
              </p>
            ) : null}
          </article>
        </section>

        <section className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold">핵심 상태</h2>
              <p className="mt-1 text-sm text-zinc-500">
                주문 흐름에서 자주 보는 상태를 건수 기준으로 확인합니다.
              </p>
            </div>
            <p className="text-sm text-zinc-500">
              {totalOrders.toLocaleString()}건 기준
            </p>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {statusCounts.map((item) => (
              <div
                className="rounded-lg border border-zinc-200 bg-zinc-50 p-4"
                key={item.status}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-medium">{item.label}</p>
                  <p className="text-lg font-semibold">{item.value.toLocaleString()}건</p>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-white">
                  <div
                    className="h-full rounded-full bg-emerald-500"
                    style={{
                      width: `${Math.max(
                        totalOrders > 0 ? (item.value / totalOrders) * 100 : 0,
                        item.value > 0 ? 4 : 0,
                      )}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-2">
          <article className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <h2 className="text-xl font-semibold">베스트셀러 TOP5</h2>
            <div className="mt-5">
              <RankedList items={bestSellers} />
            </div>
          </article>

          <article className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <h2 className="text-xl font-semibold">상태별 주문 분포</h2>
            <div className="mt-5">
              <StatusPie items={statusDistribution} />
            </div>
          </article>

          <article className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <h2 className="text-xl font-semibold">월별 매출 추이</h2>
            <div className="mt-5">
              <RevenueBars items={monthlyRevenue} />
            </div>
          </article>

          <article className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <h2 className="text-xl font-semibold">고객 순위 TOP10</h2>
            <div className="mt-5">
              <RankedList items={topCustomers} />
            </div>
          </article>
        </section>
      </section>
    </main>
  );
}
