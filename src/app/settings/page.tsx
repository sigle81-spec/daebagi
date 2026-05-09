import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { parseWarningKeywords } from "../products/warningKeywords";
import {
  getConfiguredFieldCount,
  getMissingFieldLabels,
  marketIntegrationSpecs,
} from "../market/marketIntegrationSpec";

const SETTINGS_ID = "00000000-0000-0000-0000-000000000001";

type Settings = {
  id: string;
  exchange_rate: number;
  fee_rate: number;
  ship_domestic: number;
  ship_intl: number;
  customs_number: string | null;
  warning_keywords: string | null;
  updated_at: string;
};

type SettingsPageProps = {
  searchParams: Promise<{
    error?: string;
    success?: string;
  }>;
};

const defaultSettings: Settings = {
  id: SETTINGS_ID,
  exchange_rate: 1350,
  fee_rate: 0.05,
  ship_domestic: 3500,
  ship_intl: 15000,
  customs_number: "",
  warning_keywords: "",
  updated_at: "",
};

export const dynamic = "force-dynamic";

async function saveSettings(formData: FormData) {
  "use server";

  const { data: currentData } = await supabase
    .from("settings")
    .select(
      "exchange_rate, fee_rate, ship_domestic, ship_intl, customs_number, warning_keywords",
    )
    .eq("id", SETTINGS_ID)
    .maybeSingle();
  const current = (currentData as Settings | null) ?? defaultSettings;
  const exchangeRateRaw = String(formData.get("exchange_rate") ?? "").trim();
  const feeRateRaw = String(formData.get("fee_rate") ?? "").trim();
  const shipDomesticRaw = String(formData.get("ship_domestic") ?? "").trim();
  const shipIntlRaw = String(formData.get("ship_intl") ?? "").trim();
  const customsNumber = String(formData.get("customs_number") ?? "").trim();
  const warningKeywords = String(formData.get("warning_keywords") ?? "").trim();
  const exchangeRate = exchangeRateRaw
    ? Number(exchangeRateRaw)
    : current.exchange_rate;
  const feeRate = feeRateRaw ? Number(feeRateRaw) : current.fee_rate;
  const shipDomestic = shipDomesticRaw
    ? Number(shipDomesticRaw)
    : current.ship_domestic;
  const shipIntl = shipIntlRaw ? Number(shipIntlRaw) : current.ship_intl;

  if (
    !Number.isFinite(exchangeRate) ||
    !Number.isFinite(feeRate) ||
    !Number.isFinite(shipDomestic) ||
    !Number.isFinite(shipIntl)
  ) {
    redirect("/settings?error=숫자 값을 올바르게 입력해 주세요.");
  }

  if (exchangeRate <= 0 || feeRate < 0 || shipDomestic < 0 || shipIntl < 0) {
    redirect("/settings?error=설정 값은 0 이상의 숫자로 입력해 주세요.");
  }

  const { error } = await supabase.from("settings").upsert({
    id: SETTINGS_ID,
    exchange_rate: exchangeRate,
    fee_rate: feeRate,
    ship_domestic: Math.round(shipDomestic),
    ship_intl: Math.round(shipIntl),
    customs_number: customsNumber || current.customs_number || null,
    warning_keywords: warningKeywords || current.warning_keywords || null,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    redirect(`/settings?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath("/settings");
  redirect("/settings?success=설정이 저장되었습니다.");
}

export default async function SettingsPage({
  searchParams,
}: SettingsPageProps) {
  const params = await searchParams;
  const { data, error } = await supabase
    .from("settings")
    .select(
      "id, exchange_rate, fee_rate, ship_domestic, ship_intl, customs_number, warning_keywords, updated_at",
    )
    .eq("id", SETTINGS_ID)
    .maybeSingle();

  const settings = (data as Settings | null) ?? defaultSettings;
  const isDefaultRow = !data;
  const marketStatusCards = Object.values(marketIntegrationSpecs).map((spec) => {
    const configuredCount = getConfiguredFieldCount(settings, spec.requiredFields);
    const missingFields = getMissingFieldLabels(settings, spec);

    return {
      authType: spec.authType,
      configuredCount,
      href: `/market/${spec.slug}`,
      missingFields,
      ready: configuredCount >= spec.requiredFields.length,
      requiredCount: spec.requiredFields.length,
      title: spec.title,
    };
  });

  return (
    <main className="px-4 py-6 sm:px-6 sm:py-8">
      <section className="mx-auto flex max-w-5xl flex-col gap-8">
        <div>
          <p className="text-sm font-medium text-emerald-700">설정</p>
          <h1 className="mt-2 text-3xl font-semibold">운영 설정</h1>
          <p className="mt-2 text-zinc-600">
            가격 계산과 주문 처리에 사용할 기본 값을 관리합니다.
          </p>
          <p className="mt-2 text-sm text-zinc-500">
            싱글톤 한 줄만 사용합니다. 값이 비어 있으면 기본값으로 표시하고, 저장하면
            같은 행을 갱신합니다.
          </p>
        </div>

        {isDefaultRow ? (
          <p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-800">
            설정값이 아직 없습니다. 기본값을 보여주고 있으며, 저장하면 이 화면 값이
            실제 설정으로 들어갑니다.
          </p>
        ) : null}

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

        {error ? (
          <p className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
            설정 조회 에러:{" "}
            {error.message || "Supabase 연결 정보를 확인해 주세요."}
          </p>
        ) : null}

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "환율", value: `${settings.exchange_rate.toLocaleString()}원` },
            { label: "수수료율", value: String(settings.fee_rate) },
            { label: "국내배송비", value: `${settings.ship_domestic.toLocaleString()}원` },
            { label: "국제배송비", value: `${settings.ship_intl.toLocaleString()}원` },
            {
              label: "금칙어",
              value: settings.warning_keywords
                ? `${parseWarningKeywords(settings.warning_keywords).length.toLocaleString()}개`
                : "0개",
            },
          ].map((item) => (
            <article className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm" key={item.label}>
              <p className="text-sm text-zinc-500">{item.label}</p>
              <p className="mt-2 text-2xl font-semibold">{item.value}</p>
            </article>
          ))}
        </section>

        <section className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold">마켓 연동 상태</h2>
              <p className="mt-1 text-sm text-zinc-500">
                키를 넣는 화면이 아니라, 실제 실행 가능 여부를 한눈에 보는 구역입니다.
              </p>
            </div>
            <p className="text-sm text-zinc-500">
              필수값이 모두 채워진 마켓만 실제 업로드/동기화가 가능합니다.
            </p>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {marketStatusCards.map((card) => (
              <article
                className="rounded-lg border border-zinc-200 bg-zinc-50 p-4"
                key={card.title}
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-sm font-medium text-zinc-500">마켓</p>
                    <h3 className="mt-1 text-lg font-semibold">{card.title}</h3>
                    <p className="mt-1 text-sm text-zinc-600">
                      인증 방식: {card.authType}
                    </p>
                  </div>
                  <span
                    className={`inline-flex h-10 items-center rounded-full px-3 text-sm font-medium ${
                      card.ready
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    {card.ready ? "실행 가능" : "값 부족"}
                  </span>
                </div>
                <p className="mt-3 text-sm text-zinc-600">
                  {card.configuredCount}/{card.requiredCount}개 설정됨
                </p>
                {card.missingFields.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {card.missingFields.map((field) => (
                      <span
                        className="inline-flex rounded-full bg-white px-3 py-1 text-xs text-zinc-600"
                        key={field}
                      >
                        {field}
                      </span>
                    ))}
                  </div>
                ) : null}
                <Link
                  className="mt-4 inline-flex h-12 min-h-[48px] items-center rounded-md border border-zinc-300 px-4 text-sm font-medium hover:bg-zinc-100"
                  href={card.href}
                >
                  설정 화면 열기
                </Link>
              </article>
            ))}
          </div>
        </section>

        <form
          action={saveSettings}
          className="flex flex-col space-y-2 rounded-lg border border-zinc-200 bg-white p-4 shadow-sm sm:p-5"
          noValidate
        >
          <label className="grid gap-2">
            <span className="text-sm font-medium">환율</span>
            <input
              className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
              defaultValue={settings.exchange_rate}
              min="1"
              name="exchange_rate"
              required
              step="0.01"
              type="number"
            />
          </label>

          <label className="grid gap-2">
            <span className="text-sm font-medium">수수료율</span>
            <input
              className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
              defaultValue={settings.fee_rate}
              min="0"
              name="fee_rate"
              required
              step="0.001"
              type="number"
            />
          </label>

          <label className="grid gap-2">
            <span className="text-sm font-medium">국내배송비</span>
            <input
              className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
              defaultValue={settings.ship_domestic}
              min="0"
              name="ship_domestic"
              required
              step="1"
              type="number"
            />
          </label>

          <label className="grid gap-2">
            <span className="text-sm font-medium">국제배송비</span>
            <input
              className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
              defaultValue={settings.ship_intl}
              min="0"
              name="ship_intl"
              required
              step="1"
              type="number"
            />
          </label>

          <label className="grid gap-2">
            <span className="text-sm font-medium">통관번호</span>
            <input
              className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
              defaultValue={settings.customs_number ?? ""}
              name="customs_number"
              placeholder="개인통관고유부호"
            />
          </label>

          <label className="grid gap-2">
            <span className="text-sm font-medium">금칙어</span>
            <textarea
              className="min-h-[96px] resize-y rounded-md border border-zinc-300 px-3 py-2 outline-none focus:border-zinc-500"
              defaultValue={settings.warning_keywords ?? ""}
              name="warning_keywords"
              placeholder="예: 공구, 성인, 의약품"
              rows={3}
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
    </main>
  );
}
