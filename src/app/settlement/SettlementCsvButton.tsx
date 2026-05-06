"use client";

type CsvRow = {
  fee: number;
  month: string;
  netProfit: number;
  orderCount: number;
  revenue: number;
  shipping: number;
  sourceCost: number;
};

type SettlementCsvButtonProps = {
  rows: CsvRow[];
};

function escapeCsvValue(value: string | number) {
  const text = String(value);

  if (text.includes(",") || text.includes("\"") || text.includes("\n")) {
    return `"${text.replaceAll("\"", "\"\"")}"`;
  }

  return text;
}

export default function SettlementCsvButton({
  rows,
}: SettlementCsvButtonProps) {
  function downloadCsv() {
    const header = [
      "월",
      "주문수",
      "총매출",
      "수수료",
      "배송비",
      "원가",
      "순수익",
    ];
    const body = rows.map((row) => [
      row.month,
      row.orderCount,
      row.revenue,
      row.fee,
      row.shipping,
      row.sourceCost,
      row.netProfit,
    ]);
    const csv = [header, ...body]
      .map((row) => row.map(escapeCsvValue).join(","))
      .join("\n");
    const blob = new Blob([`\uFEFF${csv}`], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "daebagi-settlement.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <button
      className="h-12 min-h-[48px] w-full rounded-md bg-zinc-950 px-4 text-sm font-medium text-white hover:bg-zinc-800 sm:w-auto"
      onClick={downloadCsv}
      type="button"
    >
      CSV 다운로드
    </button>
  );
}
