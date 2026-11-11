import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/* Enlace corto de los QR:  tu-sitio.com/q/EMP001
   Lleva al sitio con el código de la empresa (?e=EMP001). La visita se
   registra desde la página, una sola vez por persona y por sesión. */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  const clean = code.toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 40);

  const url = req.nextUrl.clone();
  url.pathname = "/";
  url.search = clean.length >= 2 ? `?e=${clean}` : "";

  const res = NextResponse.redirect(url, 302);
  res.headers.set("Cache-Control", "no-store");
  return res;
}
