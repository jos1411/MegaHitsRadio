import { site } from "@/content/site";

export function Footer() {
  return (
    <footer className="border-t border-[#262626] bg-black">
      <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:py-8">
        <div className="min-w-0">
          <p className="font-semibold text-white">{site.name}</p>
          <p className="text-sm text-[#A3A3A3]">{site.tagline}</p>
          <p className="text-xs text-[#A3A3A3]">
            MegaHits Radio Costa Rica · MegaHits Discomóvil
          </p>
        </div>
        <p className="text-xs text-[#A3A3A3]">
          © {new Date().getFullYear()} {site.name}.
        </p>
      </div>
    </footer>
  );
}
