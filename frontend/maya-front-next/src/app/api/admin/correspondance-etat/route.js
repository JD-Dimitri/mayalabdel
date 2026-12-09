import { NextResponse } from "next/server";
import { isAdmin, sameOrigin } from "@/lib/gestion/http";
import { setMessageState } from "@/lib/messageStates";

// V5.1 §22 — changement d'état d'une demande « Problème d'accès code client » (formulaire HTML
// de /reception-mails-correspondance-privee). Session administrateur et même origine exigées.
export async function POST(request) {
  if (!sameOrigin(request) || !(await isAdmin())) return NextResponse.json({ ok: false }, { status: 403 });
  const form = await request.formData().catch(() => null);
  const id = String(form?.get("id") || "");
  const ok = setMessageState(id, String(form?.get("state") || ""), String(form?.get("note") || ""));
  const url = new URL(`/reception-mails-correspondance-privee?id=${encodeURIComponent(id)}${ok ? "" : "&etat=refus"}`, request.url);
  return NextResponse.redirect(url, 303);
}
