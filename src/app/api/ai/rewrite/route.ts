import { NextResponse } from "next/server";

const OPENAI_RESPONSES_ENDPOINT = "https://api.openai.com/v1/responses";
const DEFAULT_TEXT_MODEL = "gpt-5.2";

const modeInstructions: Record<string, string> = {
  clean: "문장을 자연스럽고 신뢰감 있는 한국어 판매 문구로 다듬어라.",
  guide: "고객에게 보내는 주문/배송 안내문처럼 명확하고 친절하게 다듬어라.",
  ko: "번역투와 어색한 표현을 자연스러운 한국어로 바꿔라.",
  product: "구매대행 상품 상세페이지에 맞는 장점 중심 설명문으로 바꿔라.",
  shorten: "핵심 정보만 남기고 짧게 요약하라.",
};

function getOutputText(payload: unknown) {
  const record = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : {};
  const outputText = record.output_text;

  if (typeof outputText === "string") {
    return outputText;
  }

  const output = Array.isArray(record.output) ? record.output : [];

  return output
    .flatMap((item) => {
      const itemRecord =
        item && typeof item === "object" ? (item as Record<string, unknown>) : {};
      const content = Array.isArray(itemRecord.content) ? itemRecord.content : [];

      return content.map((contentItem) => {
        const contentRecord =
          contentItem && typeof contentItem === "object"
            ? (contentItem as Record<string, unknown>)
            : {};
        return typeof contentRecord.text === "string" ? contentRecord.text : "";
      });
    })
    .filter(Boolean)
    .join("\n");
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
    input?: string;
    mode?: string;
    title?: string;
  };
  const input = String(body.input ?? "").trim();
  const mode = String(body.mode ?? "clean");

  if (!input) {
    return NextResponse.json({ error: "편집할 원문이 없습니다." }, { status: 400 });
  }

  const response = await fetch(OPENAI_RESPONSES_ENDPOINT, {
    body: JSON.stringify({
      input,
      instructions: [
        "너는 1인 구매대행 셀러의 상품 설명과 고객 안내문을 편집하는 도구다.",
        "불필요한 과장, 허위 보장, 금지 표현은 피하고 실무자가 바로 붙여넣을 수 있게 출력한다.",
        modeInstructions[mode] ?? modeInstructions.clean,
      ].join("\n"),
      model: process.env.OPENAI_TEXT_MODEL || DEFAULT_TEXT_MODEL,
      reasoning: { effort: "low" },
    }),
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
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

  return NextResponse.json({ output: getOutputText(payload) });
}
