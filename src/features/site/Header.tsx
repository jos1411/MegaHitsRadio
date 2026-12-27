"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { site } from "@/content/site";

const NAV_LINKS = [
  { href: "/", label: "Escuchar" },
  { href: "/programacion", label: "Programación" },
];

export function Header() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-[#262626] bg-black pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:flex-nowrap sm:py-4">
        <Link href="/" className="inline-flex min-h-11 min-w-0 items-center gap-2.5 rounded-md text-base font-bold tracking-tight text-white sm:text-lg">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/icon.svg" alt="" width={32} height={32} className="shrink-0" />
          <span className="break-words">{site.name}</span>
        </Link>
        <nav
          aria-label="Principal"
          className="flex w-full items-center gap-1 overflow-x-auto whitespace-nowrap text-sm sm:w-auto"
        >
          {NAV_LINKS.map((link) => {
            const active =
              link.href === "/"
                ? pathname === "/"
                : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-11 items-center rounded-full px-2.5 py-1.5 transition duration-150 active:scale-[0.97] ${
                  active
                    ? "bg-accent/20 font-semibold text-foreground"
                    : "text-muted hover:text-foreground"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
