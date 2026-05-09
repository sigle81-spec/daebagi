function buildSearchParams(entries: Array<[string, string | null | undefined]>) {
  const params = new URLSearchParams();

  for (const [key, value] of entries) {
    const trimmed = String(value ?? "").trim();

    if (trimmed) {
      params.set(key, trimmed);
    }
  }

  const query = params.toString();

  return query ? `?${query}` : "";
}

export function buildTextEditorHref({
  title,
  text,
  mode = "clean",
}: {
  mode?: string;
  text?: string | null;
  title?: string | null;
}) {
  return `/editor${buildSearchParams([
    ["title", title],
    ["text", text],
    ["mode", mode],
  ])}`;
}

export function buildImageEditorHref({
  imageUrl,
  instruction,
  overlayText,
  preset,
  title,
}: {
  imageUrl?: string | null;
  instruction?: string | null;
  overlayText?: string | null;
  preset?: string | null;
  title?: string | null;
}) {
  return `/image-editor${buildSearchParams([
    ["title", title],
    ["imageUrl", imageUrl],
    ["instruction", instruction],
    ["overlayText", overlayText],
    ["preset", preset],
  ])}`;
}

export function isLikelyImageUrl(url: string | null | undefined) {
  if (!url) {
    return false;
  }

  return /\.(png|jpe?g|webp|gif|bmp|avif)(\?.*)?$/i.test(url);
}
