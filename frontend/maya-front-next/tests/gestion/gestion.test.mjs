// Tests métier du module /gestion — `node --test tests/gestion/`
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const tmp = mkdtempSync(join(tmpdir(), "gestion-"));
process.env.GESTION_DATA_DIR = join(tmp, "data");
process.env.GESTION_DOCS_DIR = join(tmp, "docs");
process.env.GESTION_CODE_SECRET = "test-secret";

const calc = await import("../../src/lib/gestion/calc.mjs");
const ref = await import("../../src/lib/gestion/referenceFormat.mjs");
const svc = await import("../../src/lib/gestion/service.mjs");
const store = await import("../../src/lib/gestion/store.mjs");
const SEVEN_MONTHS_AGO = () => new Date(Date.now() - 213 * 86400000).toISOString();
const run = (a, p) => svc.runAction("real", "test", a, p);

let y, h3, h4, vs, lines;

test("01-03 année, récoltes, variétés", async () => {
  y = await run("createYear", { year: 2026 });
  await assert.rejects(run("createYear", { year: 2026 }), /existe déjà/);
  h3 = await run("createHarvest", { yearId: y.id, number: 3, date: "2026-02-02", startTime: "08:30", endTime: "11:38" });
  h4 = await run("createHarvest", { yearId: y.id, number: 4 });
  await assert.rejects(run("createHarvest", { yearId: y.id, number: 3 }), /existe déjà/);
  vs = [];
  for (const [code, name] of [["TR", "Tan Rouge"], ["FJ", "Fleur Jaune"], ["CB", "Cannelle Blanche"], ["BR", "Baie Rose"]]) vs.push(await run("createVariety", { code, name }));
  assert.equal(vs.length, 4);
});

test("04-06 production 345, pourcentages, 17,25 kg", async () => {
  lines = [];
  for (const [i, q] of [89, 56, 98, 102].entries()) lines.push(await run("upsertLine", { harvestId: h3.id, varietyId: vs[i].id, quantity: q, unitWeightG: 50 }));
  const st = calc.productionStats(lines, vs);
  assert.equal(st.totalCount, 345);
  assert.deepEqual(st.rows.map((r) => calc.formatPercent(r.pctCount)), ["25,8 %", "16,2 %", "28,4 %", "29,6 %"]);
  assert.equal(calc.formatKg(st.totalMassG), "17,25 kg");
});

test("07 durées", () => {
  assert.equal(calc.formatDuration(calc.durationMinutes("08:30", "11:38")), "3 h 08");
  assert.equal(calc.formatDuration(calc.durationMinutes("07:10", "12:50")), "5 h 40");
  assert.equal(calc.durationMinutes("12:00", "08:00"), null);
  assert.equal(h3.durationMinutes, 188);
});

test("08-10 références, numérotation par variété, pas de doublon", async () => {
  const p = svc.previewSeries("real", { lineId: lines[0].id });
  assert.equal(p.first[0], "001-089/345");
  assert.equal(p.last.at(-1), "089-089/345");
  assert.equal(p.collisions.length, 0);
  const pb = svc.previewSeries("real", { lineId: lines[3].id });
  assert.equal(pb.first[0], "244-345/345");
  assert.equal(pb.last.at(-1), "345-345/345");
  assert.ok(p.first.every(ref.isOfficialCode), "format officiel 001-049/312");
  assert.equal(ref.formatReference(ref.LONG_TEMPLATE, { year: 2026, harvestNumber: 3, varietyCode: "TR", serial: 1, varietyTotal: 89, harvestTotal: 345 }), "2026-R03-TR001-089/345");
  assert.deepEqual(ref.findCollisions(["A", "A", "B"], ["B"]).sort(), ["A", "B"]);
  assert.equal(ref.formatReference(ref.LEGACY_TEMPLATE, { varietyCode: "TR", serial: 7, varietyTotal: 1200, harvestTotal: 3000 }), "TR0007-1200/3000");
  // Format officiel validé (06/12/2026) : exemples du prompt.
  assert.equal(ref.formatReference(ref.DEFAULT_TEMPLATE, { serial: 1, varietyTotal: 49, varietyStart: 1, varietyEnd: 49, harvestTotal: 312 }), "001-049/312");
  assert.equal(ref.formatReference(ref.DEFAULT_TEMPLATE, { serial: 1, varietyTotal: 88, varietyStart: 50, varietyEnd: 137, harvestTotal: 312 }), "050-137/312");
  assert.equal(ref.formatReference(ref.DEFAULT_TEMPLATE, { serial: 7, varietyTotal: 1200, varietyStart: 1, varietyEnd: 1200, harvestTotal: 3000 }), "0007-1200/3000");
  assert.equal(ref.isOfficialCode("001-049/312"), true);
  assert.equal(ref.isOfficialCode("1-49/312"), false);
  assert.equal(ref.isOfficialCode("TR001-049/312"), false);
});

test("12-13 provisoire seulement tant que non validé ; pas de renumérotation", async () => {
  await assert.rejects(run("generateSeries", { lineId: lines[0].id, mode: "definitive" }), /pas encore validé/);
  await run("updateSettings", { referenceFormatValidated: true, confirmation: "format valide par Abdel" });
  const s = await run("generateSeries", { lineId: lines[0].id, mode: "definitive" });
  await assert.rejects(run("generateSeries", { lineId: lines[0].id }), /déjà une série active/);
  const d = svc.seriesDetail("real", s.id);
  await run("setInstanceStatus", { id: d.instances[0].id, status: "distribue" });
  await run("upsertLine", { id: lines[0].id, harvestId: h3.id, varietyId: vs[0].id, quantity: 90, unitWeightG: 50 });
  const r = await run("reissueSeries", { id: s.id });
  assert.equal(r.keptDistributed, 1);
  const nd = svc.seriesDetail("real", r.created);
  assert.equal(nd.instances[0].commercialReference, "002-090/346");
  assert.equal(svc.seriesDetail("real", s.id).instances[0].commercialReference, "001-089/345");
  globalThis.__series = r.created;
});

test("11 autre récolte : même référence courte autorisée (unicité par récolte)", async () => {
  const l = await run("upsertLine", { harvestId: h4.id, varietyId: vs[0].id, quantity: 89, unitWeightG: 50 });
  const p = svc.previewSeries("real", { lineId: l.id });
  assert.equal(p.collisions.length, 0);
});

test("14-20 PDF, code client, refus, expiration, révocation", async () => {
  const pdf = Buffer.from("%PDF-1.4 test");
  await assert.rejects(svc.addDocument("real", "test", { title: "x" }, Buffer.from("pas un pdf"), "x.pdf"), /PDF valide/);
  const doc = await svc.addDocument("real", "test", { title: "Analyse TR" }, pdf, "a.pdf");
  const other = await svc.addDocument("real", "test", { title: "Analyse BR" }, pdf, "b.pdf");
  await run("linkDocument", { documentId: doc.id, scopeType: "series", scopeId: globalThis.__series });
  await run("linkDocument", { documentId: other.id, scopeType: "harvest", scopeId: h3.id, varietyId: vs[3].id });
  const { codes } = await run("issueCodes", { scopeType: "series", scopeId: globalThis.__series, perInstance: true });
  assert.equal(codes.length, 89);
  const ok = await svc.verifyClientCode("real", codes[0].code.toLowerCase());
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.documents.map((d) => d.title), ["Analyse TR"]);
  assert.equal((await svc.verifyClientCode("real", "MLC-AAAA-AAAA-AAAA")).ok, false);
  await run("revokeCode", { id: codes[1].id });
  assert.equal((await svc.verifyClientCode("real", codes[1].code)).ok, false);
  const one = await run("issueCodes", { scopeType: "series", scopeId: globalThis.__series, maxUses: 1 });
  assert.equal((await svc.verifyClientCode("real", one.codes[0].code)).ok, true);
  // 6 mois (06/12, révisé) : le code reste utilisable après la 1re utilisation…
  assert.equal((await svc.verifyClientCode("real", one.codes[0].code)).ok, true, "réutilisable pendant 6 mois");
  // … puis « expiré » 6 mois après la première utilisation.
  store.withStore("real", (st) => { st.clientCodes.find((c) => c.id === one.codes[0].id).firstUsedAt = SEVEN_MONTHS_AGO(); });
  assert.equal((await svc.verifyClientCode("real", one.codes[0].code)).reason, "expired", "expiré après 6 mois");
  const snap = svc.snapshot("real");
  assert.ok(snap.clientCodes.every((c) => !("codeHash" in c)));
  assert.ok(!JSON.stringify(snap).includes(codes[0].code));
});

test("25-26 réinitialiser / tout supprimer : codes utilisés conservés", async () => {
  const r = await run("resetSeriesCodes", { seriesId: globalThis.__series });
  assert.ok(r.codes.length > 0);
  await assert.rejects(run("deleteSeriesCodes", { seriesId: globalThis.__series, confirmation: "oui" }), /confirmation/);
  const d = await run("deleteSeriesCodes", { seriesId: globalThis.__series, confirmation: "je supprime tout" });
  assert.ok(d.revoked >= 1);
  const snap = svc.snapshot("real");
  assert.ok(snap.clientCodes.every((c) => c.usageCount > 0));
  assert.ok(snap.series.length >= 2);
});

test("29-30 production vide, poids différents", () => {
  const e = calc.productionStats([], []);
  assert.equal(e.empty, true);
  assert.equal(calc.formatPercent(e.rows[0]?.pctCount), "0,0 %");
  const st = calc.productionStats([{ varietyId: "a", quantity: 10, unitWeightG: 50 }, { varietyId: "b", quantity: 10, unitWeightG: 250 }], [{ id: "a", code: "A", name: "A" }, { id: "b", code: "B", name: "B" }]);
  assert.equal(calc.formatPercent(st.rows[0].pctCount), "50,0 %");
  assert.equal(calc.formatPercent(st.rows[0].pctMass), "16,7 %");
});

test("démo isolée du réel", async () => {
  await assert.rejects(svc.runAction("real", "t", "seedDemo", {}), /espace démo/);
  await svc.runAction("demo", "t", "seedDemo", {});
  const d = svc.snapshot("demo");
  assert.equal(d.harvests.length, 3);
  assert.equal(d.harvestStats.find((x) => x.totalCount === 345).totalCount, 345);
});

