import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { randomUUID } from "node:crypto";
import { supabase } from "@/lib/supabaseClient";
import ProductForm from "./ProductForm";
import ProductFilters from "./ProductFilters";
import ProductImportForm from "./ProductImportForm";
import ProductWorkspaceTabs from "./ProductWorkspaceTabs";
import { parseWarningKeywords } from "./warningKeywords";

type Product = {
  id: string;
  attachment_name: string | null;
  attachment_url: string | null;
  attachment_storage_path: string | null;
  group_name: string | null;
  image_url: string | null;
  name: string;
  price: number;
  origin_price_usd: number | null;
  sale_price_krw: number | null;
  status: string;
  memo: string | null;
  brand: string | null;
  category: string | null;
  source_market: string | null;
  source_url: string | null;
  created_at: string;
};

type Settings = {
  exchange_rate: number;
  fee_rate: number;
  ship_domestic: number;
  warning_keywords: string | null;
};

type ProductsPageProps = {
  searchParams: Promise<{
    attachment_name?: string;
    attachment_url?: string;
    brand?: string;
    error?: string;
    category?: string;
    group_name?: string;
    image_url?: string;
    memo?: string;
    name?: string;
    origin_price_usd?: string;
    source_url?: string;
    source_market?: string;
    success?: string;
  }>;
};

const defaultSettings: Settings = {
  exchange_rate: 1350,
  fee_rate: 0.05,
  ship_domestic: 3500,
  warning_keywords: "",
};
const supportedImportMarkets = new Set([
  "taobao",
  "tmall",
  "aliexpress",
  "1688",
  "vvic",
  "taoworld",
  "amazon_us",
]);
const PRODUCT_ATTACHMENT_BUCKET = "product-attachments";

export const dynamic = "force-dynamic";

function calculateSalePrice(originPriceUsd: number, settings: Settings) {
  const basePriceKrw = originPriceUsd * settings.exchange_rate;

  return Math.round(
    basePriceKrw * 1.1 +
      settings.ship_domestic +
      basePriceKrw * settings.fee_rate,
  );
}

function splitDelimitedLine(line: string, delimiter: string) {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    const nextChar = line[index + 1];

    if (char === "\"" && nextChar === "\"") {
      current += "\"";
      index += 1;
      continue;
    }

    if (char === "\"") {
      inQuotes = !inQuotes;
      continue;
    }

    if (char === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = "";
      continue;
    }

    current += char;
  }

  cells.push(current.trim());
  return cells;
}

function getDelimiter(text: string) {
  const firstLine = text.split(/\r?\n/).find((line) => line.trim()) ?? "";

  return firstLine.includes("\t") ? "\t" : ",";
}

function normalizeHeader(value: string) {
  return value.trim().toLowerCase().replaceAll(" ", "_");
}

function inferMarketFromUrl(url: string) {
  const lowerUrl = url.toLowerCase();

  if (lowerUrl.includes("taobao.com")) return "taobao";
  if (lowerUrl.includes("tmall.com")) return "tmall";
  if (lowerUrl.includes("aliexpress.com")) return "aliexpress";
  if (lowerUrl.includes("1688.com")) return "1688";
  if (lowerUrl.includes("vvic.com")) return "vvic";
  if (lowerUrl.includes("taoworld.com")) return "taoworld";
  if (lowerUrl.includes("amazon.com")) return "amazon_us";

  return "";
}

function getCell(row: Record<string, string>, names: string[]) {
  for (const name of names) {
    const value = row[name];

    if (value) {
      return value.trim();
    }
  }

  return "";
}

function buildMemo(row: Record<string, string>, baseMemo: string) {
  const memoParts = [baseMemo];
  const optionName = getCell(row, ["option_name", "옵션명", "sku_name"]);
  const productCode = getCell(row, ["product_code", "상품코드", "goods_no", "item_code"]);
  const sellerCode = getCell(row, ["seller_code", "seller_sku", "판매자코드"]);
  const attachmentName = getCell(row, ["attachment_name", "첨부파일명", "file_name"]);

  if (optionName) memoParts.push(`옵션: ${optionName}`);
  if (productCode) memoParts.push(`상품코드: ${productCode}`);
  if (sellerCode) memoParts.push(`판매자코드: ${sellerCode}`);
  if (attachmentName) memoParts.push(`첨부파일: ${attachmentName}`);

  return memoParts.filter(Boolean).join(" / ");
}

function getExternalId(row: Record<string, string>, sourceUrl: string, name: string) {
  return (
    getCell(row, [
      "product_code",
      "상품코드",
      "goods_no",
      "goodsno",
      "item_code",
      "seller_code",
      "seller_sku",
    ]) ||
    sourceUrl ||
    name
  );
}

