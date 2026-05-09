"use client";

import { useMemo, useState } from "react";
import FileUploadField from "../FileUploadField";
import {
  buildImageEditorHref,
  buildTextEditorHref,
  isLikelyImageUrl,
} from "../workspaceLinks";

export type ManagedProduct = {
  id: string;
  attachment_name: string | null;
  attachment_url: string | null;
  attachment_storage_path: string | null;
  brand: string | null;
  category: string | null;
  image_url: string | null;
  group_name: string | null;
  memo: string | null;
  name: string;
  origin_price_usd: number | null;
  sale_price_krw: number | null;
  source_market: string | null;
  source_url: string | null;
  status: string;
  upload_error: string | null;
  upload_status: string;
};

type ProductManageTableProps = {
  bulkDeleteAction: (formData: FormData) => void;
  bulkGroupAction: (formData: FormData) => void;
  bulkStatusAction: (formData: FormData) => void;
  deleteAction: (formData: FormData) => void;
  products: ManagedProduct[];
  updateAction: (formData: FormData) => void;
};

const uploadStatuses = [
  { label: "수집됨", value: "collected" },
  { label: "편집중", value: "editing" },
  { label: "업로드 대기", value: "ready" },
  { label: "업로드중", value: "uploading" },
  { label: "판매중", value: "uploaded" },
  { label: "반려", value: "rejected" },
  { label: "업로드 실패", value: "failed" },
  { label: "삭제됨", value: "deleted" },
];

const saleStatuses = [
  { label: "판매중", value: "active" },
  { label: "품절", value: "soldout" },
  { label: "숨김", value: "hidden" },
];

const quickGroups = [
  "신상 1차",
  "여름 1차",
  "여성복",
  "도매 소싱",
  "미국소싱",
];

function getUploadStatusLabel(value: string) {
  return uploadStatuses.find((status) => status.value === value)?.label ?? value;
}

function getSaleStatusClass(value: string, current: string) {
  if (value === current) {
    return "bg-zinc-950 text-white";
  }

  return "border border-zinc-300 text-zinc-700 hover:bg-zinc-100";
}

function getUploadStatusClass(value: string, current: string) {
  if (value === current) {
    return "bg-emerald-600 text-white";
  }

  return "border border-zinc-300 text-zinc-700 hover:bg-zinc-100";
}

