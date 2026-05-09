import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import OrderFilters from "./OrderFilters";

type Order = {
  id: string;
  customer_name: string;
  customer_phone: string | null;
  product_name: string | null;
  status: string;
  tracking_number: string | null;
  memo: string | null;
  created_at: string;
};

type CustomerLookupItem = {
  id: string;
  name: string;
  phone: string;
  address: string | null;
  customs_number: string | null;
  memo: string | null;
  order_count: number;
  tags: string[] | null;
};

type OrdersPageProps = {
  searchParams: Promise<{
    customerAddress?: string;
    customerCustomsNumber?: string;
    customerLookup?: string;
    customerMemo?: string;
    customerName?: string;
    customerPhone?: string;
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
  {
    className: "border-red-200 bg-red-50 text-red-700",
    icon: "취소",
    label: "취소요청",
    value: "cancel_requested",
  },
  {
    className: "border-red-200 bg-red-100 text-red-800",
    icon: "취소",
    label: "취소완료",
    value: "cancel_completed",
  },
  {
    className: "border-orange-200 bg-orange-50 text-orange-700",
    icon: "교환",
    label: "교환요청",
    value: "exchange_requested",
  },
  {
    className: "border-orange-200 bg-orange-100 text-orange-800",
    icon: "교환",
    label: "교환완료",
    value: "exchange_completed",
  },
  {
    className: "border-rose-200 bg-rose-50 text-rose-700",
    icon: "반품",
    label: "반품요청",
    value: "return_requested",
  },
  {
    className: "border-rose-200 bg-rose-100 text-rose-800",
    icon: "반품",
    label: "반품완료",
    value: "return_completed",
  },
];

export const dynamic = "force-dynamic";

function normalizeSearchTerm(value: string) {
  return value.trim().replaceAll(",", " ").replaceAll("(", " ").replaceAll(")", " ");
}

async function syncCustomerFromOrder({
  address,
  customsNumber,
  customerMemo,
  name,
  phone,
}: {
  address: string;
  customsNumber: string;
  customerMemo: string;
  name: string;
  phone: string;
}) {
  if (!phone) {
    return null;
  }

  const { data: existingCustomer, error: lookupError } = await supabase
    .from("customers")
    .select("id, address, customs_number, memo, order_count")
    .eq("name", name)
    .eq("phone", phone)
    .maybeSingle();

  if (lookupError) {
    return lookupError;
  }

  if (existingCustomer) {
    const nextOrderCount = (existingCustomer.order_count ?? 0) + 1;
    const { error: updateError } = await supabase
      .from("customers")
      .update({
        address: address || existingCustomer.address,
        customs_number: customsNumber || existingCustomer.customs_number,
        memo: customerMemo || existingCustomer.memo,
        order_count: nextOrderCount,
      })
      .eq("id", existingCustomer.id);

    return updateError ?? null;
  }

  const { error: insertError } = await supabase.from("customers").insert({
    address: address || null,
    customs_number: customsNumber || null,
    memo: customerMemo || null,
    name,
    order_count: 1,
    phone,
    tags: null,
  });

  return insertError ?? null;
}

async function createOrder(formData: FormData) {
  "use server";

  const customerName = String(formData.get("customer_name") ?? "").trim();
  const customerPhone = String(formData.get("customer_phone") ?? "").trim();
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
    customer_phone: customerPhone || null,
    product_name: productName || null,
    status,
    tracking_number: trackingNumber || null,
    memo: memo || null,
  });

  if (error) {
    redirect(`/orders?error=${encodeURIComponent(error.message)}`);
  }

  const customerSyncError = await syncCustomerFromOrder({
    address: String(formData.get("customer_address") ?? "").trim(),
    customsNumber: String(formData.get("customer_customs_number") ?? "").trim(),
    customerMemo: String(formData.get("customer_memo") ?? "").trim(),
    name: customerName,
    phone: customerPhone,
  });

  if (customerSyncError) {
    revalidatePath("/");
    revalidatePath("/orders");
    redirect(
      `/orders?success=${encodeURIComponent(
        "주문이 등록되었지만 고객 주소록 동기화에 일부 문제가 있었습니다.",
      )}`,
    );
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
  const customerName = String(params.customerName ?? "").trim();
  const customerPhone = String(params.customerPhone ?? "").trim();
  const customerAddress = String(params.customerAddress ?? "").trim();
  const customerCustomsNumber = String(params.customerCustomsNumber ?? "").trim();
  const customerLookup = String(params.customerLookup ?? "").trim();
  const customerMemo = String(params.customerMemo ?? "").trim();
  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, customer_name, customer_phone, product_name, status, tracking_number, memo, created_at",
    )
    .order("created_at", { ascending: false });
  const customerLookupTerm = normalizeSearchTerm(customerLookup);
  let customerLookupResults: CustomerLookupItem[] = [];
  let customerLookupError = "";

  if (customerLookupTerm) {
    const { data: lookupData, error: lookupError } = await supabase
      .from("customers")
      .select("id, name, phone, address, customs_number, memo, tags")
      .or(
        `name.ilike.%${customerLookupTerm}%,phone.ilike.%${customerLookupTerm}%,customs_number.ilike.%${customerLookupTerm}%`,
      )
      .order("created_at", { ascending: false })
      .limit(5);

    if (lookupError) {
      customerLookupError = lookupError.message;
    } else {
      customerLookupResults = (lookupData ?? []) as CustomerLookupItem[];
    }
  }

  const orders = (data ?? []) as Order[];
  const { data: recentCustomers } = await supabase
    .from("customers")
    .select("id, name, phone, address, customs_number, memo, order_count")
    .order("order_count", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(6);
  const recentCustomerList = (recentCustomers ?? []) as CustomerLookupItem[];

  return (
    <main className="px-4 py-6 sm:px-6 sm:py-8">
      <section className="mx-auto flex max-w-5xl flex-col gap-8">
        <div>
          <p className="text-sm font-medium text-emerald-700">주문 관리</p>
          <h1 className="mt-2 text-3xl font-semibold">주문 관리</h1>
          <p className="mt-2 text-zinc-600">
            주문 상태를 한 번의 터치로 다음 단계로 넘깁니다.
          </p>
          <p className="mt-2 text-sm text-zinc-500">
            고객 통관번호는 주문 화면에서 바로 조회해서 복사할 수 있습니다.
          </p>
        </div>

        <section className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-medium text-zinc-700">통관고유부호 조회</p>
              <p className="mt-1 text-sm text-zinc-500">
                고객명, 연락처, 통관번호로 고객 정보를 찾아 주문 폼으로 보냅니다.
              </p>
            </div>
            <Link
              className="text-sm font-medium text-zinc-600 underline underline-offset-4"
              href="/orders"
            >
              초기화
            </Link>
          </div>
          <form className="mt-4 grid gap-3 md:grid-cols-[1fr_auto]">
            <input
              className="h-12 min-h-[48px] w-full rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
              defaultValue={customerLookup}
              name="customerLookup"
              placeholder="이름, 연락처, 통관번호로 검색"
            />
            <button
              className="h-12 min-h-[48px] w-full rounded-md border border-zinc-300 px-4 font-medium hover:bg-zinc-100 md:w-auto"
              type="submit"
            >
              조회
            </button>
          </form>
          {customerLookupError ? (
            <p className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              조회 에러: {customerLookupError}
            </p>
          ) : customerLookupTerm ? (
            customerLookupResults.length > 0 ? (
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {customerLookupResults.map((customer) => (
                  <article
                    className="rounded-lg border border-zinc-200 bg-zinc-50 p-4"
                    key={customer.id}
                  >
                    <div className="flex flex-col gap-3">
                      <div>
                        <h3 className="font-semibold">{customer.name}</h3>
                        <p className="mt-1 text-sm text-zinc-600">{customer.phone}</p>
                        <p className="mt-1 text-sm text-zinc-600">
                          {customer.address || "주소 없음"}
                        </p>
                        <p className="mt-1 text-sm text-zinc-600">
                          통관번호: {customer.customs_number || "미등록"}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(customer.tags ?? []).map((tag) => (
                          <span
                            className="rounded-full bg-white px-2 py-1 text-xs text-zinc-600"
                            key={tag}
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                      <Link
                        className="flex h-12 min-h-[48px] items-center justify-center rounded-md bg-zinc-950 px-3 text-sm font-medium text-white hover:bg-zinc-800"
                        href={`/orders?customerName=${encodeURIComponent(
                          customer.name,
                        )}&customerPhone=${encodeURIComponent(
                          customer.phone,
                        )}&customerAddress=${encodeURIComponent(
                          customer.address ?? "",
                        )}&customerCustomsNumber=${encodeURIComponent(
                          customer.customs_number ?? "",
                        )}&customerMemo=${encodeURIComponent(customer.memo ?? "")}`}
                      >
                        주문 폼에 넣기
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p className="mt-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-sm text-zinc-600">
                조건에 맞는 고객이 없습니다.
              </p>
            )
          ) : null}
        </section>

        <section className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-medium text-zinc-700">최근 고객</p>
              <p className="mt-1 text-sm text-zinc-500">
                자주 쓰는 고객을 바로 주문 폼으로 보냅니다.
              </p>
            </div>
            <p className="text-sm text-zinc-500">
              {recentCustomerList.length.toLocaleString()}명
            </p>
          </div>
          {recentCustomerList.length > 0 ? (
            <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {recentCustomerList.map((customer) => (
                <article
                  className="rounded-lg border border-zinc-200 bg-zinc-50 p-4"
                  key={customer.id}
                >
                  <div className="flex flex-col gap-3">
                    <div>
                      <h3 className="font-semibold">{customer.name}</h3>
                      <p className="mt-1 text-sm text-zinc-600">{customer.phone}</p>
                      <p className="mt-1 text-sm text-zinc-600">
                        통관번호: {customer.customs_number || "미등록"}
                      </p>
                      <p className="mt-1 text-sm text-zinc-600">
                        주문 {customer.order_count.toLocaleString()}회
                      </p>
                    </div>
                    <Link
                      className="flex h-12 min-h-[48px] items-center justify-center rounded-md bg-zinc-950 px-3 text-sm font-medium text-white hover:bg-zinc-800"
                      href={`/orders?customerName=${encodeURIComponent(
                        customer.name,
                      )}&customerPhone=${encodeURIComponent(
                        customer.phone,
                      )}&customerAddress=${encodeURIComponent(
                        customer.address ?? "",
                      )}&customerCustomsNumber=${encodeURIComponent(
                        customer.customs_number ?? "",
                      )}&customerMemo=${encodeURIComponent(customer.memo ?? "")}`}
                    >
                      주문 폼에 넣기
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-600">
              최근 고객 데이터가 없습니다.
            </p>
          )}
        </section>

        <form
          action={createOrder}
          className="flex flex-col space-y-2 rounded-lg border border-zinc-200 bg-white p-4 shadow-sm sm:p-5"
        >
          {customerName ? (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
              <p className="font-medium">고객 정보가 전달되었습니다.</p>
              <dl className="mt-2 grid gap-1">
                <div className="flex gap-2">
                  <dt className="w-20 shrink-0 font-medium">이름</dt>
                  <dd>{customerName}</dd>
                </div>
                {customerPhone ? (
                  <div className="flex gap-2">
                    <dt className="w-20 shrink-0 font-medium">연락처</dt>
                    <dd>{customerPhone}</dd>
                  </div>
                ) : null}
                {customerAddress ? (
                  <div className="flex gap-2">
                    <dt className="w-20 shrink-0 font-medium">주소</dt>
                    <dd>{customerAddress}</dd>
                  </div>
                ) : null}
                {customerCustomsNumber ? (
                  <div className="flex gap-2">
                    <dt className="w-20 shrink-0 font-medium">통관번호</dt>
                    <dd>{customerCustomsNumber}</dd>
                  </div>
                ) : null}
              </dl>
            </div>
          ) : null}
          {customerAddress ? (
            <input name="customer_address" type="hidden" value={customerAddress} />
          ) : null}
          {customerCustomsNumber ? (
            <input
              name="customer_customs_number"
              type="hidden"
              value={customerCustomsNumber}
            />
          ) : null}
          {customerMemo ? (
            <input name="customer_memo" type="hidden" value={customerMemo} />
          ) : null}
          <label className="grid gap-2">
            <span className="text-sm font-medium">고객명</span>
            <input
              className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
              defaultValue={customerName}
              name="customer_name"
              placeholder="예: 김민수"
              required
            />
          </label>

          <label className="grid gap-2">
            <span className="text-sm font-medium">연락처</span>
            <input
              className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
              defaultValue={customerPhone}
              name="customer_phone"
              placeholder="예: 010-1234-5678"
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
              defaultValue={
                customerAddress || customerMemo || customerPhone
                  ? [customerAddress, customerCustomsNumber, customerMemo, customerPhone]
                      .filter(Boolean)
                      .join(" / ")
                  : ""
              }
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
