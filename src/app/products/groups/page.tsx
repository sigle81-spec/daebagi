import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import UnassignedBulkAssign from "./UnassignedBulkAssign";
import ProductWorkspaceTabs from "../ProductWorkspaceTabs";
import ProductSummaryCards from "../ProductSummaryCards";

type GroupRow = {
  attachment_name: string | null;
  created_at: string;
  group_name: string | null;
  id: string;
  name: string;
  source_market: string | null;
  status: string;
};

export const dynamic = "force-dynamic";

function groupLabel(value: string | null) {
  return value?.trim() || "미지정";
}

function getRedirectUrl(message: string, type: "error" | "success") {
  return `/products/groups?${type}=${encodeURIComponent(message)}`;
}

function getIds(formData: FormData) {
  return formData
    .getAll("product_id")
    .map((id) => String(id).trim())
    .filter(Boolean);
}

async function assignSelectedGroup(formData: FormData) {
  "use server";

  const ids = getIds(formData);
  const groupName = String(formData.get("group_name") ?? "").trim();

  if (ids.length === 0) {
    redirect(getRedirectUrl("선택된 상품이 없습니다.", "error"));
  }

  if (!groupName) {
    redirect(getRedirectUrl("그룹명을 입력해 주세요.", "error"));
  }

  const { error } = await supabase
    .from("products")
    .update({ group_name: groupName })
    .in("id", ids);

  if (error) {
    redirect(getRedirectUrl(error.message, "error"));
  }

  revalidatePath("/products");
  revalidatePath("/products/manage");
  revalidatePath("/products/groups");
  revalidatePath("/products/sourcing");
  redirect(getRedirectUrl(`${ids.length}개 상품을 "${groupName}" 그룹으로 묶었습니다.`, "success"));
}

async function renameGroup(formData: FormData) {
  "use server";

  const currentGroupName = String(formData.get("current_group_name") ?? "").trim();
  const nextGroupName = String(formData.get("next_group_name") ?? "").trim();

  if (!currentGroupName || currentGroupName === "미지정") {
    redirect(getRedirectUrl("변경할 그룹을 선택해 주세요.", "error"));
  }

  if (!nextGroupName) {
    redirect(getRedirectUrl("새 그룹명을 입력해 주세요.", "error"));
  }

  const { error } = await supabase
    .from("products")
    .update({ group_name: nextGroupName })
    .eq("group_name", currentGroupName);

  if (error) {
    redirect(getRedirectUrl(error.message, "error"));
  }

  revalidatePath("/products");
  revalidatePath("/products/manage");
  revalidatePath("/products/groups");
  revalidatePath("/products/sourcing");
  redirect(
    getRedirectUrl(
      `"${currentGroupName}" 그룹을 "${nextGroupName}"으로 변경했습니다.`,
      "success",
    ),
  );
}

async function clearGroup(formData: FormData) {
  "use server";

  const currentGroupName = String(formData.get("current_group_name") ?? "").trim();

  if (!currentGroupName || currentGroupName === "미지정") {
    redirect(getRedirectUrl("해제할 그룹을 선택해 주세요.", "error"));
  }

  const { error } = await supabase
    .from("products")
    .update({ group_name: null })
    .eq("group_name", currentGroupName);

  if (error) {
    redirect(getRedirectUrl(error.message, "error"));
  }

  revalidatePath("/products");
  revalidatePath("/products/manage");
  revalidatePath("/products/groups");
  revalidatePath("/products/sourcing");
  redirect(getRedirectUrl(`"${currentGroupName}" 그룹을 해제했습니다.`, "success"));
}

