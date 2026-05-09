import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import CustomerFilters from "./CustomerFilters";

type Customer = {
  id: string;
  name: string;
  phone: string;
  address: string | null;
  customs_number: string | null;
  memo: string | null;
  order_count: number;
  tags: string[] | null;
  created_at: string;
};

type CustomersPageProps = {
  searchParams: Promise<{
    editId?: string;
    error?: string;
    success?: string;
  }>;
};

export const dynamic = "force-dynamic";

function parseTags(value: FormDataEntryValue | null) {
  return String(value ?? "")
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
}

async function saveCustomer(formData: FormData) {
  "use server";

  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim();
  const customsNumber = String(formData.get("customs_number") ?? "").trim();
  const memo = String(formData.get("memo") ?? "").trim();
  const tags = parseTags(formData.get("tags"));

  if (!name) {
    redirect("/customers?error=고객명을 입력해 주세요.");
  }

  if (!phone) {
    redirect("/customers?error=연락처를 입력해 주세요.");
  }

  const payload = {
    name,
    phone,
    address: address || null,
    customs_number: customsNumber || null,
    memo: memo || null,
    tags,
  };

  const result = id
    ? await supabase.from("customers").update(payload).eq("id", id)
    : await supabase.from("customers").insert(payload);

  if (result.error) {
    redirect(`/customers?error=${encodeURIComponent(result.error.message)}`);
  }

  revalidatePath("/customers");
  redirect(
    `/customers?success=${id ? "고객 정보가 수정되었습니다." : "고객이 등록되었습니다."}`,
  );
}

function getTagOptions(customers: Customer[]) {
  return Array.from(
    new Set(customers.flatMap((customer) => customer.tags ?? [])),
  ).sort();
}

export default async function CustomersPage({
  searchParams,
}: CustomersPageProps) {
  const params = await searchParams;
  const { data, error } = await supabase
    .from("customers")
    .select(
      "id, name, phone, address, customs_number, memo, order_count, tags, created_at",
    )
    .order("created_at", { ascending: false });
  const customers = (data ?? []) as Customer[];
  const editingCustomer =
    customers.find((customer) => customer.id === params.editId) ?? null;
  const tagOptions = getTagOptions(customers);
  const taggedCustomers = customers.filter((customer) => (customer.tags ?? []).length > 0);

  return (
    <main className="px-4 py-6 sm:px-6 sm:py-8">
      <section className="mx-auto flex max-w-5xl flex-col gap-8">
        <div>
          <p className="text-sm font-medium text-emerald-700">고객 주소록</p>
          <h1 className="mt-2 text-3xl font-semibold">고객 주소록</h1>
          <p className="mt-2 text-zinc-600">
            자주 주문하는 고객 정보를 저장하고 바로 주문으로 연결합니다.
          </p>
          <p className="mt-2 text-sm text-zinc-500">
            고객명과 연락처를 저장해 두면 주문 화면으로 넘길 때 바로 이어집니다.
          </p>
        </div>

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <article className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-zinc-500">전체 고객</p>
            <p className="mt-2 text-2xl font-semibold">
              {customers.length.toLocaleString()}명
            </p>
          </article>
          <article className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-zinc-500">태그 보유</p>
            <p className="mt-2 text-2xl font-semibold">
              {taggedCustomers.length.toLocaleString()}명
            </p>
          </article>
          <article className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-zinc-500">편집 대상</p>
            <p className="mt-2 text-2xl font-semibold">
              {editingCustomer ? "1명" : "0명"}
            </p>
          </article>
          <article className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-zinc-500">주문 연결</p>
            <p className="mt-2 text-2xl font-semibold">즉시 이동</p>
          </article>
        </section>

        <form
          action={saveCustomer}
          className="flex flex-col space-y-2 rounded-lg border border-zinc-200 bg-white p-4 shadow-sm sm:p-5"
        >
          <input name="id" type="hidden" value={editingCustomer?.id ?? ""} />

          <div className="grid gap-4 md:grid-cols-2">
            <label className="grid gap-2">
              <span className="text-sm font-medium">고객명</span>
              <input
                className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                defaultValue={editingCustomer?.name ?? ""}
                name="name"
                placeholder="예: 김민수"
                required
              />
            </label>

            <label className="grid gap-2">
              <span className="text-sm font-medium">연락처</span>
              <input
                className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                defaultValue={editingCustomer?.phone ?? ""}
                name="phone"
                placeholder="예: 010-1234-5678"
                required
              />
            </label>
          </div>

          <label className="grid gap-2">
            <span className="text-sm font-medium">주소</span>
            <input
              className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
              defaultValue={editingCustomer?.address ?? ""}
              name="address"
              placeholder="배송 주소"
            />
          </label>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="grid gap-2">
              <span className="text-sm font-medium">통관번호</span>
              <input
                className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                defaultValue={editingCustomer?.customs_number ?? ""}
                name="customs_number"
                placeholder="개인통관고유부호"
              />
            </label>

            <label className="grid gap-2">
              <span className="text-sm font-medium">태그</span>
              <input
                className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                defaultValue={(editingCustomer?.tags ?? []).join(", ")}
                name="tags"
                placeholder="예: VIP, 빠른배송"
              />
            </label>
          </div>

          <label className="grid gap-2">
            <span className="text-sm font-medium">메모</span>
            <textarea
              className="min-h-[96px] resize-none rounded-md border border-zinc-300 px-3 py-2 outline-none focus:border-zinc-500"
              defaultValue={editingCustomer?.memo ?? ""}
              name="memo"
              placeholder="고객 관련 메모"
              rows={3}
            />
          </label>

          <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
            <button
              className="h-12 min-h-[48px] rounded-md bg-zinc-950 px-4 font-medium text-white hover:bg-zinc-800"
              type="submit"
            >
              {editingCustomer ? "고객 수정" : "고객 등록"}
            </button>
            {editingCustomer ? (
              <Link
                className="flex h-12 min-h-[48px] items-center justify-center rounded-md border border-zinc-300 px-4 font-medium hover:bg-zinc-100"
                href="/customers"
              >
                취소
              </Link>
            ) : null}
          </div>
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

        <CustomerFilters
          initialCustomers={customers}
          initialError={error?.message}
          tagOptions={tagOptions}
        />
      </section>
    </main>
  );
}
