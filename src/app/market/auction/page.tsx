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
  auction_api_key: string | null;
  auction_as_guide: string | null;
  auction_as_phone: string | null;
  auction_category_code: string | null;
  auction_delivery_template_no: string | null;
  auction_origin_code: string | null;
  auction_product_endpoint: string | null;
  auction_extra_payload_json: string | null;
  auction_return_template_no: string | null;
  auction_seller_id: string | null;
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
  redirect(`/market/auction?${searchParams.toString()}`);
}

async function getSettings() {
  const { data, error } = await supabase
    .from("settings")
    .select(
      [
        "auction_api_key",
        "auction_seller_id",
        "auction_product_endpoint",
        "auction_category_code",
        "auction_delivery_template_no",
        "auction_return_template_no",
        "auction_origin_code",
        "auction_as_phone",
        "auction_as_guide",
        "auction_extra_payload_json",
      ].join(", "),
    )
    .eq("id", SETTINGS_ID)
    .maybeSingle();

  const settings = data as Settings | null;

  return {
    apiKey: String(settings?.auction_api_key ?? ""),
    error: error?.message ?? "",
    settings,
    sellerId: String(settings?.auction_seller_id ?? ""),
  };
}

async function saveSettings(formData: FormData) {
  "use server";

  const { settings: current } = await getSettings();
  const apiKeyInput = String(formData.get("auction_api_key") ?? "").trim();
  const sellerIdInput = String(formData.get("auction_seller_id") ?? "").trim();
  const apiKey = apiKeyInput || String(current?.auction_api_key ?? "");
  const sellerId = sellerIdInput || String(current?.auction_seller_id ?? "");

  const { error } = await supabase.from("settings").upsert({
    auction_api_key: apiKey,
    auction_seller_id: sellerId,
    id: SETTINGS_ID,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    redirectWithResult({ error: error.message, logs: ["옥션 설정 저장 실패", error.message] });
  }

  revalidatePath("/market/auction");
  redirectWithResult({
    logs: ["옥션 설정 저장 완료", "API 키 값은 화면에 표시하지 않음"],
    success: "옥션 설정이 저장되었습니다.",
  });
}

async function saveUploadSettings(formData: FormData) {
  "use server";

  const { settings: current } = await getSettings();
  const endpoint =
    String(formData.get("auction_product_endpoint") ?? "").trim() ||
    String(current?.auction_product_endpoint ?? "");
  const categoryCode =
    String(formData.get("auction_category_code") ?? "").trim() ||
    String(current?.auction_category_code ?? "");
  const deliveryTemplateNo =
    String(formData.get("auction_delivery_template_no") ?? "").trim() ||
    String(current?.auction_delivery_template_no ?? "");
  const returnTemplateNo =
    String(formData.get("auction_return_template_no") ?? "").trim() ||
    String(current?.auction_return_template_no ?? "");
  const originCode =
    String(formData.get("auction_origin_code") ?? "").trim() ||
    String(current?.auction_origin_code ?? "KR");
  const asPhone =
    String(formData.get("auction_as_phone") ?? "").trim() ||
    String(current?.auction_as_phone ?? "");
  const asGuide =
    String(formData.get("auction_as_guide") ?? "").trim() ||
    String(current?.auction_as_guide ?? "");
  const extraPayloadJson = String(
    formData.get("auction_extra_payload_json") ?? "",
  ).trim();

  const { error } = await supabase.from("settings").upsert({
    auction_as_guide: asGuide,
    auction_as_phone: asPhone,
    auction_category_code: categoryCode,
    auction_delivery_template_no: deliveryTemplateNo,
    auction_extra_payload_json:
      extraPayloadJson || current?.auction_extra_payload_json || null,
    auction_origin_code: originCode,
    auction_product_endpoint: endpoint,
    auction_return_template_no: returnTemplateNo,
    id: SETTINGS_ID,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    redirectWithResult({
      error: error.message,
      logs: ["옥션 업로드 설정 저장 실패", error.message],
    });
  }

  revalidatePath("/market/auction");
  revalidatePath("/products/upload");
  redirectWithResult({
    logs: ["옥션 업로드 기본값 저장 완료"],
    success: "옥션 업로드 설정이 저장되었습니다.",
  });
}

async function authenticate() {
  "use server";

  const { apiKey, error, sellerId } = await getSettings();

  if (error) {
    redirectWithResult({ error, logs: ["옥션 설정 조회 실패", error] });
  }

  if (!apiKey || !sellerId) {
    redirectWithResult({
      error: "옥션 설정을 먼저 저장해 주세요.",
      logs: ["인증 준비 중단: API 키 또는 판매자 ID 없음"],
    });
  }

  redirectWithResult({
    logs: [
      "옥션 인증 준비 완료",
      "ESM Plus 기반 키/판매자 ID 저장 상태 확인",
      "다음 단계에서 옥션 주문/상품 endpoint를 연결",
    ],
    success: "옥션 인증 준비가 완료되었습니다.",
  });
}

function formatLogs(logs?: string) {
  return logs ? logs.split("\n").filter(Boolean) : ["아직 동기화 로그가 없습니다."];
}

export default async function AuctionPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const { apiKey, error, sellerId, settings } = await getSettings();
  const logs = formatLogs(params.logs);
  const integrationSpec = marketIntegrationSpecs.auction;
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
      helperText="옥션도 G마켓과 같은 패턴으로 설정합니다. 필수 endpoint와 템플릿 값이 없으면 업로드하지 않습니다."
      logs={logs}
      successMessage={params.success}
      title="옥션 연동"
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
            <h2 className="text-xl font-semibold">옥션 API 설정</h2>
            <p className="mt-1 text-sm text-zinc-500">저장 상태: {apiKey && sellerId ? "저장됨" : "미저장"}</p>
          </div>
          <form action={saveSettings} className="grid gap-3" noValidate>
            <label className="grid gap-2">
              <span className="text-sm font-medium">API 키</span>
              <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={apiKey} name="auction_api_key" placeholder="옥션 API 키" type="password" />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium">판매자 ID</span>
              <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={sellerId} name="auction_seller_id" placeholder="옥션 판매자 ID" />
            </label>
            <div className="grid grid-cols-1 gap-3 sm:flex sm:flex-wrap">
              <button className="h-12 min-h-[48px] rounded-md bg-zinc-950 px-4 font-medium text-white hover:bg-zinc-800" type="submit">설정 저장</button>
              <button formAction={authenticate} className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-4 font-medium hover:bg-zinc-100" type="submit">인증 준비 확인</button>
            </div>
          </form>
        </section>
        <section className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-5">
            <h2 className="text-xl font-semibold">옥션 상품 업로드 기본값</h2>
            <p className="mt-1 text-sm text-zinc-500">
              옥션 ESM Plus의 상품 등록 endpoint와 공통 템플릿 정보를 저장합니다.
            </p>
            <p className="mt-2 text-sm text-amber-700">
              옥션도 카테고리별 필수 정보와 상품고시정보가 추가로 필요할 수 있습니다.
            </p>
          </div>
          <form action={saveUploadSettings} className="grid gap-3" noValidate>
            <label className="grid gap-2">
              <span className="text-sm font-medium">상품 등록 endpoint</span>
              <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={settings?.auction_product_endpoint ?? ""} name="auction_product_endpoint" placeholder="https://..." required />
            </label>
            <div className="grid gap-3 md:grid-cols-3">
              <label className="grid gap-2">
                <span className="text-sm font-medium">카테고리 코드</span>
                <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={settings?.auction_category_code ?? ""} name="auction_category_code" required />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium">배송 템플릿 번호</span>
                <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={settings?.auction_delivery_template_no ?? ""} name="auction_delivery_template_no" required />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium">반품 템플릿 번호</span>
                <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={settings?.auction_return_template_no ?? ""} name="auction_return_template_no" required />
              </label>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              <label className="grid gap-2">
                <span className="text-sm font-medium">원산지 코드</span>
                <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={settings?.auction_origin_code ?? "KR"} name="auction_origin_code" />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium">A/S 전화번호</span>
                <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={settings?.auction_as_phone ?? ""} name="auction_as_phone" required />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium">A/S 안내</span>
                <input className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500" defaultValue={settings?.auction_as_guide ?? ""} name="auction_as_guide" required />
              </label>
            </div>
            <label className="grid gap-2">
              <span className="text-sm font-medium">추가 속성 JSON</span>
              <textarea className="min-h-[120px] rounded-md border border-zinc-300 px-3 py-2 font-mono text-sm outline-none focus:border-zinc-500" defaultValue={settings?.auction_extra_payload_json ?? ""} name="auction_extra_payload_json" placeholder='{"gift":"N"}' />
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
