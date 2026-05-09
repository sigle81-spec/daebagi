import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { supabase } from "@/lib/supabaseClient";
import MarketPageFrame from "../MarketPageFrame";
import MarketIntegrationStatus from "../MarketIntegrationStatus";
import {
  getConfiguredFieldCount,
  getMissingFieldLabels,
  marketIntegrationSpecs,
} from "../marketIntegrationSpec";

const SETTINGS_ID = "00000000-0000-0000-0000-000000000001";
const SMARTSTORE_TOKEN_ENDPOINT =
  "https://api.commerce.naver.com/external/v1/oauth2/token";
const SMARTSTORE_CHANGED_ORDERS_ENDPOINT =
  "https://api.commerce.naver.com/external/v1/pay-order/seller/product-orders/last-changed-statuses";
const SMARTSTORE_ORDER_DETAILS_ENDPOINT =
  "https://api.commerce.naver.com/external/v1/pay-order/seller/product-orders/query";

type SmartstorePageProps = {
  searchParams: Promise<{
    error?: string;
    logs?: string;
    success?: string;
  }>;
};

type Settings = {
  smartstore_access_token: string | null;
  smartstore_account_id: string | null;
  smartstore_as_guide: string | null;
  smartstore_as_phone: string | null;
  smartstore_auth_type: string | null;
  smartstore_extra_payload_json: string | null;
  smartstore_client_id: string | null;
  smartstore_client_secret: string | null;
  smartstore_delivery_company_code: string | null;
  smartstore_delivery_fee: number | null;
  smartstore_exchange_delivery_fee: number | null;
  smartstore_leaf_category_id: string | null;
  smartstore_origin_area_code: string | null;
  smartstore_return_delivery_fee: number | null;
  smartstore_store_id: string | null;
  smartstore_token_expires_at: string | null;
  smartstore_token_type: string | null;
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
  redirect(`/market/smartstore?${searchParams.toString()}`);
}

async function getSmartstoreSettings(): Promise<{
  accountId: string;
  authType: string;
  clientId: string;
  clientSecret: string;
  error: string;
  hasAccessToken: boolean;
  settings: Settings | null;
  storeId: string;
  tokenExpiresAt: string;
  tokenType: string;
}> {
  const { data, error } = await supabase
    .from("settings")
    .select(
      [
        "smartstore_client_id",
        "smartstore_client_secret",
        "smartstore_store_id",
        "smartstore_account_id",
        "smartstore_access_token",
        "smartstore_token_type",
        "smartstore_token_expires_at",
        "smartstore_auth_type",
        "smartstore_leaf_category_id",
        "smartstore_delivery_company_code",
        "smartstore_delivery_fee",
        "smartstore_return_delivery_fee",
        "smartstore_exchange_delivery_fee",
        "smartstore_origin_area_code",
        "smartstore_as_phone",
        "smartstore_as_guide",
        "smartstore_extra_payload_json",
      ].join(", "),
    )
    .eq("id", SETTINGS_ID)
    .maybeSingle();

  if (error) {
    return {
      accountId: "",
      authType: "",
      clientId: "",
      clientSecret: "",
      error: error.message,
      hasAccessToken: false,
      settings: null,
      storeId: "",
      tokenExpiresAt: "",
      tokenType: "",
    };
  }

  const settings = data as Settings | null;

  return {
    accountId: String(settings?.smartstore_account_id ?? ""),
    authType: String(settings?.smartstore_auth_type ?? ""),
    clientId: String(settings?.smartstore_client_id ?? ""),
    clientSecret: String(settings?.smartstore_client_secret ?? ""),
    error: "",
    hasAccessToken: Boolean(settings?.smartstore_access_token),
    settings,
    storeId: String(settings?.smartstore_store_id ?? ""),
    tokenExpiresAt: String(settings?.smartstore_token_expires_at ?? ""),
    tokenType: String(settings?.smartstore_token_type ?? ""),
  };
}

function createSmartstoreSignature({
  clientId,
  clientSecret,
  timestamp,
}: {
  clientId: string;
  clientSecret: string;
  timestamp: number;
}) {
  const password = `${clientId}_${timestamp}`;
  const hashed = bcrypt.hashSync(password, clientSecret);

  return Buffer.from(hashed, "utf-8").toString("base64");
}