export default function ProductManageTable({
  bulkDeleteAction,
  bulkGroupAction,
  bulkStatusAction,
  deleteAction,
  products,
  updateAction,
}: ProductManageTableProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  function toggleProduct(id: string) {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((selectedId) => selectedId !== id)
        : [...current, id],
    );
  }

  function toggleAll() {
    setSelectedIds((current) =>
      current.length === products.length ? [] : products.map((product) => product.id),
    );
  }

  return (
    <section className="grid gap-4">
      <div className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold">등록 상품 목록</h2>
            <p className="mt-1 text-sm text-zinc-500">
              선택 {selectedIds.length.toLocaleString()}개 / 전체{" "}
              {products.length.toLocaleString()}개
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

        <div className="mt-4 grid gap-3 sm:flex sm:flex-wrap">
          <form action={bulkStatusAction} className="grid gap-2 sm:flex">
            {selectedIds.map((id) => (
              <input key={id} name="product_id" type="hidden" value={id} />
            ))}
            <select
              className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
              name="upload_status"
            >
              {uploadStatuses.map((status) => (
                <option key={status.value} value={status.value}>
                  {status.label}
                </option>
              ))}
            </select>
            <button
              className="h-12 min-h-[48px] rounded-md bg-zinc-950 px-4 font-medium text-white hover:bg-zinc-800"
              disabled={selectedIds.length === 0}
              type="submit"
            >
              선택 상태 변경
            </button>
          </form>

          <form action={bulkGroupAction} className="grid gap-2 sm:flex">
            {selectedIds.map((id) => (
              <input key={id} name="product_id" type="hidden" value={id} />
            ))}
            <input
              className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
              name="group_name"
              placeholder="그룹명 입력"
            />
            <button
              className="h-12 min-h-[48px] rounded-md border border-emerald-300 px-4 font-medium text-emerald-700 hover:bg-emerald-50"
              disabled={selectedIds.length === 0}
              type="submit"
            >
              선택 그룹 지정
            </button>
          </form>

          <form
            action={bulkDeleteAction}
            onSubmit={(event) => {
              if (!window.confirm("선택한 상품을 삭제할까요?")) {
                event.preventDefault();
              }
            }}
          >
            {selectedIds.map((id) => (
              <input key={id} name="product_id" type="hidden" value={id} />
            ))}
            <button
              className="h-12 min-h-[48px] rounded-md border border-red-300 px-4 font-medium text-red-700 hover:bg-red-50"
              disabled={selectedIds.length === 0}
              type="submit"
            >
              선택 삭제
            </button>
          </form>
        </div>
      </div>

      {products.length === 0 ? (
        <p className="rounded-lg border border-zinc-200 bg-white p-4 text-zinc-600">
          조건에 맞는 등록 상품이 없습니다.
        </p>
      ) : (
        <ul className="grid gap-3">
          {products.map((product) => (
            <li
              className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm"
              key={product.id}
            >
              <div className="flex flex-col gap-4">
                <label className="flex items-center gap-3 text-sm font-medium">
                  <input
                    checked={selectedIdSet.has(product.id)}
                    className="h-5 w-5"
                    onChange={() => toggleProduct(product.id)}
                    type="checkbox"
                  />
                  선택
                  <span className="rounded-full bg-zinc-100 px-2 py-1 text-xs text-zinc-600">
                    {getUploadStatusLabel(product.upload_status)}
                  </span>
                  {product.source_market ? (
                    <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs text-emerald-700">
                      {product.source_market}
                    </span>
                  ) : null}
                  {product.group_name ? (
                    <span className="rounded-full bg-amber-50 px-2 py-1 text-xs text-amber-700">
                      {product.group_name}
                    </span>
                  ) : null}
                  {product.attachment_url || product.attachment_name ? (
                    <span className="rounded-full bg-blue-50 px-2 py-1 text-xs text-blue-700">
                      첨부파일 있음
                    </span>
                  ) : null}
                </label>

                <div className="grid gap-2">
                  <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
                    판매 상태 빠른 변경
                  </p>
                  <div className="flex flex-wrap gap-2">
                  {saleStatuses.map((status) => (
                    <form action={updateAction} key={status.value}>
                      <input name="id" type="hidden" value={product.id} />
                      <input name="name" type="hidden" value={product.name} />
                      <input
                        name="status"
                        type="hidden"
                        value={status.value}
                      />
                      <button
                        className={`h-10 min-h-[40px] rounded-full px-3 text-sm font-medium ${getSaleStatusClass(
                          status.value,
                          product.status,
                        )}`}
                        type="submit"
                      >
                        {status.label}
                      </button>
                    </form>
                  ))}
                  </div>
                </div>

                <div className="grid gap-2">
                  <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
                    업로드 상태 빠른 변경
                  </p>
                  <div className="flex flex-wrap gap-2">
                  {uploadStatuses.map((status) => (
                    <form action={updateAction} key={status.value}>
                      <input name="id" type="hidden" value={product.id} />
                      <input name="name" type="hidden" value={product.name} />
                      <input
                        name="upload_status"
                        type="hidden"
                        value={status.value}
                      />
                      <button
                        className={`h-10 min-h-[40px] rounded-full px-3 text-sm font-medium ${getUploadStatusClass(
                          status.value,
                          product.upload_status,
                        )}`}
                        type="submit"
                      >
                        {status.label}
                      </button>
                    </form>
                  ))}
                  </div>
                </div>

                <div className="grid gap-2">
                  <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
                    그룹 빠른 지정
                  </p>
                  <div className="flex flex-wrap gap-2">
                  {quickGroups.map((groupName) => (
                    <form action={updateAction} key={groupName}>
                      <input name="id" type="hidden" value={product.id} />
                      <input name="name" type="hidden" value={product.name} />
                      <input name="group_name" type="hidden" value={groupName} />
                      <button
                        className={`h-10 min-h-[40px] rounded-full px-3 text-sm font-medium ${
                          product.group_name === groupName
                            ? "bg-amber-500 text-white"
                            : "border border-zinc-300 text-zinc-700 hover:bg-zinc-100"
                        }`}
                        type="submit"
                      >
                        {groupName}
                      </button>
                    </form>
                  ))}
                  <form action={updateAction}>
                    <input name="id" type="hidden" value={product.id} />
                    <input name="name" type="hidden" value={product.name} />
                    <input name="group_name" type="hidden" value="" />
                    <button
                      className="h-10 min-h-[40px] rounded-full border border-red-300 px-3 text-sm font-medium text-red-700 hover:bg-red-50"
                      type="submit"
                    >
                      그룹 해제
                    </button>
                  </form>
                  </div>
                </div>

                <form
                  action={updateAction}
                  encType="multipart/form-data"
                  className="grid gap-3"
                >
                  <input name="id" type="hidden" value={product.id} />
                  <input
                    name="attachment_storage_path"
                    type="hidden"
                    value={product.attachment_storage_path ?? ""}
                  />
                  <div className="grid gap-3 md:grid-cols-2">
                    <label className="grid gap-2">
                      <span className="text-sm font-medium">상품명</span>
                      <input
                        className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                        defaultValue={product.name}
                        name="name"
                        required
                      />
                    </label>
                    <label className="grid gap-2">
                      <span className="text-sm font-medium">원본 URL</span>
                      <input
                        className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                        defaultValue={product.source_url ?? ""}
                        name="source_url"
                      />
                    </label>
                  </div>

                  <div className="grid gap-3 md:grid-cols-3">
                    <label className="grid gap-2">
                      <span className="text-sm font-medium">그룹명</span>
                      <input
                        className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                        defaultValue={product.group_name ?? ""}
                        name="group_name"
                        placeholder="예: 신상 1차"
                      />
                    </label>
                    <label className="grid gap-2">
                      <span className="text-sm font-medium">이미지 URL</span>
                      <input
                        className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                        defaultValue={product.image_url ?? ""}
                        name="image_url"
                        placeholder="대표 이미지 주소"
                      />
                    </label>
                  </div>

                  <div className="grid gap-3 md:grid-cols-4">
                    <label className="grid gap-2">
                      <span className="text-sm font-medium">브랜드</span>
                      <input
                        className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                        defaultValue={product.brand ?? ""}
                        name="brand"
                      />
                    </label>
                    <label className="grid gap-2">
                      <span className="text-sm font-medium">카테고리</span>
                      <input
                        className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                        defaultValue={product.category ?? ""}
                        name="category"
                      />
                    </label>
                    <label className="grid gap-2">
                      <span className="text-sm font-medium">원가 USD</span>
                      <input
                        className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                        defaultValue={product.origin_price_usd ?? ""}
                        min="0"
                        name="origin_price_usd"
                        step="0.01"
                        type="number"
                      />
                    </label>
                    <label className="grid gap-2">
                      <span className="text-sm font-medium">판매가 KRW</span>
                      <input
                        className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                        defaultValue={product.sale_price_krw ?? ""}
                        min="0"
                        name="sale_price_krw"
                        step="1"
                        type="number"
                      />
                    </label>
                    <label className="grid gap-2">
                      <span className="text-sm font-medium">첨부파일명</span>
                      <input
                        className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                        defaultValue={product.attachment_name ?? ""}
                        name="attachment_name"
                      />
                    </label>
                  </div>

                  <div className="grid gap-3 md:grid-cols-3">
                    <label className="grid gap-2">
                      <span className="text-sm font-medium">판매 상태</span>
                      <select
                        className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                        defaultValue={product.status}
                        name="status"
                      >
                        {saleStatuses.map((status) => (
                          <option key={status.value} value={status.value}>
                            {status.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="grid gap-2">
                      <span className="text-sm font-medium">업로드 상태</span>
                      <select
                        className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                        defaultValue={product.upload_status}
                        name="upload_status"
                      >
                        {uploadStatuses.map((status) => (
                          <option key={status.value} value={status.value}>
                            {status.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="grid gap-2">
                      <span className="text-sm font-medium">업로드 오류</span>
                      <input
                        className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                        defaultValue={product.upload_error ?? ""}
                        name="upload_error"
                      />
                    </label>
                  </div>

                  <div className="grid gap-2">
                    <span className="text-sm font-medium">첨부파일 URL</span>
                    <input
                      className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                      defaultValue={product.attachment_url ?? ""}
                      name="attachment_url"
                    />
                    {product.attachment_url ? (
                      <a
                        className="text-sm font-medium text-blue-700 hover:underline"
                        href={product.attachment_url}
                        rel="noreferrer"
                        target="_blank"
                      >
                        첨부파일 열기
                      </a>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <a
                      className="inline-flex h-10 min-h-[40px] items-center rounded-full border border-emerald-300 px-3 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
                      href={buildTextEditorHref({
                        mode: "product",
                        text: [
                          product.name,
                          product.brand ? `브랜드: ${product.brand}` : "",
                          product.category ? `카테고리: ${product.category}` : "",
                          product.group_name ? `그룹: ${product.group_name}` : "",
                          product.source_market ? `수집처: ${product.source_market}` : "",
                          product.memo ? `메모: ${product.memo}` : "",
                          product.source_url ? `원본 URL: ${product.source_url}` : "",
                        ]
                          .filter(Boolean)
                          .join("\n"),
                        title: `${product.name} 설명 편집`,
                      })}
                    >
                      설명 편집
                    </a>
                    {isLikelyImageUrl(product.attachment_url) ? (
                      <a
                        className="inline-flex h-10 min-h-[40px] items-center rounded-full border border-blue-300 px-3 text-xs font-medium text-blue-700 hover:bg-blue-50"
                        href={buildImageEditorHref({
                          imageUrl: product.attachment_url,
                          instruction: [
                            `${product.name} 이미지를 편집합니다.`,
                            product.brand ? `브랜드: ${product.brand}` : "",
                            product.category ? `카테고리: ${product.category}` : "",
                          ]
                            .filter(Boolean)
                            .join("\n"),
                          overlayText: product.group_name ?? "BEST",
                          preset: "상품 이미지 정리",
                          title: `${product.name} 이미지 편집`,
                        })}
                      >
                        이미지 편집
                      </a>
                    ) : null}
                  </div>

                  <FileUploadField
                    accept=".pdf,.zip,.jpg,.jpeg,.png,.webp,.gif,.doc,.docx,.xls,.xlsx,.txt"
                    description="파일을 선택하면 기존 첨부파일 URL보다 우선 저장됩니다."
                    label="첨부파일 교체"
                    name="attachment_file"
                    showFileSize
                  />

                  <label className="grid gap-2">
                    <span className="text-sm font-medium">메모</span>
                    <textarea
                      className="min-h-[88px] resize-y rounded-md border border-zinc-300 px-3 py-2 outline-none focus:border-zinc-500"
                      defaultValue={product.memo ?? ""}
                      name="memo"
                    />
                  </label>

                  <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
                    <button
                      className="h-12 min-h-[48px] rounded-md bg-zinc-950 px-4 font-medium text-white hover:bg-zinc-800"
                      type="submit"
                    >
                      수정 저장
                    </button>
                    {product.source_url ? (
                      <a
                        className="flex h-12 min-h-[48px] items-center justify-center rounded-md border border-zinc-300 px-4 font-medium hover:bg-zinc-100"
                        href={product.source_url}
                        rel="noreferrer"
                        target="_blank"
                      >
                        원본 URL
                      </a>
                    ) : null}
                  </div>
                </form>

                <form
                  action={deleteAction}
                  onSubmit={(event) => {
                    if (!window.confirm("이 상품을 삭제할까요?")) {
                      event.preventDefault();
                    }
                  }}
                >
                  <input name="id" type="hidden" value={product.id} />
                  <button
                    className="h-12 min-h-[48px] rounded-md border border-red-300 px-4 font-medium text-red-700 hover:bg-red-50"
                    type="submit"
                  >
                    삭제
                  </button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
