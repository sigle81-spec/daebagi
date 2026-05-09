"use client";

import { useMemo, useState } from "react";

type UnassignedProduct = {
  attachment_name: string | null;
  id: string;
  name: string;
  source_market: string | null;
};

type UnassignedBulkAssignProps = {
  commonGroups: string[];
  formAction: (formData: FormData) => void;
  products: UnassignedProduct[];
};

export default function UnassignedBulkAssign({
  commonGroups,
  formAction,
  products,
}: UnassignedBulkAssignProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [groupName, setGroupName] = useState(commonGroups[0] ?? "");
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  function toggle(id: string) {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  }

  function toggleAll() {
    setSelectedIds((current) =>
      current.length === products.length ? [] : products.map((product) => product.id),
    );
  }

  return (
    <section className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-lg font-semibold">미지정 상품 일괄 정리</h3>
          <p className="mt-1 text-sm text-zinc-500">
            선택한 상품을 한 번에 같은 그룹으로 묶습니다.
          </p>
          <p className="mt-1 text-sm text-zinc-500">
            현재 선택 {selectedIds.length.toLocaleString()}개 / 대상{" "}
            {products.length.toLocaleString()}개
          </p>
          <p className="mt-1 text-sm text-zinc-500">
            그룹명을 직접 입력하거나 추천 그룹을 골라서 바로 묶을 수 있습니다.
          </p>
        </div>
        <button
          className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-4 font-medium hover:bg-zinc-100"
          onClick={toggleAll}
          type="button"
        >
          전체 선택/해제
        </button>
      </div>

      <form action={formAction} className="mt-4 grid gap-3">
        {selectedIds.map((id) => (
          <input key={id} name="product_id" type="hidden" value={id} />
        ))}
        <div className="grid gap-3 sm:grid-cols-[1fr_240px_auto]">
          <input
            className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
            name="group_name"
            placeholder="새 그룹명 입력"
            value={groupName}
            onChange={(event) => setGroupName(event.target.value)}
          />
          <select
            className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
            value={groupName}
            onChange={(event) => setGroupName(event.target.value)}
          >
            <option value="">추천 그룹 선택</option>
            {commonGroups.map((group) => (
              <option key={group} value={group}>
                {group}
              </option>
            ))}
          </select>
          <button
            className="h-12 min-h-[48px] rounded-md bg-zinc-950 px-4 font-medium text-white hover:bg-zinc-800"
            disabled={selectedIds.length === 0 || !groupName.trim()}
            type="submit"
          >
            그룹 지정
          </button>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {products.map((product) => (
            <label
              className="flex cursor-pointer items-start gap-3 rounded-md border border-zinc-200 bg-zinc-50 p-3"
              key={product.id}
            >
              <input
                checked={selectedSet.has(product.id)}
                className="mt-1 h-5 w-5"
                onChange={() => toggle(product.id)}
                type="checkbox"
              />
              <div className="min-w-0">
                <p className="font-medium">{product.name}</p>
                <p className="mt-1 text-sm text-zinc-500">
                  {product.source_market || "수동 등록"}
                </p>
                <p className="mt-1 text-sm text-zinc-500">
                  {product.attachment_name ? `첨부: ${product.attachment_name}` : "첨부 없음"}
                </p>
              </div>
            </label>
          ))}
        </div>
      </form>
    </section>
  );
}
