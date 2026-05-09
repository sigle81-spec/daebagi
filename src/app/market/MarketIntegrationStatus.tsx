type MarketIntegrationStatusProps = {
  authType: string;
  configuredCount: number;
  executionMode: string;
  keySteps: string[];
  missingFields: string[];
  notes: string[];
  requiredCount: number;
  title: string;
};

export default function MarketIntegrationStatus({
  authType,
  configuredCount,
  executionMode,
  missingFields,
  keySteps,
  notes,
  requiredCount,
  title,
}: MarketIntegrationStatusProps) {
  const ready = configuredCount >= requiredCount;

  return (
    <section className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className="text-sm font-medium text-zinc-500">연동 상태</p>
          <h2 className="mt-1 text-xl font-semibold">{title} 실행 조건</h2>
          <p className="mt-2 text-sm text-zinc-600">{executionMode}</p>
        </div>
        <div className="flex flex-wrap gap-2 text-sm">
          <span
            className={`inline-flex h-10 items-center rounded-full px-3 font-medium ${
              ready ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"
            }`}
          >
            {ready ? "실행 가능" : "필수값 누락"}
          </span>
          <span className="inline-flex h-10 items-center rounded-full bg-zinc-100 px-3 font-medium text-zinc-700">
            {configuredCount}/{requiredCount}개 설정됨
          </span>
          <span className="inline-flex h-10 items-center rounded-full bg-blue-50 px-3 font-medium text-blue-700">
            인증 방식: {authType}
          </span>
        </div>
      </div>

      {!ready ? (
        <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          아직 실행에 필요한 값이 부족합니다. 아래 필수값을 모두 채워야 실제 API 호출이
          가능합니다.
        </p>
      ) : null}

      {!ready && missingFields.length > 0 ? (
        <div className="mt-4 rounded-lg border border-zinc-200 bg-white p-4">
          <p className="text-sm font-medium text-zinc-700">지금 비어 있는 필수값</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {missingFields.map((field) => (
              <span
                className="inline-flex rounded-full bg-zinc-100 px-3 py-2 text-sm text-zinc-700"
                key={field}
              >
                {field}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4">
          <p className="text-sm font-medium text-zinc-700">먼저 준비할 것</p>
          <ul className="mt-3 grid gap-2 text-sm text-zinc-600">
            {keySteps.map((step) => (
              <li className="rounded-md bg-white px-3 py-2" key={step}>
                {step}
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4">
          <p className="text-sm font-medium text-zinc-700">주의할 점</p>
          <ul className="mt-3 grid gap-2 text-sm text-zinc-600">
            {notes.map((note) => (
              <li className="rounded-md bg-white px-3 py-2" key={note}>
                {note}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
