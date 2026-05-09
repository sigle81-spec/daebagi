import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createHmac } from "node:crypto";
import { supabase } from "@/lib/supabaseClient";
import MarketPageFrame from "../MarketPageFrame";
import MarketIntegrationStatus from "../MarketIntegrationStatus";
import {
  getConfiguredFieldCount,
  getMissingFieldLabels,
  marketIntegrationSpecs,
} from "../marketIntegrationSpec";

const SETTINGS_ID = "00000000-0000-0000-0000-000000000001";
const COUPANG_ENDPOINT =
  "https://api-gateway.coupang.com/v2/providers/seller_api/apis/api/v1/orders/new";
const COUPANG_PRODUCTS_ENDPOINT =
  "https://api-gateway.coupang.com/v2/providers/seller_api/apis/api/v1/marketplace/seller-products";

type CoupangPageProps = {
  searchParams: Promise<{
    error?: string;
    logs?: string;
    success?: string;
  }>;
};

type Settings = {
  coupang_access_key: string | null;
  coupang_company_contact_number: string | null;
  coupang_delivery_company_code: string | null;
  coupang_display_category_code: number | null;
  coupang_extra_payload_json: string | null;
  coupang_outbound_shipping_time_day: number | null;
  coupang_return_address: string | null;
  coupang_return_address_detail: string | null;
  coupang_return_center_code: string | null;
  coupang_return_charge: number | null;
  coupang_return_charge_name: string | null;
  coupang_return_zip_code: string | null;
  coupang_secret_key: string | null;
  coupang_vendor_id: string | null;
};

export const dynamic = "force-dynamic";

function redirectWithResult(params: {
  error?: string;
  logs: string[];
  success?: string;
}): never {
  const searchParams = new URLSearchParams();

  if (params.success) {
    searchParams.set("success", params.success);
  }

  if (params.error) {
    searchParams.set("error", params.error);
  }

  searchParams.set("logs", params.logs.join("\n"));
  redirect(`/market/coupang?${searchParams.toString()}`);
}

function createSignedDate() {
  const now = new Date();
  const year = String(now.getUTCFullYear()).slice(2);
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const date = String(now.getUTCDate()).padStart(2, "0");
  const hour = String(now.getUTCHours()).padStart(2, "0");
  const minute = String(now.getUTCMinutes()).padStart(2, "0");
  const second = String(now.getUTCSeconds()).padStart(2, "0");

  return `${year}${month}${date}T${hour}${minute}${second}Z`;
}

function createCoupangAuthorization({
  accessKey,
  method,
  pathWithQuery,
  secretKey,
  signedDate,
}: {
  accessKey: string;
  method: string;
  pathWithQuery: string;
  secretKey: string;
  signedDate: string;
}) {
  const message = `${signedDate}${method}${pathWithQuery}`;
  const signature = createHmac("sha256", secretKey)
    .update(message)
    .digest("hex");

  return `CEA algorithm=HmacSHA256, access-key=${accessKey}, signed-date=${signedDate}, signature=${signature}`;
}

function getPathWithQuery(endpoint: string) {
  const url = new URL(endpoint);

  return `${url.pathname}${url.search}`;
}

