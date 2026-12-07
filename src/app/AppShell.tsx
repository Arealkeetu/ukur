"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type NavIconProps = {
  d?: string[];
  rects?: { x: number; y: number; w: number; h: number; rx?: number }[];
  circles?: { cx: number; cy: number; r: number }[];
};

function NavIcon({ d = [], rects = [], circles = [] }: NavIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {rects.map((r) => (
        <rect key={`${r.x},${r.y}`} x={r.x} y={r.y} width={r.w} height={r.h} rx={r.rx ?? 0} />
      ))}
      {d.map((p) => (
        <path key={p} d={p} />
      ))}
      {circles.map((c) => (
        <circle key={`${c.cx},${c.cy}`} cx={c.cx} cy={c.cy} r={c.r} />
      ))}
    </svg>
  );
}

const navItems = [
  {
    href: "/today",
    label: "Home",
    icon: { d: ["M3 11l9-8 9 8", "M5 9.5V21h14V9.5"] },
  },
  {
    href: "/customers",
    label: "Customers",
    icon: {
      d: ["M5 20c1.5-3.5 4-5 7-5s5.5 1.5 7 5"],
      circles: [{ cx: 12, cy: 8, r: 3.5 }],
    },
  },
  {
    href: "/orders",
    label: "Orders",
    icon: {
      d: [
        "M15 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2",
        "M9.5 12h5",
        "M9.5 16h3",
      ],
      rects: [{ x: 9, y: 2, w: 6, h: 4, rx: 1 }],
    },
  },
  {
    href: "/calendar",
    label: "Calendar",
    icon: {
      d: ["M8 3v4", "M16 3v4", "M4 10.5h16"],
      rects: [{ x: 4, y: 5, w: 16, h: 16, rx: 2 }],
    },
  },
  {
    href: "/cutting",
    label: "Cutting",
    icon: {
      d: ["M8.2 7.7L20 19", "M8.2 16.3L20 5"],
      circles: [
        { cx: 6, cy: 6, r: 2.5 },
        { cx: 6, cy: 18, r: 2.5 },
      ],
    },
  },
];

function isNavActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

// Sub-pages show "‹ <section>" instead of the brand, so she can go back.
function backLinkFor(pathname: string): { href: string; label: string } | null {
  if (/^\/customers\/[^/]+/.test(pathname)) return { href: "/customers", label: "‹ Customers" };
  if (/^\/orders\/[^/]+/.test(pathname)) return { href: "/orders", label: "‹ Orders" };
  if (pathname === "/invoices") return { href: "/today", label: "‹ Home" };
  return null;
}

function Header() {
  const pathname = usePathname();
  const router = useRouter();

  async function signOut() {
    const supabase = getSupabaseBrowserClient();
    if (supabase) await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  const back = backLinkFor(pathname);

  return (
    <header className="sticky top-0 z-10 h-14 bg-card border-b border-line">
      <div className="mx-auto max-w-3xl px-4 h-full flex items-center justify-between">
        {back ? (
          <Link
            href={back.href}
            className="h-11 inline-flex items-center font-extrabold text-plum tracking-tight"
          >
            {back.label}
          </Link>
        ) : (
          <Link
            href="/today"
            className="h-11 inline-flex items-center font-extrabold text-plum tracking-tight"
          >
            Ukur
          </Link>
        )}
        {pathname !== "/login" && (
          <button
            onClick={() => void signOut()}
            className="h-11 inline-flex items-center text-sm font-medium text-muted hover:text-ink"
          >
            Sign out
          </button>
        )}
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
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[56px] mx-1 my-1 rounded-xl text-[11px] ${
                active
                  ? "bg-plum-soft text-plum font-bold"
                  : "text-muted font-medium"
              }`}
            >
              <NavIcon {...item.icon} />
              <span>{item.label}</span>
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
      {/* usePathname() is runtime-only, so these stream in after prerender. */}
      <Suspense fallback={<div className="h-14" />}>
        <Header />
      </Suspense>
      <main className="flex-1 pb-24">{children}</main>
      <Suspense fallback={<div className="h-16" />}>
        <BottomNav />
      </Suspense>
    </>
  );
}
