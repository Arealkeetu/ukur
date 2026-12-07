"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

const navItems = [
  { href: "/today", label: "Today" },
  { href: "/customers", label: "Customers" },
  { href: "/orders", label: "Orders" },
  { href: "/calendar", label: "Calendar" },
  { href: "/cutting", label: "Cutting" },
];

function isNavActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function Header() {
  const router = useRouter();

  async function signOut() {
    const supabase = getSupabaseBrowserClient();
    if (supabase) await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-10 h-14 bg-card border-b border-line">
      <div className="mx-auto max-w-3xl px-4 h-full flex items-center justify-between">
        <Link href="/today" className="font-extrabold text-plum tracking-tight">
          Ukur
        </Link>
        <button
          onClick={() => void signOut()}
          className="text-sm font-medium text-muted hover:text-ink"
        >
          Sign out
        </button>
      </div>
    </header>
  );
}

function BottomNav() {
  const pathname = usePathname();
  if (pathname === "/login") return null;
  return (
    <nav className="sticky bottom-0 z-10 bg-card border-t border-line shadow-[0_-4px_16px_rgba(36,26,46,0.06)] pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto max-w-3xl grid grid-cols-5">
        {navItems.map((item) => {
          const active = isNavActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex min-h-[44px] items-center justify-center mx-1 my-1 rounded-xl text-[13px] ${
                active
                  ? "bg-plum-soft text-plum font-bold"
                  : "text-muted font-medium"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      <main className="flex-1 pb-24">{children}</main>
      {/* usePathname() is runtime-only, so the nav streams in after prerender. */}
      <Suspense fallback={<div className="h-16" />}>
        <BottomNav />
      </Suspense>
    </>
  );
}
