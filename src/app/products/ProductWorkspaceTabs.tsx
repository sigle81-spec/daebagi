import Link from "next/link";

type ProductWorkspaceTabsProps = {
  active: "register" | "manage" | "groups" | "sourcing" | "upload";
};

const tabs = [
  { href: "/products", id: "register", label: "신규 등록" },
  { href: "/products/manage", id: "manage", label: "등록 관리" },
  { href: "/products/groups", id: "groups", label: "그룹 관리" },
  { href: "/products/sourcing", id: "sourcing", label: "AI 소싱" },
  { href: "/products/upload", id: "upload", label: "업로드 큐" },
] as const;

export default function ProductWorkspaceTabs({
  active,
}: ProductWorkspaceTabsProps) {
  return (
    <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white p-2 shadow-sm">
      <div className="flex min-w-max gap-2">
      {tabs.map((tab) => {
        const isActive = tab.id === active;

        return (
          <Link
            className={`inline-flex h-11 min-h-[44px] items-center rounded-md px-4 text-sm font-medium ${
              isActive
                ? "bg-zinc-950 text-white"
                : "border border-transparent text-zinc-600 hover:border-zinc-200 hover:bg-zinc-100"
            }`}
            key={tab.id}
            href={tab.href}
          >
            {tab.label}
          </Link>
        );
      })}
      </div>
    </div>
  );
}
