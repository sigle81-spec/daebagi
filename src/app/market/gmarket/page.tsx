import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import MarketPageFrame from "../MarketPageFrame";
import MarketIntegrationStatus from "../MarketIntegrationStatus";
import {
  getConfiguredFieldCount,
  getMissingFieldLabels,
  marketIntegrationSpecs,
} from "../marketIntegrationSpec";

const SETTINGS_ID = "00000000-0000-0000-0000-000000000001";

type PageProps = {
  searchParams: Promise<{ error?: string; logs?: string; success?: string }>;
};

type Settings = {
  gmarket_api_key: string | null;
  gmarket_as_guide: string | null;
  gmarket_as_phone: string | null;
  gmarket_category_code: string | null;
  gmarket_delivery_template_no: string | null;
  gmarket_origin_code: string | null;
  gmarket_product_endpoint: string | null;
  gmarket_extra_payload_json: string | null;
  gmarket_return_template_no: string | null;
  gmarket_seller_id: string | null;
};

export const dynamic = "force-dynamic";

function redirectWithResult(params: {
  error?: string;
  logs: string[];
  success?: string;
}): never {
  const searchParams = new URLSearchParams();

  if (params.success) searchParams.set("success", params.success);
  if (params.error) searchParams.set("error", params.error);

  searchParams.set("logs", params.logs.join("\n"));
  redirect(`/market/gmarket?${searchParams.toString()}`);
}

async function getSettings() {
  const { data, error } = await supabase
    .from("settings")
    .select(
      [
        "gmarket_api_key",
        "gmarket_seller_id",
        "gmarket_product_endpoint",
        "gmarket_category_code",
        "gmarket_delivery_template_no",
        "gmarket_return_template_no",
        "gmarket_origin_code",
        "gmarket_as_phone",
        "gmarket_as_guide",
        "gmarket_extra_payload_json",
      ].join(", "),
    )
    .eq("id", SETTINGS_ID)
    .maybeSingle();

  const settings = data as Settings | null;

  return {
    apiKey: String(settings?.gmarket_api_key ?? ""),
    error: error?.message ?? "",
    settings,
    sellerId: String(settings?.gmarket_seller_id ?? ""),
  };
}

