import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";

const SETTINGS_ID = "00000000-0000-0000-0000-000000000001";

type Settings = {
  id: string;
  exchange_rate: number;
  fee_rate: number;
  ship_domestic: number;
  ship_intl: number;
  customs_number: string | null;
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
  updated_at: "",
};

export const dynamic = "force-dynamic";

async function saveSettings(formData: FormData) {
  "use server";

  const exchangeRate = Number(formData.get("exchange_rate"));
  const feeRate = Number(formData.get("fee_rate"));
  const shipDomestic = Number(formData.get("ship_domestic"));
  const shipIntl = Number(formData.get("ship_intl"));
  const customsNumber = String(formData.get("customs_number") ?? "").trim();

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
    customs_number: customsNumber || null,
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
      "id, exchange_rate, fee_rate, ship_domestic, ship_intl, customs_number, updated_at",
    )
    .eq("id", SETTINGS_ID)
    .single();

  const settings = (data as Settings | null) ?? defaultSettings;

  return (
    <main className="px-4 py-6 sm:px-6 sm:py-8">
      <section className="mx-auto flex max-w-5xl flex-col gap-8">
        <div>
          <p className="text-sm font-medium text-emerald-700">설정</p>
          <h1 className="mt-2 text-3xl font-semibold">운영 설정</h1>
          <p className="mt-2 text-zinc-600">
            가격 계산과 주문 처리에 사용할 기본 값을 관리합니다.
          </p>
        </div>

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

        <form
          action={saveSettings}
          className="flex flex-col space-y-2 rounded-lg border border-zinc-200 bg-white p-4 shadow-sm sm:p-5"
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
