type SummaryItem = {
  label: string;
  note?: string;
  tone?: "default" | "emerald" | "amber" | "red" | "blue" | "zinc";
  value: string;
};

type ProductSummaryCardsProps = {
  columns?: string;
  items: SummaryItem[];
};

function getToneClasses(tone: SummaryItem["tone"]) {
  if (tone === "emerald") return "bg-emerald-50 text-emerald-700";
  if (tone === "amber") return "bg-amber-50 text-amber-700";
  if (tone === "red") return "bg-red-50 text-red-700";
  if (tone === "blue") return "bg-blue-50 text-blue-700";
  if (tone === "zinc") return "bg-zinc-100 text-zinc-700";

  return "bg-white text-zinc-900";
}

export default function ProductSummaryCards({
  columns = "grid-cols-1 sm:grid-cols-2 xl:grid-cols-4",
  items,
}: ProductSummaryCardsProps) {
  return (
    <section className={`grid gap-3 ${columns}`}>
      {items.map((item) => (
        <div
          className="rounded-lg border border-zinc-200 bg-white p-3 shadow-sm sm:p-4"
          key={item.label}
        >
          <p className="text-sm text-zinc-500">{item.label}</p>
          <p
            className={`mt-2 text-xl font-semibold sm:text-2xl ${getToneClasses(item.tone)}`}
          >
            {item.value}
          </p>
          {item.note ? (
            <p className="mt-2 text-sm leading-relaxed text-zinc-500">
              {item.note}
            </p>
          ) : null}
        </div>
      ))}
    </section>
  );
}
