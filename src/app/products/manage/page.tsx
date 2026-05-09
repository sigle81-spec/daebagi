import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import ProductManageTable, { type ManagedProduct } from "./ProductManageTable";
import ProductQueryBar from "../ProductQueryBar";
import ProductWorkspaceTabs from "../ProductWorkspaceTabs";
import ProductSummaryCards from "../ProductSummaryCards";

const PRODUCT_ATTACHMENT_BUCKET = "product-attachments";

type ProductsManagePageProps = {
  searchParams: Promise<{
    attachment?: string;
    error?: string;
    group?: string;
    market?: string;
    q?: string;
    success?: string;
    uploadStatus?: string;
  }>;
};

type ProductRecord = {
  attachment_name: string | null;
  attachment_storage_path: string | null;
  attachment_url: string | null;
  brand: string | null;
  category: string | null;
  image_url: string | null;
  group_name: string | null;
  memo: string | null;
  name: string;
  origin_price_usd: number | null;
  sale_price_krw: number | null;
  source_market: string | null;
  source_url: string | null;
  status: string;
  upload_error: string | null;
  upload_status: string;
};

const marketOptions = [
  { label: "전체 마켓", value: "" },
  { label: "Taobao", value: "taobao" },
  { label: "Tmall", value: "tmall" },
  { label: "AliExpress", value: "aliexpress" },
  { label: "1688", value: "1688" },
  { label: "VVIC", value: "vvic" },
  { label: "Taoworld", value: "taoworld" },
  { label: "Amazon 미국", value: "amazon_us" },
  { label: "쿠팡", value: "coupang" },
  { label: "스마트스토어", value: "smartstore" },
  { label: "11번가", value: "elevenst" },
  { label: "롯데ON", value: "lotteon" },
  { label: "G마켓", value: "gmarket" },
  { label: "옥션", value: "auction" },
];

const uploadStatusOptions = [
  { label: "전체 상태", value: "" },
  { label: "수집됨", value: "collected" },
  { label: "편집중", value: "editing" },
  { label: "업로드 대기", value: "ready" },
  { label: "업로드중", value: "uploading" },
  { label: "판매중", value: "uploaded" },
  { label: "반려", value: "rejected" },
  { label: "업로드 실패", value: "failed" },
  { label: "삭제됨", value: "deleted" },
];

const attachmentOptions = [
  { label: "첨부파일 전체", value: "" },
  { label: "첨부파일 있음", value: "with" },
  { label: "첨부파일 없음", value: "without" },
];

export const dynamic = "force-dynamic";

function getRedirectUrl(message: string, type: "error" | "success") {
  return `/products/manage?${type}=${encodeURIComponent(message)}`;
}

function buildFilterHref(params: {
  attachment?: string;
  group?: string;
  market?: string;
  q?: string;
  uploadStatus?: string;
}) {
  const searchParams = new URLSearchParams();

  if (params.q) searchParams.set("q", params.q);
  if (params.market) searchParams.set("market", params.market);
  if (params.uploadStatus) searchParams.set("uploadStatus", params.uploadStatus);
  if (params.attachment) searchParams.set("attachment", params.attachment);
  if (params.group) searchParams.set("group", params.group);

  const query = searchParams.toString();

  return query ? `/products/manage?${query}` : "/products/manage";
}

function normalizeSearchTerm(value: string) {
  return value.trim().replaceAll(",", " ").replaceAll("(", " ").replaceAll(")", " ");
}

const quickMarketOptions = [
  { label: "전체", value: "" },
  { label: "Taobao", value: "taobao" },
  { label: "Tmall", value: "tmall" },
  { label: "1688", value: "1688" },
  { label: "Amazon 미국", value: "amazon_us" },
  { label: "쿠팡", value: "coupang" },
  { label: "스마트스토어", value: "smartstore" },
];

function getIds(formData: FormData) {
  return formData
    .getAll("product_id")
    .map((id) => String(id).trim())
    .filter(Boolean);
}

async function bulkAssignGroup(formData: FormData) {
  "use server";

  const ids = getIds(formData);
  const groupName = String(formData.get("group_name") ?? "").trim();

  if (ids.length === 0) {
    redirect(getRedirectUrl("선택된 상품이 없습니다.", "error"));
  }

  const { error } = await supabase
    .from("products")
    .update({ group_name: groupName || null })
    .in("id", ids);

  if (error) {
    redirect(getRedirectUrl(error.message, "error"));
  }

  revalidatePath("/products");
  revalidatePath("/products/manage");
  redirect(
    getRedirectUrl(
      groupName
        ? `${ids.length}개 상품을 그룹 "${groupName}"으로 묶었습니다.`
        : `${ids.length}개 상품의 그룹을 해제했습니다.`,
      "success",
    ),
  );
}

