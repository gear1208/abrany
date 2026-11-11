"use client";

import { useEffect } from "react";

/* Si la persona llegó desde un QR (…/?e=EMP001), registra la visita.
   - Cuenta una sola vez por código en una ventana de 30 minutos, para que
     recargar la página no infle los números.
   - Guarda el código para que el formulario sepa de qué empresa viene. */

const REF_KEY = "gpe_ref";
const WINDOW_MS = 30 * 60 * 1000;

const clean = (v: string) => v.toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 40);

export function VisitTracker() {
  useEffect(() => {
    try {
      const raw = new URLSearchParams(window.location.search).get("e");
      const code = raw ? clean(raw) : "";
      if (code.length < 2) return;

      sessionStorage.setItem(REF_KEY, code);

      const key = `gpe_visit_${code}`;
      const last = Number(localStorage.getItem(key) ?? 0);
      if (Date.now() - last < WINDOW_MS) return;
      localStorage.setItem(key, String(Date.now()));

      fetch("/api/visit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ref: code }),
        keepalive: true,
      })
        .then((r) => {
          if (!r.ok) localStorage.removeItem(key); // reintenta en la próxima visita
        })
        .catch(() => localStorage.removeItem(key));
    } catch {
      /* navegación privada o almacenamiento bloqueado: el sitio sigue igual */
    }
  }, []);

  return null;
}