function parseProductRows(text: string, defaultMarket: string, settings: Settings) {
  const delimiter = getDelimiter(text);
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return [];
  }

  const rawHeaders = splitDelimitedLine(lines[0], delimiter).map(normalizeHeader);
  const hasHeader = rawHeaders.some((header) =>
    ["url", "name", "market", "origin_price_usd"].includes(header),
  );
  const headers = hasHeader
    ? rawHeaders
    : [
        "url",
        "name",
        "origin_price_usd",
        "brand",
        "category",
        "group_name",
        "image_url",
        "attachment_name",
        "attachment_url",
        "memo",
      ];
  const dataLines = hasHeader ? lines.slice(1) : lines;

  return dataLines
    .map((line) => {
      const cells = splitDelimitedLine(line, delimiter);
      const row = Object.fromEntries(
        headers.map((header, index) => [header, cells[index] ?? ""]),
      );
      const sourceUrl = getCell(row, ["url", "source_url", "link", "상품url"]);
      const name =
        getCell(row, ["name", "product_name", "상품명", "title"]) ||
        sourceUrl ||
        "수집 상품";
      const optionName = getCell(row, ["option_name", "옵션명", "sku_name"]);
      const market =
        defaultMarket ||
        getCell(row, ["market", "platform", "source_market", "수집처"]) ||
        inferMarketFromUrl(sourceUrl);
      const normalizedMarket = market.toLowerCase();
      const originPriceUsd = Number(
        getCell(row, ["origin_price_usd", "cost_usd", "원가usd", "usd"]),
      );
      const safeOriginPriceUsd =
        Number.isFinite(originPriceUsd) && originPriceUsd > 0 ? originPriceUsd : 0;
      const salePriceKrw =
        safeOriginPriceUsd > 0 ? calculateSalePrice(safeOriginPriceUsd, settings) : 0;

      return {
        brand: getCell(row, ["brand", "브랜드"]) || null,
        attachment_name:
          getCell(row, ["attachment_name", "첨부파일명", "file_name"]) || null,
        attachment_url:
          getCell(row, ["attachment_url", "첨부파일url", "file_url"]) || null,
        category: getCell(row, ["category", "카테고리"]) || null,
        group_name: getCell(row, ["group_name", "그룹명", "collection_name"]) || null,
        external_id: getExternalId(row, sourceUrl, name),
        image_url: getCell(row, ["image_url", "image", "이미지", "이미지url"]) || null,
        memo: buildMemo(
          row,
          [getCell(row, ["memo", "메모"]) || "엑셀 URL 수집 등록", optionName]
            .filter(Boolean)
            .join(" / "),
        ),
        name: optionName ? `${name} / ${optionName}` : name,
        origin_price_usd: safeOriginPriceUsd || null,
        price: salePriceKrw,
        sale_price_krw: salePriceKrw,
        source_market: supportedImportMarkets.has(normalizedMarket)
          ? normalizedMarket
          : null,
        source_url: sourceUrl || null,
        status: "active",
        upload_status: "collected",
      };
    })
    .filter((product) => product.source_market && product.external_id);
}

async function getSettings() {
  const { data } = await supabase
    .from("settings")
    .select("exchange_rate, fee_rate, ship_domestic, warning_keywords")
    .limit(1)
    .maybeSingle();

  return (data as Settings | null) ?? defaultSettings;
}

