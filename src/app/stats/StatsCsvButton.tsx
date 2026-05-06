"use client";

type CsvRow = {
  category: string;
  label: string;
  value: number;
};

type StatsCsvButtonProps = {
  rows: CsvRow[];
};

function escapeCsvValue(value: string | number) {
  const text = String(value);

  if (text.includes(",") || text.includes("\"") || text.includes("\n")) {
    return `"${text.replaceAll("\"", "\"\"")}"`;
  }

  return text;
}

export default function StatsCsvButton({ rows }: StatsCsvButtonProps) {
  function downloadCsv() {
    const header = ["구분", "항목", "값"];
    const body = rows.map((row) => [row.category, row.label, row.value]);
    const csv = [header, ...body]
      .map((row) => row.map(escapeCsvValue).join(","))
      .join("\n");
    const blob = new Blob([`\uFEFF${csv}`], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "daebagi-stats.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <button
      className="h-12 min-h-[48px] w-full rounded-md bg-zinc-950 px-4 text-sm font-medium text-white hover:bg-zinc-800 sm:w-auto"
      onClick={downloadCsv}
      type="button"
    >
      CSV 전체 내보내기
    </button>
  );
}
