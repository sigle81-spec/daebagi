import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";

type Shipment = {
  id: string;
  created_at: string;
  estimated_cost_krw: number;
  memo: string | null;
  order_id: string | null;
  order_number: string | null;
  product_name: string;
  quantity: number;
  source_market: string | null;
  source_url: string | null;
  status: string;
  tracking_number: string | null;
  warehouse: string;
};

type Settings = {
  deposit_balance: number | null;
};

type OrderOption = {
  id: string;
  customer_name: string;
  external_id: string | null;
  product_name: string | null;
  source_market: string | null;
};

type ShipmentsPageProps = {
  searchParams: Promise<{
    q?: string;
    status?: string;
    warehouse?: string;
    error?: string;
    success?: string;
  }>;
};

const shipmentStatuses = [
  { label: "신청", value: "requested" },
  { label: "입고", value: "warehouse_arrived" },
  { label: "결제필요", value: "payment_needed" },
  { label: "배송중", value: "shipping" },
  { label: "완료", value: "completed" },
  { label: "오류", value: "error" },
  { label: "반송", value: "returned" },
];

export const dynamic = "force-dynamic";

function getStatusLabel(value: string) {
  return shipmentStatuses.find((status) => status.value === value)?.label ?? value;
}

function normalizeSearchTerm(value: string) {
  return value.trim().replaceAll(",", " ").replaceAll("(", " ").replaceAll(")", " ");
}

function isValidShipmentStatus(value: string) {
  return shipmentStatuses.some((status) => status.value === value);
}