async function updateProduct(formData: FormData) {
  "use server";

  const id = String(formData.get("id") ?? "").trim();

  if (!id) {
    redirect(getRedirectUrl("상품 ID가 없습니다.", "error"));
  }

  const { data: currentProduct, error: loadError } = await supabase
    .from("products")
    .select(
      "attachment_name, attachment_storage_path, attachment_url, brand, category, image_url, group_name, memo, name, origin_price_usd, sale_price_krw, source_market, source_url, status, upload_error, upload_status",
    )
    .eq("id", id)
    .maybeSingle();

  if (loadError || !currentProduct) {
    redirect(getRedirectUrl(loadError?.message ?? "상품 정보를 찾을 수 없습니다.", "error"));
  }

  const current = currentProduct as ProductRecord;
  const name = String(formData.get("name") ?? current.name).trim();

  if (!name) {
    redirect(getRedirectUrl("상품명을 입력해 주세요.", "error"));
  }

  const originPriceUsdText = String(
    formData.get("origin_price_usd") ?? current.origin_price_usd ?? "",
  ).trim();
  const salePriceKrwText = String(
    formData.get("sale_price_krw") ?? current.sale_price_krw ?? "",
  ).trim();
  const groupName = String(formData.get("group_name") ?? current.group_name ?? "").trim();
  const uploadStatus = String(
    formData.get("upload_status") ?? current.upload_status,
  ).trim();

  const originPriceUsd =
    originPriceUsdText === "" ? null : Number(originPriceUsdText);
  const salePriceKrw =
    salePriceKrwText === "" ? 0 : Number(salePriceKrwText);
  const attachmentFile = formData.get("attachment_file");
  const manualAttachmentName = String(
    formData.get("attachment_name") ?? current.attachment_name ?? "",
  ).trim();
  const manualAttachmentUrl = String(
    formData.get("attachment_url") ?? current.attachment_url ?? "",
  ).trim();
  const currentAttachmentStoragePath = String(
    formData.get("attachment_storage_path") ?? current.attachment_storage_path ?? "",
  ).trim();

  if (
    (originPriceUsd !== null && !Number.isFinite(originPriceUsd)) ||
    !Number.isFinite(salePriceKrw)
  ) {
    redirect(getRedirectUrl("가격 숫자를 올바르게 입력해 주세요.", "error"));
  }

  let attachmentName = manualAttachmentName || null;
  let attachmentUrl = manualAttachmentUrl || null;
  let attachmentStoragePath = currentAttachmentStoragePath || null;

  if (attachmentFile instanceof File && attachmentFile.size > 0) {
    const safeFileName = attachmentFile.name.replace(/[^\w.\-가-힣]/g, "_");
    const attachmentPath = `${id}/${Date.now()}-${safeFileName}`;
    const { error: uploadError } = await supabase.storage
      .from(PRODUCT_ATTACHMENT_BUCKET)
      .upload(attachmentPath, attachmentFile, {
        contentType: attachmentFile.type || "application/octet-stream",
        upsert: false,
      });

    if (uploadError) {
      redirect(
        getRedirectUrl(`첨부파일 업로드 실패: ${uploadError.message}`, "error"),
      );
    }

    attachmentName = attachmentFile.name;
    attachmentStoragePath = attachmentPath;
    attachmentUrl = supabase.storage
      .from(PRODUCT_ATTACHMENT_BUCKET)
      .getPublicUrl(attachmentPath).data.publicUrl;
  }

  const { error } = await supabase
    .from("products")
    .update({
      attachment_name: attachmentName,
      attachment_url: attachmentUrl,
      attachment_storage_path: attachmentStoragePath,
      brand: String(formData.get("brand") ?? current.brand ?? "").trim() || null,
      category: String(formData.get("category") ?? current.category ?? "").trim() || null,
      image_url: String(formData.get("image_url") ?? current.image_url ?? "").trim() || null,
      group_name: groupName || null,
      memo: String(formData.get("memo") ?? current.memo ?? "").trim() || null,
      name,
      origin_price_usd: originPriceUsd,
      price: Math.round(salePriceKrw),
      sale_price_krw: Math.round(salePriceKrw),
      source_market:
        String(formData.get("source_market") ?? current.source_market ?? "").trim() || null,
      source_url: String(formData.get("source_url") ?? current.source_url ?? "").trim() || null,
      status: String(formData.get("status") ?? current.status).trim(),
      upload_error:
        String(formData.get("upload_error") ?? current.upload_error ?? "").trim() || null,
      upload_status: uploadStatus,
      uploaded_at:
        uploadStatus === "uploaded" ? new Date().toISOString() : null,
    })
    .eq("id", id);

  if (error) {
    redirect(getRedirectUrl(error.message, "error"));
  }

  revalidatePath("/products");
  revalidatePath("/products/manage");
  redirect(getRedirectUrl("상품이 수정되었습니다.", "success"));
}