function getTokenExpiry(expiresIn: unknown) {
  const seconds = Number(expiresIn);
  const safeSeconds = Number.isFinite(seconds) && seconds > 0 ? seconds : 10800;

  return new Date(Date.now() + safeSeconds * 1000).toISOString();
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

function getSmartstoreProductOrderIds(payload: unknown) {
  const root = asRecord(payload);
  const data = root.data;
  const ids = new Set<string>();

  function addFromItems(items: unknown[]) {
    for (const item of items) {
      if (typeof item === "string" && item.trim()) {
        ids.add(item.trim());
        continue;
      }

      const record = asRecord(item);
      const id =
        record.productOrderId ??
        record.product_order_id ??
        record.productOrderNo ??
        record.id;

      if (typeof id === "string" && id.trim()) {
        ids.add(id.trim());
      }
    }
  }

  if (Array.isArray(data)) {
    addFromItems(data);
  }

  const dataRecord = asRecord(data);

  for (const key of [
    "lastChangeStatuses",
    "lastChangedStatuses",
    "productOrderIds",
    "items",
    "content",
    "contents",
  ]) {
    const candidate = dataRecord[key];

    if (Array.isArray(candidate)) {
      addFromItems(candidate);
    }
  }

  for (const key of ["data", "items", "content", "contents"]) {
    const candidate = root[key];

    if (Array.isArray(candidate)) {
      addFromItems(candidate);
    }
  }

  return Array.from(ids).slice(0, 300);
}

function getSmartstoreOrderDetails(payload: unknown) {
  const root = asRecord(payload);
  const data = root.data;

  if (Array.isArray(data)) {
    return data;
  }

  const dataRecord = asRecord(data);

  for (const key of ["productOrders", "orders", "items", "content", "contents", "data"]) {
    const candidate = dataRecord[key];

    if (Array.isArray(candidate)) {
      return candidate;
    }
  }

  for (const key of ["productOrders", "orders", "items", "content", "contents"]) {
    const candidate = root[key];

    if (Array.isArray(candidate)) {
      return candidate;
    }
  }

  return [];
}

function mapSmartstoreOrder(rawOrder: unknown, index: number) {
  const record = asRecord(rawOrder);
  const productOrder = asRecord(record.productOrder ?? record.product_order);
  const order = asRecord(record.order);
  const delivery = asRecord(record.delivery);
  const shippingAddress = asRecord(
    record.shippingAddress ?? record.shipping_address ?? delivery.shippingAddress,
  );
  const productOrderId =
    productOrder.productOrderId ??
    record.productOrderId ??
    record.product_order_id ??
    productOrder.orderProductNo ??
    `smartstore-order-${index + 1}`;
  const customerName =
    order.ordererName ??
    order.buyerName ??
    productOrder.receiverName ??
    shippingAddress.name ??
    shippingAddress.receiverName;
  const productName =
    productOrder.productName ??
    productOrder.name ??
    record.productName ??
    record.name;
  const salePrice =
    productOrder.totalPaymentAmount ??
    productOrder.productPaymentAmt ??
    productOrder.salePrice ??
    productOrder.price ??
    record.totalPaymentAmount;
  const trackingNumber =
    delivery.trackingNumber ??
    delivery.invoiceNo ??
    productOrder.trackingNumber;

  return {
    customer_name: toText(customerName, "스마트스토어 고객"),
    external_id: String(productOrderId),
    memo: "스마트스토어 API 주문 동기화",
    origin_price_usd: null,
    product_name: toText(productName, "스마트스토어 주문 상품"),
    sale_price_krw: toNumber(salePrice, 0),
    source_market: "smartstore",
    status: "pending",
    tracking_number: toText(trackingNumber, "") || null,
  };
}

async function requestSmartstoreToken(authType: "SELF" | "SELLER") {
  const { accountId, clientId, clientSecret, error } =
    await getSmartstoreSettings();
  const logs = [
    `토큰 endpoint: ${SMARTSTORE_TOKEN_ENDPOINT}`,
    `인증 유형: ${authType}`,
  ];

  if (error) {
    redirectWithResult({
      error,
      logs: [...logs, "설정 조회 실패"],
    });
  }

  if (!clientId || !clientSecret) {
    redirectWithResult({
      error: "스마트스토어 client id와 client secret을 먼저 저장해 주세요.",
      logs: [...logs, "토큰 발급 중단: client id 또는 secret 없음"],
    });
  }

  if (authType === "SELLER" && !accountId) {
    redirectWithResult({
      error: "SELLER 인증에는 account_id가 필요합니다.",
      logs: [...logs, "토큰 발급 중단: account_id 없음"],
    });
  }

  const timestamp = Date.now();
  const signature = createSmartstoreSignature({
    clientId,
    clientSecret,
    timestamp,
  });
  const body = new URLSearchParams({
    client_id: clientId,
    client_secret_sign: signature,
    grant_type: "client_credentials",
    timestamp: String(timestamp),
    type: authType,
  });

  if (authType === "SELLER") {
    body.set("account_id", accountId);
  }

  logs.push(`timestamp 생성: ${timestamp}`);
  logs.push("bcrypt 전자서명 생성 완료: client_secret_sign=***");

  let response: Response;

  try {
    response = await fetch(SMARTSTORE_TOKEN_ENDPOINT, {
      body,
      cache: "no-store",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      method: "POST",
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "알 수 없는 인증 요청 오류";

    redirectWithResult({
      error: message,
      logs: [...logs, "스마트스토어 토큰 요청 실패", message],
    });
  }

  const responseText = await response.text();
  let payload: Record<string, unknown> = {};

  try {
    payload = responseText
      ? (JSON.parse(responseText) as Record<string, unknown>)
      : {};
  } catch {
    payload = {};
  }

  logs.push(`토큰 응답 상태: ${response.status} ${response.statusText}`);

  if (!response.ok) {
    redirectWithResult({
      error: `스마트스토어 인증 실패: ${response.status} ${response.statusText}`,
      logs: [
        ...logs,
        `응답 본문: ${responseText.slice(0, 500) || "본문 없음"}`,
      ],
    });
  }

  const accessToken = String(payload.access_token ?? "");

  if (!accessToken) {
    redirectWithResult({
      error: "스마트스토어 인증 응답에 access_token이 없습니다.",
      logs: [...logs, `응답 본문: ${responseText.slice(0, 500) || "본문 없음"}`],
    });
  }

  const tokenType = String(payload.token_type ?? "Bearer");
  const tokenExpiresAt = getTokenExpiry(payload.expires_in);
  const { error: saveError } = await supabase.from("settings").upsert({
    id: SETTINGS_ID,
    smartstore_access_token: accessToken,
    smartstore_auth_type: authType,
    smartstore_token_expires_at: tokenExpiresAt,
    smartstore_token_type: tokenType,
    updated_at: new Date().toISOString(),
  });

  if (saveError) {
    redirectWithResult({
      error: saveError.message,
      logs: [...logs, "토큰 저장 실패", saveError.message],
    });
  }

  revalidatePath("/market/smartstore");
  redirectWithResult({
    logs: [
      ...logs,
      "access_token 발급 및 저장 완료",
      `만료 예정: ${tokenExpiresAt}`,
      "보안을 위해 토큰 값은 화면에 표시하지 않음",
    ],
    success: `스마트스토어 ${authType} 인증이 완료되었습니다.`,
  });
}

async function saveSmartstoreSettings(formData: FormData) {
  "use server";

  const { settings: current } = await getSmartstoreSettings();
  const clientIdInput = String(formData.get("smartstore_client_id") ?? "").trim();
  const clientSecretInput = String(
    formData.get("smartstore_client_secret") ?? "",
  ).trim();
  const storeIdInput = String(formData.get("smartstore_store_id") ?? "").trim();
  const accountIdInput = String(formData.get("smartstore_account_id") ?? "").trim();
  const clientId = clientIdInput || String(current?.smartstore_client_id ?? "");
  const clientSecret =
    clientSecretInput || String(current?.smartstore_client_secret ?? "");
  const storeId = storeIdInput || String(current?.smartstore_store_id ?? "");
  const accountId = accountIdInput || String(current?.smartstore_account_id ?? "");

  const { error } = await supabase.from("settings").upsert({
    id: SETTINGS_ID,
    smartstore_account_id: accountId,
    smartstore_client_id: clientId,
    smartstore_client_secret: clientSecret,
    smartstore_store_id: storeId,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    redirectWithResult({
      error: error.message,
      logs: ["스마트스토어 설정 저장 실패", error.message],
    });
  }

  revalidatePath("/market/smartstore");
  redirectWithResult({
    logs: [
      "스마트스토어 설정 저장 완료",
      "보안을 위해 client secret 값은 화면에 표시하지 않음",
      "다음 단계: SELF 또는 SELLER 인증 확인",
    ],
    success: "스마트스토어 설정이 저장되었습니다.",
  });
}

async function saveSmartstoreUploadSettings(formData: FormData) {
  "use server";

  const { settings: current } = await getSmartstoreSettings();
  const leafCategoryId =
    String(formData.get("smartstore_leaf_category_id") ?? "").trim() ||
    String(current?.smartstore_leaf_category_id ?? "");
  const deliveryCompanyCode =
    String(formData.get("smartstore_delivery_company_code") ?? "").trim() ||
    String(current?.smartstore_delivery_company_code ?? "CJGLS");
  const originAreaCode =
    String(formData.get("smartstore_origin_area_code") ?? "").trim() ||
    String(current?.smartstore_origin_area_code ?? "03");
  const asPhone =
    String(formData.get("smartstore_as_phone") ?? "").trim() ||
    String(current?.smartstore_as_phone ?? "");
  const asGuide =
    String(formData.get("smartstore_as_guide") ?? "").trim() ||
    String(current?.smartstore_as_guide ?? "");
  const deliveryFee = Number(
    String(formData.get("smartstore_delivery_fee") ?? "").trim() ||
      String(current?.smartstore_delivery_fee ?? 0),
  );
  const returnDeliveryFee = Number(
    String(formData.get("smartstore_return_delivery_fee") ?? "").trim() ||
      String(current?.smartstore_return_delivery_fee ?? 3000),
  );
  const exchangeDeliveryFee = Number(
    String(formData.get("smartstore_exchange_delivery_fee") ?? "").trim() ||
      String(current?.smartstore_exchange_delivery_fee ?? 6000),
  );

  if (
    !Number.isFinite(deliveryFee) ||
    !Number.isFinite(returnDeliveryFee) ||
    !Number.isFinite(exchangeDeliveryFee)
  ) {
    redirectWithResult({
      error: "배송비 숫자를 올바르게 입력해 주세요.",
      logs: ["스마트스토어 업로드 설정 저장 실패: 배송비 숫자 오류"],
    });
  }

  const { error } = await supabase.from("settings").upsert({
    id: SETTINGS_ID,
    smartstore_as_guide: asGuide,
    smartstore_as_phone: asPhone,
    smartstore_delivery_company_code: deliveryCompanyCode,
    smartstore_delivery_fee: Math.max(0, Math.round(deliveryFee)),
    smartstore_exchange_delivery_fee: Math.max(
      0,
      Math.round(exchangeDeliveryFee),
    ),
    smartstore_leaf_category_id: leafCategoryId,
    smartstore_extra_payload_json:
      String(formData.get("smartstore_extra_payload_json") ?? "").trim() ||
      current?.smartstore_extra_payload_json ||
      null,
    smartstore_origin_area_code: originAreaCode,
    smartstore_return_delivery_fee: Math.max(0, Math.round(returnDeliveryFee)),
    updated_at: new Date().toISOString(),
  });

  if (error) {
    redirectWithResult({
      error: error.message,
      logs: ["스마트스토어 업로드 설정 저장 실패", error.message],
    });
  }

  revalidatePath("/market/smartstore");
  revalidatePath("/products/upload");
  redirectWithResult({
    logs: ["스마트스토어 업로드 기본값 저장 완료"],
    success: "스마트스토어 업로드 설정이 저장되었습니다.",
  });
}

async function authenticateSmartstoreSelf() {
  "use server";

  await requestSmartstoreToken("SELF");
}

async function authenticateSmartstoreSeller() {
  "use server";

  await requestSmartstoreToken("SELLER");
}

async function syncSmartstoreOrders() {
  "use server";

  const { authType, error, hasAccessToken, settings, tokenExpiresAt, tokenType } =
    await getSmartstoreSettings();
  const accessToken = String(settings?.smartstore_access_token ?? "");
  const logs = [
    `변경 주문 endpoint: ${SMARTSTORE_CHANGED_ORDERS_ENDPOINT}`,
    `상세 조회 endpoint: ${SMARTSTORE_ORDER_DETAILS_ENDPOINT}`,
  ];

  if (error) {
    redirectWithResult({
      error,
      logs: [...logs, "스마트스토어 설정 조회 실패", error],
    });
  }

  if (!hasAccessToken || !accessToken) {
    redirectWithResult({
      error: "스마트스토어 인증 확인을 먼저 실행해 주세요.",
      logs: [...logs, "주문 동기화 중단: 저장된 access token 없음"],
    });
  }

  const changedOrdersUrl = new URL(SMARTSTORE_CHANGED_ORDERS_ENDPOINT);
  const lastChangedTo = new Date();
  const lastChangedFrom = new Date(lastChangedTo.getTime() - 24 * 60 * 60 * 1000);

  changedOrdersUrl.searchParams.set("lastChangedFrom", lastChangedFrom.toISOString());
  changedOrdersUrl.searchParams.set("lastChangedTo", lastChangedTo.toISOString());
  changedOrdersUrl.searchParams.set("limitCount", "100");
  logs.push(`조회 범위: ${lastChangedFrom.toISOString()} ~ ${lastChangedTo.toISOString()}`);
  logs.push(`저장된 인증 유형: ${authType || "알 수 없음"}`);
  logs.push(`토큰 만료 예정: ${tokenExpiresAt || "알 수 없음"}`);

  const authorization = `${tokenType || "Bearer"} ${accessToken}`;
  let changedResponse: Response;

  try {
    changedResponse = await fetch(changedOrdersUrl.toString(), {
      cache: "no-store",
      headers: {
        Accept: "application/json",
        Authorization: authorization,
      },
      method: "GET",
    });
  } catch (fetchError) {
    const message =
      fetchError instanceof Error ? fetchError.message : "알 수 없는 주문 조회 오류";

    redirectWithResult({
      error: message,
      logs: [...logs, "스마트스토어 변경 주문 조회 요청 실패", message],
    });
  }

  const changedText = await changedResponse.text();
  let changedPayload: unknown = {};

  try {
    changedPayload = changedText ? JSON.parse(changedText) : {};
  } catch {
    changedPayload = {};
  }

  logs.push(
    `변경 주문 응답: ${changedResponse.status} ${changedResponse.statusText}`,
  );

  if (!changedResponse.ok) {
    redirectWithResult({
      error: `스마트스토어 변경 주문 조회 실패: ${changedResponse.status} ${changedResponse.statusText}`,
      logs: [...logs, `응답 본문: ${changedText.slice(0, 500) || "본문 없음"}`],
    });
  }

  const productOrderIds = getSmartstoreProductOrderIds(changedPayload);

  if (productOrderIds.length === 0) {
    redirectWithResult({
      logs: [...logs, "변경 상품주문 0건: 상세 조회와 upsert 생략"],
      success: "신규 스마트스토어 주문이 없습니다.",
    });
  }

  logs.push(`상세 조회 대상 상품주문: ${productOrderIds.length}건`);

  let detailResponse: Response;

  try {
    detailResponse = await fetch(SMARTSTORE_ORDER_DETAILS_ENDPOINT, {
      body: JSON.stringify({ productOrderIds }),
      cache: "no-store",
      headers: {
        Accept: "application/json",
        Authorization: authorization,
        "Content-Type": "application/json",
      },
      method: "POST",
    });
  } catch (fetchError) {
    const message =
      fetchError instanceof Error ? fetchError.message : "알 수 없는 상세 조회 오류";

    redirectWithResult({
      error: message,
      logs: [...logs, "스마트스토어 주문 상세 조회 요청 실패", message],
    });
  }

  const detailText = await detailResponse.text();
  let detailPayload: unknown = {};

  try {
    detailPayload = detailText ? JSON.parse(detailText) : {};
  } catch {
    detailPayload = {};
  }

  logs.push(`상세 조회 응답: ${detailResponse.status} ${detailResponse.statusText}`);

  if (!detailResponse.ok) {
    redirectWithResult({
      error: `스마트스토어 주문 상세 조회 실패: ${detailResponse.status} ${detailResponse.statusText}`,
      logs: [...logs, `응답 본문: ${detailText.slice(0, 500) || "본문 없음"}`],
    });
  }

  const orders = getSmartstoreOrderDetails(detailPayload).map(mapSmartstoreOrder);

  if (orders.length === 0) {
    redirectWithResult({
      logs: [...logs, "상세 주문 0건: orders upsert 생략"],
      success: "동기화할 스마트스토어 주문 상세가 없습니다.",
    });
  }

  const { error: upsertError } = await supabase
    .from("orders")
    .upsert(orders, { onConflict: "source_market,external_id" });

  if (upsertError) {
    redirectWithResult({
      error: upsertError.message,
      logs: [...logs, "orders upsert 실패", upsertError.message],
    });
  }

  revalidatePath("/");
  revalidatePath("/orders");
  revalidatePath("/market/smartstore");
  redirectWithResult({
    logs: [...logs, `orders upsert 완료: ${orders.length}건`],
    success: `스마트스토어 주문 ${orders.length}건을 동기화했습니다.`,
  });
}

function formatLogs(logs?: string) {
  return logs ? logs.split("\n").filter(Boolean) : ["아직 동기화 로그가 없습니다."];
}

export default async function SmartstoreMarketPage({
  searchParams,
}: SmartstorePageProps) {
  const params = await searchParams;
  const {
    accountId,
    authType,
    clientId,
    clientSecret,
    error,
    hasAccessToken,
    settings,
    storeId,
    tokenExpiresAt,
    tokenType,
  } =
    await getSmartstoreSettings();
  const logs = formatLogs(params.logs);
  const integrationSpec = marketIntegrationSpecs.smartstore;
  const configuredCount = getConfiguredFieldCount(
    settings,
    integrationSpec.requiredFields,
  );
  const missingFields = getMissingFieldLabels(settings, integrationSpec);

  return (
    <MarketPageFrame
      description="실제 API 연동 전, 인증 정보와 동기화 진입점을 준비합니다."
      errorMessage={params.error || error}
      eyebrow="마켓 연동"
      helperText="액세스 토큰과 업로드 기본값을 분리해 저장합니다. 토큰 만료나 필수값 누락 시 실행 전에 중단합니다."
      logs={logs}
      successMessage={params.success}
      title="스마트스토어 연동"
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
            <h2 className="text-xl font-semibold">스마트스토어 API 설정</h2>
            <p className="mt-1 text-sm text-zinc-500">
              저장 상태:{" "}
              {clientId && clientSecret && storeId && accountId
                ? "저장됨"
                : "미저장"}
              {" / "}
              인증 상태: {hasAccessToken ? "인증됨" : "미인증"}
            </p>
            {hasAccessToken ? (
              <p className="mt-1 text-sm text-zinc-500">
                토큰: {tokenType || "Bearer"} / {authType || "유형 없음"} / 만료{" "}
                {tokenExpiresAt || "알 수 없음"}
              </p>
            ) : null}
          </div>

          <form action={saveSmartstoreSettings} className="grid gap-3" noValidate>
            <label className="grid gap-2">
              <span className="text-sm font-medium">client id</span>
              <input
                className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                defaultValue={clientId}
                name="smartstore_client_id"
                placeholder="스마트스토어 client id"
                type="password"
              />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium">client secret</span>
              <input
                className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                defaultValue={clientSecret}
                name="smartstore_client_secret"
                placeholder="스마트스토어 client secret"
                type="password"
              />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium">store id</span>
              <input
                className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                defaultValue={storeId}
                name="smartstore_store_id"
                placeholder="스마트스토어 store id"
              />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium">account id</span>
              <input
                className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                defaultValue={accountId}
                name="smartstore_account_id"
                placeholder="SELLER 인증용 account_id"
              />
            </label>
            <button
              className="h-12 min-h-[48px] w-full rounded-md bg-zinc-950 px-4 font-medium text-white hover:bg-zinc-800 sm:w-fit"
              type="submit"
            >
              설정 저장
            </button>
          </form>
        </section>

        <section className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-5">
            <h2 className="text-xl font-semibold">스마트스토어 상품 업로드 기본값</h2>
            <p className="mt-1 text-sm text-zinc-500">
              상품 등록 API에 공통으로 들어가는 카테고리, 배송, 원산지, A/S
              정보를 저장합니다.
            </p>
          </div>

          <form action={saveSmartstoreUploadSettings} className="grid gap-3" noValidate>
            <div className="grid gap-3 md:grid-cols-3">
              <label className="grid gap-2">
                <span className="text-sm font-medium">카테고리 ID</span>
                <input
                  className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                  defaultValue={settings?.smartstore_leaf_category_id ?? ""}
                  name="smartstore_leaf_category_id"
                  placeholder="예: 50000000"
                  required
                />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium">배송사 코드</span>
                <input
                  className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                  defaultValue={
                    settings?.smartstore_delivery_company_code ?? "CJGLS"
                  }
                  name="smartstore_delivery_company_code"
                  placeholder="예: CJGLS"
                />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium">원산지 코드</span>
                <input
                  className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                  defaultValue={settings?.smartstore_origin_area_code ?? "03"}
                  name="smartstore_origin_area_code"
                  placeholder="예: 03"
                />
              </label>
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              <label className="grid gap-2">
                <span className="text-sm font-medium">기본 배송비</span>
                <input
                  className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                  defaultValue={settings?.smartstore_delivery_fee ?? 0}
                  min="0"
                  name="smartstore_delivery_fee"
                  type="number"
                />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium">반품 배송비</span>
                <input
                  className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                  defaultValue={settings?.smartstore_return_delivery_fee ?? 3000}
                  min="0"
                  name="smartstore_return_delivery_fee"
                  type="number"
                />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium">교환 배송비</span>
                <input
                  className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                  defaultValue={settings?.smartstore_exchange_delivery_fee ?? 6000}
                  min="0"
                  name="smartstore_exchange_delivery_fee"
                  type="number"
                />
              </label>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <label className="grid gap-2">
                <span className="text-sm font-medium">A/S 전화번호</span>
                <input
                  className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                  defaultValue={settings?.smartstore_as_phone ?? ""}
                  name="smartstore_as_phone"
                  placeholder="예: 010-0000-0000"
                  required
                />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium">A/S 안내</span>
                <input
                  className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                  defaultValue={settings?.smartstore_as_guide ?? ""}
                  name="smartstore_as_guide"
                  placeholder="예: 문의는 고객센터로 연락해 주세요."
                  required
                />
              </label>
            </div>

            <label className="grid gap-2">
              <span className="text-sm font-medium">추가 속성 JSON</span>
              <textarea
                className="min-h-32 rounded-md border border-zinc-300 px-3 py-2 outline-none focus:border-zinc-500"
                defaultValue={settings?.smartstore_extra_payload_json ?? ""}
                name="smartstore_extra_payload_json"
                placeholder='{"sellerProductTag":"내부상품"}'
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
            <h2 className="text-xl font-semibold">인증 및 동기화 준비</h2>
            <p className="mt-1 text-sm text-zinc-500">
              먼저 인증 확인을 실행한 뒤 주문/상품 API 연결을 진행합니다.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:flex sm:flex-wrap">
            <form action={authenticateSmartstoreSelf}>
              <button
                className="h-12 min-h-[48px] w-full rounded-md border border-zinc-300 px-4 font-medium hover:bg-zinc-100 sm:w-auto"
                type="submit"
              >
                SELF 인증 확인
              </button>
            </form>
            <form action={authenticateSmartstoreSeller}>
              <button
                className="h-12 min-h-[48px] w-full rounded-md bg-zinc-950 px-4 font-medium text-white hover:bg-zinc-800 sm:w-auto"
                type="submit"
              >
                SELLER 인증 확인
              </button>
            </form>
            <form action={syncSmartstoreOrders}>
              <button
                className="h-12 min-h-[48px] w-full rounded-md bg-emerald-600 px-4 font-medium text-white hover:bg-emerald-700 sm:w-auto"
                type="submit"
              >
                주문 동기화 실행
              </button>
            </form>
          </div>
        </section>

    </MarketPageFrame>
  );
}
