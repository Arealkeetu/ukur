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
    <header className="sticky top-0 z-10 bg-white border-b border-neutral-200">
      <div className="mx-auto max-w-3xl px-4 h-12 flex items-center justify-between">
        <Link href="/today" className="font-semibold tracking-tight">
          Ukur
        </Link>
        <button
          onClick={() => void signOut()}
          className="text-sm text-neutral-500 hover:text-neutral-900"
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
    <nav className="sticky bottom-0 z-10 bg-white border-t border-neutral-200">
      <div className="mx-auto max-w-3xl grid grid-cols-4">
        {navItems.map((item) => {
          const active = isNavActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`py-2.5 text-center text-sm font-medium ${
                active ? "text-neutral-900" : "text-neutral-400"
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
      <main className="flex-1 pb-4">{children}</main>
      {/* usePathname() is runtime-only, so the nav streams in after prerender. */}
      <Suspense fallback={<div className="h-11" />}>
        <BottomNav />
      </Suspense>
    </>
  );
}