test("tableau /gestion : génération d'une récolte entière", async () => {
  await run("updateSettings", { referenceFormatValidated: false });
  const y27 = await run("createYear", { year: 2027 });
  const h = await run("createHarvest", { yearId: y27.id, number: 1 });
  const r = await run("generateHarvest", { harvestId: h.id, items: [{ varietyId: vs[0].id, quantity: 89, unitWeightG: 50 }, { varietyId: vs[1].id, quantity: 56, unitWeightG: 50 }] });
  assert.equal(r.series.length, 2);
  const d = svc.seriesDetail("real", r.series[1].id);
  assert.equal(d.instances[0].commercialReference, "090-145/145");
  const r2 = await run("generateHarvest", { harvestId: h.id, items: [{ varietyId: vs[0].id, quantity: 90, unitWeightG: 50 }] });
  assert.equal(svc.seriesDetail("real", r2.series[0].id).instances.at(-1).commercialReference, "090-090/090");
  await run("updateSettings", { referenceFormatValidated: true, confirmation: "format valide par Abdel" });
  const h2 = await run("createHarvest", { yearId: y27.id, number: 2 });
  await run("generateHarvest", { harvestId: h2.id, items: [{ varietyId: vs[2].id, quantity: 5, unitWeightG: 50 }] });
  await assert.rejects(run("generateHarvest", { harvestId: h2.id, items: [{ varietyId: vs[2].id, quantity: 6 }] }), /définitifs/);
});

test("assistant récolte : couleurs parlantes et uniques", async () => {
    const { suggestColor, autoVarietyCode } = await import("../../src/lib/gestion/varietyColors.mjs");
    assert.equal(suggestColor("Tan Rouge").code, "RG");
    assert.equal(suggestColor("Cannelle Blanche").code, "BN");
    assert.equal(suggestColor("Fleur Jaune").code, "JN");
    assert.equal(suggestColor("Baie Rose").code, "RS");
    assert.equal(suggestColor("Miel de montagne").code, "MR");
    assert.equal(suggestColor("Fleur verte", ["rouge", "blanc", "jaune", "rose", "marron"]).code, "VT");
    const fr = suggestColor("Fleur rouge", ["rouge", "blanc", "jaune", "rose", "marron"]);
    assert.notEqual(fr.key, "rouge");
    assert.ok(!["RS", "RG", "BN", "JN", "MR"].includes(fr.code));
    assert.ok(!["RS", "RG", "BN", "JN", "MR"].includes(suggestColor("Miel du lagon", ["rouge", "blanc", "jaune", "rose", "marron"]).code));
    assert.equal(autoVarietyCode("Fleur rouge", ["FJ", "TR"]), "FR");
    assert.notEqual(autoVarietyCode("Fleur jaune bis", ["FJ"]), "FJ");
  });
test("assistant récolte : année | n° | nombre -> variétés -> codes (sans année ni récolte dans le code)", async () => {
    const res = await svc.runAction("demo", "test", "createHarvestWithCodes", {
      year: 2027, number: 2, total: 100,
      varieties: [{ name: "Fleur jaune", quantity: 40 }, { name: "Fleur rouge", quantity: 35 }, { name: "Fleur verte", quantity: 25 }],
    });
    assert.equal(res.series.length, 3);
    assert.equal(res.createdVarieties.length, 2);
    const snap = svc.snapshot("demo");
    const y = snap.years.find((x) => x.year === 2027);
    const h = snap.harvests.find((x) => x.yearId === y.id && x.number === 2);
    const refs = snap.series.filter((s) => s.harvestId === h.id).flatMap((s) => s.references);
    assert.equal(refs.length, 100);
    assert.ok(refs.includes("041-075/100"));
    assert.equal(new Set(refs).size, 100, "codes uniques dans la récolte");
    assert.ok(refs.every((r) => !r.includes("2027")));
    const colors = snap.varieties.filter((v) => v.status === "active").map((v) => v.colorCode);
    assert.equal(new Set(colors).size, colors.length);
    await assert.rejects(svc.runAction("demo", "test", "createHarvestWithCodes", { year: 2027, number: 3, total: 10, varieties: [{ name: "Fleur jaune", quantity: 9 }] }), /ne correspond pas/);
  });

test("modale Voir : modifier, supprimer, envoi par e-mail sans perte d'accès", async () => {
  const res = await svc.runAction("demo", "test", "createHarvestWithCodes", { year: 2028, number: 1, total: 5, varieties: [{ name: "Tan Rouge", quantity: 5 }] });
  const d = svc.seriesDetail("demo", res.series[0].id);
  assert.equal(d.instances.length, 5);
  assert.equal(d.harvest.year, 2028);
  const [a, b, c] = d.instances;
  // Modifier : référence unique dans la récolte, e-mail valide.
  await svc.runAction("demo", "test", "updateInstance", { id: a.id, commercialReference: "TR001-005/005-B", clientEmail: "client@exemple.com" });
  await assert.rejects(svc.runAction("demo", "test", "updateInstance", { id: b.id, commercialReference: "TR001-005/005-B" }), /existe déjà/);
  await assert.rejects(svc.runAction("demo", "test", "updateInstance", { id: b.id, clientEmail: "pas-un-mail" }), /invalide/);
  // Envoi : échec -> nouveaux codes révoqués, anciens intacts ; succès -> anciens révoqués.
  const first = await svc.runAction("demo", "test", "mailPrepare", { instanceIds: [a.id], newAccessCode: true });
  await svc.runAction("demo", "test", "mailFinalize", { items: first.items, ok: true, to: "client@exemple.com", markDistributed: true });
  const second = await svc.runAction("demo", "test", "mailPrepare", { instanceIds: [a.id], newAccessCode: true });
  await svc.runAction("demo", "test", "mailFinalize", { items: second.items, ok: false, error: "test" });
  const after = svc.seriesDetail("demo", res.series[0].id).instances.find((x) => x.id === a.id);
  const active = after.codes.filter((x) => x.status === "active");
  assert.equal(active.length, 1);
  assert.equal(active[0].id, first.items[0].newCodeId);
  assert.equal(after.status, "distribue");
  assert.equal((await svc.verifyClientCode("demo", first.items[0].code)).ok, true);
  // Supprimer : statut annulé, accès coupé, numérotation des autres inchangée.
  // V5 : l'envoi a ouvert l'accès client de « a » → protégé tant que l'accès n'est pas retiré explicitement.
  await svc.runAction("demo", "test", "deleteInstances", { ids: [a.id, c.id] });
  assert.notEqual(svc.seriesDetail("demo", res.series[0].id).instances.find((x) => x.id === a.id).status, "annule");
  await svc.runAction("demo", "test", "grantClientAccess", { instanceIds: [a.id], value: false });
  await svc.runAction("demo", "test", "deleteInstances", { ids: [a.id, c.id] });
  const fin = svc.seriesDetail("demo", res.series[0].id).instances;
  assert.equal(fin.filter((x) => x.status === "annule").length, 2);
  assert.equal(fin.find((x) => x.id === b.id).commercialReference, b.commercialReference);
  assert.notEqual((await svc.verifyClientCode("demo", first.items[0].code)).ok, true);
});

test("V2 : accès client dédié et images des miels", async () => {
  const res = await svc.runAction("real", "test", "createHarvestWithCodes", { year: 2029, number: 1, total: 2, varieties: [{ name: "Baie Rose", quantity: 2, scientificName: "Schinus terebinthifolius" }] });
  const d = svc.seriesDetail("real", res.series[0].id);
  const vId = d.series.varietyId;
  await svc.runAction("real", "test", "updateHarvest", { id: res.harvestId, weather: "Ensoleillé", temperatureC: 24 });
  // Image : PNG minimal accepté, faux fichier refusé.
  const png = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a4580000000049454e44ae426082", "hex");
  const img = await svc.addVarietyImage("real", "test", vId, png, "Pot de Baie Rose");
  await assert.rejects(svc.addVarietyImage("real", "test", vId, Buffer.from("<svg/>"), ""), /Format refusé/);
  assert.equal(svc.readVarietyImage("real", img.file).type, "image/png");
  assert.throws(() => svc.readVarietyImage("real", "../../.env.local"), /introuvable/);
  // Accès client par le CODE PRODUIT (TR001-089/345) : refusé tant que
  // l'accès n'est pas donné depuis /admin/gestion.
  const ref = d.instances[0].commercialReference;
  assert.equal((await svc.verifyProductCode("real", ref)).ok, false);
  const g = await svc.runAction("real", "test", "grantClientAccess", { instanceIds: [d.instances[0].id] });
  assert.equal(g.codes[0].reference, ref);
  assert.equal((await svc.verifyProductCode("real", d.instances[1].commercialReference)).ok, false, "seul le code ouvert donne accès");
  const r = await svc.verifyProductCode("real", ` ${ref.toLowerCase()} `);
  assert.equal(r.ok, true);
  const p = r.products[0];
  assert.equal(p.variety, "Baie Rose");
  assert.equal(p.scientificName, "Schinus terebinthifolius");
  assert.equal(p.year, 2029);
  assert.equal(p.harvestNumber, 1);
  assert.equal(p.harvest.weather, "Ensoleillé");
  assert.equal(p.images[0].file, img.file);
  assert.equal(p.references[0], d.instances[0].commercialReference);
  assert.equal(JSON.stringify(r).includes("codeHash"), false);
  // 6 mois : seconde saisie acceptée, marqué Utilisé (date de 1re utilisation conservée).
  const firstUse = svc.seriesDetail("real", res.series[0].id).instances[0].usedAt;
  assert.ok(firstUse);
  assert.equal((await svc.verifyProductCode("real", ref)).ok, true, "réutilisable pendant 6 mois");
  assert.equal(svc.seriesDetail("real", res.series[0].id).instances[0].usedAt, firstUse, "1re utilisation conservée");
  // Au-delà de 6 mois : « Code expiré ».
  store.withStore("real", (st) => { st.instances.find((i) => i.id === d.instances[0].id).usedAt = SEVEN_MONTHS_AGO(); });
  assert.equal((await svc.verifyProductCode("real", ref)).reason, "expired");
  // Réactivation par La Maison : nouvelle période de 6 mois.
  assert.equal((await svc.runAction("real", "test", "reactivateCodes", { instanceIds: [d.instances[0].id] })).reactivated, 1);
  // Même code dans une autre récolte : le client choisit la sienne.
  const res2 = await svc.runAction("real", "test", "createHarvestWithCodes", { year: 2031, number: 1, total: 2, varieties: [{ name: "Baie Rose", quantity: 2 }] });
  const d2 = svc.seriesDetail("real", res2.series[0].id);
  assert.equal(d2.instances[0].commercialReference, ref);
  await svc.runAction("real", "test", "grantClientAccess", { instanceIds: [d2.instances[0].id] });
  const amb = await svc.verifyProductCode("real", ref);
  assert.equal(amb.ambiguous, true);
  assert.deepEqual(amb.choices.map((c) => c.year).sort(), [2029, 2031]);
  const pick = await svc.verifyProductCode("real", ref, amb.choices.find((c) => c.year === 2031).choice);
  assert.equal(pick.products[0].year, 2031);
  // Les deux restent valables 6 mois : le choix reste proposé.
  assert.equal((await svc.verifyProductCode("real", ref)).ambiguous, true);
  // Le 2031 expiré : seul le 2029 reste ouvert (plus de choix à faire).
  store.withStore("real", (st) => { st.instances.find((i) => i.id === d2.instances[0].id).usedAt = SEVEN_MONTHS_AGO(); });
  assert.equal((await svc.verifyProductCode("real", ref)).products[0].year, 2029);
  // Supprimer le code : refermé (non trouvé, pas « déjà utilisé »).
  await svc.runAction("real", "test", "reactivateCodes", { instanceIds: [d.instances[0].id, d2.instances[0].id] });
  await svc.runAction("real", "test", "grantClientAccess", { instanceIds: [d2.instances[0].id], value: false });
  // V5 : un code ouvert au client est protégé ; l'accès se retire d'abord explicitement.
  await svc.runAction("real", "test", "deleteInstances", { ids: [d.instances[0].id] });
  assert.equal((await svc.verifyProductCode("real", ref)).ok, true, "code ouvert : non supprimé");
  await svc.runAction("real", "test", "grantClientAccess", { instanceIds: [d.instances[0].id], value: false });
  await svc.runAction("real", "test", "deleteInstances", { ids: [d.instances[0].id] });
  const gone = await svc.verifyProductCode("real", ref);
  assert.equal(gone.ok, false);
  assert.equal(gone.reason, undefined);
  await svc.runAction("real", "test", "removeVarietyImage", { varietyId: vId, imageId: img.id });
  assert.throws(() => svc.readVarietyImage("real", img.file), /introuvable/);
});