function asRecord(value: unknown) {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function toText(value: unknown, fallback = "") {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function toNumber(value: unknown, fallback = 0) {
  const number = Number(value);

  return Number.isFinite(number) ? number : fallback;
}

function extractCoupangItems(payload: unknown) {
  const root = asRecord(payload);
  const data = root.data;

  if (Array.isArray(data)) {
    return data;
  }

  const dataRecord = asRecord(data);

  for (const key of ["orders", "content", "items", "data"]) {
    const candidate = dataRecord[key];

    if (Array.isArray(candidate)) {
      return candidate;
    }
  }

  for (const key of ["orders", "content", "items"]) {
    const candidate = root[key];

    if (Array.isArray(candidate)) {
      return candidate;
    }
  }

  return [];
}

function getNextToken(payload: unknown) {
  const root = asRecord(payload);
  const data = asRecord(root.data);

  for (const source of [data, root]) {
    for (const key of ["nextToken", "nextPageToken", "token"]) {
      const value = source[key];

      if (typeof value === "string" && value.trim()) {
        return value.trim();
      }
    }
  }

  return "";
}

function getOrderLines(order: Record<string, unknown>) {
  const lines = order.orderItems ?? order.items ?? order.orderItemList;

  return Array.isArray(lines) ? lines.map(asRecord) : [];
}

function mapCoupangOrder(rawOrder: unknown, index: number) {
  const order = asRecord(rawOrder);
  const lines = getOrderLines(order);
  const firstLine = lines[0] ?? {};
  const orderId =
    order.orderId ??
    order.order_id ??
    order.orderNo ??
    order.orderNumber ??
    `coupang-order-${index + 1}`;
  const customerName =
    order.ordererName ??
    order.receiverName ??
    order.buyerName ??
    order.customerName ??
    "쿠팡 고객";
  const productName =
    firstLine.sellerProductName ??
    firstLine.vendorItemName ??
    firstLine.productName ??
    order.productName ??
    "쿠팡 주문 상품";
  const salePrice =
    firstLine.orderPrice ??
    firstLine.salesPrice ??
    firstLine.price ??
    order.orderPrice ??
    order.paidAmount ??
    order.salePrice;
  const trackingNumber =
    order.trackingNumber ?? order.invoiceNumber ?? firstLine.trackingNumber;

  return {
    customer_name: toText(customerName, "쿠팡 고객"),
    external_id: String(orderId),
    memo: "쿠팡 API 주문 동기화",
    origin_price_usd: null,
    product_name: toText(productName, "쿠팡 주문 상품"),
    sale_price_krw: toNumber(salePrice, 0),
    source_market: "coupang",
    status: "pending",
    tracking_number: toText(trackingNumber, "") || null,
  };
}

function mapCoupangProduct(rawProduct: unknown, index: number) {
  const product = asRecord(rawProduct);
  const sellerProductId =
    product.sellerProductId ??
    product.sellerProductID ??
    product.productId ??
    product.id ??
    `coupang-product-${index + 1}`;
  const name =
    product.name ??
    product.sellerProductName ??
    product.displayProductName ??
    product.productName;
  const brand = product.brand ?? product.brandName;
  const rawStatus = toText(product.status ?? product.saleStatus, "active");
  const status = mapProductStatus(rawStatus);

  return {
    brand: toText(brand, "") || null,
    external_id: String(sellerProductId),
    memo: `쿠팡 API 상품 동기화: ${rawStatus}`,
    name: toText(name, "쿠팡 상품"),
    price: 0,
    sale_price_krw: 0,
    source_market: "coupang",
    status,
  };
}

function mapProductStatus(status: string) {
  const normalized = status.toLowerCase();

  if (
    normalized.includes("sold") ||
    normalized.includes("out") ||
    normalized.includes("품절")
  ) {
    return "soldout";
  }

  if (
    normalized.includes("stop") ||
    normalized.includes("suspend") ||
    normalized.includes("reject") ||
    normalized.includes("hidden") ||
    normalized.includes("중지") ||
    normalized.includes("반려")
  ) {
    return "hidden";
  }

  return "active";
}

async function getCoupangKeys(): Promise<{
  accessKey: string;
  settings: Settings | null;
  error: string;
  secretKey: string;
  vendorId: string;
}> {
  const { data, error } = await supabase
    .from("settings")
    .select(
      [
        "coupang_access_key",
        "coupang_secret_key",
        "coupang_vendor_id",
        "coupang_display_category_code",
        "coupang_delivery_company_code",
        "coupang_return_center_code",
        "coupang_return_charge_name",
        "coupang_company_contact_number",
        "coupang_return_zip_code",
        "coupang_return_address",
        "coupang_return_address_detail",
        "coupang_return_charge",
        "coupang_outbound_shipping_time_day",
        "coupang_extra_payload_json",
      ].join(", "),
    )
    .eq("id", SETTINGS_ID)
    .maybeSingle();

  if (error) {
    return {
      accessKey: "",
      error: error.message,
      secretKey: "",
      settings: null,
      vendorId: "",
    };
  }

  const settings = data as Settings | null;

  return {
    accessKey: String(settings?.coupang_access_key ?? ""),
    error: "",
    secretKey: String(settings?.coupang_secret_key ?? ""),
    settings,
    vendorId: String(settings?.coupang_vendor_id ?? ""),
  };
}

async function saveCoupangKeys(formData: FormData) {
  "use server";

  const { settings: current } = await getCoupangKeys();
  const accessKeyInput = String(formData.get("coupang_access_key") ?? "").trim();
  const secretKeyInput = String(formData.get("coupang_secret_key") ?? "").trim();
  const vendorIdInput = String(formData.get("coupang_vendor_id") ?? "").trim();
  const accessKey = accessKeyInput || String(current?.coupang_access_key ?? "");
  const secretKey = secretKeyInput || String(current?.coupang_secret_key ?? "");
  const vendorId = vendorIdInput || String(current?.coupang_vendor_id ?? "");

  const { error } = await supabase.from("settings").upsert({
    coupang_access_key: accessKey,
    coupang_secret_key: secretKey,
    coupang_vendor_id: vendorId,
    id: SETTINGS_ID,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    redirectWithResult({
      error: error.message,
      logs: ["쿠팡 키 저장 실패", error.message],
    });
  }

  revalidatePath("/market/coupang");
  redirectWithResult({
    logs: [
      "쿠팡 access key / secret key / vendorId 저장 완료",
      "보안을 위해 저장된 키 값은 화면에 표시하지 않음",
    ],
    success: "쿠팡 API 키가 저장되었습니다.",
  });
}

async function saveCoupangUploadSettings(formData: FormData) {
  "use server";

  const { settings: current } = await getCoupangKeys();
  const displayCategoryRaw = String(
    formData.get("coupang_display_category_code") ?? "",
  ).trim();
  const returnChargeRaw = String(formData.get("coupang_return_charge") ?? "").trim();
  const outboundShippingTimeRaw = String(
    formData.get("coupang_outbound_shipping_time_day") ?? "",
  ).trim();
  const displayCategoryCode = displayCategoryRaw
    ? Number(displayCategoryRaw)
    : Number(current?.coupang_display_category_code ?? 0);
  const returnCharge = returnChargeRaw
    ? Number(returnChargeRaw)
    : Number(current?.coupang_return_charge ?? 3000);
  const outboundShippingTimeDay = outboundShippingTimeRaw
    ? Number(outboundShippingTimeRaw)
    : Number(current?.coupang_outbound_shipping_time_day ?? 2);

  if (
    displayCategoryRaw &&
    (!Number.isFinite(displayCategoryCode) || displayCategoryCode <= 0)
  ) {
    redirectWithResult({
      error: "쿠팡 노출 카테고리 코드를 숫자로 입력해 주세요.",
      logs: ["쿠팡 업로드 설정 저장 실패: 카테고리 코드 오류"],
    });
  }

  if (returnChargeRaw && (!Number.isFinite(returnCharge) || returnCharge < 0)) {
    redirectWithResult({
      error: "반품 배송비를 숫자로 입력해 주세요.",
      logs: ["쿠팡 업로드 설정 저장 실패: 반품 배송비 오류"],
    });
  }

  if (
    outboundShippingTimeRaw &&
    (!Number.isFinite(outboundShippingTimeDay) ||
      outboundShippingTimeDay < 1)
  ) {
    redirectWithResult({
      error: "출고 소요일은 1일 이상 숫자로 입력해 주세요.",
      logs: ["쿠팡 업로드 설정 저장 실패: 출고 소요일 오류"],
    });
  }

  const { error } = await supabase.from("settings").upsert({
    coupang_company_contact_number:
      String(formData.get("coupang_company_contact_number") ?? "").trim() ||
      current?.coupang_company_contact_number ||
      null,
    coupang_delivery_company_code:
      String(formData.get("coupang_delivery_company_code") ?? "").trim() ||
      current?.coupang_delivery_company_code ||
      "KGB",
    coupang_display_category_code: Math.round(displayCategoryCode),
    coupang_outbound_shipping_time_day: Math.round(outboundShippingTimeDay),
    coupang_return_address:
      String(formData.get("coupang_return_address") ?? "").trim() ||
      current?.coupang_return_address ||
      null,
    coupang_return_address_detail:
      String(formData.get("coupang_return_address_detail") ?? "").trim() ||
      current?.coupang_return_address_detail ||
      null,
    coupang_return_center_code:
      String(formData.get("coupang_return_center_code") ?? "").trim() ||
      current?.coupang_return_center_code ||
      null,
    coupang_return_charge: Math.round(returnCharge),
    coupang_return_charge_name:
      String(formData.get("coupang_return_charge_name") ?? "").trim() ||
      current?.coupang_return_charge_name ||
      null,
    coupang_extra_payload_json:
      String(formData.get("coupang_extra_payload_json") ?? "").trim() ||
      current?.coupang_extra_payload_json ||
      null,
    coupang_return_zip_code:
      String(formData.get("coupang_return_zip_code") ?? "").trim() ||
      current?.coupang_return_zip_code ||
      null,
    id: SETTINGS_ID,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    redirectWithResult({
      error: error.message,
      logs: ["쿠팡 업로드 설정 저장 실패", error.message],
    });
  }

  revalidatePath("/market/coupang");
  revalidatePath("/products/upload");
  redirectWithResult({
    logs: ["쿠팡 업로드 기본값 저장 완료"],
    success: "쿠팡 업로드 설정이 저장되었습니다.",
  });
}

async function syncCoupangOrders() {
  "use server";

  const { accessKey, error: keyError, secretKey } = await getCoupangKeys();
  const method = "GET";
  const pathWithQuery = getPathWithQuery(COUPANG_ENDPOINT);
  const signedDate = createSignedDate();
  const logs = [`주문조회 endpoint: ${COUPANG_ENDPOINT}`];

  if (keyError) {
    redirectWithResult({
      error: keyError,
      logs: [...logs, "설정 조회 실패"],
    });
  }

  if (!accessKey || !secretKey) {
    redirectWithResult({
      error: "쿠팡 access key와 secret key를 먼저 저장해 주세요.",
      logs: [...logs, "동기화 중단: 쿠팡 키 없음"],
    });
  }

  const authorization = createCoupangAuthorization({
    accessKey,
    method,
    pathWithQuery,
    secretKey,
    signedDate,
  });

  logs.push(`signed-date 생성: ${signedDate}`);
  logs.push("Authorization 생성 완료: CEA algorithm=HmacSHA256, access-key=***");

  let response: Response;

  try {
    response = await fetch(COUPANG_ENDPOINT, {
      cache: "no-store",
      headers: {
        Authorization: authorization,
        "Content-Type": "application/json",
      },
      method,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "알 수 없는 호출 오류";

    redirectWithResult({
      error: message,
      logs: [...logs, "쿠팡 주문조회 API 호출 실패", message],
    });
  }

  const responseText = await response.text();
  let payload: unknown = {};

  try {
    payload = responseText ? JSON.parse(responseText) : {};
  } catch {
    payload = {};
  }

  logs.push(`쿠팡 응답 상태: ${response.status} ${response.statusText}`);

  if (!response.ok) {
    redirectWithResult({
      error: `쿠팡 주문조회 실패: ${response.status} ${response.statusText}`,
      logs: [
        ...logs,
        `응답 본문: ${responseText.slice(0, 500) || "본문 없음"}`,
      ],
    });
  }

  const orders = extractCoupangItems(payload).map(mapCoupangOrder);

  if (orders.length === 0) {
    redirectWithResult({
      logs: [...logs, "신규 주문 0건: upsert 생략"],
      success: "신규 쿠팡 주문이 없습니다.",
    });
  }

  const { error } = await supabase
    .from("orders")
    .upsert(orders, { onConflict: "source_market,external_id" });

  if (error) {
    redirectWithResult({
      error: error.message,
      logs: [...logs, "orders upsert 실패", error.message],
    });
  }

  revalidatePath("/");
  revalidatePath("/orders");
  revalidatePath("/market/coupang");
  redirectWithResult({
    logs: [...logs, `orders upsert 완료: ${orders.length}건`],
    success: `쿠팡 주문 ${orders.length}건을 동기화했습니다.`,
  });
}

async function authenticateCoupang() {
  "use server";

  const { accessKey, error: keyError, secretKey } = await getCoupangKeys();
  const method = "GET";
  const pathWithQuery = getPathWithQuery(COUPANG_ENDPOINT);
  const signedDate = createSignedDate();
  const logs = [
    "쿠팡 인증 확인 시작",
    `확인 endpoint: ${COUPANG_ENDPOINT}`,
  ];

  if (keyError) {
    redirectWithResult({
      error: keyError,
      logs: [...logs, "설정 조회 실패"],
    });
  }

  if (!accessKey || !secretKey) {
    redirectWithResult({
      error: "쿠팡 access key와 secret key를 먼저 저장해 주세요.",
      logs: [...logs, "인증 확인 중단: 쿠팡 키 없음"],
    });
  }

  const authorization = createCoupangAuthorization({
    accessKey,
    method,
    pathWithQuery,
    secretKey,
    signedDate,
  });

  logs.push(`signed-date 생성: ${signedDate}`);
  logs.push("Authorization 생성 완료: access-key=***");

  let response: Response;

  try {
    response = await fetch(COUPANG_ENDPOINT, {
      cache: "no-store",
      headers: {
        Authorization: authorization,
        "Content-Type": "application/json",
      },
      method,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "알 수 없는 인증 확인 오류";

    redirectWithResult({
      error: message,
      logs: [...logs, "쿠팡 인증 확인 요청 실패", message],
    });
  }

  const responseText = await response.text();

  logs.push(`쿠팡 응답 상태: ${response.status} ${response.statusText}`);

  if (!response.ok) {
    redirectWithResult({
      error: `쿠팡 인증 확인 실패: ${response.status} ${response.statusText}`,
      logs: [
        ...logs,
        `응답 본문: ${responseText.slice(0, 500) || "본문 없음"}`,
      ],
    });
  }

  redirectWithResult({
    logs: [
      ...logs,
      "쿠팡 인증 확인 성공",
      "인증 확인은 DB upsert 없이 API 응답 상태만 확인함",
    ],
    success: "쿠팡 인증 확인이 완료되었습니다.",
  });
}

async function syncCoupangProducts() {
  "use server";

  const { accessKey, error: keyError, secretKey, vendorId } =
    await getCoupangKeys();
  const method = "GET";
  const logs = [`상품목록 endpoint: ${COUPANG_PRODUCTS_ENDPOINT}`];

  if (keyError) {
    redirectWithResult({
      error: keyError,
      logs: [...logs, "설정 조회 실패"],
    });
  }

  if (!accessKey || !secretKey || !vendorId) {
    redirectWithResult({
      error: "쿠팡 access key, secret key, vendorId를 먼저 저장해 주세요.",
      logs: [...logs, "동기화 중단: 쿠팡 키 또는 vendorId 없음"],
    });
  }

  let nextToken = "";
  let page = 1;
  const allProducts: ReturnType<typeof mapCoupangProduct>[] = [];

  while (page <= 20) {
    const url = new URL(COUPANG_PRODUCTS_ENDPOINT);

    url.searchParams.set("vendorId", vendorId);
    url.searchParams.set("maxPerPage", "50");

    if (nextToken) {
      url.searchParams.set("nextToken", nextToken);
    }

    const signedDate = createSignedDate();
    const authorization = createCoupangAuthorization({
      accessKey,
      method,
      pathWithQuery: getPathWithQuery(url.toString()),
      secretKey,
      signedDate,
    });

    logs.push(`상품 ${page}페이지 호출: signed-date ${signedDate}`);
    logs.push("Authorization 생성 완료: access-key=***");

    let response: Response;

    try {
      response = await fetch(url.toString(), {
        cache: "no-store",
        headers: {
          Authorization: authorization,
          "Content-Type": "application/json",
        },
        method,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "알 수 없는 호출 오류";

      redirectWithResult({
        error: message,
        logs: [...logs, "쿠팡 상품목록 API 호출 실패", message],
      });
    }

    const responseText = await response.text();
    let payload: unknown = {};

    try {
      payload = responseText ? JSON.parse(responseText) : {};
    } catch {
      payload = {};
    }

    logs.push(`상품 ${page}페이지 응답: ${response.status} ${response.statusText}`);

    if (!response.ok) {
      redirectWithResult({
        error: `쿠팡 상품목록 실패: ${response.status} ${response.statusText}`,
        logs: [
          ...logs,
          `응답 본문: ${responseText.slice(0, 500) || "본문 없음"}`,
        ],
      });
    }

    const pageProducts = extractCoupangItems(payload).map((item, index) =>
      mapCoupangProduct(item, allProducts.length + index),
    );

    logs.push(`상품 ${page}페이지 매핑 완료: ${pageProducts.length}건`);
    allProducts.push(...pageProducts);

    nextToken = getNextToken(payload);

    if (!nextToken || pageProducts.length === 0) {
      break;
    }

    page += 1;
  }

  if (allProducts.length === 0) {
    redirectWithResult({
      logs: [...logs, "동기화할 쿠팡 상품 0건: upsert 생략"],
      success: "동기화할 쿠팡 상품이 없습니다.",
    });
  }

  const { error } = await supabase
    .from("products")
    .upsert(allProducts, { onConflict: "source_market,external_id" });

  if (error) {
    redirectWithResult({
      error: error.message,
      logs: [...logs, "products upsert 실패", error.message],
    });
  }

  revalidatePath("/products");
  revalidatePath("/market/coupang");
  redirectWithResult({
    logs: [...logs, `products upsert 완료: ${allProducts.length}건`],
    success: `쿠팡 상품 ${allProducts.length}건을 동기화했습니다.`,
  });
}

function formatLogs(logs?: string) {
  return logs ? logs.split("\n").filter(Boolean) : ["아직 동기화 로그가 없습니다."];
}

export default async function CoupangMarketPage({
  searchParams,
}: CoupangPageProps) {
  const params = await searchParams;
  const { accessKey, error: keyError, secretKey, settings, vendorId } =
    await getCoupangKeys();
  const logs = formatLogs(params.logs);
  const integrationSpec = marketIntegrationSpecs.coupang;
  const configuredCount = getConfiguredFieldCount(
    settings,
    integrationSpec.requiredFields,
  );
  const missingFields = getMissingFieldLabels(settings, integrationSpec);

  return (
    <MarketPageFrame
      description="실제 API 연동 전, 더미 데이터로 주문과 상품 동기화 흐름을 확인합니다."
      errorMessage={params.error || keyError}
      eyebrow="마켓 연동"
      helperText="필수 키와 업로드 기본값을 먼저 저장한 뒤 동기화를 실행하세요. 설정이 비어 있으면 API 호출 전에 막습니다."
      logs={logs}
      successMessage={params.success}
      title="쿠팡 연동"
    >
      <MarketIntegrationStatus
        authType={integrationSpec.authType}
        configuredCount={configuredCount}
        executionMode={integrationSpec.executionMode}
        missingFields={missingFields}
        keySteps={integrationSpec.keySteps}
        notes={integrationSpec.notes}
        requiredCount={integrationSpec.requiredFields.length}
        title={integrationSpec.title}
      />

        <section className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-5">
            <h2 className="text-xl font-semibold">쿠팡 API 설정</h2>
            <p className="mt-1 text-sm text-zinc-500">
              저장 상태: {accessKey && secretKey ? "저장됨" : "미저장"}
              {vendorId ? " / vendorId 저장됨" : " / vendorId 미저장"}
            </p>
          </div>

          <form action={saveCoupangKeys} className="grid gap-3" noValidate>
            <label className="grid gap-2">
              <span className="text-sm font-medium">쿠팡 access key</span>
              <input
                className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                defaultValue={accessKey}
                name="coupang_access_key"
                placeholder="쿠팡 access key"
                type="password"
              />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium">쿠팡 secret key</span>
              <input
                className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                defaultValue={secretKey}
                name="coupang_secret_key"
                placeholder="쿠팡 secret key"
                type="password"
              />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium">쿠팡 vendorId</span>
              <input
                className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                defaultValue={vendorId}
                name="coupang_vendor_id"
                placeholder="예: A00012345"
              />
            </label>
            <button
              className="h-12 min-h-[48px] w-full rounded-md bg-zinc-950 px-4 font-medium text-white hover:bg-zinc-800 sm:w-fit"
              type="submit"
            >
              API 키 저장
            </button>
          </form>
        </section>

        <section className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-5">
            <h2 className="text-xl font-semibold">쿠팡 상품 업로드 기본값</h2>
            <p className="mt-1 text-sm text-zinc-500">
              상품 업로드 API에 공통으로 들어가는 카테고리, 배송, 반품 정보를
              저장합니다.
            </p>
          </div>

          <form action={saveCoupangUploadSettings} className="grid gap-3" noValidate>
            <div className="grid gap-3 md:grid-cols-3">
              <label className="grid gap-2">
                <span className="text-sm font-medium">노출 카테고리 코드</span>
                <input
                  className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                  defaultValue={settings?.coupang_display_category_code ?? ""}
                  min="1"
                  name="coupang_display_category_code"
                  placeholder="예: 56137"
                  required
                  type="number"
                />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium">배송사 코드</span>
                <input
                  className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                  defaultValue={settings?.coupang_delivery_company_code ?? "KGB"}
                  name="coupang_delivery_company_code"
                  placeholder="예: KGB"
                />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium">출고 소요일</span>
                <input
                  className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                  defaultValue={settings?.coupang_outbound_shipping_time_day ?? 2}
                  min="1"
                  name="coupang_outbound_shipping_time_day"
                  required
                  type="number"
                />
              </label>
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              <label className="grid gap-2">
                <span className="text-sm font-medium">반품지 코드</span>
                <input
                  className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                  defaultValue={settings?.coupang_return_center_code ?? ""}
                  name="coupang_return_center_code"
                  required
                />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium">반품지명</span>
                <input
                  className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                  defaultValue={settings?.coupang_return_charge_name ?? ""}
                  name="coupang_return_charge_name"
                  required
                />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium">반품 배송비</span>
                <input
                  className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                  defaultValue={settings?.coupang_return_charge ?? 3000}
                  min="0"
                  name="coupang_return_charge"
                  required
                  type="number"
                />
              </label>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <label className="grid gap-2">
                <span className="text-sm font-medium">판매자 연락처</span>
                <input
                  className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                  defaultValue={settings?.coupang_company_contact_number ?? ""}
                  name="coupang_company_contact_number"
                  placeholder="예: 010-0000-0000"
                  required
                />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium">반품 우편번호</span>
                <input
                  className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                  defaultValue={settings?.coupang_return_zip_code ?? ""}
                  name="coupang_return_zip_code"
                  required
                />
              </label>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <label className="grid gap-2">
                <span className="text-sm font-medium">반품 주소</span>
                <input
                  className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                  defaultValue={settings?.coupang_return_address ?? ""}
                  name="coupang_return_address"
                  required
                />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium">반품 상세주소</span>
                <input
                  className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                  defaultValue={settings?.coupang_return_address_detail ?? ""}
                  name="coupang_return_address_detail"
                  required
                />
              </label>
            </div>

            <label className="grid gap-2">
              <span className="text-sm font-medium">추가 속성 JSON</span>
              <textarea
                className="min-h-32 rounded-md border border-zinc-300 px-3 py-2 outline-none focus:border-zinc-500"
                defaultValue={settings?.coupang_extra_payload_json ?? ""}
                name="coupang_extra_payload_json"
                placeholder='{"adultOnly":"EVERYONE"}'
              />
              <span className="text-xs text-zinc-500">
                객체 형태의 JSON만 허용합니다. 비워 두면 기본값만 사용합니다.
              </span>
            </label>

            <button
              className="h-12 min-h-[48px] w-full rounded-md bg-zinc-950 px-4 font-medium text-white hover:bg-zinc-800 sm:w-fit"
              type="submit"
            >
              업로드 설정 저장
            </button>
          </form>
        </section>

        <section className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-5">
            <h2 className="text-xl font-semibold">동기화</h2>
            <p className="mt-1 text-sm text-zinc-500">
              주문과 상품 모두 실제 쿠팡 API를 호출합니다.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:flex sm:flex-wrap">
            <form action={authenticateCoupang}>
              <button
                className="h-12 min-h-[48px] w-full rounded-md bg-zinc-950 px-4 font-medium text-white hover:bg-zinc-800 sm:w-auto"
                type="submit"
              >
                인증 확인
              </button>
            </form>
            <form action={syncCoupangOrders}>
              <button
                className="h-12 min-h-[48px] w-full rounded-md bg-emerald-600 px-4 font-medium text-white hover:bg-emerald-700 sm:w-auto"
                type="submit"
              >
                주문 동기화
              </button>
            </form>
            <form action={syncCoupangProducts}>
              <button
                className="h-12 min-h-[48px] w-full rounded-md border border-zinc-300 px-4 font-medium hover:bg-zinc-100 sm:w-auto"
                type="submit"
              >
                상품 동기화
              </button>
            </form>
          </div>
        </section>

    </MarketPageFrame>
  );
}
