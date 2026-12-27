"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { site } from "@/content/site";
import { useHasSchedule } from "@/features/schedule/ScheduleAvailability";

const NAV_LINKS = [
  { href: "/", label: "Escuchar" },
  { href: "/programacion", label: "Programación" },
];

export function Header() {
  const pathname = usePathname();
  const hasSchedule = useHasSchedule();
  const links = NAV_LINKS.filter(
    (link) => link.href !== "/programacion" || hasSchedule || pathname.startsWith(link.href),
  );

  return (
    <header className="sticky top-0 z-40 border-b border-[#262626] bg-black pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-1 gap-y-1 px-4 py-2 sm:py-4">
        <Link href="/" className="inline-flex min-h-11 min-w-0 items-center gap-2 rounded-md sm:gap-2.5 text-base font-bold tracking-tight text-white sm:text-lg">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/icon.svg" alt="" width={32} height={32} className="shrink-0" />
          <span className="break-words">{site.name}</span>
        </Link>
        <nav
          aria-label="Principal"
          className="ml-auto flex items-center whitespace-nowrap text-sm sm:gap-1"
        >
          {links.map((link) => {
            const active =
              link.href === "/"
                ? pathname === "/"
                : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-11 items-center rounded-full px-2 py-1.5 sm:px-2.5 transition-transform duration-150 active:scale-[0.97] ${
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
