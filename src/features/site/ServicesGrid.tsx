import { site } from "@/content/site";

export function ServicesGrid({ limit }: { limit?: number }) {
  const services = limit ? site.services.slice(0, limit) : site.services;

  if (services.length === 0) return null;

  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {services.map((service, index) => (
        <li
          key={service.title}
          className="min-w-0 rounded-xl border border-divider bg-surface p-5 sm:p-6"
        >
          <p className="mb-5 text-xs font-medium tabular-nums text-muted">
            {String(index + 1).padStart(2, "0")}
          </p>
          <h3 className="break-words text-base font-semibold">{service.title}</h3>
          <p className="mt-2 break-words text-sm leading-6 text-muted">
            {service.description}
          </p>
        </li>
      ))}
    </ul>
  );
}
