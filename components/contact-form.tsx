"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { EASE } from "@/lib/motion";
import { Caret } from "./glyphs";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^[0-9+()\-\s.]{7,25}$/;
const INTERESTS = ["Diagnóstico", "Gestión integral", "Solución empresarial", "Otro"] as const;

type Status = "idle" | "sending" | "sent" | "error";
type Fields = "name" | "email" | "phone" | "interest" | "consent";

const REF_KEY = "gpe_ref";

/* Correo al que pueden escribir directamente. Cuando exista el correo con
   dominio propio, se cambia aquí y se actualiza en todo el sitio. */
const CONTACT_EMAIL = "contactenos.gpe@gmail.com";

/* Números de contacto (llamada o WhatsApp): "label" es lo que se ve y "tel" el número
   completo con el indicativo de Colombia (+57). */
const CONTACT_PHONES = [
  { label: "320 394 3428", tel: "+573203943428" },
  { label: "313 373 7394", tel: "+573133737394" },
] as const;

/* Código de la empresa que llegó desde el QR (…/?e=EMP001). Se guarda para
   saber qué empresa dejó sus datos, aunque navegue por la página. */
function readRef(): string {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get("e");
    if (fromUrl) {
      const code = fromUrl.toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 40);
      if (code) sessionStorage.setItem(REF_KEY, code);
    }
    return sessionStorage.getItem(REF_KEY) ?? "";
  } catch {
    return "";
  }
}

const inputCls =
  "w-full rounded-2xl border border-transparent bg-white/45 px-5 py-3.5 font-sans text-sm text-ink outline-none transition-colors placeholder:text-ink/40 focus:border-ink/40 aria-[invalid=true]:border-ink/60";
const labelCls = "font-sans text-xs uppercase tracking-[0.18em] text-ink/55";