async function deleteProduct(formData: FormData) {
  "use server";

  const id = String(formData.get("id") ?? "").trim();

  if (!id) {
    redirect(getRedirectUrl("상품 ID가 없습니다.", "error"));
  }

  const { data } = await supabase
    .from("products")
    .select("attachment_storage_path")
    .eq("id", id)
    .maybeSingle();

  const attachmentStoragePath = String(
    data?.attachment_storage_path ?? "",
  ).trim();

  if (attachmentStoragePath) {
    await supabase.storage
      .from(PRODUCT_ATTACHMENT_BUCKET)
      .remove([attachmentStoragePath]);
  }

  const { error } = await supabase.from("products").delete().eq("id", id);

  if (error) {
    redirect(getRedirectUrl(error.message, "error"));
  }

  revalidatePath("/products");
  revalidatePath("/products/manage");
  redirect(getRedirectUrl("상품이 삭제되었습니다.", "success"));
}

async function bulkUpdateStatus(formData: FormData) {
  "use server";

  const ids = getIds(formData);
  const uploadStatus = String(formData.get("upload_status") ?? "").trim();

  if (ids.length === 0) {
    redirect(getRedirectUrl("선택된 상품이 없습니다.", "error"));
  }

  if (!uploadStatus) {
    redirect(getRedirectUrl("변경할 상태를 선택해 주세요.", "error"));
  }

  const { error } = await supabase
    .from("products")
    .update({
      upload_status: uploadStatus,
      uploaded_at:
        uploadStatus === "uploaded" ? new Date().toISOString() : null,
    })
    .in("id", ids);

  if (error) {
    redirect(getRedirectUrl(error.message, "error"));
  }

  revalidatePath("/products");
  revalidatePath("/products/manage");
  redirect(getRedirectUrl(`${ids.length}개 상품 상태를 변경했습니다.`, "success"));
}

async function bulkDeleteProducts(formData: FormData) {
  "use server";

  const ids = getIds(formData);

  if (ids.length === 0) {
    redirect(getRedirectUrl("선택된 상품이 없습니다.", "error"));
  }

  const { data: products } = await supabase
    .from("products")
    .select("id, attachment_storage_path")
    .in("id", ids);

  const attachmentStoragePaths = (products ?? [])
    .map((product) => String(product.attachment_storage_path ?? "").trim())
    .filter(Boolean);

  if (attachmentStoragePaths.length > 0) {
    await supabase.storage
      .from(PRODUCT_ATTACHMENT_BUCKET)
      .remove(attachmentStoragePaths);
  }

  const { error } = await supabase.from("products").delete().in("id", ids);

  if (error) {
    redirect(getRedirectUrl(error.message, "error"));
  }

  revalidatePath("/products");
  revalidatePath("/products/manage");
  redirect(getRedirectUrl(`${ids.length}개 상품을 삭제했습니다.`, "success"));
}

