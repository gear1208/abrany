import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/* Recibe los datos del formulario, los valida y los envía a la hoja de Google
   (Apps Script). La dirección del script y la clave NO están en el código:
   se configuran como variables de entorno en Vercel
   (LEADS_WEBHOOK_URL y LEADS_SECRET). */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^[0-9+()\-\s.]{7,25}$/;
const INTERESTS = ["Diagnóstico", "Gestión integral", "Solución empresarial", "Otro"];

const clean = (v: unknown, max: number) =>
  typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max) : "";

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "bad_request" }, { status: 400 });
  }

  // Trampa para robots: un campo oculto que una persona nunca llena.
  if (clean(body.website, 200)) return NextResponse.json({ ok: true });

  const name = clean(body.name, 120);
  const email = clean(body.email, 160);
  const phone = clean(body.phone, 25);
  const company = clean(body.company, 160);
  const interest = clean(body.interest, 60);
  const message = clean(body.message, 2000);
  const ref = clean(body.ref, 40).toUpperCase().replace(/[^A-Z0-9_-]/g, "");

  const errors: Record<string, string> = {};
  if (name.length < 2) errors.name = "Escriba su nombre.";
  if (!EMAIL.test(email)) errors.email = "Escriba un correo válido.";
  if (phone && !PHONE.test(phone)) errors.phone = "Revise el teléfono.";
  if (interest && !INTERESTS.includes(interest)) errors.interest = "Elija una opción.";
  if (body.consent !== true) errors.consent = "Debe autorizar el tratamiento de sus datos.";
  if (Object.keys(errors).length) {
    return NextResponse.json({ ok: false, error: "validation", fields: errors }, { status: 422 });
  }

  const url = process.env.LEADS_WEBHOOK_URL;
  const secret = process.env.LEADS_SECRET;
  if (!url || !secret) {
    console.error("[lead] Faltan LEADS_WEBHOOK_URL o LEADS_SECRET en Vercel.");
    return NextResponse.json({ ok: false, error: "not_configured" }, { status: 503 });
  }

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        secret,
        type: "lead",
        name,
        email,
        phone,
        company,
        interest,
        message,
        ref,
        consent: true,
        consentAt: new Date().toISOString(),
      }),
      signal: AbortSignal.timeout(12000),
    });
    const data = (await res.json().catch(() => null)) as { ok?: boolean } | null;
    if (!res.ok || !data?.ok) throw new Error(`webhook ${res.status}`);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[lead] No se pudo guardar el contacto:", err);
    return NextResponse.json({ ok: false, error: "upstream" }, { status: 502 });
  }
}
