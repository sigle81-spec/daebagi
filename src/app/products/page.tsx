import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import ProductForm from "./ProductForm";
import ProductFilters from "./ProductFilters";

type Product = {
  id: string;
  name: string;
  price: number;
  origin_price_usd: number | null;
  sale_price_krw: number | null;
  status: string;
  memo: string | null;
  created_at: string;
};

type Settings = {
  exchange_rate: number;
  fee_rate: number;
  ship_domestic: number;
};

type ProductsPageProps = {
  searchParams: Promise<{
    error?: string;
    success?: string;
  }>;
};

const defaultSettings: Settings = {
  exchange_rate: 1350,
  fee_rate: 0.05,
  ship_domestic: 3500,
};

export const dynamic = "force-dynamic";

function calculateSalePrice(originPriceUsd: number, settings: Settings) {
  const basePriceKrw = originPriceUsd * settings.exchange_rate;

  return Math.round(
    basePriceKrw * 1.1 +
      settings.ship_domestic +
      basePriceKrw * settings.fee_rate,
  );
}

async function getSettings() {
  const { data } = await supabase
    .from("settings")
    .select("exchange_rate, fee_rate, ship_domestic")
    .limit(1)
    .maybeSingle();

  return (data as Settings | null) ?? defaultSettings;
}

async function createProduct(formData: FormData) {
  "use server";

  const name = String(formData.get("name") ?? "").trim();
  const originPriceUsdText = String(
    formData.get("origin_price_usd") ?? "",
  ).trim();
  const status = String(formData.get("status") ?? "active").trim();
  const memo = String(formData.get("memo") ?? "").trim();

  if (!name) {
    redirect("/products?error=상품명을 입력해 주세요.");
  }

  const originPriceUsd = Number(originPriceUsdText);

  if (!Number.isFinite(originPriceUsd) || originPriceUsd < 0) {
    redirect("/products?error=원가 USD는 0 이상의 숫자로 입력해 주세요.");
  }

  const settings = await getSettings();
  const salePriceKrw = calculateSalePrice(originPriceUsd, settings);

  const { error } = await supabase.from("products").insert({
    name,
    price: salePriceKrw,
    origin_price_usd: originPriceUsd,
    sale_price_krw: salePriceKrw,
    status,
    memo: memo || null,
  });

  if (error) {
    redirect(`/products?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath("/products");
  redirect("/products?success=상품이 등록되었습니다.");
}

export default async function ProductsPage({
  searchParams,
}: ProductsPageProps) {
  const params = await searchParams;
  const settings = await getSettings();
  const { data, error } = await supabase
    .from("products")
    .select(
      "id, name, price, origin_price_usd, sale_price_krw, status, memo, created_at",
    )
    .order("created_at", { ascending: false });

  const products = (data ?? []) as Product[];

  return (
    <main className="px-4 py-6 sm:px-6 sm:py-8">
      <section className="mx-auto flex max-w-5xl flex-col gap-8">
        <div>
          <p className="text-sm font-medium text-emerald-700">상품 관리</p>
          <h1 className="mt-2 text-3xl font-semibold">상품 관리</h1>
          <p className="mt-2 text-zinc-600">
            원가를 입력하면 설정값으로 판매가를 자동 계산합니다.
          </p>
        </div>

        <ProductForm
          action={createProduct}
          exchangeRate={settings.exchange_rate}
          feeRate={settings.fee_rate}
          shipDomestic={settings.ship_domestic}
        />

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
