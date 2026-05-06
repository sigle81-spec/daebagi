"use client";

import { useMemo, useState } from "react";

type ProductFormProps = {
  action: (formData: FormData) => void;
  exchangeRate: number;
  feeRate: number;
  shipDomestic: number;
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
}: ProductFormProps) {
  const [originPriceUsd, setOriginPriceUsd] = useState("");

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

  return (
    <form
      action={action}
      className="flex flex-col space-y-2 rounded-lg border border-zinc-200 bg-white p-4 shadow-sm sm:p-5"
    >
      <label className="grid gap-2">
        <span className="text-sm font-medium">상품명</span>
        <input
          className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
          name="name"
          placeholder="예: 기본 티셔츠"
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
        <span className="text-sm font-medium">메모</span>
        <textarea
          className="min-h-[96px] resize-none rounded-md border border-zinc-300 px-3 py-2 outline-none focus:border-zinc-500"
          name="memo"
          placeholder="간단한 상품 메모"
          rows={3}
        />
      </label>

      <button
        className="h-12 min-h-[48px] w-full rounded-md bg-zinc-950 px-4 font-medium text-white hover:bg-zinc-800 sm:w-fit"
        type="submit"
      >
        상품 등록
      </button>
    </form>
  );
}
