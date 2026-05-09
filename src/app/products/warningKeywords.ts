export function parseWarningKeywords(value: string | null | undefined) {
  return String(value ?? "")
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function findWarningKeywords(text: string, keywords: string[]) {
  const lowerText = text.toLowerCase();

  return Array.from(new Set(keywords.filter((keyword) => lowerText.includes(keyword.toLowerCase()))));
}

export function buildWarningText(parts: string[]) {
  return parts.filter(Boolean).join(" / ");
}