async function createShipment(formData: FormData) {
  "use server";

  const orderId = String(formData.get("order_id") ?? "").trim();
  const productName = String(formData.get("product_name") ?? "").trim();
  const quantity = Number(formData.get("quantity") ?? 1);
  const estimatedCostKrw = Number(formData.get("estimated_cost_krw") ?? 0);
  const status = String(formData.get("status") ?? "requested").trim();
  let linkedOrder: OrderOption | null = null;

  if (orderId) {
    const { data, error } = await supabase
      .from("orders")
      .select("id, customer_name, product_name, source_market, external_id")
      .eq("id", orderId)
      .maybeSingle();

    if (error) {
      redirect(`/shipments?error=${encodeURIComponent(error.message)}`);
    }

    linkedOrder = data as OrderOption | null;

    if (!linkedOrder) {
      redirect("/shipments?error=연결할 주문을 찾을 수 없습니다.");
    }
  }

  if (!productName && !linkedOrder?.product_name) {
    redirect("/shipments?error=상품명을 입력해 주세요.");
  }

  if (!Number.isFinite(quantity) || quantity < 1) {
    redirect("/shipments?error=수량은 1 이상으로 입력해 주세요.");
  }

  if (!Number.isFinite(estimatedCostKrw) || estimatedCostKrw < 0) {
    redirect("/shipments?error=예상 비용은 0 이상의 숫자로 입력해 주세요.");
  }

  if (!isValidShipmentStatus(status)) {
    redirect("/shipments?error=상태 값이 올바르지 않습니다.");
  }

  const { error } = await supabase.from("shipments").insert({
    estimated_cost_krw: Math.round(estimatedCostKrw),
    memo: String(formData.get("memo") ?? "").trim() || null,
    order_id: linkedOrder?.id ?? null,
    order_number:
      String(formData.get("order_number") ?? "").trim() ||
      linkedOrder?.external_id ||
      null,
    product_name: productName || linkedOrder?.product_name || "연결 주문 상품",
    quantity: Math.round(quantity),
    source_market:
      String(formData.get("source_market") ?? "").trim() ||
      linkedOrder?.source_market ||
      null,
    source_url: String(formData.get("source_url") ?? "").trim() || null,
    status,
    tracking_number:
      String(formData.get("tracking_number") ?? "").trim() || null,
    warehouse:
      String(formData.get("warehouse") ?? "").trim() || "중국 배대지",
  });

  if (error) {
    redirect(`/shipments?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath("/shipments");
  redirect("/shipments?success=배송대행 신청이 등록되었습니다.");
}

async function updateShipmentStatus(formData: FormData) {
  "use server";

  const id = String(formData.get("id") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();

  if (!id || !status) {
    redirect("/shipments?error=상태 변경 정보가 없습니다.");
  }

  if (!isValidShipmentStatus(status)) {
    redirect("/shipments?error=변경할 상태 값이 올바르지 않습니다.");
  }

  const { error } = await supabase.from("shipments").update({ status }).eq("id", id);

  if (error) {
    redirect(`/shipments?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath("/shipments");
  redirect("/shipments?success=배송대행 상태가 변경되었습니다.");
}

export default async function ShipmentsPage({ searchParams }: ShipmentsPageProps) {
  const params = await searchParams;
  const searchTerm = normalizeSearchTerm(String(params.q ?? ""));
  const statusFilter = String(params.status ?? "").trim();
  const warehouseFilter = String(params.warehouse ?? "").trim();
  const [shipmentsResult, settingsResult, ordersResult] = await Promise.all([
    (() => {
      let query = supabase
        .from("shipments")
        .select(
          "id, order_id, product_name, source_market, source_url, order_number, warehouse, tracking_number, status, quantity, estimated_cost_krw, memo, created_at",
        )
        .order("created_at", { ascending: false });

      if (searchTerm) {
        query = query.or(
          `product_name.ilike.%${searchTerm}%,source_market.ilike.%${searchTerm}%,order_number.ilike.%${searchTerm}%,tracking_number.ilike.%${searchTerm}%`,
        );
      }

      if (statusFilter) {
        query = query.eq("status", statusFilter);
      }

      if (warehouseFilter) {
        query = query.eq("warehouse", warehouseFilter);
      }

      return query;
    })(),
    supabase
      .from("settings")
      .select("deposit_balance")
      .limit(1)
      .maybeSingle(),
    supabase
      .from("orders")
      .select("id, customer_name, product_name, source_market, external_id")
      .order("created_at", { ascending: false })
      .limit(40),
  ]);
  const shipments = (shipmentsResult.data ?? []) as Shipment[];
  const orderOptions = (ordersResult.data ?? []) as OrderOption[];
  const settings = (settingsResult.data as Settings | null) ?? {
    deposit_balance: 0,
  };
  const pendingCount = shipments.filter((shipment) =>
    ["requested", "warehouse_arrived", "payment_needed"].includes(
      shipment.status,
    ),
  ).length;
  const shippingCount = shipments.filter(
    (shipment) => shipment.status === "shipping",
  ).length;
  const errorCount = shipments.filter((shipment) =>
    ["error", "returned"].includes(shipment.status),
  ).length;
  const estimatedTotal = shipments
    .filter((shipment) => shipment.status !== "completed")
    .reduce((sum, shipment) => sum + Number(shipment.estimated_cost_krw ?? 0), 0);
  const warehouseOptions = Array.from(new Set(shipments.map((item) => item.warehouse))).sort();
  const firstError = shipmentsResult.error ?? settingsResult.error ?? ordersResult.error;

  return (
    <main className="px-4 py-6 sm:px-6 sm:py-8">
      <section className="mx-auto flex max-w-5xl flex-col gap-8">
        <div>
          <p className="text-sm font-medium text-emerald-700">배송대행지</p>
          <h1 className="mt-2 text-3xl font-semibold">배송대행지 관리</h1>
          <p className="mt-2 text-zinc-600">
            중국 배대지 신청과 배송 상태를 한곳에서 관리합니다.
          </p>
          <p className="mt-2 text-sm text-zinc-500">
            신청부터 입고, 결제, 배송, 완료까지 상태를 단계별로 바로 바꿉니다.
          </p>
        </div>

        {params.success ? (
          <p className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-700">
            {params.success}
          </p>
        ) : null}

        {params.error || firstError ? (
          <p className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
            에러: {params.error || firstError?.message}
          </p>
        ) : null}

        <section className="grid gap-4 md:grid-cols-4">
          {[
            {
              label: "예치금",
              value: `${Number(settings.deposit_balance ?? 0).toLocaleString()}원`,
            },
            { label: "진행중", value: `${pendingCount.toLocaleString()}건` },
            { label: "배송중", value: `${shippingCount.toLocaleString()}건` },
            { label: "오류/반송", value: `${errorCount.toLocaleString()}건` },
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

        <section className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold">상태 범례</h2>
              <p className="mt-1 text-sm text-zinc-500">
                신청 상태는 입고, 결제, 배송, 완료 순으로 넘기고, 오류나 반송은 별도로
                표시합니다.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {shipmentStatuses.map((status) => (
                <span
                  className="inline-flex h-10 items-center rounded-full border border-zinc-200 bg-zinc-50 px-3 text-sm font-medium text-zinc-700"
                  key={status.value}
                >
                  {status.label}
                </span>
              ))}
            </div>
          </div>
        </section>

        <section className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm">
          <form className="flex flex-col gap-3 md:grid md:grid-cols-[1fr_220px_220px_auto]">
            <input
              className="h-12 min-h-[48px] w-full rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
              defaultValue={searchTerm}
              name="q"
              placeholder="상품명, 수집처, 주문번호, 트래킹 검색"
            />
            <select
              className="h-12 min-h-[48px] w-full rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
              defaultValue={statusFilter}
              name="status"
            >
              <option value="">전체 상태</option>
              {shipmentStatuses.map((status) => (
                <option key={status.value} value={status.value}>
                  {status.label}
                </option>
              ))}
            </select>
            <select
              className="h-12 min-h-[48px] w-full rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
              defaultValue={warehouseFilter}
              name="warehouse"
            >
              <option value="">전체 배대지</option>
              {warehouseOptions.map((warehouse) => (
                <option key={warehouse} value={warehouse}>
                  {warehouse}
                </option>
              ))}
            </select>
            <button
              className="h-12 min-h-[48px] w-full rounded-md border border-zinc-300 px-4 font-medium hover:bg-zinc-100 md:w-auto"
              type="submit"
            >
              필터
            </button>
          </form>
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            <a
              className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-2 font-medium text-zinc-700"
              href="/shipments"
            >
              전체
            </a>
            {shipmentStatuses.map((status) => (
              <a
                className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-2 font-medium text-zinc-700"
                href={`/shipments?status=${encodeURIComponent(status.value)}${
                  searchTerm ? `&q=${encodeURIComponent(searchTerm)}` : ""
                }${warehouseFilter ? `&warehouse=${encodeURIComponent(warehouseFilter)}` : ""}`}
                key={status.value}
              >
                {status.label}
              </a>
            ))}
          </div>
        </section>

        <section className="rounded-lg border border-emerald-200 bg-emerald-50 p-5 text-emerald-800 shadow-sm">
          <p className="text-sm font-medium">예상 결제 필요 금액</p>
          <p className="mt-2 text-3xl font-semibold">
            {estimatedTotal.toLocaleString()}원
          </p>
          <p className="mt-2 text-sm text-emerald-700">
            {searchTerm || statusFilter || warehouseFilter
              ? "현재 필터 결과 기준 금액입니다."
              : "전체 목록 기준 금액입니다."}
          </p>
        </section>

        <form
          action={createShipment}
          className="grid gap-4 rounded-lg border border-zinc-200 bg-white p-4 shadow-sm sm:p-5"
        >
          <h2 className="text-xl font-semibold">배송대행 신청</h2>
          <label className="grid gap-2">
            <span className="text-sm font-medium">연결 주문</span>
            <select
              className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
              name="order_id"
            >
              <option value="">직접 입력</option>
              {orderOptions.map((order) => (
                <option key={order.id} value={order.id}>
                  {order.customer_name} / {order.product_name || "상품명 없음"} /{" "}
                  {order.source_market || "수동"}
                </option>
              ))}
            </select>
          </label>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="grid gap-2">
              <span className="text-sm font-medium">상품명</span>
              <input
                className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                name="product_name"
                placeholder="연결 주문 선택 시 비워도 됩니다."
              />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium">원본 URL</span>
              <input
                className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                name="source_url"
              />
            </label>
          </div>
          <div className="grid gap-4 md:grid-cols-4">
            <label className="grid gap-2">
              <span className="text-sm font-medium">수집처</span>
              <input
                className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                name="source_market"
                placeholder="1688"
              />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium">수량</span>
              <input
                className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                defaultValue={1}
                min={1}
                name="quantity"
                type="number"
              />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium">예상 비용</span>
              <input
                className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                defaultValue={0}
                min={0}
                name="estimated_cost_krw"
                type="number"
              />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium">상태</span>
              <select
                className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                defaultValue="requested"
                name="status"
              >
                {shipmentStatuses.map((status) => (
                  <option key={status.value} value={status.value}>
                    {status.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <label className="grid gap-2">
              <span className="text-sm font-medium">배대지</span>
              <input
                className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                defaultValue="중국 배대지"
                name="warehouse"
              />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium">주문번호</span>
              <input
                className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                name="order_number"
              />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium">트래킹 번호</span>
              <input
                className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                name="tracking_number"
              />
            </label>
          </div>
          <label className="grid gap-2">
            <span className="text-sm font-medium">메모</span>
            <textarea
              className="min-h-[96px] resize-y rounded-md border border-zinc-300 px-3 py-2 outline-none focus:border-zinc-500"
              name="memo"
            />
          </label>
          <button
            className="h-12 min-h-[48px] w-full rounded-md bg-zinc-950 px-4 font-medium text-white hover:bg-zinc-800 sm:w-fit"
            type="submit"
          >
            신청 등록
          </button>
        </form>

        <section className="grid gap-4">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <h2 className="text-xl font-semibold">배송대행 신청내역</h2>
            <p className="text-sm text-zinc-500">
              현재 결과 {shipments.length.toLocaleString()}건
            </p>
          </div>
          {shipments.length === 0 ? (
            <p className="rounded-lg border border-zinc-200 bg-white p-4 text-zinc-600">
              아직 등록된 배송대행 신청이 없습니다.
            </p>
          ) : (
            <ul className="grid gap-3">
              {shipments.map((shipment) => (
                <li
                  className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm"
                  key={shipment.id}
                >
                  <div className="flex flex-col gap-4">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <h3 className="font-semibold">{shipment.product_name}</h3>
                        <p className="mt-1 text-sm text-zinc-600">
                          {shipment.source_market || "수집처 없음"} / 수량{" "}
                          {shipment.quantity.toLocaleString()}개 / 예상{" "}
                          {Number(
                            shipment.estimated_cost_krw ?? 0,
                          ).toLocaleString()}
                          원
                        </p>
                        <p className="mt-1 text-sm text-zinc-500">
                          연결 {shipment.order_id ? "주문 있음" : "없음"} / 주문번호{" "}
                          {shipment.order_number || "없음"} / 트래킹{" "}
                          {shipment.tracking_number || "없음"}
                        </p>
                      </div>
                      <p className="rounded-full bg-zinc-100 px-3 py-1 text-sm font-medium text-zinc-700">
                        {getStatusLabel(shipment.status)}
                      </p>
                    </div>

                    {shipment.memo ? (
                      <p className="text-sm text-zinc-600">{shipment.memo}</p>
                    ) : null}

                    <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
                      {shipmentStatuses.map((status) => (
                        <form action={updateShipmentStatus} key={status.value}>
                          <input name="id" type="hidden" value={shipment.id} />
                          <input
                            name="status"
                            type="hidden"
                            value={status.value}
                          />
                          <button
                            className="h-12 min-h-[48px] w-full rounded-md border border-zinc-300 px-3 text-sm font-medium hover:bg-zinc-100 sm:w-auto"
                            type="submit"
                          >
                            {status.label}
                          </button>
                        </form>
                      ))}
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
