import { Suspense } from "react";
import EditorWorkspace from "./EditorWorkspace";

export default function EditorPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-zinc-500">로딩 중...</div>}>
      <EditorWorkspace />
    </Suspense>
  );
}