export default async function ProductsManagePage({
  searchParams,
}: ProductsManagePageProps) {
  const params = await searchParams;
  const q = normalizeSearchTerm(String(params.q ?? ""));
  const market = String(params.market ?? "").trim();
  const uploadStatus = String(params.uploadStatus ?? "").trim();
  const attachment = String(params.attachment ?? "").trim();
  const group = String(params.group ?? "").trim();
  let query = supabase
    .from("products")
    .select(
      "id, name, origin_price_usd, sale_price_krw, status, memo, brand, category, image_url, group_name, source_market, source_url, attachment_name, attachment_url, attachment_storage_path, upload_status, upload_error",
    )
    .order("created_at", { ascending: false });

  if (q) {
    query = query.or(
      `name.ilike.%${q}%,brand.ilike.%${q}%,category.ilike.%${q}%,source_url.ilike.%${q}%`,
    );
  }

  if (market) {
    query = query.eq("source_market", market);
  }

  if (uploadStatus) {
    query = query.eq("upload_status", uploadStatus);
  }

  if (attachment === "with") {
    query = query.or(
      "attachment_storage_path.not.is.null,attachment_url.not.is.null,attachment_name.not.is.null",
    );
  }

  if (attachment === "without") {
    query = query.or(
      "attachment_storage_path.is.null,attachment_url.is.null,attachment_name.is.null",
    );
  }

  if (group) {
    query = query.eq("group_name", group);
  }

  const { data, error } = await query;
  const products = (data ?? []) as ManagedProduct[];
  const summary = products.reduce(
    (accumulator, product) => {
      const hasAttachment = Boolean(
        product.attachment_storage_path ||
          product.attachment_url ||
          product.attachment_name,
      );

      accumulator.total += 1;
      accumulator.hasAttachment += hasAttachment ? 1 : 0;
      accumulator.missingAttachment += hasAttachment ? 0 : 1;
      accumulator.failedUpload += product.upload_status === "failed" ? 1 : 0;
      accumulator.readyUpload += product.upload_status === "ready" ? 1 : 0;
      accumulator.uploaded += product.upload_status === "uploaded" ? 1 : 0;

      return accumulator;
    },
    {
      failedUpload: 0,
      hasAttachment: 0,
      missingAttachment: 0,
      readyUpload: 0,
      total: 0,
      uploaded: 0,
    },
  );
  const groupOptions = [
    "신상 1차",
    "여름 1차",
    "여성복",
    "도매 소싱",
    "미국소싱",
    ...new Set(
      products.map((product) => String(product.group_name ?? "").trim()).filter(Boolean),
    ),
  ];

  return (
    <main className="px-4 py-6 sm:px-6 sm:py-8">
      <section className="mx-auto flex max-w-6xl flex-col gap-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-medium text-emerald-700">상품 관리</p>
            <h1 className="mt-2 text-3xl font-semibold">등록 상품 관리</h1>
            <p className="mt-2 text-zinc-600">
              수집한 상품을 편집하고 업로드 상태를 관리합니다.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              className="flex h-12 min-h-[48px] items-center rounded-md border border-zinc-300 px-4 font-medium hover:bg-zinc-100"
              href="/products"
            >
              신규상품 등록
            </Link>
            <Link
              className="flex h-12 min-h-[48px] items-center rounded-md border border-zinc-300 px-4 font-medium hover:bg-zinc-100"
              href="/products/groups"
            >
              그룹 관리
            </Link>
            <Link
              className="flex h-12 min-h-[48px] items-center rounded-md bg-zinc-950 px-4 font-medium text-white hover:bg-zinc-800"
              href="/products/sourcing"
            >
              AI 상품 소싱
            </Link>
          </div>
        </div>

        <ProductWorkspaceTabs active="manage" />

        {params.success ? (
          <p className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-700">
            {params.success}
          </p>
        ) : null}

        {params.error || error ? (
          <p className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
            에러: {params.error || error?.message}
          </p>
        ) : null}

        <ProductSummaryCards
          items={[
            {
              label: "현재 목록",
              value: `${summary.total.toLocaleString()}개`,
            },
            {
              label: "첨부파일 있음",
              tone: "blue",
              value: `${summary.hasAttachment.toLocaleString()}개`,
            },
            {
              label: "업로드 대기",
              tone: "amber",
              value: `${summary.readyUpload.toLocaleString()}개`,
            },
            {
              label: "업로드 실패",
              tone: "red",
              value: `${summary.failedUpload.toLocaleString()}개`,
            },
          ]}
        />

        <ProductQueryBar
          fields={[
            {
              defaultValue: q,
              name: "q",
              placeholder: "상품명, 브랜드, 카테고리, URL 검색",
              type: "text",
            },
            {
              defaultValue: market,
              name: "market",
              options: marketOptions,
              type: "select",
            },
            {
              defaultValue: uploadStatus,
              name: "uploadStatus",
              options: uploadStatusOptions,
              type: "select",
            },
          ]}
          gridClassName="md:grid-cols-[1fr_180px_180px_auto]"
          quickGroups={[
            {
              label: "빠른 마켓 필터",
              links: quickMarketOptions.map((option) => ({
                active: market === option.value,
                href: buildFilterHref({
                  attachment,
                  group,
                  market: option.value,
                  q,
                  uploadStatus,
                }),
                label: option.label,
              })),
            },
            {
              label: "첨부파일",
              links: attachmentOptions.map((option) => ({
                active: attachment === option.value,
                href: buildFilterHref({
                  attachment: option.value,
                  group,
                  market,
                  q,
                  uploadStatus,
                }),
                label: option.label,
              })),
            },
            {
              label: "그룹",
              links: [
                {
                  active: !group,
                  href: buildFilterHref({
                    attachment,
                    market,
                    q,
                    uploadStatus,
                  }),
                  label: "그룹 전체",
                },
                ...groupOptions.map((option) => ({
                  active: group === option,
                  href: buildFilterHref({
                    attachment,
                    group: option,
                    market,
                    q,
                    uploadStatus,
                  }),
                  label: option,
                })),
              ],
            },
          ]}
          helpText="상품명, 브랜드, 카테고리, URL을 먼저 찾고, 첨부파일과 그룹은 아래 칩으로 좁힙니다."
          resetHref="/products/manage"
          submitLabel="검색"
        />

        <ProductManageTable
          bulkDeleteAction={bulkDeleteProducts}
          bulkGroupAction={bulkAssignGroup}
          bulkStatusAction={bulkUpdateStatus}
          deleteAction={deleteProduct}
          products={products}
          updateAction={updateProduct}
        />
      </section>
    </main>
  );
}
