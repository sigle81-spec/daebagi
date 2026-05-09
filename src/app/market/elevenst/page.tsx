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
  elevenst_api_key: string | null;
  elevenst_as_guide: string | null;
  elevenst_as_phone: string | null;
  elevenst_category_code: string | null;
  elevenst_extra_payload_json: string | null;
  elevenst_origin_code: string | null;
  elevenst_return_template_no: string | null;
  elevenst_seller_id: string | null;
  elevenst_shipping_template_no: string | null;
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
  redirect(`/market/elevenst?${searchParams.toString()}`);
}

async function getSettings() {
  const { data, error } = await supabase
    .from("settings")
    .select(
      [
        "elevenst_api_key",
        "elevenst_seller_id",
        "elevenst_category_code",
        "elevenst_shipping_template_no",
        "elevenst_return_template_no",
        "elevenst_origin_code",
        "elevenst_as_phone",
        "elevenst_as_guide",
        "elevenst_extra_payload_json",
      ].join(", "),
    )
    .eq("id", SETTINGS_ID)
    .maybeSingle();

  const settings = data as Settings | null;

  return {
    apiKey: String(settings?.elevenst_api_key ?? ""),
    error: error?.message ?? "",
    sellerId: String(settings?.elevenst_seller_id ?? ""),
    settings,
  };
}

