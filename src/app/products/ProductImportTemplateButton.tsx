"use client";

const templateRows = [
  [
    "market",
    "platform",
    "url",
    "name",
    "origin_price_usd",
    "brand",
    "category",
    "group_name",
    "image_url",
    "attachment_name",
    "attachment_url",
    "memo",
    "product_code",
    "option_name",
    "seller_code",
  ],
  [
    "taobao",
    "taobao",
    "https://item.taobao.com/item.htm?id=123",
    "타오바오 샘플 상품",
    "12.5",
    "",
    "의류",
    "여름 1차",
    "https://example.com/image.jpg",
    "상세페이지.pdf",
    "https://example.com/detail.pdf",
    "엑셀 등록 샘플",
    "TB-123",
    "화이트",
    "TB-SKU-01",
  ],
  [
    "amazon_us",
    "amazon_us",
    "https://www.amazon.com/dp/B000000",
    "Amazon sample",
    "24.9",
    "Sample Brand",
    "생활용품",
    "미국소싱",
    "",
    "manual.pdf",
    "https://example.com/manual.pdf",
    "미국 아마존 수집",
    "AMZ-B000000",
    "Default",
    "AMZ-SKU-01",
  ],
  [
    "taobao",
    "taobao",
    "https://item.taobao.com/item.htm?id=789",
    "추가 샘플 상품",
    "8.1",
    "",
    "잡화",
    "신규기획",
    "",
    "spec.pdf",
    "https://example.com/spec.pdf",
    "시장별 예시",
    "TB-789",
    "기본형",
    "TB-SKU-02",
  ],
];

export default function ProductImportTemplateButton() {
  function downloadTemplate() {
    const tsv = templateRows.map((row) => row.join("\t")).join("\n");
    const blob = new Blob([`\uFEFF${tsv}`], {
      type: "text/tab-separated-values;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "daebagi-product-import-template.tsv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <button
      className="h-12 min-h-[48px] w-full rounded-md border border-zinc-300 px-4 font-medium hover:bg-zinc-100 sm:w-fit"
      onClick={downloadTemplate}
      type="button"
    >
      수집 템플릿 다운로드
    </button>
  );
}
