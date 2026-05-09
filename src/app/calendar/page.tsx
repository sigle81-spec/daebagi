import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";

type CalendarItem = {
  id: string;
  description: string | null;
  item_type: string;
  keywords: string[] | null;
  month: number;
  title: string;
};

type CalendarPageProps = {
  searchParams: Promise<{
    error?: string;
    month?: string;
    success?: string;
  }>;
};

const itemTypes = [
  { label: "월별 이슈", value: "issue" },
  { label: "시즌", value: "season" },
  { label: "기념일", value: "anniversary" },
  { label: "활성 키워드", value: "keyword" },
];

const defaultItems = [
  {
    description: "설날, 발렌타인데이, 겨울 방한 상품을 준비합니다.",
    item_type: "issue",
    keywords: ["설날", "발렌타인데이", "방한용품", "수면양말"],
    month: 1,
    title: "1월 소싱 포인트",
  },
  {
    description: "입학, 신학기, 봄 준비 상품을 점검합니다.",
    item_type: "season",
    keywords: ["신학기", "입학", "가방", "문구", "봄옷"],
    month: 2,
    title: "2월 신학기 준비",
  },
  {
    description: "가정의 달 선물과 여름 준비 상품을 확보합니다.",
    item_type: "anniversary",
    keywords: ["어버이날", "어린이날", "선물", "여름준비"],
    month: 5,
    title: "5월 가정의 달",
  },
];

export const dynamic = "force-dynamic";

function parseKeywords(value: FormDataEntryValue | null) {
  return String(value ?? "")
    .split(",")
    .map((keyword) => keyword.trim())
    .filter(Boolean);
}

function getTypeLabel(value: string) {
  return itemTypes.find((item) => item.value === value)?.label ?? value;
}

