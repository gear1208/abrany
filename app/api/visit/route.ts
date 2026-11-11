import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/* Registra que una empresa abrió el sitio desde su QR. Guarda SOLO el código
   de la empresa y la hora (el script de Google agrega el nombre). No guarda
   datos personales. Usa las mismas variables de Vercel que el formulario:
   LEADS_WEBHOOK_URL y LEADS_SECRET. */

const CODE = /^[A-Z0-9_-]{2,40}$/;

export async function POST(req: Request) {
  let body: { ref?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const ref =
    typeof body.ref === "string"
      ? body.ref.toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 40)
      : "";
  if (!CODE.test(ref)) return NextResponse.json({ ok: false }, { status: 422 });

  const url = process.env.LEADS_WEBHOOK_URL;
  const secret = process.env.LEADS_SECRET;
  if (!url || !secret) {
    console.error("[visit] Faltan LEADS_WEBHOOK_URL o LEADS_SECRET en Vercel.");
    return NextResponse.json({ ok: false }, { status: 503 });
  }

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret, type: "visit", ref }),
      signal: AbortSignal.timeout(12000),
    });
    const data = (await res.json().catch(() => null)) as { ok?: boolean } | null;
    if (!res.ok || !data?.ok) throw new Error(`webhook ${res.status}`);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[visit] No se pudo registrar la visita:", err);
    return NextResponse.json({ ok: false }, { status: 502 });
  }
}
