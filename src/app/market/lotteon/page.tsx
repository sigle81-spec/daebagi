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
  lotteon_api_key: string | null;
  lotteon_as_guide: string | null;
  lotteon_as_phone: string | null;
  lotteon_category_code: string | null;
  lotteon_delivery_template_no: string | null;
  lotteon_extra_payload_json: string | null;
  lotteon_origin_code: string | null;
  lotteon_product_endpoint: string | null;
  lotteon_return_template_no: string | null;
  lotteon_sub_vendor_id: string | null;
  lotteon_vendor_id: string | null;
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
  redirect(`/market/lotteon?${searchParams.toString()}`);
}

async function getSettings() {
  const { data, error } = await supabase
    .from("settings")
    .select(
      [
        "lotteon_api_key",
        "lotteon_vendor_id",
        "lotteon_sub_vendor_id",
        "lotteon_product_endpoint",
        "lotteon_category_code",
        "lotteon_delivery_template_no",
        "lotteon_return_template_no",
        "lotteon_origin_code",
        "lotteon_as_phone",
        "lotteon_as_guide",
        "lotteon_extra_payload_json",
      ].join(", "),
    )
    .eq("id", SETTINGS_ID)
    .maybeSingle();

  const settings = data as Settings | null;

  return {
    apiKey: String(settings?.lotteon_api_key ?? ""),
    error: error?.message ?? "",
    settings,
    subVendorId: String(settings?.lotteon_sub_vendor_id ?? ""),
    vendorId: String(settings?.lotteon_vendor_id ?? ""),
  };
}