export function ContactForm() {
  const [status, setStatus] = useState<Status>("idle");
  const [errors, setErrors] = useState<Partial<Record<Fields, string>>>({});
  const [interest, setInterest] = useState<string>("");
  const [ref, setRef] = useState("");

  useEffect(() => {
    setRef(readRef());
    const onInterest = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if ((INTERESTS as readonly string[]).includes(detail)) setInterest(detail);
    };
    window.addEventListener("gpe:interest", onInterest);
    return () => window.removeEventListener("gpe:interest", onInterest);
  }, []);

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (status === "sending") return;
    const form = e.currentTarget;
    const fd = new FormData(form);
    const val = (k: string) => String(fd.get(k) ?? "").trim();

    const next: Partial<Record<Fields, string>> = {};
    if (val("name").length < 2) next.name = "Escriba su nombre.";
    if (!EMAIL.test(val("email"))) next.email = "Escriba un correo válido.";
    if (val("phone") && !PHONE.test(val("phone"))) next.phone = "Revise el teléfono.";
    if (!fd.get("consent")) next.consent = "Debe autorizar el tratamiento de sus datos.";
    setErrors(next);
    if (Object.keys(next).length) return;

    setStatus("sending");
    try {
      const res = await fetch("/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: val("name"),
          email: val("email"),
          phone: val("phone"),
          company: val("company"),
          interest: val("interest"),
          message: val("message"),
          website: val("website"),
          consent: true,
          ref,
        }),
      });
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; fields?: Partial<Record<Fields, string>> }
        | null;
      if (res.status === 422 && data?.fields) {
        setErrors(data.fields);
        setStatus("idle");
        return;
      }
      if (!res.ok || !data?.ok) throw new Error("fail");
      form.reset();
      setInterest("");
      setStatus("sent");
    } catch {
      setStatus("error");
    }
  };

  return (
    <div
      id="contact-form"
      className="glass mt-16 grid scroll-mt-28 gap-10 rounded-[40px] p-8 sm:p-10 lg:mt-20 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16 lg:p-14"
    >
      <div className="flex flex-col gap-6">
        <h3 className="font-display text-3xl font-semibold uppercase leading-[0.95] tracking-[-0.03em] text-ink sm:text-4xl">
          Déjenos sus datos
        </h3>
        <p className="max-w-[40ch] font-sans text-sm leading-relaxed text-ink/70">
          Cuéntenos brevemente su situación y nos comunicaremos con usted para
          definir cómo podemos ayudarle.
        </p>
        <ol className="flex flex-col gap-4 font-sans text-sm text-ink/80">
          {["Recibimos su solicitud.", "Revisamos su caso.", "Nos comunicamos con usted."].map(
            (step, i) => (
              <li key={step} className="flex items-center gap-4">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink/10 text-xs text-ink">
                  0{i + 1}
                </span>
                {step}
              </li>
            ),
          )}
          <li className="flex items-start gap-4">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink/10 text-xs text-ink">
              04
            </span>
            <span className="leading-relaxed">
              Escríbanos a{" "}
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="font-semibold text-ink underline underline-offset-4 transition-opacity hover:opacity-75"
              >
                {CONTACT_EMAIL}
              </a>{" "}
              o contáctenos por llamada o WhatsApp al{" "}
              {CONTACT_PHONES.map((ph, i) => (
                <span key={ph.tel}>
                  {i > 0 && " o "}
                  <a
                    href={`https://wa.me/${ph.tel.replace("+", "")}?text=${encodeURIComponent("Hola, quisiera información sobre sus servicios.")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`WhatsApp ${ph.label}`}
                    className="whitespace-nowrap font-semibold text-ink underline underline-offset-4 transition-opacity hover:opacity-75"
                  >
                    {ph.label}
                  </a>
                </span>
              ))}
              .
            </span>
          </li>
        </ol>
      </div>

      <div className="flex flex-col gap-8">
      <AnimatePresence mode="wait" initial={false}>
        {status === "sent" ? (
          <motion.div
            key="sent"
            role="status"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease: EASE }}
            className="flex min-h-[18rem] flex-col items-start justify-center gap-5 rounded-[28px] bg-white/35 p-8"
          >
            <p className="font-display text-2xl font-semibold uppercase leading-tight tracking-[-0.02em] text-ink">
              ¡Gracias! Recibimos sus datos
            </p>
            <p className="max-w-[44ch] font-sans text-sm leading-relaxed text-ink/70">
              Nos pondremos en contacto con usted lo antes posible.
            </p>
            <button
              type="button"
              onClick={() => setStatus("idle")}
              className="font-sans text-sm font-semibold text-ink underline underline-offset-4"
            >
              Enviar otra solicitud
            </button>
          </motion.div>
        ) : (
          <motion.form
            key="form"
            onSubmit={onSubmit}
            onChange={(e) => {
              const field = (e.target as unknown as { name?: string }).name as Fields | undefined;
              if (field && errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
              if (status === "error") setStatus("idle");
            }}
            noValidate
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: EASE }}
            className="grid gap-5 sm:grid-cols-2"
          >
            {/* Trampa para robots: las personas no ven ni llenan este campo. */}
            <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
              <label>
                No llenar
                <input type="text" name="website" tabIndex={-1} autoComplete="off" />
              </label>
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="cf-name" className={labelCls}>Nombre *</label>
              <input id="cf-name" name="name" type="text" autoComplete="name" maxLength={120}
                aria-invalid={!!errors.name} aria-describedby="cf-name-err" className={inputCls} placeholder="Su nombre completo" />
              <p id="cf-name-err" role="alert" className="min-h-4 font-sans text-xs text-ink/70">{errors.name}</p>
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="cf-company" className={labelCls}>Empresa</label>
              <input id="cf-company" name="company" type="text" autoComplete="organization" maxLength={160}
                className={inputCls} placeholder="Nombre de su empresa (opcional)" />
              <p className="min-h-4" />
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="cf-email" className={labelCls}>Correo *</label>
              <input id="cf-email" name="email" type="email" inputMode="email" autoComplete="email" maxLength={160}
                aria-invalid={!!errors.email} aria-describedby="cf-email-err" className={inputCls} placeholder="correo@empresa.com" />
              <p id="cf-email-err" role="alert" className="min-h-4 font-sans text-xs text-ink/70">{errors.email}</p>
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="cf-phone" className={labelCls}>Teléfono o WhatsApp</label>
              <input id="cf-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={25}
                aria-invalid={!!errors.phone} aria-describedby="cf-phone-err" className={inputCls} placeholder="+57 300 000 0000" />
              <p id="cf-phone-err" role="alert" className="min-h-4 font-sans text-xs text-ink/70">{errors.phone}</p>
            </div>

            <div className="flex flex-col gap-2 sm:col-span-2">
              <label htmlFor="cf-interest" className={labelCls}>¿Qué le interesa?</label>
              <select id="cf-interest" name="interest" value={interest} onChange={(e) => setInterest(e.target.value)} className={inputCls}>
                <option value="">Elija una opción (opcional)</option>
                {INTERESTS.map((o) => (
                  <option key={o} value={o}>{o}</option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-2 sm:col-span-2">
              <label htmlFor="cf-message" className={labelCls}>Cuéntenos su caso</label>
              <textarea id="cf-message" name="message" rows={4} maxLength={2000} className={`${inputCls} resize-y`}
                placeholder="Describa brevemente su situación (opcional)" />
            </div>

            <div className="flex flex-col gap-2 sm:col-span-2">
              <label className="flex cursor-pointer items-start gap-3 font-sans text-xs leading-relaxed text-ink/75">
                <input type="checkbox" name="consent" aria-invalid={!!errors.consent} aria-describedby="cf-consent-err"
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#273c59]" />
                <span>
                  Autorizo el tratamiento de mis datos personales para que me contacten sobre
                  mi solicitud, conforme a la política de tratamiento de datos. *
                </span>
              </label>
              <p id="cf-consent-err" role="alert" className="min-h-4 font-sans text-xs text-ink/70">{errors.consent}</p>
            </div>

            <div className="flex flex-col items-start gap-3 sm:col-span-2">
              <button type="submit" disabled={status === "sending"}
                className="group flex items-center gap-5 rounded-full bg-ink py-4 pl-7 pr-5 font-sans text-sm font-semibold text-sky transition-opacity hover:opacity-85 disabled:opacity-60">
                {status === "sending" ? "Enviando…" : "Enviar mis datos"}
                <Caret className="h-4 w-4 transition-transform duration-500 ease-out group-hover:translate-x-1" />
              </button>
              <AnimatePresence>
                {status === "error" && (
                  <motion.p role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                    className="font-sans text-xs leading-relaxed text-ink/80">
                    No pudimos enviar sus datos. Intente de nuevo en unos minutos.
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      <p className="border-t border-ink/15 pt-6 font-sans text-sm leading-relaxed text-ink/75">
        O puede escribirnos directamente a{" "}
        <a
          href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Consulta desde el sitio web")}`}
          className="font-semibold text-ink underline underline-offset-4 transition-opacity hover:opacity-75"
        >
          {CONTACT_EMAIL}
        </a>
      </p>
      </div>
    </div>
  );
}
