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
    <header className="glass sticky top-0 z-40 border-b border-white/10">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="inline-flex min-h-11 min-w-0 items-center gap-2 rounded-md text-base font-bold tracking-tight sm:text-lg">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/megahits-logo.webp" alt="" width={36} height={36} className="hidden shrink-0 rounded-md sm:block" />
          <span className="break-words">{site.name}</span>
        </Link>
        <nav
          aria-label="Principal"
          className="flex items-center gap-1 overflow-x-auto whitespace-nowrap text-sm"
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