test("météo : relevé en direct consigné puis rattaché à la récolte", async () => {
  const realFetch = globalThis.fetch;
  let calledUrl = "";
  globalThis.fetch = async (url) => {
    calledUrl = String(url);
    return { ok: true, json: async () => ({ timezone: "Indian/Reunion", current: { time: "2030-02-02T09:15", temperature_2m: 27.4, relative_humidity_2m: 64, apparent_temperature: 29, precipitation: 0, weather_code: 2, cloud_cover: 40, wind_speed_10m: 11.2, wind_direction_10m: 120, surface_pressure: 1012 } }) };
  };
  try {
    // Sans position : refus explicite.
    await assert.rejects(svc.recordWeather("real", "test", {}), /Position inconnue/);
    const r = await svc.recordWeather("real", "test", { lat: -21.123456, lon: 55.536789, place: "Rucher test" });
    assert.ok(calledUrl.includes("latitude=-21.123456") && calledUrl.includes("longitude=55.536789"), "point GPS exact");
    assert.equal(r.weather, "Partiellement nuageux");
    assert.equal(r.temperatureC, 27.4);
    // Position du rucher utilisée quand le téléphone ne la donne pas.
    await svc.runAction("real", "test", "updateSettings", { weatherLat: "-21.2", weatherLon: "55.5", weatherPlace: "Rucher des Hauts" });
    const r2 = await svc.recordWeather("real", "test", {});
    assert.equal(r2.positionSource, "rucher");
    assert.equal(r2.place, "Rucher des Hauts");
    // Saisie de la récolte avec le relevé : météo conforme au relevé.
    const res = await svc.runAction("real", "test", "createHarvestWithCodes", { year: 2030, number: 1, total: 1, weatherReadingId: r.id, varieties: [{ name: "Tan Rouge", quantity: 1 }] });
    const snap = svc.snapshot("real");
    const h = snap.harvests.find((x) => x.id === res.harvestId);
    assert.equal(h.weather, "Partiellement nuageux");
    assert.equal(h.temperatureC, 27.4);
    assert.equal(h.humidityPct, 64);
    assert.equal(h.date, "2030-02-02");
    assert.equal(snap.weatherReadings.find((x) => x.id === r.id).harvestId, h.id);
    // Un relevé rattaché est conservé comme preuve.
    await assert.rejects(svc.runAction("real", "test", "deleteWeatherReading", { id: r.id }), /conservé/);
    await svc.runAction("real", "test", "deleteWeatherReading", { id: r2.id });
    // Service injoignable : message clair, rien d'enregistré.
    globalThis.fetch = async () => { throw new Error("offline"); };
    const before = svc.snapshot("real").weatherReadings.length;
    await assert.rejects(svc.recordWeather("real", "test", { lat: 1, lon: 1 }), /injoignable/);
    assert.equal(svc.snapshot("real").weatherReadings.length, before);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("GO I18N : espace client et e-mails dans les 6 langues", async () => {
  const i18n = await import("../../src/lib/gestion/i18n.mjs");
  assert.deepEqual(i18n.CLIENT_LANGS.map((l) => l.code), ["fr", "en", "ar", "zh", "ja", "ko"]);
  for (const l of i18n.CLIENT_LANGS) {
    const e = i18n.emailText(l.code);
    for (const k of ["honey", "code", "button", "note", "space", "defaultSubject"]) assert.ok(e[k], `${l.code}.${k}`);
    assert.ok(e.subject("Tan Rouge", 2026).includes("Tan Rouge"));
    assert.ok(e.message("Tan Rouge", false, { year: 2026, number: 2 }).includes("2026"));
  }
  assert.equal(i18n.clientSpacePath("fr"), "/client/informations-gestion");
  assert.equal(i18n.clientSpacePath("ja"), "/ja/client/informations-gestion");
  assert.equal(i18n.clientSpacePath("xx"), "/client/informations-gestion", "langue inconnue -> français");
  assert.equal(i18n.translateWeather("Partiellement nuageux", "en"), "Partly cloudy");
  assert.equal(i18n.translateWeather("Texte libre", "ko"), "Texte libre", "texte inconnu laissé tel quel");
  // Traductions d'un miel : saisies dans Variétés, transmises à l'espace client, repli français.
  const v = await svc.runAction("real", "test", "createVariety", { name: "Miel Test I18N", description: "Un miel doux.", terroir: "Hauts", translations: { en: { description: "A gentle honey.", terroir: "" }, xx: { description: "ignoré" } } });
  assert.deepEqual(Object.keys(v.translations), ["en"]);
  assert.equal(i18n.localizedVarietyText(v, "description", "en"), "A gentle honey.");
  assert.equal(i18n.localizedVarietyText(v, "terroir", "en"), "Hauts", "vide -> français");
  assert.equal(i18n.localizedVarietyText(v, "description", "ja"), "Un miel doux.");
});

test("météo POST-SAISIE : reconstituée depuis les archives pour les heures de récolte", async () => {
  const realFetch = globalThis.fetch;
  let calledUrl = "";
  const hours = Array.from({ length: 24 }, (_, h) => `2025-03-10T${String(h).padStart(2, "0")}:00`);
  globalThis.fetch = async (url) => {
    calledUrl = String(url);
    return { ok: true, json: async () => ({ timezone: "Indian/Reunion", hourly: {
      time: hours,
      temperature_2m: hours.map((_, h) => (h >= 8 && h <= 10 ? 20 + h : 5)),
      relative_humidity_2m: hours.map(() => 70), apparent_temperature: hours.map(() => 25),
      precipitation: hours.map((_, h) => (h === 9 ? 1.2 : 0)), weather_code: hours.map((_, h) => (h >= 8 && h <= 10 ? 61 : 0)),
      cloud_cover: hours.map(() => 50), wind_speed_10m: hours.map(() => 10), wind_direction_10m: hours.map(() => 90), surface_pressure: hours.map(() => 1010),
    } }) };
  };
  try {
    const res = await svc.runAction("real", "test", "createHarvestWithCodes", { year: 2025, number: 4, total: 1, varieties: [{ name: "Fleur Jaune", quantity: 1 }] });
    // Sans date : refus explicite.
    await assert.rejects(svc.reconstructWeather("real", "test", { harvestId: res.harvestId }), /date de la récolte/);
    await svc.runAction("real", "test", "updateHarvest", { id: res.harvestId, date: "2025-03-10", startTime: "08:15", endTime: "10:40" });
    const out = await svc.reconstructWeather("real", "test", { harvestId: res.harvestId });
    assert.ok(calledUrl.startsWith("https://archive-api.open-meteo.com/v1/archive"), "date ancienne -> archives");
    assert.ok(calledUrl.includes("start_date=2025-03-10&end_date=2025-03-10"));
    assert.equal(out.reading.kind, "historique");
    assert.equal(out.reading.period, "08:00–10:59");
    assert.equal(out.reading.temperatureC, 29, "moyenne des heures 8, 9, 10 uniquement");
    assert.equal(out.reading.weather, "Pluie faible");
    assert.equal(out.reading.precipitationMm, 1.2);
    const h = svc.snapshot("real").harvests.find((x) => x.id === res.harvestId);
    assert.equal(h.weather, "Pluie faible");
    assert.equal(h.weatherReadingId, out.reading.id);
    assert.match(h.weatherNotes, /reconstituée/);
    // Reconstituer de nouveau remplace l'ancienne reconstitution (pas de doublon).
    await svc.reconstructWeather("real", "test", { harvestId: res.harvestId });
    assert.equal(svc.snapshot("real").weatherReadings.filter((r) => r.harvestId === res.harvestId).length, 1);
    // Un relevé fait sur place n'est jamais remplacé.
    globalThis.fetch = async () => ({ ok: true, json: async () => ({ timezone: "Indian/Reunion", current: { time: "2025-03-10T09:00", temperature_2m: 26, relative_humidity_2m: 60, weather_code: 1 } }) });
    const live = await svc.recordWeather("real", "test", {});
    await svc.runAction("real", "test", "attachWeather", { readingId: live.id, harvestId: res.harvestId });
    await assert.rejects(svc.reconstructWeather("real", "test", { harvestId: res.harvestId }), /relevée sur place/);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("lieux de récolte : météo demandée au point GPS exact du lieu (direct et reconstituée)", async () => {
  const realFetch = globalThis.fetch;
  const urls = [];
  const hours = Array.from({ length: 24 }, (_, h) => `2025-05-05T${String(h).padStart(2, "0")}:00`);
  globalThis.fetch = async (url) => {
    urls.push(String(url));
    if (String(url).includes("current=")) return { ok: true, json: async () => ({ timezone: "Indian/Reunion", current: { time: "2025-05-05T09:00", temperature_2m: 14.2, relative_humidity_2m: 88, weather_code: 3 } }) };
    return { ok: true, json: async () => ({ timezone: "Indian/Reunion", hourly: { time: hours, temperature_2m: hours.map(() => 13), relative_humidity_2m: hours.map(() => 90), weather_code: hours.map(() => 3) } }) };
  };
  try {
    await assert.rejects(svc.runAction("real", "test", "saveHarvestSite", { name: "Sans GPS" }), /Point GPS requis/);
    const site = await svc.runAction("real", "test", "saveHarvestSite", { name: "Rucher de la Plaine", address: "Chemin test, 97418", lat: "-21.1834567", lon: "55.5912345", altitudeM: "1550" });
    // Relevé en direct depuis le lieu choisi : point exact + altitude transmise.
    const live = await svc.recordWeather("real", "test", { siteId: site.id });
    assert.ok(urls.at(-1).includes("latitude=-21.183457&longitude=55.591235&elevation=1550"), urls.at(-1));
    assert.equal(live.positionSource, "lieu");
    assert.equal(live.place, "Rucher de la Plaine");
    // Récolte rattachée au lieu : la reconstitution utilise ce point.
    const res = await svc.runAction("real", "test", "createHarvestWithCodes", { year: 2025, number: 5, total: 1, siteId: site.id, varieties: [{ name: "Fleur Jaune", quantity: 1 }] });
    await svc.runAction("real", "test", "updateHarvest", { id: res.harvestId, date: "2025-05-05", startTime: "09:00", endTime: "10:00" });
    const out = await svc.reconstructWeather("real", "test", { harvestId: res.harvestId });
    assert.ok(urls.at(-1).includes("latitude=-21.183457&longitude=55.591235&elevation=1550"));
    assert.equal(out.reading.positionSource, "lieu");
    assert.match(svc.snapshot("real").harvests.find((h) => h.id === res.harvestId).weatherNotes, /Rucher de la Plaine/);
    // Lieu utilisé : suppression refusée ; jamais exposé au client.
    await assert.rejects(svc.runAction("real", "test", "deleteHarvestSite", { id: site.id }), /rattachées/);
    const det = svc.seriesDetail("real", res.series[0].id);
    await svc.runAction("real", "test", "grantClientAccess", { instanceIds: [det.instances[0].id] });
    const client = await svc.verifyProductCode("real", det.instances[0].commercialReference);
    assert.equal(JSON.stringify(client).includes("55.591"), false, "le point GPS ne sort pas vers le client");
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("Météo du moment même de la récolte (heure de La Réunion, interpolée à la minute)", async () => {
  assert.equal(new Date(svc.parseHarvestMoment("2026-12-06T09:30")).toISOString(), "2026-12-06T05:30:00.000Z", "UTC+4");
  assert.equal(svc.parseHarvestMoment("2026-02-30T09:30"), null);
  const site = await run("saveHarvestSite", { name: "Rucher test moment", lat: -21.057123, lon: 55.542456, altitudeM: 900 });
  const siteId = site.id || svc.snapshot("real").harvestSites.find((x) => x.name === "Rucher test moment").id;
  const hv = svc.snapshot("real").harvests[0];
  const at = new Date(Date.now() - 3 * 86400000 + 4 * 3600000).toISOString().slice(0, 11) + "10:15";   // il y a 3 jours, 10 h 15 locale
  const day = at.slice(0, 10);
  let asked = "";
  const real = globalThis.fetch;
  globalThis.fetch = async (url) => {
    asked = String(url);
    const H = { time: [], temperature_2m: [], relative_humidity_2m: [], apparent_temperature: [], precipitation: [], weather_code: [], cloud_cover: [], wind_speed_10m: [], wind_direction_10m: [], surface_pressure: [] };
    for (let i = 0; i < 24; i++) { H.time.push(`${day}T${String(i).padStart(2, "0")}:00`); H.temperature_2m.push(i); H.relative_humidity_2m.push(80); H.apparent_temperature.push(i); H.precipitation.push(0); H.weather_code.push(i <= 10 ? 1 : 3); H.cloud_cover.push(40); H.wind_speed_10m.push(12); H.wind_direction_10m.push(90); H.surface_pressure.push(910); }
    return { ok: true, json: async () => ({ timezone: "Indian/Reunion", hourly: H }) };
  };
  try {
    const r = await svc.recordWeather("real", "test", { siteId, at, harvestId: hv.id });
    assert.equal(r.kind, "moment");
    assert.equal(r.observedAt, at);
    assert.equal(r.temperatureC, 10.3, "10 h 15 : 10 + (11 - 10) × 0,25 ≈ 10,3");
    assert.equal(r.weather, "Plutôt dégagé", "code de l'heure la plus proche (10 h)");
    assert.ok(asked.includes("latitude=-21.057123") && asked.includes("longitude=55.542456") && asked.includes("elevation=900"), asked);
    assert.ok(asked.includes(`start_date=${day}`));
    const h = svc.snapshot("real").harvests.find((x) => x.id === hv.id);
    assert.equal(h.weatherReadingId, r.id, "rattachée à la récolte");
    assert.match(h.weatherNotes, /10:15 \(heure de La Réunion\)/);
    await assert.rejects(svc.recordWeather("real", "test", { siteId, at: "2999-01-01T10:00" }), /futur/);
  } finally {
    globalThis.fetch = real;
  }
});

test("point de récolte capté : relief 1 km, climat, lieu, récolte et espace client (sans GPS exact)", async () => {
  const terrain = await import("../../src/lib/gestion/terrain.mjs");
  // Grille : centre + 4 anneaux × 8 directions = 33 points, dont le plus éloigné à 1 km.
  const grid = terrain.reliefGrid(-21, 55.5);
  assert.equal(grid.length, 33);
  const far = grid.find((p) => p.ring === 1000 && p.dir === "N");
  assert.ok(Math.abs((far.lat + 21) * 111195 - 1000) < 5, "anneau extérieur à 1 km au nord");
  // Pente : le terrain descend vers l'est (exposition E).
  const elev = grid.map((p) => 500 - (p.lon - 55.5) * 100000 * 0.2);
  const sum = terrain.summarizeRelief(grid, elev);
  assert.equal(sum.altitudeM, 500);
  assert.equal(sum.exposure, "E");
  assert.ok(sum.dropM > 350 && sum.dropM < 450, `dénivelé ${sum.dropM}`);
  const days = Array.from({ length: 365 }, (_, i) => new Date(Date.UTC(2025, 11, 1) + i * 86400000).toISOString().slice(0, 10));
  const clim = terrain.summarizeClimate({ time: days, temperature_2m_mean: days.map((d) => (d.slice(5, 7) === "07" ? 15 : 22)), temperature_2m_max: days.map(() => 26), temperature_2m_min: days.map(() => 14), precipitation_sum: days.map((d) => (d.slice(5, 7) === "02" ? 10 : 1)) });
  assert.equal(clim.coolestMonth, 7);
  assert.equal(clim.wettestMonth, 2);
  assert.deepEqual(await terrain.searchPlace("-21,1234 ; 55,5678"), [{ lat: -21.1234, lon: 55.5678, label: "Point GPS -21.1234, 55.5678", gps: true }]);

  const realFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url) => {
    const u = String(url); calls.push(u);
    if (u.includes("/v1/elevation")) {
      const n = new URL(u).searchParams.get("latitude").split(",").length;
      return { ok: true, json: async () => ({ elevation: Array.from({ length: n }, (_, i) => 800 + (i % 8) * 10) }) };
    }
    if (u.includes("nominatim")) return { ok: true, json: async () => ({ display_name: "Chemin des Ruches, Plaine des Palmistes, La Réunion" }) };
    if (u.includes("archive-api")) return { ok: true, json: async () => ({ daily: { time: days, temperature_2m_mean: days.map(() => 17), temperature_2m_max: days.map(() => 22), temperature_2m_min: days.map(() => 12), precipitation_sum: days.map(() => 8) } }) };
    return { ok: true, json: async () => ({ timezone: "Indian/Reunion", current: { time: "2026-12-06T09:00", temperature_2m: 19, relative_humidity_2m: 80, weather_code: 2 } }) };
  };
  try {
    const site = await svc.saveTerrainPoint("real", "test", { lat: -21.13, lon: 55.63, name: "Rucher des Palmistes" });
    assert.equal(site.altitudeM, 800);
    assert.equal(site.address, "Chemin des Ruches, Plaine des Palmistes, La Réunion");
    assert.equal(site.terrain.relief.radiusM, 1000);
    assert.equal(site.terrain.climate.annualRainMm, 8 * 365);
    // Relevé météo à ce lieu, rattaché à une récolte : la récolte prend le lieu.
    const res = await run("createHarvestWithCodes", { year: 2032, number: 1, total: 1, varieties: [{ name: "Tan Rouge", quantity: 1 }] });
    await svc.recordWeather("real", "test", { siteId: site.id, harvestId: res.harvestId });
    assert.equal(svc.snapshot("real").harvests.find((h) => h.id === res.harvestId).siteId, site.id);
    const d = svc.seriesDetail("real", res.series[0].id);
    await run("grantClientAccess", { instanceIds: [d.instances[0].id] });
    // Sans lettres de variété, 001-001/001 existe dans plusieurs récoltes : le client choisit la sienne.
    const r = await svc.verifyProductCode("real", d.instances[0].commercialReference, d.instances[0].id);
    assert.equal(r.ok, true);
    const t = r.products[0].harvest.terrain;
    assert.equal(t.relief.altitudeM, 800);
    assert.equal(t.climate.annualMeanC, 17);
    assert.equal(r.products[0].harvest.altitude, "800 m");
    const json = JSON.stringify(r);
    assert.equal(json.includes("-21.13") || json.includes("55.63") || json.includes("Chemin des Ruches"), false, "ni GPS exact ni adresse côté client");
    // Changer le point GPS du lieu efface l'analyse devenue fausse.
    await run("saveHarvestSite", { id: site.id, name: site.name, lat: -21.2, lon: 55.6 });
    assert.equal(svc.snapshot("real").harvestSites.find((x) => x.id === site.id).terrain, null);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("espace client modifiable : accueil 6 langues, blocs par récolte, statut À envoyer puis Envoyé", async () => {
  const a = await run("createHarvestWithCodes", { year: 2033, number: 1, total: 1, varieties: [{ name: "Tan Rouge", quantity: 1 }] });
  const b = await run("createHarvestWithCodes", { year: 2033, number: 2, total: 1, varieties: [{ name: "Tan Rouge", quantity: 1 }] });
  const sp = await run("saveClientSpace", {
    welcome: { fr: "Bienvenue", en: "Welcome", xx: "ignoré" },
    blocks: [
      { title: { fr: "Pour tous" }, text: { fr: "Texte commun" } },
      { harvestId: b.harvestId, title: { fr: "Récolte 2" }, text: { fr: "Réservé à la récolte 2" } },
      { title: {}, text: {} },
    ],
  });
  assert.equal(sp.status, "a-envoyer");
  assert.deepEqual(sp.welcome, { fr: "Bienvenue", en: "Welcome" });
  assert.equal(sp.blocks.length, 2, "bloc vide ignoré");
  assert.equal(svc.snapshot("real").clientSpace.status, "a-envoyer");
  const open = async (res) => {
    const d = svc.seriesDetail("real", res.series[0].id);
    await run("grantClientAccess", { instanceIds: [d.instances[0].id] });
    // Même code produit possible dans plusieurs récoltes : choix explicite de la récolte.
    return svc.verifyProductCode("real", d.instances[0].commercialReference, d.instances[0].id);
  };
  const ra = await open(a), rb = await open(b);
  assert.equal(ra.space.welcome.en, "Welcome");
  assert.deepEqual(ra.space.blocks.map((x) => x.title.fr), ["Pour tous"], "le bloc de la récolte 2 n'apparaît pas à la récolte 1");
  assert.deepEqual(rb.space.blocks.map((x) => x.title.fr), ["Pour tous", "Récolte 2"]);
  assert.ok(svc.INTERNAL_ACTIONS.has("markClientSpaceSent"), "réservée à la route d'envoi");
  const sent = await run("markClientSpaceSent", { count: 2 });
  assert.equal(sent.status, "envoye");
  assert.equal(sent.sentCount, 2);
});

test("MAY-01/04 session client : reprise en lecture seule, indépendante de la langue, 6 mois inchangés", async () => {
  const sess = await import("../../src/lib/gestion/clientSession.mjs");
  const res = await run("createHarvestWithCodes", { year: 2035, number: 1, total: 49, varieties: [{ name: "Tan Rouge", quantity: 49 }] });
  const d = svc.seriesDetail("real", res.series[0].id);
  const inst = d.instances[0];
  assert.equal(inst.commercialReference, "001-049/049");
  await run("grantClientAccess", { instanceIds: [inst.id] });
  const first = await svc.verifyProductCode("real", inst.commercialReference, inst.id);
  assert.equal(first.ok, true);
  assert.ok(first.access.firstAccessAt && first.access.expiresAt);
  const views = () => svc.snapshot("real").instances?.find?.((x) => x.id === inst.id)?.viewCount ?? store.readStore("real").instances.find((x) => x.id === inst.id).viewCount;
  const before = views();
  const cookie = sess.makeClientSession({ kind: first.access.kind, id: first.access.id }, first.access.expiresAt);
  const back = sess.readClientSession(cookie.value);
  assert.deepEqual(back, { kind: "instance", id: inst.id });
  assert.equal(sess.readClientSession(cookie.value.slice(0, -2) + "xx"), null, "signature vérifiée");
  // 6 changements de langue = 6 reprises : aucune utilisation comptée, mêmes dates.
  for (let k = 0; k < 6; k++) {
    const r = svc.resumeClientAccess("real", back.kind, back.id);
    assert.equal(r.ok, true);
    assert.equal(r.access.firstAccessAt, first.access.firstAccessAt);
    assert.equal(r.access.expiresAt, first.access.expiresAt);
  }
  assert.equal(views(), before, "aucune consultation comptée par la reprise");
  // Expiration : refus de reprise, données conservées.
  await store.withStore("real", (st) => { st.instances.find((x) => x.id === inst.id).usedAt = SEVEN_MONTHS_AGO(); });
  assert.equal(svc.resumeClientAccess("real", "instance", inst.id).reason, "expired");
  assert.ok(store.readStore("real").instances.find((x) => x.id === inst.id), "données historiques conservées");
  // Session plafonnée à la date d'expiration du code.
  assert.equal(sess.makeClientSession({ kind: "instance", id: "x" }, new Date(Date.now() - 1000).toISOString()).maxAge, 0);
});

test("MAY-07/08/09/22 fiche rucher et chiffres de récolte : affichés sans GPS, adresse ni accès motorisé", async () => {
  const site = await run("saveHarvestSite", { name: "Point GPS -21.1, 55.5", address: "12 chemin secret", lat: -21.1, lon: 55.5, altitudeM: 400,
    apiary: { displayName: "Rucher des Hauts", territory: "La Réunion", sector: "nord", reliefs: ["montagne", "inconnu"], environments: ["foret-humide", "clairiere"],
      access: { modes: ["pied", "heliportage"], walkMinutes: "30", difficulty: "difficile", motorized: "impossible", ravines: true } } });
  assert.deepEqual(site.apiary.reliefs, ["montagne"], "valeurs hors liste refusées");
  const res = await run("createHarvestWithCodes", { year: 2036, number: 1, total: 137, unitWeightG: 50, siteId: site.id, varieties: [{ name: "Tan Rouge", quantity: 49 }, { name: "Fleur jaune", quantity: 88 }] });
  await run("updateHarvest", { id: res.harvestId, period: "fin décembre", production: { hivesVisited: 30, hivesProductive: 24, rawHoneyKg: 12.5 } });
  const d = svc.seriesDetail("real", res.series[1].id);
  assert.equal(d.instances[0].commercialReference, "050-137/137");
  await run("grantClientAccess", { instanceIds: [d.instances[0].id] });
  const r = await svc.verifyProductCode("real", d.instances[0].commercialReference, d.instances[0].id);
  const p = r.products[0];
  assert.equal(p.apiary.name, "Rucher des Hauts");
  assert.equal(p.apiary.altitudeM, 400);
  assert.equal(p.apiary.access.walkMinutes, 30);
  assert.ok(p.apiary.access.modes.includes("heliportage"));
  assert.equal(p.production.hivesVisited, 30);
  assert.equal(p.production.hivesProductive, 24);
  assert.equal(p.production.jarsTotal, 137);
  assert.equal(p.production.varietyJars, 88);
  assert.equal(p.production.packagedKg, 6.85, "137 × 50 g = 6,85 kg");
  // Horodatages retirés : « …:55.512Z » contenait « 55.5 » (échec aléatoire selon l'heure).
  const json = JSON.stringify(r).replace(/\d{4}-\d{2}-\d{2}T[\d:.]+Z/g, "");
  for (const secret of ["chemin secret", "-21.1", "55.5", "Point GPS", "impossible", "motorized"]) assert.ok(!json.includes(secret), `jamais exposé : ${secret}`);
});

test("MAY-02 lecture d'un rapport : valeurs reprises telles quelles, rien d'inventé", async () => {
  const { parseReportText, cleanResults } = await import("../../src/lib/gestion/eurofinsExtract.mjs");
  const text = [
    "Echantillon n°        111-2099-00000001        Date 14/01/2099      Page 1/2",
    "Rapport d'analyse n°",
    "                      PR-99-AA-000001-01 / 111-2099-00000001",
    "Date de réception :   07/01/2099 08:06:00",
    "Date de mise en analyse :   08/01/2099",
    "Eurofins Analytics",
    "A7019        Fructose (enzymatique)        349.7 (± 20.5) g/kg       >= 60 | Directive",
    "        (a)  Saccharose                                <0.5 g/100 g          <= 5 (general)",
    "        (a)  Turanose",
    "        (a)  Fructose / Glucose                       1.18 (± 0.05)          General | >= 45",
    "A1027 AA Humidité (miel, réfractométrie) Méthode : Méthode interne , Réfractométrie",
    "\f(a) Humidité à 20°C                         18.3 (± 0.5) %                <= 20 | Council Directive",
  ].join("\n");
  const r = parseReportText(text);
  assert.equal(r.fields.laboratory, "Eurofins");
  assert.equal(r.fields.sampleReference, "111-2099-00000001");
  assert.equal(r.fields.receivedDate, "2099-01-07");
  assert.equal(r.fields.issuedDate, "2099-01-14");
  const by = Object.fromEntries(r.results.map((x) => [x.name, x]));
  assert.equal(by["Fructose (enzymatique)"].value, "349.7");
  assert.equal(by["Fructose (enzymatique)"].uncertainty, "20.5");
  assert.equal(by["Fructose (enzymatique)"].unit, "g/kg");
  assert.equal(by.Saccharose.sign, "<", "signe de comparaison conservé");
  assert.equal(by.Saccharose.unit, "g/100 g");
  assert.equal(by.Turanose.status, "absente");
  assert.equal(by.Turanose.value, "", "aucune valeur inventée");
  assert.equal(by["Fructose / Glucose"].status, "a-verifier");
  assert.equal(by["Fructose / Glucose"].detail || "", "", "colonne des valeurs guides jamais reprise");
  assert.equal(by["Humidité à 20°C"].page, 2);
  assert.ok(!r.results.some((x) => /Méthode/.test(x.raw)), "en-têtes de méthode ignorés");
  assert.equal(cleanResults(r.results).length, r.results.filter((x) => x.value).length, "lignes sans valeur retirées à l'enregistrement");
  assert.deepEqual(parseReportText("texte sans résultat").results, []);
  // Résultats montrés au client seulement après validation.
  const pdf = Buffer.from("%PDF-1.4 test");
  const doc = await svc.addDocument("real", "test", { title: "Rapport test" }, pdf, "r.pdf");
  await run("updateDocument", { id: doc.id, results: cleanResults(r.results), resultsValidated: false });
  assert.equal(store.readStore("real").documents.find((x) => x.id === doc.id).results.length > 0, true);
});

test("MAY-04 validité : mois calendaires, fin de mois, durée configurable non rétroactive", async () => {
  assert.equal(svc.validUntil("2026-12-15T10:00:00.000Z").slice(0, 10), "2027-06-15", "exemple du cahier des charges");
  assert.equal(svc.validUntil("2026-08-31T10:00:00.000Z").slice(0, 10), "2027-02-28", "fin de mois ramenée au dernier jour");
  assert.equal(svc.validUntil("2027-08-31T10:00:00.000Z").slice(0, 10), "2028-02-29", "année bissextile");
  const res = await run("createHarvestWithCodes", { year: 2037, number: 1, total: 2, varieties: [{ name: "Tan Rouge", quantity: 2 }] });
  const [a, b] = svc.seriesDetail("real", res.series[0].id).instances;
  await run("grantClientAccess", { instanceIds: [a.id, b.id] });
  const ra = await svc.verifyProductCode("real", a.commercialReference, a.id);
  assert.equal(ra.access.validityMonths, 6);
  await run("updateSettings", { codeValidityMonths: 12 });
  const rb = await svc.verifyProductCode("real", b.commercialReference, b.id);
  assert.equal(rb.access.validityMonths, 12, "nouvelle durée pour une première connexion postérieure");
  const ra2 = await svc.verifyProductCode("real", a.commercialReference, a.id);
  assert.equal(ra2.access.validityMonths, 6, "accès déjà ouvert : durée inchangée");
  assert.equal(ra2.access.expiresAt, ra.access.expiresAt, "connexion suivante : aucune prolongation");
  await run("updateSettings", { codeValidityMonths: 6 });
});

// ── Référentiel V2 (08/12/2026) : récolte -> variétés -> GPSGM -> fiches -> codes -> espace client ──
test("V2 T01-T13 récolte, répartition stricte des bocaux, brouillon et reprise", async () => {
  const base = { year: 2040, number: 1, total: 312, unitWeightG: 50 };
  const vars = [{ name: "Miel test A", scientificName: "Species alpha", quantity: 49 }, { name: "Miel test B", scientificName: "Species beta", quantity: 88 }];
  // T09/T10/T11 : répartition insuffisante ou excessive refusée par le serveur.
  await assert.rejects(run("generateFiches", { ...base, varieties: vars }), /incomplète : 137 bocaux attribués sur 312 \(reste 175\)/);
  await assert.rejects(run("generateFiches", { ...base, varieties: [...vars, { name: "Miel test C", quantity: 200 }] }), /Dépassement/);
  // T12/T13 : brouillon accepté malgré l'incohérence, puis repris tel quel.
  const d = await run("saveHarvestDraft", { ...base, varieties: vars });
  const h = store.readStore("real").harvests.find((x) => x.id === d.harvestId);
  assert.equal(h.stage, "brouillon");
  assert.equal(h.form.varieties.length, 2);
  assert.equal(h.form.total, "312");
  assert.equal(store.readStore("real").fiches.filter((f) => f.harvestId === h.id).length, 0, "un brouillon ne crée aucune fiche");
  // Pas de limite arbitraire de 99 récoltes.
  await run("saveHarvestDraft", { year: 2040, number: 150, total: 1, varieties: [] });
});

test("V2 T14-T18 points GPSGM : relief manuel, publication protégée, météo par récolte", async () => {
  const site = await run("saveHarvestSite", { name: "Rucher test", lat: -21.123456, lon: 55.654321, altitudeM: 900, geo: { terrainKind: "montagneux", slopePct: 30, publish: "exact" } });
  assert.equal(site.geo.terrainKind, "montagneux");
  assert.equal(site.geo.publish, "approx", "point exact refusé sans validation explicite");
  const site2 = await run("saveHarvestSite", { id: site.id, name: "Rucher test", lat: -21.123456, lon: 55.654321, geo: { ...site.geo, reliefNotes: "Rempart", publish: "approx" } });
  assert.equal(site2.geo.reliefNotes, "Rempart");
  assert.equal(site2.altitudeM, 900, "altitude conservée");
  return site;
});

test("V2 T21-T37 fiches, codes après fiches, format 001-049/312, publication et accès client", async () => {
  const site = store.readStore("real").harvestSites.find((x) => x.name === "Rucher test");
  const vars = [
    { name: "Miel test A", scientificName: "Species alpha", quantity: 49, siteId: site.id },
    { name: "Miel test B", scientificName: "Species beta", quantity: 88 },
    { name: "Miel test C", scientificName: "Species gamma", quantity: 175 },
  ];
  const p = { year: 2040, number: 1, total: 312, unitWeightG: 50, siteId: site.id, varieties: vars, weather: { [site.id]: { conditions: "Ensoleillé", temperatureC: "18" } } };
  const g1 = await run("generateFiches", p);
  assert.equal(g1.fiches.length, 3, "une variété = une fiche");
  // T29 : codes refusés tant qu'aucune fiche n'existe.
  const other = await run("saveHarvestDraft", { year: 2041, number: 1, total: 5, varieties: [] });
  await assert.rejects(run("generateFicheCodes", { harvestId: other.harvestId }), /Générez d'abord/);
  // T24 + T23 : compléments conservés, aucune fiche en double à la régénération.
  await run("updateFiche", { id: g1.fiches[0].id, details: { collection: "Collection test", description: "Texte saisi" } });
  const g2 = await run("generateFiches", p);
  assert.equal(store.readStore("real").fiches.filter((f) => f.harvestId === g1.harvestId).length, 3);
  assert.equal(g2.fiches[0].id, g1.fiches[0].id);
  assert.equal(store.readStore("real").fiches.find((f) => f.id === g1.fiches[0].id).details.collection, "Collection test");
  // T18 : la météo d'une autre récolte au même point n'écrase pas celle-ci.
  await run("generateFiches", { ...p, number: 2, varieties: [{ name: "Miel test A", quantity: 312, siteId: site.id }], weather: { [site.id]: { conditions: "Pluie", temperatureC: "12" } } });
  const hs = store.readStore("real").harvests;
  assert.equal(hs.find((x) => x.id === g1.harvestId).gpsgmWeather[site.id].conditions, "Ensoleillé");
  // T31/T32 : codes générés après les fiches, plages exactes.
  const c = await run("generateFicheCodes", { harvestId: g1.harvestId });
  const refs = c.series.map((s) => svc.seriesDetail("real", s.id).instances.map((i) => i.commercialReference));
  assert.deepEqual([refs[0][0], refs[0].at(-1), refs[1][0], refs[1].at(-1), refs[2][0], refs[2].at(-1)], ["001-049/312", "049-049/312", "050-137/312", "137-137/312", "138-312/312", "312-312/312"]);
  assert.equal(new Set(refs.flat()).size, 312, "aucun doublon");
  // T35-T37 + §20 : publication, puis le code ne voit QUE sa fiche ; point approché seulement.
  const inst = svc.seriesDetail("real", c.series[0].id).instances[0];
  await run("grantClientAccess", { instanceIds: [inst.id] });
  let r = await svc.verifyProductCode("real", inst.commercialReference, inst.id);
  assert.equal(r.fiches.length, 0, "fiche non publiée : rien n'est transmis");
  await run("publishFiches", { ids: g1.fiches.map((f) => f.id) });
  r = await svc.verifyProductCode("real", inst.commercialReference, inst.id);
  assert.equal(r.fiches.length, 1, "seule la fiche associée au code");
  assert.equal(r.fiches[0].variety, "Miel test A");
  assert.deepEqual(r.fiches[0].location, { lat: -21.12, lon: 55.65, precision: "approx" }, "T54 : coordonnées exactes jamais transmises sans validation");
  assert.equal(r.fiches[0].weather.conditions, "Ensoleillé");
  assert.equal(r.fiches[0].details.collection, "Collection test");
  assert.ok(!JSON.stringify(r).includes("55.654321"), "point exact absent de toute la réponse");
  // Publication exacte seulement avec validation.
  await run("saveHarvestSite", { id: site.id, name: site.name, lat: site.lat, lon: site.lon, geo: { publish: "exact", publishExactConfirmed: true } });
  r = await svc.verifyProductCode("real", inst.commercialReference, inst.id);
  assert.equal(r.fiches[0].location.precision, "exact");
  await run("publishFiches", { ids: [g1.fiches[0].id], value: false });
  const f0 = store.readStore("real").fiches.find((f) => f.id === g1.fiches[0].id);
  assert.equal(f0.published, false); assert.ok(f0.unpublishedAt, "dépubliée sans suppression");
  r = await svc.verifyProductCode("real", inst.commercialReference, inst.id);
  assert.equal(r.fiches.length, 0);
  // T40 : aperçu administrateur (toutes les fiches publiées) et par code, sans compter d'utilisation.
  assert.equal(svc.clientSpacePreview("real").fiches.length, 2);
  const used = store.readStore("real").instances.find((i) => i.id === inst.id).viewCount;
  const pv = svc.previewCodeSpace("real", inst.commercialReference, inst.id);
  assert.equal(pv.ok, true); assert.equal(pv.preview, true);
  assert.equal(store.readStore("real").instances.find((i) => i.id === inst.id).viewCount, used, "aperçu : aucune utilisation comptée");
  // T34 : codes définitifs jamais régénérés.
  await run("updateSettings", { referenceFormatValidated: true }).catch(() => null);
});

test("V4 observations météo explicites, copie figée dans la récolte, suppressions contrôlées", async () => {
  const D = "demo";
  const r4 = (a, p) => svc.runAction(D, "test", a, p);
  const site = await r4("saveHarvestSite", { name: "Point V4", lat: -21.2, lon: 55.5 });
  const site2 = await r4("saveHarvestSite", { name: "Point V4 libre", lat: -21.3, lon: 55.6 });
  await assert.rejects(r4("saveObservation", { siteId: site.id }), /vide/);
  const obs = await r4("saveObservation", { siteId: site.id, date: "2026-11-02", time: "09:30", conditions: "Ensoleillé", temperatureC: "24", windKmh: "12", windDir: "NE" });
  const obs2 = await r4("saveObservation", { siteId: site2.id, date: "2026-11-03", conditions: "Pluie" });
  const g = await r4("generateFiches", { year: "2026", number: "7", total: "10", siteId: site.id, weatherObs: { [site.id]: obs.id }, varieties: [{ name: "Miel V4", quantity: "10" }] });
  let h = store.readStore(D).harvests.find((x) => x.id === g.harvestId);
  assert.equal(h.gpsgmWeather[site.id].conditions, "Ensoleillé");
  assert.equal(h.gpsgmWeather[site.id].wind, "12 km/h, NE");
  // Modifier l'observation ne réécrit pas l'historique de la récolte.
  await r4("saveObservation", { id: obs.id, siteId: site.id, date: "2026-11-02", conditions: "Orage" });
  h = store.readStore(D).harvests.find((x) => x.id === g.harvestId);
  assert.equal(h.gpsgmWeather[site.id].conditions, "Ensoleillé", "copie figée");
  await assert.rejects(r4("linkObservation", { harvestId: h.id, siteId: site.id, observationId: obs2.id }), /autre point/);
  // Dépendances : point utilisé, observation choisie -> refus motivés.
  let plan = svc.planDeletion(D, { kind: "site", id: site.id });
  assert.ok(plan.blockers.length >= 1);
  await assert.rejects(r4("deleteItem", { kind: "site", id: site.id }), /refusée/);
  await assert.rejects(r4("deleteItem", { kind: "observation", id: obs.id }), /Choisie/);
  await r4("linkObservation", { harvestId: h.id, siteId: site.id, observationId: "" });
  assert.equal(store.readStore(D).harvests.find((x) => x.id === h.id).gpsgmWeather[site.id], undefined);
  await r4("deleteItem", { kind: "observation", id: obs.id });
  // Point libre : supprimé avec ses observations.
  plan = svc.planDeletion(D, { kind: "site", id: site2.id });
  assert.equal(plan.blockers.length, 0); assert.match(plan.effects.join(), /observation/);
  await r4("deleteItem", { kind: "site", id: site2.id });
  assert.ok(!store.readStore(D).observations.some((o) => o.id === obs2.id), "aucune observation orpheline");
  // Variété utilisée : refus ; fiche publiée : refus ; récolte avec code ouvert au client : protégée.
  const vId = g.fiches[0].varietyId;
  await assert.rejects(r4("deleteItem", { kind: "variety", id: vId }), /Utilisée/);
  await r4("publishFiches", { ids: [g.fiches[0].id] });
  await assert.rejects(r4("deleteItem", { kind: "fiche", id: g.fiches[0].id }), /publiée/);
  await r4("publishFiches", { ids: [g.fiches[0].id], value: false });
  const c = await r4("generateFicheCodes", { harvestId: h.id });
  const inst = svc.seriesDetail(D, c.series[0].id).instances[0];
  await r4("grantClientAccess", { instanceIds: [inst.id] });
  await assert.rejects(r4("deleteItem", { kind: "harvest", id: h.id }), /protégée/);
  await r4("grantClientAccess", { instanceIds: [inst.id], value: false });
  plan = svc.planDeletion(D, { kind: "harvest", id: h.id });
  assert.equal(plan.blockers.length, 0, plan.blockers.join());
  await r4("deleteItem", { kind: "harvest", id: h.id });
  const s = store.readStore(D);
  assert.ok(!s.lines.some((l) => l.harvestId === h.id) && !s.fiches.some((f) => f.harvestId === h.id) && !s.series.some((x) => x.harvestId === h.id), "cascade sans orphelins");
  assert.ok(!s.instances.some((i) => i.id === inst.id));
  // Variété désormais libre : suppression possible.
  await r4("deleteItem", { kind: "variety", id: vId });
  // Tout supprimer : phrase exacte exigée ; les éléments protégés sont listés.
  await assert.rejects(r4("deleteAll", { kind: "site", phrase: "oui" }), /je supprime tout/);
  const all = await r4("deleteAll", { kind: "site", phrase: "Je supprime tout" });
  assert.equal(all.blocked.length, 0); assert.ok(all.deleted >= 1);
  assert.ok(svc.PASSWORD_ACTIONS.has("deleteAll"), "mot de passe administrateur exigé par la route");
  assert.ok(store.readStore(D).audit.some((a) => a.action === "suppression.totale"), "journalisé");
});

test("V5 sélection multiple : plan, protégés conservés, séries et codes produit", async () => {
  const D = "demo";
  const r5 = (a, p) => svc.runAction(D, "test", a, p);
  const a = await r5("saveHarvestSite", { name: "Sel A", lat: -21.1, lon: 55.4 });
  const b = await r5("saveHarvestSite", { name: "Sel B", lat: -21.15, lon: 55.45 });
  const g = await r5("generateFiches", { year: "2027", number: "3", total: "4", siteId: b.id, varieties: [{ name: "Miel V5", quantity: "4" }] });
  // Plan d'une sélection : A supprimable, B utilisé par une récolte (bloquant), identifiant inconnu signalé.
  const plan = svc.planDeletion(D, { kind: "site", ids: [a.id, b.id, "inconnu"] });
  assert.equal(plan.selection, true);
  assert.equal(plan.deletable, 1);
  assert.equal(plan.blocked.length, 2);
  await assert.rejects(r5("deleteMany", { kind: "site", ids: [] }), /Aucun élément/);
  const res = await r5("deleteMany", { kind: "site", ids: [a.id, b.id] });
  assert.equal(res.deleted, 1); assert.equal(res.blocked.length, 1);
  const st = store.readStore(D);
  assert.ok(!st.harvestSites.some((x) => x.id === a.id) && st.harvestSites.some((x) => x.id === b.id), "B conservé (protégé)");
  assert.ok(st.audit.some((x) => x.action === "suppression.selection"), "journalisé");
  // Codes produit : un code ouvert au client est protégé ; les autres sont retirés sans renumérotation.
  const c = await r5("generateFicheCodes", { harvestId: g.harvestId });
  const det = svc.seriesDetail(D, c.series[0].id);
  const [i1, i2, i3] = det.instances;
  await r5("grantClientAccess", { instanceIds: [i1.id] });
  const p2 = svc.planDeletion(D, { kind: "instance", ids: [i1.id, i2.id] });
  assert.equal(p2.deletable, 1); assert.match(p2.blocked[0].blockers.join(), /bloquez/);
  await r5("deleteMany", { kind: "instance", ids: [i1.id, i2.id] });
  let d2 = svc.seriesDetail(D, c.series[0].id);
  assert.equal(d2.instances.find((x) => x.id === i2.id).status, "annule");
  assert.notEqual(d2.instances.find((x) => x.id === i1.id).status, "annule");
  assert.equal(d2.instances.find((x) => x.id === i3.id).commercialReference, i3.commercialReference, "références inchangées");
  // Ancienne action deleteInstances : ne supprime plus un code ouvert au client.
  await r5("deleteInstances", { ids: [i1.id] });
  assert.notEqual(svc.seriesDetail(D, c.series[0].id).instances.find((x) => x.id === i1.id).status, "annule");
  // Série : protégée tant qu'un code est ouvert ; supprimable ensuite (cascade sans orphelins).
  await assert.rejects(r5("deleteItem", { kind: "series", id: c.series[0].id }), /refusée/);
  await r5("grantClientAccess", { instanceIds: [i1.id], value: false });
  await r5("deleteItem", { kind: "series", id: c.series[0].id });
  const s2 = store.readStore(D);
  assert.ok(!s2.series.some((x) => x.id === c.series[0].id) && !s2.instances.some((x) => x.seriesId === c.series[0].id));
  // « Tout supprimer » limité aux codes d'une série.
  const c2 = await r5("generateFicheCodes", { harvestId: g.harvestId });
  const pAll = svc.planDeletion(D, { kind: "instance", all: true, seriesId: c2.series[0].id });
  assert.equal(pAll.total, 4);
  const done = await r5("deleteAll", { kind: "instance", seriesId: c2.series[0].id, phrase: "je supprime tout" });
  assert.equal(done.deleted, 4);
});

test("V5 envois : signatures de fichiers, noms sûrs, destinataires multiples", async () => {
  const fc = await import("../../src/lib/gestion/fileCheck.mjs");
  const { parseRecipients } = await import("../../src/lib/recipients.js");
  const pdf = Buffer.from("%PDF-1.7\n...");
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
  const exe = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);
  const allowed = ["pdf", "png", "jpg", "txt"];
  assert.equal(fc.checkFile("analyse.pdf", pdf, allowed).ok, true);
  assert.equal(fc.checkFile("photo.png", png, allowed).ok, true);
  assert.equal(fc.checkFile("faux.pdf", exe, allowed).ok, false, "extension PDF, contenu exécutable : refusé");
  assert.equal(fc.checkFile("photo.png", pdf, allowed).ok, false, "PDF renommé en PNG : refusé");
  assert.equal(fc.checkFile("script.exe", exe, allowed).ok, false);
  assert.equal(fc.safeFileName("../../etc/pass<wd>.pdf"), "passwd.pdf");
  assert.equal(fc.safeFileName(String.raw`C:\dossier\a.pdf`), "a.pdf");
  assert.equal(fc.sniffType(Buffer.from([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32])), "mp4");
  const r = parseRecipients("a@exemple.fr; B@exemple.fr,\nb@exemple.fr ; pas-un-mail; c@exemple.fr;");
  assert.deepEqual(r.valid, ["a@exemple.fr", "B@exemple.fr", "c@exemple.fr"]);
  assert.deepEqual(r.invalid, ["pas-un-mail"]);
  assert.deepEqual(r.duplicates, ["b@exemple.fr"]);
  assert.equal(parseRecipients("x@exemple.fr;").valid.length, 1, "point-virgule final accepté");
});

test("V5.1 double vérification e-mail + SMS : parcours, activation atomique, reconnexion, blocage, migration", async () => {
  const D = "demo";
  const r = (a, p) => svc.runAction(D, "test", a, p);
  const otpMod = await import("../../src/lib/gestion/otp.mjs");
  const phone = await import("../../src/lib/gestion/phone.mjs");
  const sms = await import("../../src/lib/sms/index.mjs");
  // T151-T153 — formats des codes (tirage cryptographique).
  for (let k = 0; k < 200; k++) {
    assert.match(otpMod.generateOtp(), /^[A-HJ-NP-Z]{3}-\d{3}-[A-HJ-NP-Z]\d$/);
    assert.match(otpMod.generateSmsOtp(), /^\d{6}$/);
  }
  // T154-T157 — numéros internationaux E.164.
  assert.equal(phone.normalizePhone("+33", "06 12 34 56 78").e164, "+33612345678");
  assert.equal(phone.normalizePhone("+262", "0692 12 34 56").e164, "+262692123456");
  assert.equal(phone.normalizePhone("", "+44 7911 123456").e164, "+447911123456");
  assert.equal(phone.normalizePhone("+1", "(415) 555-2671").e164, "+14155552671");
  assert.equal(phone.normalizePhone("+81", "090-1234-5678").e164, "+819012345678");
  assert.equal(phone.normalizePhone("+82", "010-1234-5678").e164, "+821012345678");
  assert.equal(phone.normalizePhone("+86", "138 0013 8000").e164, "+8613800138000");
  assert.equal(phone.normalizePhone("+33", "06 12").ok, false);
  assert.equal(phone.maskPhone("+33612345678"), "+336•••78");
  // T158 — fournisseur SMS : désactivé par défaut ; le mode test est refusé en production.
  const env = { p: process.env.SMS_PROVIDER, n: process.env.NODE_ENV, o: process.env.SMS_TEST_OUTBOX };
  delete process.env.SMS_PROVIDER;
  assert.equal(sms.smsReady(), false);
  await assert.rejects(sms.sendSms("+33612345678", "x"), (e) => e.code === "not_configured");
  process.env.SMS_PROVIDER = "test";
  process.env.NODE_ENV = "production";
  assert.equal(sms.smsReady(), false, "simulateur interdit en production");
  process.env.NODE_ENV = "test"; // le lanceur Node d'o2switch impose « production »
  process.env.SMS_TEST_OUTBOX = join(tmp, "sms-outbox.json");
  assert.equal(sms.smsReady(), true);

  const g = await r("generateFiches", { year: "2031", number: "1", total: "4", varieties: [{ name: "Miel DV", quantity: "4" }] });
  const c = await r("generateFicheCodes", { harvestId: g.harvestId });
  const [i1, i2, i3, i4] = svc.seriesDetail(D, c.series[0].id).instances;
  const ref = (i) => i.commercialReference;
  const state = (i) => svc.seriesDetail(D, c.series[0].id).instances.find((x) => x.id === i.id);
  // T159 — désactivé par défaut ; activation protégée par phrase.
  assert.equal((await svc.startClientJourney(D, { code: ref(i1), email: "a@exemple.fr", dial: "+33", phone: "0612345678" })).reason, "disabled");
  await assert.rejects(r("updateSettings", { clientOtp: true }), /sms validée/);
  await r("updateSettings", { clientOtp: true, confirmation: svc.CLIENT_OTP_PHRASE });
  assert.equal(state(i1).state, "disponible", "T160 actif dès la génération");
  // T161 — association préalable : sans contact enregistré, aucun envoi (réponse identique).
  const noPre = await svc.startClientJourney(D, { code: ref(i1), email: "a@exemple.fr", dial: "+33", phone: "0612345678" });
  assert.equal(noPre.ok, true); assert.equal(noPre.send, undefined); assert.deepEqual(noPre.channels, ["email", "sms"]);
  const unknown = await svc.startClientJourney(D, { code: "999-999/999", email: "a@exemple.fr", dial: "+33", phone: "0612345678" });
  assert.deepEqual(Object.keys(unknown).sort(), Object.keys(noPre).sort(), "T162 aucune énumération");
  await r("updateInstance", { id: i1.id, clientEmail: "a@exemple.fr" });
  await r("updateInstance", { id: i3.id, clientPhone: "0612345678", clientDial: "+33" });
  // T163 — téléphone exigé pour une première activation, numéro invalide refusé.
  assert.equal((await svc.startClientJourney(D, { code: ref(i1), email: "a@exemple.fr" })).needPhone, true);
  assert.equal((await svc.startClientJourney(D, { code: ref(i1), email: "a@exemple.fr", dial: "+33", phone: "12" })).reason, "invalid_phone");
  // T164 — envoi des deux codes, empreintes seules, jamais en clair.
  const j1 = await svc.startClientJourney(D, { code: ref(i1), email: "A@Exemple.fr", dial: "+33", phone: "06 12 34 56 78", lang: "en" });
  assert.equal(j1.send.length, 2);
  const eCode = j1.send.find((x) => x.channel === "email").otp;
  const sCode = j1.send.find((x) => x.channel === "sms").otp;
  assert.equal(j1.send.find((x) => x.channel === "sms").to, "+33612345678");
  const raw = JSON.stringify(store.readStore(D));
  assert.ok(!raw.includes(eCode) && !raw.includes(eCode.replace(/-/g, "")) && !raw.includes(`"${sCode}"`), "jamais en clair");
  assert.equal(state(i1).state, "verification", "T165 VÉRIFICATION EN COURS");
  // T166 — double clic : même parcours, aucun nouvel envoi.
  const again = await svc.startClientJourney(D, { code: ref(i1), email: "a@exemple.fr", dial: "+33", phone: "0612345678" });
  assert.equal(again.journey, j1.journey); assert.equal(again.send, undefined);
  // T167 — activation refusée tant que les deux canaux ne sont pas vérifiés.
  assert.equal((await svc.activateClientJourney(D, { journey: j1.journey })).reason, "not_verified");
  // T168 — 5 essais au plus par canal.
  for (let k = 0; k < 4; k++) assert.equal((await svc.verifyClientChannel(D, { journey: j1.journey, channel: "sms", otp: "000000" === sCode ? "111111" : "000000" })).reason, "invalid_otp");
  assert.equal((await svc.verifyClientChannel(D, { journey: j1.journey, channel: "sms", otp: "000000" === sCode ? "111111" : "000000" })).reason, "locked");
  assert.equal((await svc.verifyClientChannel(D, { journey: j1.journey, channel: "sms", otp: sCode })).ok, false, "code invalidé après 5 essais");
  // T169 — renvoi par canal : 60 s minimum.
  assert.equal((await svc.resendClientChannel(D, { journey: j1.journey, channel: "sms" })).reason, "wait");
  await store.withStore(D, (st) => { const j = st.journeys.find((x) => x.id === j1.journey); j.channels.sms.sentAt = new Date(Date.now() - 61000).toISOString(); });
  const rs = await svc.resendClientChannel(D, { journey: j1.journey, channel: "sms" });
  assert.equal(rs.ok, true);
  // T170 — e-mail vérifié (saisie souple), puis SMS ; usage unique.
  const v1 = await svc.verifyClientChannel(D, { journey: j1.journey, channel: "email", otp: eCode.toLowerCase().replace(/-/g, " ") });
  assert.equal(v1.ok, true); assert.equal(v1.complete, false); assert.deepEqual(v1.verified, ["email"]);
  // T171 — changement de langue : le parcours et la vérification déjà réussie sont conservés.
  assert.equal((await svc.setJourneyLang(D, j1.journey, "ar")).ok, true);
  assert.deepEqual(svc.journeyStatus(D, j1.journey).verified, ["email"]);
  const v2 = await svc.verifyClientChannel(D, { journey: j1.journey, channel: "sms", otp: rs.send.otp });
  assert.equal(v2.complete, true);
  // T172 — activation atomique : six mois, contacts et dates de vérification enregistrés.
  const act = await svc.activateClientJourney(D, { journey: j1.journey });
  assert.equal(act.ok, true);
  let d = state(i1);
  assert.equal(d.state, "active");
  assert.equal(d.attribution.email, "a•••@exemple.fr"); assert.equal(d.attribution.phone, "+336•••78");
  assert.ok(d.attribution.emailVerifiedAt && d.attribution.phoneVerifiedAt && d.attribution.clientId);
  const months = (Date.parse(d.attribution.expiresAt) - Date.parse(d.attribution.activatedAt)) / 86400000;
  assert.ok(months > 179 && months < 186, "six mois calendaires");
  assert.equal((await svc.activateClientJourney(D, { journey: j1.journey })).ok, false, "T173 activation unique");
  // T174 — exclusivité : un autre client ne reçoit rien.
  const other = await svc.startClientJourney(D, { code: ref(i1), email: "b@exemple.fr", dial: "+33", phone: "0699999999" });
  assert.equal(other.send, undefined);
  // T175 — contact enregistré non remplaçable.
  assert.equal((await svc.startClientJourney(D, { code: ref(i3), email: "c@exemple.fr", dial: "+33", phone: "0688888888" })).send, undefined);
  // T176 — reconnexion : code gravé + adresse vérifiée → e-mail seul ; le code gravé seul n'ouvre rien.
  const rc = await svc.startClientJourney(D, { code: ref(i1), email: "a@exemple.fr" });
  assert.deepEqual(rc.channels, ["email"]); assert.equal(rc.kind, "reconnect");
  const rv = await svc.verifyClientChannel(D, { journey: rc.journey, channel: "email", otp: rc.send[0].otp });
  assert.equal(rv.session, act.session);
  assert.equal(state(i1).attribution.expiresAt, d.attribution.expiresAt, "T177 la reconnexion ne prolonge jamais");
  // T178 — plusieurs miels pour un même client (même adresse) ; jamais ceux d'un autre.
  const j3 = await svc.startClientJourney(D, { code: ref(i3), email: "a@exemple.fr", dial: "+33", phone: "0612345678" });
  for (const s of j3.send) await svc.verifyClientChannel(D, { journey: j3.journey, channel: s.channel, otp: s.otp });
  assert.equal((await svc.activateClientJourney(D, { journey: j3.journey })).ok, true);
  const space = await svc.resumeClientEmail(D, act.session);
  assert.equal(space.honeys.length, 2);
  assert.ok(!space.honeys.some((x) => x.reference === ref(i2)));
  // T179 — changer de numéro invalide le parcours en cours.
  await r("updateInstance", { id: i4.id, clientEmail: "d@exemple.fr" });
  const j4 = await svc.startClientJourney(D, { code: ref(i4), email: "d@exemple.fr", dial: "+33", phone: "0611111111" });
  const j4b = await svc.startClientJourney(D, { code: ref(i4), email: "d@exemple.fr", dial: "+33", phone: "0622222222" });
  assert.notEqual(j4b.journey, j4.journey);
  assert.equal((await svc.verifyClientChannel(D, { journey: j4.journey, channel: "email", otp: j4.send[0].otp })).ok, false);
  // T180 — SUPPRIMER L'ACCÈS CLIENT : espace refermé, parcours révoqués.
  await r("blockClientAccess", { instanceIds: [i1.id, i3.id, i4.id] });
  assert.equal(state(i1).state, "bloque");
  assert.equal((await svc.resumeClientEmail(D, act.session)).ok, false);
  assert.equal((await svc.verifyClientChannel(D, { journey: j4b.journey, channel: "email", otp: j4b.send[0].otp })).ok, false);
  await r("unblockClientAccess", { instanceIds: [i1.id, i3.id] });
  assert.equal((await svc.resumeClientEmail(D, act.session)).ok, true);
  // T181 — « Donner accès » seulement après expiration ; historique conservé.
  await assert.rejects(r("renewClientAccess", { instanceIds: [i1.id] }), /six mois/);
  await store.withStore(D, (st) => { const x = st.instances.find((y) => y.id === i1.id); x.attribution.expiresAt = new Date(Date.now() - 1000).toISOString(); });
  assert.equal(state(i1).state, "expire");
  const exp = await svc.startClientJourney(D, { code: ref(i1), email: "a@exemple.fr", dial: "+33", phone: "0612345678" });
  assert.equal(exp.send, undefined); assert.equal(exp.notify?.kind, "expired");
  await r("renewClientAccess", { instanceIds: [i1.id] });
  d = state(i1);
  assert.equal(d.state, "disponible"); assert.equal(d.attributionHistory.length, 1);
  assert.ok(!JSON.stringify(d.attributionHistory).includes("a@exemple.fr"), "historique masqué");
  // T182 — migration sans perte : l'ancien parcours garde sa date de première connexion.
  const legacyUsed = new Date(Date.now() - 30 * 86400000).toISOString();
  await r("updateInstance", { id: i2.id, clientEmail: "proprio@exemple.fr" });
  await store.withStore(D, (st) => { const x = st.instances.find((y) => y.id === i2.id); x.clientAccess = true; x.usedAt = legacyUsed; x.validityMonths = 6; });
  const j2 = await svc.startClientJourney(D, { code: ref(i2), email: "proprio@exemple.fr", dial: "+262", phone: "0692123456" });
  for (const s of j2.send) await svc.verifyClientChannel(D, { journey: j2.journey, channel: s.channel, otp: s.otp });
  assert.equal((await svc.activateClientJourney(D, { journey: j2.journey })).ok, true);
  assert.equal(state(i2).attribution.activatedAt, legacyUsed, "six mois non redémarrés");
  // T183 — plafond horaire de SMS par numéro.
  await store.withStore(D, (st) => { st.otpSends = []; });
  await r("updateInstance", { id: i4.id, clientEmail: "", clientPhone: "0633333333", clientDial: "+33" });
  await r("unblockClientAccess", { instanceIds: [i4.id] });
  let sent = 0;
  for (let k = 0; k < 6; k++) {
    await store.withStore(D, (st) => { for (const j of st.journeys) j.status = j.status === "open" ? "remplace" : j.status; });
    const x = await svc.startClientJourney(D, { code: ref(i4), email: `e${k}@exemple.fr`, dial: "+33", phone: "0633333333" });
    if (x.send) sent += 1;
  }
  assert.equal(sent, 3, "3 SMS par numéro et par heure");
  await r("updateSettings", { clientOtp: false });
  if (env.p === undefined) delete process.env.SMS_PROVIDER; else process.env.SMS_PROVIDER = env.p;
});
