"use client";

import { useState, type FormEvent } from "react";

import { site } from "@/content/site";

export function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  const hasWhatsApp = Boolean(site.whatsappNumber);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!hasWhatsApp || !name.trim() || !message.trim()) return;

    const text = `Hola, soy ${name.trim()}${
      email.trim() ? ` (${email.trim()})` : ""
    }. ${message.trim()}`;
    const url = `https://wa.me/${site.whatsappNumber}?text=${encodeURIComponent(
      text,
    )}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const inputClassName =
    "min-h-11 rounded-lg border border-divider bg-elevated px-3 py-2 text-foreground outline-none transition-colors placeholder:text-muted/70 focus:border-white";

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex min-w-0 flex-col gap-2 text-sm">
          <span className="text-muted">Nombre</span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            placeholder="Tu nombre"
            className={inputClassName}
          />
        </label>
        <label className="flex min-w-0 flex-col gap-2 text-sm">
          <span className="text-muted">Correo (opcional)</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="tucorreo@ejemplo.com"
            className={inputClassName}
          />
        </label>
      </div>
      <label className="flex flex-col gap-2 text-sm">
        <span className="text-muted">Mensaje</span>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          required
          rows={5}
          placeholder="Contanos en qué podemos ayudarte…"
          className={`${inputClassName} resize-y`}
        />
      </label>

      {hasWhatsApp ? (
        <button
          type="submit"
          className="inline-flex min-h-11 max-w-full flex-wrap items-center gap-2 rounded-lg bg-white px-5 py-3 text-sm font-semibold text-black transition-colors hover:bg-neutral-200"
        >
          Enviar por WhatsApp
        </button>
      ) : (
        <p className="text-sm text-muted">
          WhatsApp no configurado. Escribinos a{" "}
          <a
            href={`mailto:${site.email}`}
            className="break-all text-white underline decoration-muted underline-offset-4 hover:decoration-white"
          >
            {site.email}
          </a>
          .
        </p>
      )}
    </form>
  );
}
