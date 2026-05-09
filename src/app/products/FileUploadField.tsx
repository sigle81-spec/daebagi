"use client";

import { useId, useRef, useState } from "react";

type FileUploadFieldProps = {
  accept: string;
  description: string;
  initialFileName?: string;
  label: string;
  name: string;
  onFileChange?: (file: File | null) => void;
  showFileSize?: boolean;
};

export default function FileUploadField({
  accept,
  description,
  initialFileName = "",
  label,
  name,
  onFileChange,
  showFileSize = false,
}: FileUploadFieldProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState(initialFileName);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  function syncFile(file: File | null) {
    const dataTransfer = new DataTransfer();

    if (file) {
      dataTransfer.items.add(file);
    }

    if (inputRef.current) {
      inputRef.current.files = dataTransfer.files;
    }

    setSelectedFile(file);
    setFileName(file?.name ?? "");
    onFileChange?.(file);
  }

  return (
    <div className="grid gap-2">
      <span className="text-sm font-medium">{label}</span>
      <div
        className={`rounded-md border border-dashed px-3 py-4 transition ${
          isDragging ? "border-emerald-500 bg-emerald-50" : "border-zinc-300"
        }`}
        onDragEnter={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={(event) => {
          event.preventDefault();
          setIsDragging(false);
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragging(false);
          syncFile(event.dataTransfer.files?.[0] ?? null);
        }}
      >
        <input
          accept={accept}
          className="min-h-[48px] w-full rounded-md border border-zinc-300 px-3 py-3 text-sm outline-none file:mr-3 file:rounded-md file:border-0 file:bg-zinc-950 file:px-3 file:py-2 file:text-sm file:font-medium file:text-white focus:border-zinc-500"
          id={id}
          name={name}
          onChange={(event) => {
            syncFile(event.target.files?.[0] ?? null);
          }}
          ref={inputRef}
          type="file"
        />
        <div className="mt-2 flex flex-col gap-1">
          <span className="text-xs text-zinc-500">
            파일을 끌어다 놓거나 선택하세요.
          </span>
          {fileName ? (
            <span className="text-xs font-medium text-zinc-600">
              선택됨: {fileName}
            </span>
          ) : null}
          {showFileSize && selectedFile ? (
            <span className="text-xs text-zinc-500">
              파일 크기: {(selectedFile.size / 1024 / 1024).toFixed(2)}MB
            </span>
          ) : null}
          {description ? (
            <span className="text-xs text-zinc-500">{description}</span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
