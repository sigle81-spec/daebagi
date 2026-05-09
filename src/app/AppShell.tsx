"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";

type NavItem = {
  href: string;
  label: string;
};

type NavGroup = {
  href?: string;
  items: NavItem[];
  label: string;
};

const navGroups: NavGroup[] = [
  {
    href: "/",
    items: [{ href: "/", label: "홈" }],
    label: "대시보드",
  },
  {
    items: [
      { href: "/products", label: "상품 등록" },
      { href: "/products/manage", label: "등록 상품 관리" },
      { href: "/products/groups", label: "그룹 상품 관리" },
      { href: "/products/sourcing", label: "AI 소싱" },
      { href: "/products/upload", label: "업로드 설정" },
    ],
    label: "상품 관리",
  },
  {
    items: [
      { href: "/orders", label: "상품 주문 관리" },
      { href: "/customers", label: "고객 문의 관리" },
      { href: "/shipments", label: "배송대행지" },
      { href: "/calendar", label: "셀러 캘린더" },
    ],
    label: "주문 관리",
  },
  {
    items: [
      { href: "/market/coupang", label: "쿠팡" },
      { href: "/market/smartstore", label: "스마트스토어" },
      { href: "/market/elevenst", label: "11번가" },
      { href: "/market/lotteon", label: "롯데ON" },
      { href: "/market/gmarket", label: "G마켓" },
      { href: "/market/auction", label: "옥션" },
    ],
    label: "마켓 설정",
  },
  {
    items: [
      { href: "/analytics", label: "퍼센티 애널리틱스" },
      { href: "/ledger", label: "구매대행 장부" },
      { href: "/settlement", label: "정산" },
      { href: "/stats", label: "통계" },
      { href: "/translate", label: "브라우저 번역하기" },
      { href: "/editor", label: "텍스트 에디터" },
      { href: "/image-editor", label: "AI 이미지 편집기" },
      { href: "/settings", label: "설정" },
    ],
    label: "운영 도구",
  },
];

function isCurrentPath(pathname: string, href: string) {
  if (href === "/") {
    return pathname === "/";
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavGroupItem({
  group,
  isOpen,
  isActive,
  pathname,
  onToggle,
  onNavigate,
}: {
  group: NavGroup;
  isActive: boolean;
  isOpen: boolean;
  pathname: string;
  onNavigate?: () => void;
  onToggle: () => void;
}) {
  return (
    <div className="grid gap-2">
      <button
        className={`flex h-12 min-h-[48px] items-center justify-between rounded-lg border px-3 text-left font-medium transition ${
          isActive || isOpen
            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
            : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950"
        }`}
        onClick={onToggle}
        type="button"
      >
        <span>{group.label}</span>
        <span className="text-sm text-zinc-500">{isOpen ? "▾" : "▸"}</span>
      </button>
      {group.href ? (
        <Link
          className={`ml-2 inline-flex h-9 min-h-[40px] items-center rounded-full px-3 text-xs font-medium ${
            isCurrentPath(pathname, group.href)
              ? "bg-zinc-950 text-white"
              : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
          }`}
          href={group.href}
          onClick={onNavigate}
        >
          대시보드 열기
        </Link>
      ) : null}
      {isOpen ? (
        <div className="ml-2 grid gap-1 border-l border-zinc-200 pl-3">
          {group.items.map((item) => (
            <Link
              className={`flex h-11 min-h-[44px] items-center rounded-md px-3 text-sm ${
                isCurrentPath(pathname, item.href)
                  ? "bg-emerald-50 font-medium text-emerald-700"
                  : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950"
              }`}
              href={item.href}
              key={item.href}
              onClick={onNavigate}
            >
              {item.label}
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const [openGroups, setOpenGroups] = useState<Set<string>>(() => {
    const open = new Set<string>();

    for (const group of navGroups) {
      if (group.items.some((item) => isCurrentPath(pathname, item.href))) {
        open.add(group.label);
      }
    }

    return open;
  });

  function toggleGroup(label: string) {
    setOpenGroups((current) => {
      const next = new Set(current);

      if (next.has(label)) {
        next.delete(label);
      } else {
        next.add(label);
      }

      return next;
    });
  }

  return (
    <nav className="grid gap-3 text-sm">
      {navGroups.map((group) => {
        const activeItem = group.items.some((item) => isCurrentPath(pathname, item.href));
        const isOpen = openGroups.has(group.label) || activeItem;

        return (
          <NavGroupItem
            group={group}
            isActive={activeItem}
            isOpen={isOpen}
            pathname={pathname}
            key={group.label}
            onNavigate={onNavigate}
            onToggle={() => toggleGroup(group.label)}
          />
        );
      })}
    </nav>
  );
}

export default function AppShell({ children }: { children: ReactNode }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  return (
    <div className="min-h-screen md:flex">
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-zinc-200 bg-white px-4 md:hidden">
        <div>
          <p className="text-base font-semibold">Daebagi</p>
          <p className="text-xs text-zinc-500">내부 관리 도구</p>
        </div>
        <button
          aria-expanded={isMenuOpen}
          aria-label="메뉴 열기"
          className="flex h-12 min-h-[48px] w-12 items-center justify-center rounded-md border border-zinc-300 text-2xl leading-none"
          onClick={() => setIsMenuOpen(true)}
          type="button"
        >
          ≡
        </button>
      </header>

      <aside className="hidden border-r border-zinc-200 bg-white px-4 py-4 md:block md:w-72">
        <div className="mb-5 rounded-xl border border-zinc-200 bg-zinc-50 p-4">
          <p className="text-lg font-semibold">Daebagi</p>
          <p className="mt-1 text-sm text-zinc-600">셀러 운영 작업공간</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="rounded-full bg-white px-3 py-1 text-xs text-zinc-600">
              상품 / 주문 / 마켓
            </span>
            <span className="rounded-full bg-white px-3 py-1 text-xs text-zinc-600">
              내부 관리 도구
            </span>
          </div>
        </div>
        <NavLinks />
      </aside>

      {isMenuOpen ? (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            aria-label="메뉴 닫기"
            className="absolute inset-0 bg-black/30"
            onClick={() => setIsMenuOpen(false)}
            type="button"
          />
          <aside className="absolute inset-y-0 left-0 z-50 w-80 max-w-[90vw] border-r border-zinc-200 bg-white px-4 py-4 shadow-xl">
            <div className="mb-5 rounded-xl border border-zinc-200 bg-zinc-50 p-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-lg font-semibold">Daebagi</p>
                  <p className="mt-1 text-sm text-zinc-600">셀러 운영 작업공간</p>
                </div>
                <button
                  aria-label="메뉴 닫기"
                  className="flex h-11 min-h-[44px] w-11 items-center justify-center rounded-md border border-zinc-300 text-xl"
                  onClick={() => setIsMenuOpen(false)}
                  type="button"
                >
                  ×
                </button>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="rounded-full bg-white px-3 py-1 text-xs text-zinc-600">
                  상품 / 주문 / 마켓
                </span>
                <span className="rounded-full bg-white px-3 py-1 text-xs text-zinc-600">
                  내부 관리 도구
                </span>
              </div>
            </div>
            <NavLinks onNavigate={() => setIsMenuOpen(false)} />
          </aside>
        </div>
      ) : null}

      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
