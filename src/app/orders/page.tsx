import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import OrderFilters from "./OrderFilters";

type Order = {
  id: string;
  customer_name: string;
  product_name: string | null;
  status: string;
  tracking_number: string | null;
  memo: string | null;
  created_at: string;
};

type OrdersPageProps = {
  searchParams: Promise<{
    error?: string;
    success?: string;
  }>;
};

const orderStatuses = [
  {
    className: "border-amber-200 bg-amber-50 text-amber-700",
    icon: "접수",
    label: "주문접수",
    value: "pending",
  },
  {
    className: "border-sky-200 bg-sky-50 text-sky-700",
    icon: "결제",
    label: "결제완료",
    value: "paid",
  },
  {
    className: "border-indigo-200 bg-indigo-50 text-indigo-700",
    icon: "해외",
    label: "해외배송",
    value: "shipped_intl",
  },
  {
    className: "border-purple-200 bg-purple-50 text-purple-700",
    icon: "국내",
    label: "국내도착",
    value: "arrived_kr",
  },
  {
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
    icon: "배송",
    label: "배송완료",
    value: "delivered",
  },
  {
    className: "border-zinc-200 bg-zinc-100 text-zinc-700",
    icon: "완료",
    label: "완료",
    value: "completed",
  },
];

export const dynamic = "force-dynamic";

async function createOrder(formData: FormData) {
  "use server";

  const customerName = String(formData.get("customer_name") ?? "").trim();
  const productName = String(formData.get("product_name") ?? "").trim();
  const status = String(formData.get("status") ?? "pending").trim();
  const trackingNumber = String(formData.get("tracking_number") ?? "").trim();
  const memo = String(formData.get("memo") ?? "").trim();

  if (!customerName) {
    redirect("/orders?error=고객명을 입력해 주세요.");
  }

  if (!orderStatuses.some((item) => item.value === status)) {
    redirect("/orders?error=주문상태 값이 올바르지 않습니다.");
  }

  const { error } = await supabase.from("orders").insert({
    customer_name: customerName,
    product_name: productName || null,
    status,
    tracking_number: trackingNumber || null,
    memo: memo || null,
  });

  if (error) {
    redirect(`/orders?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath("/");
  revalidatePath("/orders");
  redirect("/orders?success=주문이 등록되었습니다.");
}

async function updateOrderStatus(formData: FormData) {
  "use server";

  const orderId = String(formData.get("order_id") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();

  if (!orderId) {
    redirect("/orders?error=주문 ID가 없습니다.");
  }

  if (!orderStatuses.some((item) => item.value === status)) {
    redirect("/orders?error=변경할 주문상태 값이 올바르지 않습니다.");
  }

  const { error } = await supabase
    .from("orders")
    .update({ status })
    .eq("id", orderId);

  if (error) {
    redirect(`/orders?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath("/");
  revalidatePath("/orders");
  redirect("/orders?success=주문 상태가 변경되었습니다.");
}

export default async function OrdersPage({ searchParams }: OrdersPageProps) {
  const params = await searchParams;
  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, customer_name, product_name, status, tracking_number, memo, created_at",
    )
    .order("created_at", { ascending: false });

  const orders = (data ?? []) as Order[];

  return (
    <main className="px-4 py-6 sm:px-6 sm:py-8">
      <section className="mx-auto flex max-w-5xl flex-col gap-8">
        <div>
          <p className="text-sm font-medium text-emerald-700">주문 관리</p>
          <h1 className="mt-2 text-3xl font-semibold">주문 관리</h1>
          <p className="mt-2 text-zinc-600">
            주문 상태를 한 번의 터치로 다음 단계로 넘깁니다.
          </p>
        </div>

        <form
          action={createOrder}
          className="flex flex-col space-y-2 rounded-lg border border-zinc-200 bg-white p-4 shadow-sm sm:p-5"
        >
          <label className="grid gap-2">
            <span className="text-sm font-medium">고객명</span>
            <input
              className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
              name="customer_name"
              placeholder="예: 김민수"
              required
            />
          </label>

          <label className="grid gap-2">
            <span className="text-sm font-medium">상품명</span>
            <input
              className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
              name="product_name"
              placeholder="예: 기본 티셔츠"
            />
          </label>

          <label className="grid gap-2">
            <span className="text-sm font-medium">주문상태</span>
            <select
              className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
              defaultValue="pending"
              name="status"
            >
              {orderStatuses.map((status) => (
                <option key={status.value} value={status.value}>
                  {status.label}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-2">
            <span className="text-sm font-medium">송장번호</span>
            <input
              className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
              name="tracking_number"
              placeholder="배송 전이면 비워두세요"
            />
          </label>

          <label className="grid gap-2">
            <span className="text-sm font-medium">메모</span>
            <textarea
              className="min-h-[96px] resize-none rounded-md border border-zinc-300 px-3 py-2 outline-none focus:border-zinc-500"
              name="memo"
              placeholder="주문 관련 메모"
              rows={3}
            />
          </label>

          <button
            className="h-12 min-h-[48px] w-full rounded-md bg-zinc-950 px-4 font-medium text-white hover:bg-zinc-800 sm:w-fit"
            type="submit"
          >
            주문 등록
          </button>
        </form>

        {params.success ? (
          <p className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-700">
            {params.success}
          </p>
        ) : null}

        {params.error ? (
          <p className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
            에러: {params.error}
          </p>
        ) : null}

        <OrderFilters
          initialError={error?.message}
          initialOrders={orders}
          orderStatuses={orderStatuses}
          updateAction={updateOrderStatus}
        />
      </section>
    </main>
  );
}
