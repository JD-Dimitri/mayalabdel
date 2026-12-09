import { NextResponse } from "next/server";
import { isAdmin, datasetOf } from "@/lib/gestion/http";
import { snapshot, seriesDetail } from "@/lib/gestion/service.mjs";
import { formatDuration } from "@/lib/gestion/calc.mjs";

// Export CSV (séparateur « ; » + BOM : ouverture directe dans Excel FR).
function csv(rows) {
  const cell = (v) => {
    const s = v === null || v === undefined ? "" : String(v);
    const safe = /^[=+\-@]/.test(s) ? `'${s}` : s; // anti-injection de formules
    return /[";\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  return "﻿" + rows.map((r) => r.map(cell).join(";")).join("\r\n");
}

export async function GET(request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  const url = new URL(request.url);
  const dataset = datasetOf(url.searchParams.get("dataset"));
  const type = url.searchParams.get("type");
  const snap = snapshot(dataset);
  const yearOf = (id) => snap.years.find((y) => y.id === id)?.year ?? "";
  let rows;
  if (type === "series") {
    const d = seriesDetail(dataset, url.searchParams.get("id") || "");
    const h = snap.harvests.find((x) => x.id === d.series.harvestId);
    rows = [["Année", "Récolte", "Référence", "Numéro", "Statut"], ...d.instances.map((i) => [yearOf(h?.yearId), h?.number, i.commercialReference, i.serial, i.status])];
  } else if (type === "production") {
    rows = [["Année", "Récolte", "Code", "Variété", "Type", "Quantité", "Poids unitaire (g)", "Poids total (kg)"]];
    for (const l of snap.lines) {
      const h = snap.harvests.find((x) => x.id === l.harvestId);
      const v = snap.varieties.find((x) => x.id === l.varietyId);
      rows.push([yearOf(h?.yearId), h?.number, v?.code, v?.name, l.productType, l.quantity, l.unitWeightG, ((l.quantity * l.unitWeightG) / 1000).toFixed(2).replace(".", ",")]);
    }
  } else {
    rows = [["Année", "Récolte", "Intitulé", "Date", "Début", "Fin", "Durée", "Météo", "Température (°C)", "Humidité (%)", "Statut"],
      ...snap.harvests.map((h) => [yearOf(h.yearId), h.number, h.title, h.date, h.startTime, h.endTime, formatDuration(h.durationMinutes), h.weather, h.temperatureC, h.humidityPct, h.status])];
  }
  return new NextResponse(csv(rows), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="gestion-${type || "recoltes"}.csv"`, "Cache-Control": "no-store" } });
}
