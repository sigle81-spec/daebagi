import Link from "next/link";

type QueryField =
  | {
      defaultValue?: string;
      name: string;
      placeholder?: string;
      type: "text";
    }
  | {
      defaultValue?: string;
      name: string;
      options: { label: string; value: string }[];
      type: "select";
    };

type ProductQueryBarProps = {
  helpText?: string;
  fields: QueryField[];
  gridClassName: string;
  quickGroups?: {
    label: string;
    links: {
      active: boolean;
      href: string;
      label: string;
    }[];
  }[];
  resetHref?: string;
  submitLabel: string;
};

export default function ProductQueryBar({
  helpText,
  fields,
  gridClassName,
  quickGroups,
  resetHref,
  submitLabel,
}: ProductQueryBarProps) {
  return (
    <section className={`grid gap-3 rounded-lg border border-zinc-200 bg-white p-4 shadow-sm ${gridClassName}`}>
      <form className="grid gap-3 md:grid-cols-[1fr_auto] md:items-start">
        <div className="grid gap-3 md:grid-cols-[1fr_repeat(2,minmax(0,180px))]">
          {fields.map((field) => {
            if (field.type === "select") {
              return (
                <select
                  className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                  defaultValue={field.defaultValue}
                  key={field.name}
                  name={field.name}
                >
                  {field.options.map((option) => (
                    <option key={option.value || "all"} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              );
            }

            return (
              <input
                className="h-12 min-h-[48px] rounded-md border border-zinc-300 px-3 outline-none focus:border-zinc-500"
                defaultValue={field.defaultValue}
                key={field.name}
                name={field.name}
                placeholder={field.placeholder}
              />
            );
          })}
        </div>
        <div className="flex gap-3">
          <button
            className="h-12 min-h-[48px] flex-1 rounded-md bg-zinc-950 px-4 font-medium text-white hover:bg-zinc-800"
            type="submit"
          >
            {submitLabel}
          </button>
          {resetHref ? (
            <Link
              className="inline-flex h-12 min-h-[48px] items-center rounded-md border border-zinc-300 px-4 font-medium hover:bg-zinc-100"
              href={resetHref}
            >
              초기화
            </Link>
          ) : null}
        </div>
      </form>
      {quickGroups?.length ? (
        <div className="grid gap-4">
          {quickGroups.map((group) => (
            <div className="grid gap-2" key={group.label}>
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
                {group.label}
              </p>
              <div className="flex flex-wrap gap-2">
                {group.links.map((link) => (
                  <Link
                    className={`inline-flex h-10 items-center rounded-full px-3 text-sm font-medium ${
                      link.active
                        ? "bg-zinc-950 text-white"
                        : "border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100"
                    }`}
                    href={link.href}
                    key={`${group.label}-${link.label}`}
                  >
                    {link.label}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : null}
      {helpText ? <p className="text-sm text-zinc-500">{helpText}</p> : null}
    </section>
  );
}
