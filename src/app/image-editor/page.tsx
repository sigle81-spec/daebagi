import { Suspense } from "react";
import ImageEditorWorkspace from "./ImageEditorWorkspace";

export default function ImageEditorPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-zinc-500">로딩 중...</div>}>
      <ImageEditorWorkspace />
    </Suspense>
  );
}
