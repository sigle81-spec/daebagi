"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";

const navItems = [
  { href: "/", label: "대시보드" },
  { href: "/products", label: "상품 관리" },
  { href: "/orders", label: "주문 관리" },
  { href: "/customers", label: "고객 주소록" },
  { href: "/settlement", label: "정산" },
  { href: "/stats", label: "통계" },
  { href: "/settings", label: "설정" },
];

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="flex flex-col gap-2 text-sm">
      {navItems.map((item) => (
        <Link
          className="flex h-12 min-h-[48px] items-center rounded-md px-3 font-medium hover:bg-zinc-100"
          href={item.href}
          key={item.href}
          onClick={onNavigate}
        >
          {item.label}
        </Link>
      ))}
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

      <aside className="hidden border-r border-zinc-200 bg-white px-5 py-4 md:block md:w-64">
        <div className="mb-6">
          <p className="text-lg font-semibold">Daebagi</p>
          <p className="text-sm text-zinc-500">내부 관리 도구</p>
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
          <aside className="absolute inset-y-0 left-0 z-50 w-72 max-w-[85vw] border-r border-zinc-200 bg-white px-5 py-4 shadow-xl">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <p className="text-lg font-semibold">Daebagi</p>
                <p className="text-sm text-zinc-500">내부 관리 도구</p>
              </div>
              <button
                aria-label="메뉴 닫기"
                className="flex h-12 min-h-[48px] w-12 items-center justify-center rounded-md border border-zinc-300 text-xl"
                onClick={() => setIsMenuOpen(false)}
                type="button"
              >
                ×
              </button>
            </div>
            <NavLinks onNavigate={() => setIsMenuOpen(false)} />
          </aside>
        </div>
      ) : null}

      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
