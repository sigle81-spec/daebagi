"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import FileUploadField from "../products/FileUploadField";

type Preset = {
  brightness: number;
  contrast: number;
  label: string;
  saturation: number;
};

type ImageJob = {
  createdAt: string;
  instruction: string;
  title: string;
  preset: string;
};

const presets: Preset[] = [
  { brightness: 1.05, contrast: 1.08, label: "상품 이미지 정리", saturation: 1.05 },
  { brightness: 1.12, contrast: 1.14, label: "흰 배경 강화", saturation: 1.02 },
  { brightness: 0.98, contrast: 1.16, label: "고대비 썸네일", saturation: 1.18 },
  { brightness: 1.00, contrast: 1.00, label: "원본 유지", saturation: 1.00 },
];

function applyStyle(preset: Preset) {
  return `brightness(${preset.brightness}) contrast(${preset.contrast}) saturate(${preset.saturation})`;
}

export default function ImageEditorWorkspace() {
  const searchParams = useSearchParams();
  const presetParam = searchParams.get("preset");
  const [title, setTitle] = useState(searchParams.get("title") ?? "상품 이미지 편집");
  const [instruction, setInstruction] = useState(
    searchParams.get("instruction") ??
      "배경을 흰색처럼 깔끔하게 정리하고, 제품만 보이게 해줘.",
  );
  const [selectedPreset, setSelectedPreset] = useState(() => {
    const match = presets.find((preset) => preset.label === presetParam);

    return match ?? presets[0];
  });
  const [overlayText, setOverlayText] = useState(searchParams.get("overlayText") ?? "BEST");
  const [imageUrl, setImageUrl] = useState(searchParams.get("imageUrl") ?? "");
  const [previewUrl, setPreviewUrl] = useState("");
  const [aiError, setAiError] = useState("");
  const [generatedImageUrl, setGeneratedImageUrl] = useState("");
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [jobs, setJobs] = useState<ImageJob[]>(() => {
    if (typeof window === "undefined") {
      return [];
    }

    const storedJobs = window.localStorage.getItem("daebagi-image-editor-jobs");

    if (!storedJobs) {
      return [];
    }

    try {
      return JSON.parse(storedJobs) as ImageJob[];
    } catch {
      window.localStorage.removeItem("daebagi-image-editor-jobs");
      return [];
    }
  });

  useEffect(() => {
    window.localStorage.setItem("daebagi-image-editor-jobs", JSON.stringify(jobs));
  }, [jobs]);

  useEffect(() => {
    return () => {
      if (previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const style = useMemo(() => applyStyle(selectedPreset), [selectedPreset]);

  function saveJob() {
    setJobs((current) => [
      {
        createdAt: new Date().toISOString(),
        instruction,
        preset: selectedPreset.label,
        title,
      },
      ...current,
    ]);
  }

  async function runAiImageEdit() {
    setAiError("");
    setIsAiLoading(true);

    try {
      const response = await fetch("/api/ai/image", {
        body: JSON.stringify({
          imageUrl,
          instruction,
          overlayText,
          preset: selectedPreset.label,
          title,
        }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      const payload = (await response.json()) as {
        error?: string;
        image?: string;
      };

      if (!response.ok || !payload.image) {
        throw new Error(payload.error || "AI 이미지 결과가 없습니다.");
      }

      setGeneratedImageUrl(payload.image);
      setJobs((current) => [
        {
          createdAt: new Date().toISOString(),
          instruction,
          preset: `${selectedPreset.label}:ai`,
          title,
        },
        ...current,
      ]);
    } catch (error) {
      setAiError(error instanceof Error ? error.message : "AI 이미지 편집에 실패했습니다.");
    } finally {
      setIsAiLoading(false);
    }
  }

  return (
    <main className="px-4 py-6 sm:px-6 sm:py-8">
      <section className="mx-auto flex max-w-6xl flex-col gap-8">
        <div>
          <p className="text-sm font-medium text-emerald-700">이미지 편집</p>
          <h1 className="mt-2 text-3xl font-semibold">AI 이미지 편집기</h1>
          <p className="mt-2 text-zinc-600">
            제품 이미지를 업로드하거나 URL을 넣고, 편집 지시를 붙여서 바로 미리봅니다.
          </p>
        </div>

        <section className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
          <article className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <div className="grid gap-4">
              <label className="grid gap-2">
                <span className="text-sm font-medium">작업 제목</span>
                <input
                  className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                  onChange={(event) => setTitle(event.target.value)}
                  value={title}
                />
              </label>

              <FileUploadField
                accept="image/*"
                description="업로드한 이미지는 브라우저에서 즉시 미리봅니다."
                label="이미지 업로드"
                name="image_file"
                onFileChange={(file) => {
                  if (previewUrl.startsWith("blob:")) {
                    URL.revokeObjectURL(previewUrl);
                  }

                  if (!file) {
                    setPreviewUrl("");
                    setImageUrl("");
                    return;
                  }

                  const url = URL.createObjectURL(file);
                  setPreviewUrl(url);
                  setImageUrl(url);
                }}
              />

              <label className="grid gap-2">
                <span className="text-sm font-medium">이미지 URL</span>
                <input
                  className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                  onChange={(event) => {
                    if (previewUrl.startsWith("blob:")) {
                      URL.revokeObjectURL(previewUrl);
                      setPreviewUrl("");
                    }

                    setImageUrl(event.target.value);
                  }}
                  placeholder="상품 이미지 주소"
                  value={imageUrl}
                />
              </label>

              <div className="grid gap-2">
                <span className="text-sm font-medium">프리셋</span>
                <div className="flex flex-wrap gap-2">
                  {presets.map((preset) => (
                    <button
                      className={`h-10 rounded-full px-3 text-sm font-medium ${
                        selectedPreset.label === preset.label
                          ? "bg-zinc-950 text-white"
                          : "border border-zinc-300 bg-white text-zinc-700"
                      }`}
                      onClick={() => setSelectedPreset(preset)}
                      key={preset.label}
                      type="button"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="grid gap-2">
                <span className="text-sm font-medium">편집 지시</span>
                <textarea
                  className="min-h-[160px] resize-y rounded-md border border-zinc-300 px-3 py-2 outline-none focus:border-zinc-500"
                  onChange={(event) => setInstruction(event.target.value)}
                  value={instruction}
                />
              </label>

              <label className="grid gap-2">
                <span className="text-sm font-medium">오버레이 텍스트</span>
                <input
                  className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                  onChange={(event) => setOverlayText(event.target.value)}
                  value={overlayText}
                />
              </label>

              <button
                className="h-12 min-h-[48px] rounded-md bg-zinc-950 px-4 font-medium text-white hover:bg-zinc-800"
                onClick={saveJob}
                type="button"
              >
                편집 큐에 저장
              </button>
              <button
                className="h-12 min-h-[48px] rounded-md bg-emerald-600 px-4 font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-zinc-300"
                disabled={isAiLoading}
                onClick={runAiImageEdit}
                type="button"
              >
                {isAiLoading ? "AI 편집 중" : "AI 이미지 편집"}
              </button>
              {aiError ? (
                <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {aiError}
                </p>
              ) : null}
            </div>
          </article>

          <article className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-xl font-semibold">미리보기</h2>
                <p className="mt-1 text-sm text-zinc-500">
                  실제 AI 호출 전, 결과 구성을 눈으로 먼저 확인합니다.
                </p>
              </div>
              <div className="text-sm text-zinc-500">{selectedPreset.label}</div>
            </div>

            <div className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
              <div className="relative overflow-hidden rounded-lg border border-zinc-200 bg-white">
                {generatedImageUrl || imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    alt="미리보기"
                    className="h-[420px] w-full object-contain"
                    src={generatedImageUrl || imageUrl}
                    style={{ filter: generatedImageUrl ? undefined : style }}
                  />
                ) : (
                  <div className="flex h-[420px] items-center justify-center text-sm text-zinc-500">
                    이미지를 업로드하면 여기에 표시됩니다.
                  </div>
                )}

                {overlayText ? (
                  <div className="absolute left-4 top-4 rounded-full bg-zinc-950 px-3 py-1 text-sm font-semibold text-white shadow-lg">
                    {overlayText}
                  </div>
                ) : null}
              </div>
            </div>

            {generatedImageUrl ? (
              <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4">
                <p className="text-sm font-medium text-emerald-800">AI 편집 결과</p>
                <p className="mt-1 text-sm text-emerald-700">
                  결과 이미지를 미리보기에 표시했습니다.
                </p>
              </div>
            ) : null}

            <div className="mt-4 grid gap-3">
              <div className="rounded-lg border border-zinc-200 bg-white p-4">
                <p className="text-sm font-medium">편집 메모</p>
                <p className="mt-1 text-sm text-zinc-600">{instruction}</p>
              </div>

              {jobs.length === 0 ? (
                <p className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-600">
                  아직 저장된 이미지 편집이 없습니다.
                </p>
              ) : (
                jobs.slice(0, 5).map((job) => (
                  <article
                    className="rounded-lg border border-zinc-200 bg-white p-4"
                    key={`${job.createdAt}-${job.title}`}
                  >
                    <p className="font-medium">{job.title}</p>
                    <p className="mt-1 text-sm text-zinc-500">{job.preset}</p>
                    <p className="mt-2 line-clamp-3 text-sm text-zinc-700">
                      {job.instruction}
                    </p>
                  </article>
                ))
              )}
            </div>
          </article>
        </section>
      </section>
    </main>
  );
}