export default async function ProductGroupsPage() {
  const { data, error } = await supabase
    .from("products")
    .select(
      "id, name, group_name, source_market, status, attachment_name, created_at",
    )
    .order("created_at", { ascending: false });

  const rows = (data ?? []) as GroupRow[];
  const groups = rows.reduce<Record<string, GroupRow[]>>((accumulator, row) => {
    const key = groupLabel(row.group_name);

    if (!accumulator[key]) {
      accumulator[key] = [];
    }

    accumulator[key].push(row);
    return accumulator;
  }, {});

  const groupEntries = Object.entries(groups).sort((left, right) => {
    if (left[0] === "미지정") return 1;
    if (right[0] === "미지정") return -1;

    return right[1].length - left[1].length;
  });
  const groupedCount = rows.filter((row) => row.group_name).length;
  const ungroupedCount = rows.length - groupedCount;
  const ungroupedRows = rows.filter((row) => !row.group_name);
  const commonGroups = [
    "신상 1차",
    "여름 1차",
    "여성복",
    "도매 소싱",
    "미국소싱",
    ...Object.keys(groups).filter((groupName) => groupName !== "미지정"),
  ];

  return (
    <main className="px-4 py-6 sm:px-6 sm:py-8">
      <section className="mx-auto flex max-w-6xl flex-col gap-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-medium text-emerald-700">상품 관리</p>
            <h1 className="mt-2 text-3xl font-semibold">그룹 상품 관리</h1>
            <p className="mt-2 text-zinc-600">
              상품을 그룹으로 묶어 관리하고, 미지정 상품을 빠르게 정리합니다.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              className="flex h-12 min-h-[48px] items-center rounded-md border border-zinc-300 px-4 font-medium hover:bg-zinc-100"
              href="/products/manage"
            >
              등록 상품 관리
            </Link>
            <Link
              className="flex h-12 min-h-[48px] items-center rounded-md bg-zinc-950 px-4 font-medium text-white hover:bg-zinc-800"
              href="/products/sourcing"
            >
              AI 상품 소싱
            </Link>
          </div>
        </div>

        <ProductWorkspaceTabs active="groups" />

        {error ? (
          <p className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
            에러: {error.message}
          </p>
        ) : null}

        <ProductSummaryCards
          columns="sm:grid-cols-3"
          items={[
            { label: "전체 상품", value: `${rows.length.toLocaleString()}개` },
            {
              label: "그룹 지정됨",
              tone: "emerald",
              value: `${groupedCount.toLocaleString()}개`,
            },
            {
              label: "미지정",
              tone: "amber",
              value: `${ungroupedCount.toLocaleString()}개`,
            },
          ]}
        />

        <section className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold">빠른 그룹 이동</h2>
              <p className="mt-1 text-sm text-zinc-500">
                자주 쓰는 그룹은 바로 찾아 들어가서 이름 변경과 해제를 처리합니다.
              </p>
            </div>
            <div className="text-sm text-zinc-500">
              그룹 {Object.keys(groups).length.toLocaleString()}개
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              className="inline-flex h-10 items-center rounded-full border border-zinc-300 px-3 text-sm font-medium hover:bg-zinc-100"
              href="/products/manage?group="
            >
              전체 관리
            </Link>
            {commonGroups.slice(0, 6).map((groupName) => (
              <Link
                className="inline-flex h-10 items-center rounded-full border border-zinc-300 px-3 text-sm font-medium hover:bg-zinc-100"
                href={`/products/manage?group=${encodeURIComponent(groupName)}`}
                key={groupName}
              >
                {groupName}
              </Link>
            ))}
          </div>
        </section>

        {ungroupedRows.length > 0 ? (
          <UnassignedBulkAssign
            commonGroups={commonGroups}
            formAction={assignSelectedGroup}
            products={ungroupedRows.map((product) => ({
              attachment_name: product.attachment_name,
              id: product.id,
              name: product.name,
              source_market: product.source_market,
            }))}
          />
        ) : null}

        {groupEntries.length === 0 ? (
          <p className="rounded-lg border border-zinc-200 bg-white p-4 text-zinc-600">
            등록된 상품이 없습니다.
          </p>
        ) : (
          <section className="grid gap-3">
            {groupEntries.map(([groupName, items]) => (
              <div
                className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm"
                key={groupName}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-lg font-semibold">{groupName}</h2>
                    <p className="mt-1 text-sm text-zinc-500">
                      {items.length.toLocaleString()}개 상품
                    </p>
                  </div>
                  <Link
                    className="flex h-12 min-h-[48px] items-center rounded-md border border-zinc-300 px-4 font-medium hover:bg-zinc-100"
                    href={`/products/manage?group=${encodeURIComponent(groupName)}`}
                  >
                    관리 화면 보기
                  </Link>
                </div>

                <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {items.slice(0, 6).map((item) => (
                    <article
                      className="rounded-md border border-zinc-200 bg-zinc-50 p-3"
                      key={item.id}
                    >
                      <p className="font-medium">{item.name}</p>
                      <p className="mt-1 text-sm text-zinc-500">
                        {item.source_market || "수동 등록"}
                      </p>
                      <p className="mt-1 text-sm text-zinc-500">
                        {item.attachment_name ? `첨부: ${item.attachment_name}` : "첨부 없음"}
                      </p>
                    </article>
                  ))}
                </div>

                {groupName !== "미지정" ? (
                  <div className="mt-4 grid gap-3 rounded-md border border-dashed border-zinc-300 bg-zinc-50 p-3">
                    <form action={renameGroup} className="grid gap-2 sm:grid-cols-[1fr_auto]">
                      <input
                        name="current_group_name"
                        type="hidden"
                        value={groupName}
                      />
                      <input
                        className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                        defaultValue={groupName}
                        name="next_group_name"
                        placeholder="새 그룹명"
                      />
                      <button
                        className="h-12 min-h-[48px] rounded-md bg-zinc-950 px-4 font-medium text-white hover:bg-zinc-800"
                        type="submit"
                      >
                        그룹명 변경
                      </button>
                    </form>

                    <form action={clearGroup}>
                      <input
                        name="current_group_name"
                        type="hidden"
                        value={groupName}
                      />
                      <button
                        className="h-12 min-h-[48px] rounded-md border border-red-300 px-4 font-medium text-red-700 hover:bg-red-50"
                        type="submit"
                      >
                        그룹 해제
                      </button>
                    </form>
                  </div>
                ) : null}
              </div>
            ))}
          </section>
        )}
      </section>
    </main>
  );
}
