"use client";

import { useMemo, useState } from "react";
import FileUploadField from "./FileUploadField";
import ProductImportTemplateButton from "./ProductImportTemplateButton";
import { buildWarningText, findWarningKeywords } from "./warningKeywords";

type ProductImportFormProps = {
  action: (formData: FormData) => void;
  warningKeywords?: string[];
};

const markets = [
  { label: "엑셀 열의 market 사용", value: "" },
  { label: "Taobao", value: "taobao" },
  { label: "Tmall", value: "tmall" },
  { label: "AliExpress", value: "aliexpress" },
  { label: "1688", value: "1688" },
  { label: "VVIC", value: "vvic" },
  { label: "Taoworld", value: "taoworld" },
  { label: "Amazon 미국", value: "amazon_us" },
];

const sampleRows = [
  "market\turl\tname\torigin_price_usd\tbrand\tcategory\tgroup_name\timage_url\tattachment_name\tattachment_url\tmemo\tplatform\tproduct_code\toption_name\tseller_code",
  "taobao\thttps://item.taobao.com/item.htm?id=123\t타오바오 샘플 상품\t12.5\t\t의류\t여름 1차\thttps://example.com/image.jpg\t상세페이지.pdf\thttps://example.com/detail.pdf\t엑셀 복사 샘플\ttaobao\tTB-123\t화이트\tTB-SKU-01",
  "tmall\thttps://detail.tmall.com/item.htm?id=456\tTmall 샘플 상품\t18.8\t\t생활용품\t생활 1차\t\t이미지.zip\thttps://example.com/images.zip\t티몰 수집\ttmall\tTM-456\t블랙\tTM-SKU-01",
  "aliexpress\thttps://www.aliexpress.com/item/100500\tAliExpress 샘플 상품\t9.9\t\t잡화\t소싱 후보\t\t제품설명.pdf\thttps://example.com/spec.pdf\t알리 수집\taliexpress\tAE-100500\tFREE\tAE-SKU-01",
  "1688\thttps://detail.1688.com/offer/789.html\t1688 샘플 상품\t6.4\t\t도매\t도매 소싱\t\t도면.jpg\thttps://example.com/drawing.jpg\t1688 수집\t1688\tA-789\t기본형\t1688-01",
  "vvic\thttps://www.vvic.com/item/111\tVVIC 샘플 상품\t7.2\t\t의류\t여성복\t\t사이즈표.xlsx\thttps://example.com/size.xlsx\tVVIC 수집\tvvic\tVV-111\tM\tVVIC-01",
  "taoworld\thttps://www.taoworld.com/item/222\tTaoworld 샘플 상품\t11.3\t\t패션\t신규기획\t\t주의사항.txt\thttps://example.com/notice.txt\t타오월드 수집\ttaoworld\tTW-222\tL\tTW-01",
  "amazon_us\thttps://www.amazon.com/dp/B000000\tAmazon sample\t24.9\tSample Brand\t생활용품\t미국소싱\t\tmanual.pdf\thttps://example.com/manual.pdf\t미국 아마존 수집\tamazon_us\tAMZ-B000000\tDefault\tAMZ-SKU-01",
].join("\n");

export default function ProductImportForm({
  action,
  warningKeywords = [],
}: ProductImportFormProps) {
  const [text, setText] = useState("");
  const warningMatches = useMemo(
    () => findWarningKeywords(text, warningKeywords),
    [text, warningKeywords],
  );
  const rowCount = useMemo(() => {
    const lines = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    return lines.length > 0 ? Math.max(lines.length - 1, 0) : 0;
  }, [text]);

  function loadSampleRows() {
    setText(sampleRows);
  }

  function clearRows() {
    setText("");
  }

  return (
    <section className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-5">
        <p className="text-sm font-medium text-emerald-700">신규상품 등록</p>
        <h2 className="mt-2 text-xl font-semibold">엑셀 URL 수집 등록</h2>
        <p className="mt-2 text-sm text-zinc-600">
          Excel에서 표를 복사해 붙여넣거나 CSV/TSV 파일을 업로드합니다.
        </p>
      </div>

      <form action={action} encType="multipart/form-data" className="grid gap-4">
        {warningMatches.length > 0 ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-800">
            <p className="font-medium">금칙어 경고</p>
            <p className="mt-1 text-sm">
              붙여넣기 내용에 경고 단어가 포함되어 있습니다:{" "}
              {buildWarningText(warningMatches)}
            </p>
          </div>
        ) : null}

        <label className="grid gap-2">
          <span className="text-sm font-medium">기본 수집처</span>
          <select
            className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
            name="default_market"
          >
            {markets.map((market) => (
              <option key={market.value || "auto"} value={market.value}>
                {market.label}
              </option>
            ))}
          </select>
        </label>

        <FileUploadField
          accept=".csv,.tsv,text/csv,text/tab-separated-values,text/plain"
          description="CSV 또는 TSV 파일만 업로드합니다."
          label="CSV 파일"
          name="product_file"
        />

        <label className="grid gap-2">
          <span className="text-sm font-medium">엑셀 붙여넣기</span>
          <textarea
            className="min-h-[180px] resize-y rounded-md border border-zinc-300 px-3 py-2 font-mono text-sm outline-none focus:border-zinc-500"
            name="product_rows"
            onChange={(event) => setText(event.target.value)}
            placeholder={sampleRows}
            value={text}
          />
        </label>

        <div className="flex flex-wrap gap-3">
          <button
            className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-4 font-medium hover:bg-zinc-100"
            onClick={loadSampleRows}
            type="button"
          >
            예시 불러오기
          </button>
          <button
            className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-4 font-medium hover:bg-zinc-100"
            onClick={clearRows}
            type="button"
          >
            비우기
          </button>
          <p className="flex items-center text-sm text-zinc-500">
            현재 {rowCount.toLocaleString()}개 행 입력됨
          </p>
        </div>

        <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-600">
          <p className="font-medium text-zinc-800">지원 열</p>
          <p className="mt-2">
            market, platform, url, name, origin_price_usd, brand, category,
            group_name, image_url, attachment_name, attachment_url, memo,
            product_code, option_name, seller_code
          </p>
          <p className="mt-2">
            지원 수집처: taobao, tmall, aliexpress, 1688, vvic, taoworld, amazon_us
          </p>
          <p className="mt-2">
            URL만 넣으면 수집처를 자동 추정합니다. market을 비워도 됩니다.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:flex sm:flex-wrap">
          <button
            className="h-12 min-h-[48px] w-full rounded-md bg-emerald-600 px-4 font-medium text-white hover:bg-emerald-700 sm:w-fit"
            type="submit"
          >
            엑셀 상품 등록
          </button>
          <ProductImportTemplateButton />
        </div>
      </form>
    </section>
  );
}