async function saveSettings(formData: FormData) {
  "use server";

  const { settings: current } = await getSettings();
  const apiKeyInput = String(formData.get("lotteon_api_key") ?? "").trim();
  const vendorIdInput = String(formData.get("lotteon_vendor_id") ?? "").trim();
  const subVendorIdInput = String(formData.get("lotteon_sub_vendor_id") ?? "").trim();
  const apiKey = apiKeyInput || String(current?.lotteon_api_key ?? "");
  const vendorId = vendorIdInput || String(current?.lotteon_vendor_id ?? "");
  const subVendorId =
    subVendorIdInput || String(current?.lotteon_sub_vendor_id ?? "");

  const { error } = await supabase.from("settings").upsert({
    id: SETTINGS_ID,
    lotteon_api_key: apiKey,
    lotteon_sub_vendor_id: subVendorId || null,
    lotteon_vendor_id: vendorId,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    redirectWithResult({ error: error.message, logs: ["롯데ON 설정 저장 실패", error.message] });
  }

  revalidatePath("/market/lotteon");
  redirectWithResult({
    logs: ["롯데ON 설정 저장 완료", "API 인증키 값은 화면에 표시하지 않음"],
    success: "롯데ON 설정이 저장되었습니다.",
  });
}

async function saveUploadSettings(formData: FormData) {
  "use server";

  const { settings: current } = await getSettings();
  const endpoint =
    String(formData.get("lotteon_product_endpoint") ?? "").trim() ||
    String(current?.lotteon_product_endpoint ?? "");
  const categoryCode =
    String(formData.get("lotteon_category_code") ?? "").trim() ||
    String(current?.lotteon_category_code ?? "");
  const deliveryTemplateNo =
    String(formData.get("lotteon_delivery_template_no") ?? "").trim() ||
    String(current?.lotteon_delivery_template_no ?? "");
  const returnTemplateNo =
    String(formData.get("lotteon_return_template_no") ?? "").trim() ||
    String(current?.lotteon_return_template_no ?? "");
  const originCode =
    String(formData.get("lotteon_origin_code") ?? "").trim() ||
    String(current?.lotteon_origin_code ?? "KR");
  const asPhone =
    String(formData.get("lotteon_as_phone") ?? "").trim() ||
    String(current?.lotteon_as_phone ?? "");
  const asGuide =
    String(formData.get("lotteon_as_guide") ?? "").trim() ||
    String(current?.lotteon_as_guide ?? "");
  const extraPayloadJson = String(
    formData.get("lotteon_extra_payload_json") ?? "",
  ).trim();

  const { error } = await supabase.from("settings").upsert({
    id: SETTINGS_ID,
    lotteon_as_guide: asGuide,
    lotteon_as_phone: asPhone,
    lotteon_category_code: categoryCode,
    lotteon_delivery_template_no: deliveryTemplateNo,
    lotteon_extra_payload_json:
      extraPayloadJson || current?.lotteon_extra_payload_json || null,
    lotteon_origin_code: originCode,
    lotteon_product_endpoint: endpoint,
    lotteon_return_template_no: returnTemplateNo,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    redirectWithResult({
      error: error.message,
      logs: ["롯데ON 업로드 설정 저장 실패", error.message],
    });
  }

  revalidatePath("/market/lotteon");
  revalidatePath("/products/upload");
  redirectWithResult({
    logs: ["롯데ON 업로드 기본값 저장 완료"],
    success: "롯데ON 업로드 설정이 저장되었습니다.",
  });
}

async function authenticate() {
  "use server";

  const { apiKey, error, subVendorId, vendorId } = await getSettings();

  if (error) {
    redirectWithResult({ error, logs: ["롯데ON 설정 조회 실패", error] });
  }

  if (!apiKey || !vendorId) {
    redirectWithResult({
      error: "롯데ON 설정을 먼저 저장해 주세요.",
      logs: ["인증 준비 중단: API 인증키 또는 거래처번호 없음"],
    });
  }

  redirectWithResult({
    logs: [
      "롯데ON 인증 준비 완료",
      "필수 값 확인: API 인증키 저장됨, 거래처번호 저장됨",
      subVendorId ? "하위거래처번호 저장됨" : "하위거래처번호 없음",
      "다음 단계에서 롯데ON 주문/상품 endpoint를 연결",
    ],
    success: "롯데ON 인증 준비가 완료되었습니다.",
  });
}

function formatLogs(logs?: string) {
  return logs ? logs.split("\n").filter(Boolean) : ["아직 동기화 로그가 없습니다."];
}

export default async function LotteonPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const { apiKey, error, settings, subVendorId, vendorId } = await getSettings();
  const logs = formatLogs(params.logs);
  const integrationSpec = marketIntegrationSpecs.lotteon;
  const configuredCount = getConfiguredFieldCount(
    settings,
    integrationSpec.requiredFields,
  );
  const missingFields = getMissingFieldLabels(settings, integrationSpec);

  return (
    <MarketPageFrame
      description="롯데ON OpenAPI 인증키와 거래처번호를 저장합니다."
      errorMessage={params.error || error}
      eyebrow="마켓 연동"
      helperText="상품 등록 endpoint를 직접 저장하고, 기본값이 비어 있으면 업로드 전에 막습니다."
      logs={logs}
      successMessage={params.success}
      title="롯데ON 연동"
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
            <h2 className="text-xl font-semibold">롯데ON API 설정</h2>
            <p className="mt-1 text-sm text-zinc-500">
              저장 상태: {apiKey && vendorId ? "저장됨" : "미저장"}
              {subVendorId ? " / 하위거래처 저장됨" : ""}
            </p>
          </div>
          <form action={saveSettings} className="grid gap-3" noValidate>
            <label className="grid gap-2">
              <span className="text-sm font-medium">API 인증키</span>
              <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={apiKey} name="lotteon_api_key" placeholder="롯데ON API 인증키" type="password" />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium">거래처번호</span>
              <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={vendorId} name="lotteon_vendor_id" placeholder="롯데ON 거래처번호" />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium">하위거래처번호</span>
              <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={subVendorId} name="lotteon_sub_vendor_id" placeholder="선택 입력" />
            </label>
            <div className="grid grid-cols-1 gap-3 sm:flex sm:flex-wrap">
              <button className="h-12 min-h-[48px] rounded-md bg-zinc-950 px-4 font-medium text-white hover:bg-zinc-800" type="submit">설정 저장</button>
              <button formAction={authenticate} className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-4 font-medium hover:bg-zinc-100" type="submit">인증 준비 확인</button>
            </div>
          </form>
        </section>

        <section className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-5">
            <h2 className="text-xl font-semibold">롯데ON 상품 업로드 기본값</h2>
            <p className="mt-1 text-sm text-zinc-500">
              롯데ON OpenAPI 문서의 상품 등록 endpoint와 공통 템플릿 정보를 저장합니다.
            </p>
          </div>
          <form action={saveUploadSettings} className="grid gap-3" noValidate>
            <label className="grid gap-2">
              <span className="text-sm font-medium">상품 등록 endpoint</span>
              <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={settings?.lotteon_product_endpoint ?? ""} name="lotteon_product_endpoint" placeholder="https://..." required />
            </label>
            <div className="grid gap-3 md:grid-cols-3">
              <label className="grid gap-2">
                <span className="text-sm font-medium">카테고리 코드</span>
                <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={settings?.lotteon_category_code ?? ""} name="lotteon_category_code" required />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium">배송 템플릿 번호</span>
                <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={settings?.lotteon_delivery_template_no ?? ""} name="lotteon_delivery_template_no" required />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium">반품 템플릿 번호</span>
                <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={settings?.lotteon_return_template_no ?? ""} name="lotteon_return_template_no" required />
              </label>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              <label className="grid gap-2">
                <span className="text-sm font-medium">원산지 코드</span>
                <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={settings?.lotteon_origin_code ?? "KR"} name="lotteon_origin_code" />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium">A/S 전화번호</span>
                <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={settings?.lotteon_as_phone ?? ""} name="lotteon_as_phone" required />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium">A/S 안내</span>
                <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={settings?.lotteon_as_guide ?? ""} name="lotteon_as_guide" required />
              </label>
            </div>
            <label className="grid gap-2">
              <span className="text-sm font-medium">추가 속성 JSON</span>
              <textarea className="min-h-[120px] rounded-md border border-zinc-300 px-3 py-2 font-mono text-sm outline-none focus:border-zinc-500" defaultValue={settings?.lotteon_extra_payload_json ?? ""} name="lotteon_extra_payload_json" placeholder='{"gift":"N"}' />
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