async function saveSettings(formData: FormData) {
  "use server";

  const { settings: current } = await getSettings();
  const apiKeyInput = String(formData.get("elevenst_api_key") ?? "").trim();
  const sellerIdInput = String(formData.get("elevenst_seller_id") ?? "").trim();
  const apiKey = apiKeyInput || String(current?.elevenst_api_key ?? "");
  const sellerId = sellerIdInput || String(current?.elevenst_seller_id ?? "");

  const { error } = await supabase.from("settings").upsert({
    elevenst_api_key: apiKey,
    elevenst_seller_id: sellerId,
    id: SETTINGS_ID,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    redirectWithResult({ error: error.message, logs: ["11번가 설정 저장 실패", error.message] });
  }

  revalidatePath("/market/elevenst");
  redirectWithResult({
    logs: ["11번가 설정 저장 완료", "OPEN API KEY 값은 화면에 표시하지 않음"],
    success: "11번가 설정이 저장되었습니다.",
  });
}

async function saveUploadSettings(formData: FormData) {
  "use server";

  const { settings: current } = await getSettings();
  const categoryCode =
    String(formData.get("elevenst_category_code") ?? "").trim() ||
    String(current?.elevenst_category_code ?? "");
  const shippingTemplateNo =
    String(formData.get("elevenst_shipping_template_no") ?? "").trim() ||
    String(current?.elevenst_shipping_template_no ?? "");
  const returnTemplateNo =
    String(formData.get("elevenst_return_template_no") ?? "").trim() ||
    String(current?.elevenst_return_template_no ?? "");
  const originCode =
    String(formData.get("elevenst_origin_code") ?? "").trim() ||
    String(current?.elevenst_origin_code ?? "02");
  const asPhone =
    String(formData.get("elevenst_as_phone") ?? "").trim() ||
    String(current?.elevenst_as_phone ?? "");
  const asGuide =
    String(formData.get("elevenst_as_guide") ?? "").trim() ||
    String(current?.elevenst_as_guide ?? "");

  const { error } = await supabase.from("settings").upsert({
    elevenst_extra_payload_json:
      String(formData.get("elevenst_extra_payload_json") ?? "").trim() ||
      current?.elevenst_extra_payload_json ||
      null,
    elevenst_as_guide: asGuide,
    elevenst_as_phone: asPhone,
    elevenst_category_code: categoryCode,
    elevenst_origin_code: originCode,
    elevenst_return_template_no: returnTemplateNo,
    elevenst_shipping_template_no: shippingTemplateNo,
    id: SETTINGS_ID,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    redirectWithResult({
      error: error.message,
      logs: ["11번가 업로드 설정 저장 실패", error.message],
    });
  }

  revalidatePath("/market/elevenst");
  revalidatePath("/products/upload");
  redirectWithResult({
    logs: ["11번가 업로드 기본값 저장 완료"],
    success: "11번가 업로드 설정이 저장되었습니다.",
  });
}

async function authenticate() {
  "use server";

  const { apiKey, error, sellerId } = await getSettings();

  if (error) {
    redirectWithResult({ error, logs: ["11번가 설정 조회 실패", error] });
  }

  if (!apiKey || !sellerId) {
    redirectWithResult({
      error: "11번가 설정을 먼저 저장해 주세요.",
      logs: ["인증 준비 중단: OPEN API KEY 또는 셀러 ID 없음"],
    });
  }

  redirectWithResult({
    logs: [
      "11번가 인증 준비 완료",
      "OPEN API KEY 저장 상태 확인",
      "Seller API 승인 완료 상태인지 11번가 OPEN API CENTER에서 확인 필요",
      "다음 단계에서 11번가 주문/상품 endpoint를 연결",
    ],
    success: "11번가 인증 준비가 완료되었습니다.",
  });
}

function formatLogs(logs?: string) {
  return logs ? logs.split("\n").filter(Boolean) : ["아직 동기화 로그가 없습니다."];
}

export default async function ElevenstPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const { apiKey, error, sellerId, settings } = await getSettings();
  const logs = formatLogs(params.logs);
  const integrationSpec = marketIntegrationSpecs.elevenst;
  const configuredCount = getConfiguredFieldCount(
    settings,
    integrationSpec.requiredFields,
  );
  const missingFields = getMissingFieldLabels(settings, integrationSpec);

  return (
    <MarketPageFrame
      description="11번가 OPEN API CENTER에서 발급받은 키를 저장합니다."
      errorMessage={params.error || error}
      eyebrow="마켓 연동"
      helperText="인증 키와 업로드 템플릿을 분리해서 관리합니다. 카테고리와 템플릿 번호가 없으면 업로드를 시작하지 않습니다."
      logs={logs}
      successMessage={params.success}
      title="11번가 연동"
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
            <h2 className="text-xl font-semibold">11번가 API 설정</h2>
            <p className="mt-1 text-sm text-zinc-500">저장 상태: {apiKey && sellerId ? "저장됨" : "미저장"}</p>
          </div>
          <form action={saveSettings} className="grid gap-3" noValidate>
            <label className="grid gap-2">
              <span className="text-sm font-medium">OPEN API KEY</span>
              <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={apiKey} name="elevenst_api_key" placeholder="11번가 OPEN API KEY" type="password" />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium">셀러 ID</span>
              <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={sellerId} name="elevenst_seller_id" placeholder="11번가 셀러 ID" />
            </label>
            <div className="grid grid-cols-1 gap-3 sm:flex sm:flex-wrap">
              <button className="h-12 min-h-[48px] rounded-md bg-zinc-950 px-4 font-medium text-white hover:bg-zinc-800" type="submit">설정 저장</button>
              <button formAction={authenticate} className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-4 font-medium hover:bg-zinc-100" type="submit">인증 준비 확인</button>
            </div>
          </form>
        </section>
        <section className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-5">
            <h2 className="text-xl font-semibold">11번가 상품 업로드 기본값</h2>
            <p className="mt-1 text-sm text-zinc-500">
              11번가 상품 전송에 필요한 카테고리, 배송/반품 템플릿, A/S 정보를 저장합니다.
            </p>
          </div>
          <form action={saveUploadSettings} className="grid gap-3" noValidate>
            <div className="grid gap-3 md:grid-cols-3">
              <label className="grid gap-2">
                <span className="text-sm font-medium">카테고리 코드</span>
                <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={settings?.elevenst_category_code ?? ""} name="elevenst_category_code" required />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium">배송 템플릿 번호</span>
                <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={settings?.elevenst_shipping_template_no ?? ""} name="elevenst_shipping_template_no" required />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium">반품 템플릿 번호</span>
                <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={settings?.elevenst_return_template_no ?? ""} name="elevenst_return_template_no" required />
              </label>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              <label className="grid gap-2">
                <span className="text-sm font-medium">원산지 코드</span>
                <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={settings?.elevenst_origin_code ?? "02"} name="elevenst_origin_code" />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium">A/S 전화번호</span>
                <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={settings?.elevenst_as_phone ?? ""} name="elevenst_as_phone" required />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium">A/S 안내</span>
                <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={settings?.elevenst_as_guide ?? ""} name="elevenst_as_guide" required />
              </label>
            </div>
            <label className="grid gap-2">
              <span className="text-sm font-medium">추가 속성 JSON</span>
              <textarea
                className="min-h-32 rounded-md border border-zinc-300 px-3 py-2 outline-none focus:border-zinc-500"
                defaultValue={settings?.elevenst_extra_payload_json ?? ""}
                name="elevenst_extra_payload_json"
                placeholder='{"optionYn":"Y"}'
              />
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
