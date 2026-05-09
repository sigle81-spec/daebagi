import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";

type ProductRow = {
  group_name: string | null;
  source_market: string | null;
  status: string;
  upload_status: string;
};

type OrderRow = {
  status: string;
};

type StatItem = {
  label: string;
  value: number;
};

export const dynamic = "force-dynamic";

function countBy(items: string[]) {
  const map = new Map<string, number>();

  for (const item of items) {
    map.set(item, (map.get(item) ?? 0) + 1);
  }

  return Array.from(map.entries())
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);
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
            <span className="text-zinc-600">{item.value.toLocaleString()}개</span>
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

export default async function AnalyticsPage() {
  const [productsResult, ordersResult] = await Promise.all([
    supabase
      .from("products")
      .select("group_name, source_market, status, upload_status")
      .order("created_at", { ascending: false }),
    supabase.from("orders").select("status").order("created_at", { ascending: false }),
  ]);

  const products = (productsResult.data ?? []) as ProductRow[];
  const orders = (ordersResult.data ?? []) as OrderRow[];

  const sourceMarkets = countBy(
    products.map((product) => product.source_market || "수동 등록"),
  );
  const uploadStatuses = countBy(products.map((product) => product.upload_status));
  const groups = countBy(products.map((product) => product.group_name || "미지정")).slice(
    0,
    8,
  );
  const productStatuses = countBy(products.map((product) => product.status));
  const orderStatuses = countBy(orders.map((order) => order.status));

  const uploadedCount = products.filter((product) => product.upload_status === "uploaded").length;
  const readyCount = products.filter((product) => product.upload_status === "ready").length;
  const failedCount = products.filter((product) => product.upload_status === "failed").length;
  const totalOrders = orders.length;

  return (
    <main className="px-4 py-6 sm:px-6 sm:py-8">
      <section className="mx-auto flex max-w-6xl flex-col gap-8">
        <div>
          <p className="text-sm font-medium text-emerald-700">애널리틱스</p>
          <h1 className="mt-2 text-3xl font-semibold">퍼센티 애널리틱스</h1>
          <p className="mt-2 text-zinc-600">
            상품 수집, 업로드, 주문 상태를 운영 지표로 나눠서 봅니다.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              className="inline-flex h-11 min-h-[44px] items-center rounded-full border border-zinc-300 px-4 text-sm font-medium hover:bg-zinc-100"
              href="/products/manage"
            >
              상품 관리
            </Link>
            <Link
              className="inline-flex h-11 min-h-[44px] items-center rounded-full border border-zinc-300 px-4 text-sm font-medium hover:bg-zinc-100"
              href="/products/upload"
            >
              업로드 큐
            </Link>
            <Link
              className="inline-flex h-11 min-h-[44px] items-center rounded-full border border-zinc-300 px-4 text-sm font-medium hover:bg-zinc-100"
              href="/orders"
            >
              주문 보기
            </Link>
            <Link
              className="inline-flex h-11 min-h-[44px] items-center rounded-full border border-zinc-300 px-4 text-sm font-medium hover:bg-zinc-100"
              href="/customers"
            >
              고객 보기
            </Link>
          </div>
        </div>

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "업로드 완료", value: `${uploadedCount.toLocaleString()}개` },
            { label: "업로드 대기", value: `${readyCount.toLocaleString()}개` },
            { label: "업로드 실패", value: `${failedCount.toLocaleString()}개` },
            { label: "주문 전체", value: `${totalOrders.toLocaleString()}건` },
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

        <section className="grid gap-4 lg:grid-cols-2">
          <article className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <h2 className="text-xl font-semibold">마켓별 상품 수</h2>
            <div className="mt-5">
              <RankedList items={sourceMarkets} />
            </div>
          </article>

          <article className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <h2 className="text-xl font-semibold">업로드 상태 분포</h2>
            <div className="mt-5">
              <RankedList items={uploadStatuses} />
            </div>
          </article>

          <article className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <h2 className="text-xl font-semibold">그룹별 상품 수</h2>
            <div className="mt-5">
              <RankedList items={groups} />
            </div>
          </article>

          <article className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <h2 className="text-xl font-semibold">상품 상태 분포</h2>
            <div className="mt-5">
              <RankedList items={productStatuses} />
            </div>
          </article>
        </section>

        <section className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
          <h2 className="text-xl font-semibold">주문 상태 분포</h2>
          <div className="mt-5">
            <RankedList items={orderStatuses} />
          </div>
        </section>
      </section>
    </main>
  );
}