async function createProduct(formData: FormData) {
  "use server";

  const id = randomUUID();
  const name = String(formData.get("name") ?? "").trim();
  const originPriceUsdText = String(
    formData.get("origin_price_usd") ?? "",
  ).trim();
  const manualAttachmentName = String(
    formData.get("attachment_name") ?? "",
  ).trim();
  const manualAttachmentUrl = String(
    formData.get("attachment_url") ?? "",
  ).trim();
  const status = String(formData.get("status") ?? "active").trim();
  const memo = String(formData.get("memo") ?? "").trim();
  const groupName = String(formData.get("group_name") ?? "").trim();
  const sourceMarket = String(formData.get("source_market") ?? "").trim();
  const attachmentFile = formData.get("attachment_file");

  if (!name) {
    redirect("/products?error=상품명을 입력해 주세요.");
  }

  const originPriceUsd = Number(originPriceUsdText);

  if (!Number.isFinite(originPriceUsd) || originPriceUsd < 0) {
    redirect("/products?error=원가 USD는 0 이상의 숫자로 입력해 주세요.");
  }

  const settings = await getSettings();
  const salePriceKrw = calculateSalePrice(originPriceUsd, settings);
  let uploadedAttachmentName: string | null = null;
  let uploadedAttachmentUrl: string | null = null;
  let uploadedAttachmentStoragePath: string | null = null;
  let attachmentWarning = "";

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
      attachmentWarning = uploadError.message;
    } else {
      uploadedAttachmentName = attachmentFile.name;
      uploadedAttachmentStoragePath = attachmentPath;
      uploadedAttachmentUrl = supabase.storage
        .from(PRODUCT_ATTACHMENT_BUCKET)
        .getPublicUrl(attachmentPath).data.publicUrl;
    }
  }

  const { error } = await supabase.from("products").insert({
    attachment_name: uploadedAttachmentName || manualAttachmentName || null,
    attachment_url: uploadedAttachmentUrl || manualAttachmentUrl || null,
    attachment_storage_path: uploadedAttachmentStoragePath,
    id,
    brand: String(formData.get("brand") ?? "").trim() || null,
    category: String(formData.get("category") ?? "").trim() || null,
    image_url: String(formData.get("image_url") ?? "").trim() || null,
    name,
    price: salePriceKrw,
    origin_price_usd: originPriceUsd,
    sale_price_krw: salePriceKrw,
    status,
    memo: memo || null,
    group_name: groupName || null,
    source_market: sourceMarket || null,
    source_url: String(formData.get("source_url") ?? "").trim() || null,
  });

  if (error) {
    redirect(`/products?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath("/products");
  redirect(
    `/products?success=${encodeURIComponent(
      attachmentWarning
        ? `상품이 등록되었습니다. 첨부파일 업로드는 건너뜀: ${attachmentWarning}`
        : "상품이 등록되었습니다.",
    )}`,
  );
}

async function importProducts(formData: FormData) {
  "use server";

  const defaultMarket = String(formData.get("default_market") ?? "")
    .trim()
    .toLowerCase();
  const rowsText = String(formData.get("product_rows") ?? "").trim();
  const file = formData.get("product_file");
  let fileText = "";

  if (file instanceof File && file.size > 0) {
    fileText = await file.text();
  }

  const importText = [rowsText, fileText].filter(Boolean).join("\n");

  if (!importText.trim()) {
    redirect("/products?error=엑셀 붙여넣기 또는 CSV 파일을 입력해 주세요.");
  }

  if (defaultMarket && !supportedImportMarkets.has(defaultMarket)) {
    redirect("/products?error=지원하지 않는 기본 수집처입니다.");
  }

  const settings = await getSettings();
  const products = parseProductRows(importText, defaultMarket, settings);

  if (products.length === 0) {
    redirect(
      "/products?error=등록 가능한 상품이 없습니다. market 또는 URL 형식을 확인해 주세요.",
    );
  }

  const { error } = await supabase
    .from("products")
    .upsert(products, { onConflict: "source_market,external_id" });

  if (error) {
    redirect(`/products?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath("/products");
  redirect(`/products?success=엑셀 상품 ${products.length}개가 등록되었습니다.`);
}

export default async function ProductsPage({
  searchParams,
}: ProductsPageProps) {
  const params = await searchParams;
  const settings = await getSettings();
  const warningKeywords = parseWarningKeywords(settings.warning_keywords);
  const initialValues = {
    attachment_name: String(params.attachment_name ?? "").trim() || undefined,
    attachment_url: String(params.attachment_url ?? "").trim() || undefined,
    brand: String(params.brand ?? "").trim() || undefined,
    category: String(params.category ?? "").trim() || undefined,
    group_name: String(params.group_name ?? "").trim() || undefined,
    image_url: String(params.image_url ?? "").trim() || undefined,
    memo: String(params.memo ?? "").trim() || undefined,
    name: String(params.name ?? "").trim() || undefined,
    origin_price_usd: String(params.origin_price_usd ?? "").trim() || undefined,
    source_url: String(params.source_url ?? "").trim() || undefined,
    source_market: String(params.source_market ?? "").trim() || undefined,
  };
  const hasPrefill = Object.values(initialValues).some(Boolean);
  const { data, error } = await supabase
    .from("products")
    .select(
      "id, name, price, origin_price_usd, sale_price_krw, status, memo, brand, category, group_name, source_market, source_url, image_url, attachment_name, attachment_url, created_at",
    )
    .order("created_at", { ascending: false });

  const products = (data ?? []) as Product[];

  return (
    <main className="px-4 py-6 sm:px-6 sm:py-8">
      <section className="mx-auto flex max-w-5xl flex-col gap-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
          <p className="text-sm font-medium text-emerald-700">상품 관리</p>
          <h1 className="mt-2 text-3xl font-semibold">상품 관리</h1>
          <p className="mt-2 text-zinc-600">
            원가를 입력하면 설정값으로 판매가를 자동 계산합니다.
          </p>
          </div>
          <div className="flex flex-wrap gap-3">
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

        <ProductWorkspaceTabs active="register" />

        <ProductForm
          action={createProduct}
          exchangeRate={settings.exchange_rate}
          feeRate={settings.fee_rate}
          shipDomestic={settings.ship_domestic}
          warningKeywords={warningKeywords}
          initialValues={initialValues}
        />

        {hasPrefill ? (
          <p className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-700">
            소싱 후보 값이 등록 폼에 미리 채워져 있습니다. 필요하면 수정 후 바로 등록할 수 있습니다.
          </p>
        ) : null}

        <ProductImportForm action={importProducts} warningKeywords={warningKeywords} />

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

        <ProductFilters
          initialError={error?.message}
          initialProducts={products}
        />
      </section>
    </main>
  );
}