async function saveSettings(formData: FormData) {
  "use server";

  const { settings: current } = await getSettings();
  const apiKeyInput = String(formData.get("gmarket_api_key") ?? "").trim();
  const sellerIdInput = String(formData.get("gmarket_seller_id") ?? "").trim();
  const apiKey = apiKeyInput || String(current?.gmarket_api_key ?? "");
  const sellerId = sellerIdInput || String(current?.gmarket_seller_id ?? "");

  const { error } = await supabase.from("settings").upsert({
    gmarket_api_key: apiKey,
    gmarket_seller_id: sellerId,
    id: SETTINGS_ID,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    redirectWithResult({ error: error.message, logs: ["G마켓 설정 저장 실패", error.message] });
  }

  revalidatePath("/market/gmarket");
  redirectWithResult({
    logs: ["G마켓 설정 저장 완료", "API 키 값은 화면에 표시하지 않음"],
    success: "G마켓 설정이 저장되었습니다.",
  });
}

async function saveUploadSettings(formData: FormData) {
  "use server";

  const { settings: current } = await getSettings();
  const endpoint =
    String(formData.get("gmarket_product_endpoint") ?? "").trim() ||
    String(current?.gmarket_product_endpoint ?? "");
  const categoryCode =
    String(formData.get("gmarket_category_code") ?? "").trim() ||
    String(current?.gmarket_category_code ?? "");
  const deliveryTemplateNo =
    String(formData.get("gmarket_delivery_template_no") ?? "").trim() ||
    String(current?.gmarket_delivery_template_no ?? "");
  const returnTemplateNo =
    String(formData.get("gmarket_return_template_no") ?? "").trim() ||
    String(current?.gmarket_return_template_no ?? "");
  const originCode =
    String(formData.get("gmarket_origin_code") ?? "").trim() ||
    String(current?.gmarket_origin_code ?? "KR");
  const asPhone =
    String(formData.get("gmarket_as_phone") ?? "").trim() ||
    String(current?.gmarket_as_phone ?? "");
  const asGuide =
    String(formData.get("gmarket_as_guide") ?? "").trim() ||
    String(current?.gmarket_as_guide ?? "");
  const extraPayloadJson = String(
    formData.get("gmarket_extra_payload_json") ?? "",
  ).trim();

  const { error } = await supabase.from("settings").upsert({
    gmarket_as_guide: asGuide,
    gmarket_as_phone: asPhone,
    gmarket_category_code: categoryCode,
    gmarket_delivery_template_no: deliveryTemplateNo,
    gmarket_extra_payload_json:
      extraPayloadJson || current?.gmarket_extra_payload_json || null,
    gmarket_origin_code: originCode,
    gmarket_product_endpoint: endpoint,
    gmarket_return_template_no: returnTemplateNo,
    id: SETTINGS_ID,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    redirectWithResult({
      error: error.message,
      logs: ["G마켓 업로드 설정 저장 실패", error.message],
    });
  }

  revalidatePath("/market/gmarket");
  revalidatePath("/products/upload");
  redirectWithResult({
    logs: ["G마켓 업로드 기본값 저장 완료"],
    success: "G마켓 업로드 설정이 저장되었습니다.",
  });
}

async function authenticate() {
  "use server";

  const { apiKey, error, sellerId } = await getSettings();

  if (error) {
    redirectWithResult({ error, logs: ["G마켓 설정 조회 실패", error] });
  }

  if (!apiKey || !sellerId) {
    redirectWithResult({
      error: "G마켓 설정을 먼저 저장해 주세요.",
      logs: ["인증 준비 중단: API 키 또는 판매자 ID 없음"],
    });
  }

  redirectWithResult({
    logs: [
      "G마켓 인증 준비 완료",
      "ESM Plus 기반 키/판매자 ID 저장 상태 확인",
      "다음 단계에서 G마켓 주문/상품 endpoint를 연결",
    ],
    success: "G마켓 인증 준비가 완료되었습니다.",
  });
}

function formatLogs(logs?: string) {
  return logs ? logs.split("\n").filter(Boolean) : ["아직 동기화 로그가 없습니다."];
}

export default async function GmarketPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const { apiKey, error, sellerId, settings } = await getSettings();
  const logs = formatLogs(params.logs);
  const integrationSpec = marketIntegrationSpecs.gmarket;
  const configuredCount = getConfiguredFieldCount(
    settings,
    integrationSpec.requiredFields,
  );
  const missingFields = getMissingFieldLabels(settings, integrationSpec);

  return (
    <MarketPageFrame
      description="ESM Plus에서 발급/승인된 API 정보를 저장합니다."
      errorMessage={params.error || error}
      eyebrow="마켓 연동"
      helperText="판매자 ID와 업로드 endpoint를 분리해 관리합니다. 필수 기본값이 없으면 업로드를 시작하지 않습니다."
      logs={logs}
      successMessage={params.success}
      title="G마켓 연동"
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
            <h2 className="text-xl font-semibold">G마켓 API 설정</h2>
            <p className="mt-1 text-sm text-zinc-500">저장 상태: {apiKey && sellerId ? "저장됨" : "미저장"}</p>
          </div>
          <form action={saveSettings} className="grid gap-3" noValidate>
            <label className="grid gap-2">
              <span className="text-sm font-medium">API 키</span>
              <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={apiKey} name="gmarket_api_key" placeholder="G마켓 API 키" type="password" />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium">판매자 ID</span>
              <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={sellerId} name="gmarket_seller_id" placeholder="G마켓 판매자 ID" />
            </label>
            <div className="grid grid-cols-1 gap-3 sm:flex sm:flex-wrap">
              <button className="h-12 min-h-[48px] rounded-md bg-zinc-950 px-4 font-medium text-white hover:bg-zinc-800" type="submit">설정 저장</button>
              <button formAction={authenticate} className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-4 font-medium hover:bg-zinc-100" type="submit">인증 준비 확인</button>
            </div>
          </form>
        </section>
        <section className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-5">
            <h2 className="text-xl font-semibold">G마켓 상품 업로드 기본값</h2>
            <p className="mt-1 text-sm text-zinc-500">
              G마켓 ESM Plus의 상품 등록 endpoint와 공통 템플릿 정보를 저장합니다.
            </p>
            <p className="mt-2 text-sm text-amber-700">
              카테고리별 필수 정보, 안전인증정보, 상품고시정보는 등록 후 추가 입력이 필요할 수 있습니다.
            </p>
          </div>
          <form action={saveUploadSettings} className="grid gap-3" noValidate>
            <label className="grid gap-2">
              <span className="text-sm font-medium">상품 등록 endpoint</span>
              <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={settings?.gmarket_product_endpoint ?? ""} name="gmarket_product_endpoint" placeholder="https://..." required />
            </label>
            <div className="grid gap-3 md:grid-cols-3">
              <label className="grid gap-2">
                <span className="text-sm font-medium">카테고리 코드</span>
                <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={settings?.gmarket_category_code ?? ""} name="gmarket_category_code" required />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium">배송 템플릿 번호</span>
                <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={settings?.gmarket_delivery_template_no ?? ""} name="gmarket_delivery_template_no" required />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium">반품 템플릿 번호</span>
                <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={settings?.gmarket_return_template_no ?? ""} name="gmarket_return_template_no" required />
              </label>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              <label className="grid gap-2">
                <span className="text-sm font-medium">원산지 코드</span>
                <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={settings?.gmarket_origin_code ?? "KR"} name="gmarket_origin_code" />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium">A/S 전화번호</span>
                <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={settings?.gmarket_as_phone ?? ""} name="gmarket_as_phone" required />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium">A/S 안내</span>
                <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={settings?.gmarket_as_guide ?? ""} name="gmarket_as_guide" required />
              </label>
            </div>
            <label className="grid gap-2">
              <span className="text-sm font-medium">추가 속성 JSON</span>
              <textarea className="min-h-[120px] rounded-md border border-zinc-300 px-3 py-2 font-mono text-sm outline-none focus:border-zinc-500" defaultValue={settings?.gmarket_extra_payload_json ?? ""} name="gmarket_extra_payload_json" placeholder='{"gift":"N"}' />
              <span className="text-xs text-zinc-500">
                객체 형태의 JSON만 허용합니다. 비워 두면 기본값만 사용합니다.
              </span>
            </label>
            <button className="h-12 min-h-[48px] w-full rounded-md bg-zinc-950 px-4 font-medium text-white hover:bg-zinc-800 sm:w-fit" type="submit">업로드 설정 저장</button>
          </form>
        </section>
    </MarketPageFrame>
  );
}
