// Tests du module Surveillance (données dans un dossier temporaire).
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.SURVEILLANCE_DATA_DIR = mkdtempSync(join(tmpdir(), "surv-"));
const svc = await import("../../src/lib/surveillance/service.mjs");
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 0xff, 0xd9]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test("caméra : clé affichée une fois, envoi accepté, mauvaises clés refusées", async () => {
  const cam = await svc.runAction("test", "createCamera", { name: "Rucher test", location: "Plaine", mode: "envoi", expectedEveryMinutes: "30" });
  assert.ok(cam.key && cam.key.length >= 30);
  const snap = svc.snapshot();
  assert.equal(JSON.stringify(snap).includes(cam.key), false, "la clé n'est jamais renvoyée");
  assert.equal(JSON.stringify(snap).includes("keyHash"), false);
  assert.equal(snap.cameras[0].status, "en attente");
  await assert.rejects(svc.ingestImage(cam.id, "mauvaise", JPEG), (e) => e.status === 401);
  await assert.rejects(svc.ingestImage("inconnue", cam.key, JPEG), (e) => e.status === 401);
  await assert.rejects(svc.ingestImage(cam.id, cam.key, Buffer.from("<svg/>")), (e) => e.status === 415);
  const r = await svc.ingestImage(cam.id, cam.key, JPEG, { trigger: "mouvement" });
  assert.equal(r.ok, true);
  assert.equal(svc.snapshot().cameras[0].status, "en ligne");
  // Anti-rafale : 2 s minimum entre deux images d'une même caméra.
  await assert.rejects(svc.ingestImage(cam.id, cam.key, JPEG), (e) => e.status === 429);
  const img = svc.snapshot().images[0];
  assert.equal(svc.readImage(cam.id, img.file).type, "image/jpeg");
  assert.throws(() => svc.readImage(cam.id, "../../surveillance.json"), /introuvable/);
  // Nouvelle clé : l'ancienne est révoquée.
  const k2 = await svc.runAction("test", "newCameraKey", { id: cam.id });
  await sleep(2100);
  await assert.rejects(svc.ingestImage(cam.id, cam.key, JPEG), (e) => e.status === 401);
  assert.equal((await svc.ingestImage(cam.id, k2.key, JPEG)).ok, true);
  // Caméra désactivée : envois refusés.
  await svc.runAction("test", "updateCamera", { id: cam.id, active: false });
  await sleep(2100);
  await assert.rejects(svc.ingestImage(cam.id, k2.key, JPEG), (e) => e.status === 403);
  // Flux : HTTPS obligatoire.
  await assert.rejects(svc.runAction("test", "updateCamera", { id: cam.id, streamUrl: "http://camera.local/live" }), /https/);
});

test("conservation : maximum d'images par caméra, fichiers effacés, suppression protégée", async () => {
  const cam = await svc.runAction("test", "createCamera", { name: "Cam B" });
  await svc.runAction("test", "updateSettings", { maxImagesPerCamera: "50" });
  // On simule 52 images reçues à plus de 2 s d'intervalle en reculant la date de la précédente.
  for (let i = 0; i < 52; i += 1) {
    await svc.withStore((s) => { const last = s.images.find((x) => x.cameraId === cam.id); if (last) last.receivedAt = new Date(Date.now() - 5000).toISOString(); });
    await svc.ingestImage(cam.id, cam.key, JPEG);
  }
  assert.equal(svc.snapshot().cameras.find((c) => c.id === cam.id).imageCount, 50);
  assert.deepEqual(svc.orphanFiles(), [], "aucun fichier orphelin");
  await assert.rejects(svc.runAction("test", "deleteCamera", { id: cam.id, confirm: "mauvais nom" }), /nom exact|saisissez/i);
  await svc.runAction("test", "deleteCamera", { id: cam.id, confirm: "Cam B" });
  assert.equal(svc.snapshot().images.filter((i) => i.cameraId === cam.id).length, 0);
  assert.deepEqual(svc.orphanFiles(), []);
});
