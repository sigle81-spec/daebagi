"use client";

import { useMemo, useRef, useState } from "react";
import FileUploadField from "./FileUploadField";
import { buildImageEditorHref, isLikelyImageUrl } from "./workspaceLinks";
import { buildWarningText, findWarningKeywords } from "./warningKeywords";

type ProductFormProps = {
  action: (formData: FormData) => void;
  exchangeRate: number;
  feeRate: number;
  shipDomestic: number;
  warningKeywords?: string[];
  initialValues?: {
    attachment_name?: string;
    attachment_url?: string;
    brand?: string;
    category?: string;
    group_name?: string;
    image_url?: string;
    memo?: string;
    name?: string;
    origin_price_usd?: string;
    source_url?: string;
    source_market?: string;
  };
};

function calculateSalePrice(
  originPriceUsd: number,
  exchangeRate: number,
  feeRate: number,
  shipDomestic: number,
) {
  if (!Number.isFinite(originPriceUsd) || originPriceUsd <= 0) {
    return 0;
  }

  const basePriceKrw = originPriceUsd * exchangeRate;

  return Math.round(
    basePriceKrw * 1.1 + shipDomestic + basePriceKrw * feeRate,
  );
}

export default function ProductForm({
  action,
  exchangeRate,
  feeRate,
  shipDomestic,
  warningKeywords = [],
  initialValues,
}: ProductFormProps) {
  const formRef = useRef<HTMLFormElement | null>(null);
  const [name, setName] = useState(initialValues?.name ?? "");
  const [brand, setBrand] = useState(initialValues?.brand ?? "");
  const [category, setCategory] = useState(initialValues?.category ?? "");
  const [groupName, setGroupName] = useState(initialValues?.group_name ?? "");
  const [imageUrl, setImageUrl] = useState(initialValues?.image_url ?? "");
  const [sourceMarket, setSourceMarket] = useState(
    initialValues?.source_market ?? "",
  );
  const [sourceUrl, setSourceUrl] = useState(initialValues?.source_url ?? "");
  const [memo, setMemo] = useState(initialValues?.memo ?? "");
  const [originPriceUsd, setOriginPriceUsd] = useState(
    initialValues?.origin_price_usd ?? "",
  );

  const salePriceKrw = useMemo(
    () =>
      calculateSalePrice(
        Number(originPriceUsd),
        exchangeRate,
        feeRate,
        shipDomestic,
      ),
      [exchangeRate, feeRate, originPriceUsd, shipDomestic],
  );
  const canPreviewImage = isLikelyImageUrl(imageUrl);

  const warningMatches = useMemo(() => {
    const combinedText = [
      name,
      brand,
      category,
      groupName,
      imageUrl,
      sourceMarket,
      sourceUrl,
      memo,
    ].join(" ");

    return findWarningKeywords(combinedText, warningKeywords);
  }, [brand, category, groupName, imageUrl, memo, name, sourceMarket, sourceUrl, warningKeywords]);

  function setField(name: string, value: string) {
    const form = formRef.current;
    const element = form?.elements.namedItem(name);

    if (
      !(
        element instanceof HTMLInputElement ||
        element instanceof HTMLTextAreaElement ||
        element instanceof HTMLSelectElement
      )
    ) {
      return;
    }

    element.value = value;
  }

  function loadExample() {
    setField("name", "샘플 상품");
    setName("샘플 상품");
    setField("origin_price_usd", "12.5");
    setField("status", "active");
    setField("group_name", "신상 1차");
    setGroupName("신상 1차");
    setField("brand", "샘플브랜드");
    setBrand("샘플브랜드");
    setField("category", "상의");
    setCategory("상의");
    setField("source_market", "taobao");
    setSourceMarket("taobao");
    setField("source_url", "https://example.com/product");
    setSourceUrl("https://example.com/product");
    setField("image_url", "https://example.com/image.jpg");
    setImageUrl("https://example.com/image.jpg");
    setField("memo", "상품 등록 예시");
    setMemo("상품 등록 예시");
    setField("attachment_name", "상세페이지.pdf");
    setField("attachment_url", "https://example.com/detail.pdf");
    setOriginPriceUsd("12.5");
  }

  function clearForm() {
    formRef.current?.reset();
    setName("");
    setBrand("");
    setCategory("");
    setGroupName("");
    setImageUrl("");
    setSourceMarket("");
    setSourceUrl("");
    setMemo("");
    setOriginPriceUsd("");
  }

  return (
    <form
      action={action}
      encType="multipart/form-data"
      className="flex flex-col space-y-2 rounded-lg border border-zinc-200 bg-white p-4 shadow-sm sm:p-5"
      ref={formRef}
    >
      {warningMatches.length > 0 ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-800">
          <p className="font-medium">금칙어 경고</p>
          <p className="mt-1 text-sm">
            입력값에 경고 단어가 포함되어 있습니다: {buildWarningText(warningMatches)}
          </p>
        </div>
      ) : null}

      <label className="grid gap-2">
        <span className="text-sm font-medium">상품명</span>
        <input
          className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
          name="name"
          placeholder="예: 기본 티셔츠"
          defaultValue={initialValues?.name ?? ""}
          onChange={(event) => setName(event.target.value)}
          required
        />
      </label>

      <label className="grid gap-2">
        <span className="text-sm font-medium">원가 USD</span>
        <input
          className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
          min="0"
          name="origin_price_usd"
          onChange={(event) => setOriginPriceUsd(event.target.value)}
          placeholder="예: 12.50"
          required
          step="0.01"
          type="number"
          value={originPriceUsd}
        />
      </label>

      <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4">
        <p className="text-sm text-zinc-500">자동 계산 판매가</p>
        <p className="mt-2 text-2xl font-semibold">
          {salePriceKrw.toLocaleString()}원
        </p>
        <p className="mt-2 text-sm text-zinc-500">
          환율 {exchangeRate.toLocaleString()}원, 수수료율 {feeRate}, 국내배송비{" "}
          {shipDomestic.toLocaleString()}원 기준
        </p>
      </div>

      <label className="grid gap-2">
        <span className="text-sm font-medium">상태</span>
        <select
          className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
          defaultValue="active"
          name="status"
        >
          <option value="active">판매중</option>
          <option value="soldout">품절</option>
          <option value="hidden">숨김</option>
        </select>
      </label>

      <label className="grid gap-2">
        <span className="text-sm font-medium">그룹명</span>
        <input
          className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
          name="group_name"
          placeholder="예: 신상 1차 / 여름 기획"
          defaultValue={initialValues?.group_name ?? ""}
          onChange={(event) => setGroupName(event.target.value)}
        />
      </label>

      <div className="grid gap-3 md:grid-cols-2">
        <label className="grid gap-2">
          <span className="text-sm font-medium">브랜드</span>
          <input
            className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
            name="brand"
            placeholder="예: 브랜드명"
            defaultValue={initialValues?.brand ?? ""}
            onChange={(event) => setBrand(event.target.value)}
          />
        </label>
        <label className="grid gap-2">
          <span className="text-sm font-medium">카테고리</span>
          <input
            className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
            name="category"
            placeholder="예: 상의 / 하의 / 잡화"
            defaultValue={initialValues?.category ?? ""}
            onChange={(event) => setCategory(event.target.value)}
          />
        </label>
      </div>

      <label className="grid gap-2">
        <span className="text-sm font-medium">이미지 URL</span>
        <input
          className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
          name="image_url"
          placeholder="예: https://..."
          defaultValue={initialValues?.image_url ?? ""}
          onChange={(event) => setImageUrl(event.target.value)}
        />
      </label>

      {canPreviewImage ? (
        <div className="grid gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium">이미지 미리보기</p>
              <p className="mt-1 text-sm text-zinc-500">
                등록 전에 대표 이미지를 확인합니다.
              </p>
            </div>
            <a
              className="inline-flex h-11 min-h-[44px] items-center rounded-full border border-blue-300 px-4 text-sm font-medium text-blue-700 hover:bg-blue-50"
              href={buildImageEditorHref({
                imageUrl,
                instruction: [
                  `${name || "상품"} 이미지를 정리합니다.`,
                  brand ? `브랜드: ${brand}` : "",
                  category ? `카테고리: ${category}` : "",
                ]
                  .filter(Boolean)
                  .join("\n"),
                preset: "상품 이미지 정리",
                title: `${name || "상품"} 이미지 편집`,
              })}
            >
              이미지 편집
            </a>
          </div>
          <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img alt="상품 이미지 미리보기" className="max-h-[320px] w-full object-contain" src={imageUrl} />
          </div>
        </div>
      ) : null}

      <label className="grid gap-2">
        <span className="text-sm font-medium">원본 URL</span>
        <input
          className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
          name="source_url"
          placeholder="예: https://..."
          defaultValue={initialValues?.source_url ?? ""}
          onChange={(event) => setSourceUrl(event.target.value)}
        />
        {sourceUrl ? (
          <a
            className="text-sm font-medium text-emerald-700 hover:underline"
            href={sourceUrl}
            rel="noreferrer"
            target="_blank"
          >
            원본 URL 열기
          </a>
        ) : null}
      </label>

      <label className="grid gap-2">
        <span className="text-sm font-medium">수집처</span>
        <select
          className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
          defaultValue={initialValues?.source_market ?? ""}
          name="source_market"
          onChange={(event) => setSourceMarket(event.target.value)}
        >
          <option value="">미지정</option>
          <option value="taobao">Taobao</option>
          <option value="tmall">Tmall</option>
          <option value="aliexpress">AliExpress</option>
          <option value="1688">1688</option>
          <option value="vvic">VVIC</option>
          <option value="taoworld">Taoworld</option>
          <option value="amazon_us">Amazon 미국</option>
          <option value="manual">수동 입력</option>
        </select>
      </label>

      <label className="grid gap-2">
        <span className="text-sm font-medium">메모</span>
        <textarea
          className="min-h-[96px] resize-none rounded-md border border-zinc-300 px-3 py-2 outline-none focus:border-zinc-500"
          name="memo"
          placeholder="간단한 상품 메모"
          defaultValue={initialValues?.memo ?? ""}
          rows={3}
          onChange={(event) => setMemo(event.target.value)}
        />
      </label>

      <div className="grid gap-3 md:grid-cols-2">
        <label className="grid gap-2">
          <span className="text-sm font-medium">첨부파일명</span>
          <input
            className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
            name="attachment_name"
            placeholder="예: 상세페이지.pdf"
            defaultValue={initialValues?.attachment_name ?? ""}
          />
        </label>
        <label className="grid gap-2">
          <span className="text-sm font-medium">첨부파일 URL</span>
          <input
            className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
            name="attachment_url"
            placeholder="예: https://..."
            defaultValue={initialValues?.attachment_url ?? ""}
          />
        </label>
      </div>

      <FileUploadField
        accept=".pdf,.zip,.jpg,.jpeg,.png,.webp,.gif,.doc,.docx,.xls,.xlsx,.txt"
        description="첨부파일은 Supabase Storage의 `product-attachments` 버킷에 저장됩니다."
        label="첨부파일"
        name="attachment_file"
        showFileSize
      />

      <div className="flex flex-wrap gap-3 pt-2">
        <button
          className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-4 font-medium hover:bg-zinc-100"
          onClick={loadExample}
          type="button"
        >
          예시 채우기
        </button>
        <button
          className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-4 font-medium hover:bg-zinc-100"
          onClick={clearForm}
          type="button"
        >
          초기화
        </button>
        <button
          className="h-12 min-h-[48px] w-full rounded-md bg-zinc-950 px-4 font-medium text-white hover:bg-zinc-800 sm:w-fit"
          type="submit"
        >
          상품 등록
        </button>
      </div>
    </form>
  );
}