async function createCalendarItem(formData: FormData) {
  "use server";

  const title = String(formData.get("title") ?? "").trim();
  const month = Number(formData.get("month"));
  const itemType = String(formData.get("item_type") ?? "keyword").trim();

  if (!title) {
    redirect("/calendar?error=제목을 입력해 주세요.");
  }

  if (!Number.isFinite(month) || month < 1 || month > 12) {
    redirect("/calendar?error=월은 1부터 12 사이로 입력해 주세요.");
  }

  const { error } = await supabase.from("seller_calendar_items").insert({
    description: String(formData.get("description") ?? "").trim() || null,
    item_type: itemType,
    keywords: parseKeywords(formData.get("keywords")),
    month: Math.round(month),
    title,
  });

  if (error) {
    redirect(`/calendar?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath("/calendar");
  redirect(`/calendar?month=${month}&success=셀러 캘린더 항목이 등록되었습니다.`);
}

async function seedDefaultItems() {
  "use server";

  const { error } = await supabase
    .from("seller_calendar_items")
    .insert(defaultItems);

  if (error) {
    redirect(`/calendar?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath("/calendar");
  redirect("/calendar?success=기본 셀러 캘린더가 추가되었습니다.");
}

export default async function CalendarPage({ searchParams }: CalendarPageProps) {
  const params = await searchParams;
  const selectedMonth = Number(params.month ?? new Date().getMonth() + 1);
  const safeMonth =
    Number.isFinite(selectedMonth) && selectedMonth >= 1 && selectedMonth <= 12
      ? selectedMonth
      : new Date().getMonth() + 1;
  const { data, error } = await supabase
    .from("seller_calendar_items")
    .select("id, month, item_type, title, description, keywords")
    .eq("month", safeMonth)
    .order("item_type", { ascending: true });
  const items = (data ?? []) as CalendarItem[];

  return (
    <main className="px-4 py-6 sm:px-6 sm:py-8">
      <section className="mx-auto flex max-w-5xl flex-col gap-8">
        <div>
          <p className="text-sm font-medium text-emerald-700">소싱</p>
          <h1 className="mt-2 text-3xl font-semibold">셀러 캘린더</h1>
          <p className="mt-2 text-zinc-600">
            월별 이슈와 활성 키워드를 관리하고 상품 소싱에 활용합니다.
          </p>
        </div>

        {params.success ? (
          <p className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-700">
            {params.success}
          </p>
        ) : null}

        {params.error || error ? (
          <p className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
            에러: {params.error || error?.message}
          </p>
        ) : null}

        <div className="grid gap-3 rounded-lg border border-zinc-200 bg-white p-4 shadow-sm sm:grid-cols-6 md:grid-cols-12">
          {Array.from({ length: 12 }, (_, index) => index + 1).map((month) => (
            <a
              className={`flex h-12 min-h-[48px] items-center justify-center rounded-md border px-3 font-medium ${
                month === safeMonth
                  ? "border-emerald-600 bg-emerald-600 text-white"
                  : "border-zinc-300 hover:bg-zinc-100"
              }`}
              href={`/calendar?month=${month}`}
              key={month}
            >
              {month}월
            </a>
          ))}
        </div>

        <form
          action={createCalendarItem}
          className="grid gap-4 rounded-lg border border-zinc-200 bg-white p-4 shadow-sm sm:p-5"
        >
          <h2 className="text-xl font-semibold">캘린더 항목 추가</h2>
          <div className="grid gap-4 md:grid-cols-3">
            <label className="grid gap-2">
              <span className="text-sm font-medium">월</span>
              <input
                className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                defaultValue={safeMonth}
                max={12}
                min={1}
                name="month"
                type="number"
              />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium">구분</span>
              <select
                className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                defaultValue="keyword"
                name="item_type"
              >
                {itemTypes.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium">제목</span>
              <input
                className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                name="title"
                required
              />
            </label>
          </div>
          <label className="grid gap-2">
            <span className="text-sm font-medium">키워드</span>
            <input
              className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
              name="keywords"
              placeholder="쉼표로 구분: 선물, 여름, 가방"
            />
          </label>
          <label className="grid gap-2">
            <span className="text-sm font-medium">설명</span>
            <textarea
              className="min-h-[96px] resize-y rounded-md border border-zinc-300 px-3 py-2 outline-none focus:border-zinc-500"
              name="description"
            />
          </label>
          <div className="grid grid-cols-1 gap-3 sm:flex sm:flex-wrap">
            <button
              className="h-12 min-h-[48px] rounded-md bg-zinc-950 px-4 font-medium text-white hover:bg-zinc-800"
              type="submit"
            >
              항목 추가
            </button>
            <button
              className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-4 font-medium hover:bg-zinc-100"
              formAction={seedDefaultItems}
              type="submit"
            >
              기본 키워드 추가
            </button>
          </div>
        </form>

        <section className="grid gap-4">
          <h2 className="text-xl font-semibold">{safeMonth}월 소싱 정보</h2>
          {items.length === 0 ? (
            <p className="rounded-lg border border-zinc-200 bg-white p-4 text-zinc-600">
              등록된 월별 정보가 없습니다.
            </p>
          ) : (
            <ul className="grid gap-3 md:grid-cols-2">
              {items.map((item) => (
                <li
                  className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm"
                  key={item.id}
                >
                  <p className="text-sm font-medium text-emerald-700">
                    {getTypeLabel(item.item_type)}
                  </p>
                  <h3 className="mt-2 text-lg font-semibold">{item.title}</h3>
                  {item.description ? (
                    <p className="mt-2 text-sm text-zinc-600">
                      {item.description}
                    </p>
                  ) : null}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {(item.keywords ?? []).map((keyword) => (
                      <a
                        className="rounded-full bg-zinc-100 px-3 py-1 text-sm text-zinc-700 hover:bg-emerald-50 hover:text-emerald-700"
                        href={`/products?success=${encodeURIComponent(
                          `${keyword} 키워드로 상품을 수집해 보세요.`,
                        )}`}
                        key={keyword}
                      >
                        {keyword}
                      </a>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </section>
    </main>
  );
}
