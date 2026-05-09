import { NextResponse } from "next/server";

const OPENAI_IMAGE_ENDPOINT = "https://api.openai.com/v1/images/edits";
const DEFAULT_IMAGE_MODEL = "gpt-image-1.5";

function getGeneratedImage(payload: unknown) {
  const record = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : {};
  const data = Array.isArray(record.data) ? record.data : [];
  const first = data[0] && typeof data[0] === "object" ? (data[0] as Record<string, unknown>) : {};

  if (typeof first.b64_json === "string" && first.b64_json) {
    return `data:image/png;base64,${first.b64_json}`;
  }

  if (typeof first.url === "string" && first.url) {
    return first.url;
  }

  return "";
}

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return NextResponse.json(
      { error: "OPENAI_API_KEY가 설정되어 있지 않습니다." },
      { status: 400 },
    );
  }

  const body = (await request.json()) as {
    imageUrl?: string;
    instruction?: string;
    overlayText?: string;
    preset?: string;
    title?: string;
  };
  const imageUrl = String(body.imageUrl ?? "").trim();
  const instruction = String(body.instruction ?? "").trim();

  if (!imageUrl || imageUrl.startsWith("blob:")) {
    return NextResponse.json(
      { error: "AI 편집에는 외부에서 접근 가능한 이미지 URL이 필요합니다." },
      { status: 400 },
    );
  }

  if (!instruction) {
    return NextResponse.json({ error: "편집 지시를 입력해 주세요." }, { status: 400 });
  }

  let sourceImage: Blob;

  try {
    const imageResponse = await fetch(imageUrl, { cache: "no-store" });

    if (!imageResponse.ok) {
      return NextResponse.json(
        { error: `원본 이미지를 가져오지 못했습니다: ${imageResponse.status}` },
        { status: 400 },
      );
    }

    sourceImage = await imageResponse.blob();
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "원본 이미지 다운로드에 실패했습니다.",
      },
      { status: 400 },
    );
  }

  const prompt = [
    "구매대행 상품 이미지 편집.",
    `작업명: ${String(body.title ?? "상품 이미지 편집")}`,
    `프리셋: ${String(body.preset ?? "상품 이미지 정리")}`,
    `지시: ${instruction}`,
    body.overlayText ? `필요 시 오버레이 문구 참고: ${body.overlayText}` : "",
    "실제 상품 형태를 왜곡하지 말고, 배경과 조명만 정리한다.",
  ]
    .filter(Boolean)
    .join("\n");
  const formData = new FormData();

  formData.set("model", process.env.OPENAI_IMAGE_MODEL || DEFAULT_IMAGE_MODEL);
  formData.set("prompt", prompt);
  formData.set("output_format", "png");
  formData.append("image[]", sourceImage, "source-image.png");

  const response = await fetch(OPENAI_IMAGE_ENDPOINT, {
    body: formData,
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    method: "POST",
  });

  const responseText = await response.text();
  let payload: unknown = {};

  try {
    payload = responseText ? JSON.parse(responseText) : {};
  } catch {
    payload = {};
  }

  if (!response.ok) {
    return NextResponse.json(
      { error: responseText.slice(0, 800) || response.statusText },
      { status: response.status },
    );
  }

  const image = getGeneratedImage(payload);

  if (!image) {
    return NextResponse.json(
      { error: "OpenAI 이미지 응답에서 결과 이미지를 찾지 못했습니다." },
      { status: 502 },
    );
  }

  return NextResponse.json({ image });
}
