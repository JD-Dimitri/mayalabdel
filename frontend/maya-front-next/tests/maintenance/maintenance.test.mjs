import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = mkdtempSync(join(tmpdir(), "maya-v54-"));
const file = join(dir, "maintenance.json");
const previousFile = process.env.MAINTENANCE_FILE;
const previousEnv = process.env.NODE_ENV;

process.env.MAINTENANCE_FILE = file;
process.env.NODE_ENV = "production";

const m = await import("../../src/lib/maintenance.js");

test.after(() => {
  if (previousFile === undefined) delete process.env.MAINTENANCE_FILE;
  else process.env.MAINTENANCE_FILE = previousFile;
  if (previousEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = previousEnv;
  rmSync(dir, { recursive: true, force: true });
});

test("V54-01 fichier absent en production", () => {
  assert.equal(m.getMaintenanceState().enabled, true);
});

test("V54-02 maintenance desactivee", () => {
  assert.equal(m.setMaintenanceState(false, []), true);
  assert.deepEqual(m.getMaintenanceState(), {
    enabled: false, extraPaths: []
  });
});

test("V54-03 maintenance activee", () => {
  assert.equal(m.setMaintenanceState(true, []), true);
  assert.equal(m.getMaintenanceState().enabled, true);
});

test("V54-04 chemins supplementaires", () => {
  assert.equal(m.setMaintenanceState(true, ["/heritage"]), true);
  assert.deepEqual(m.getMaintenanceState().extraPaths, ["/heritage"]);
});

test("V54-05 conservation des chemins", () => {
  assert.equal(m.setMaintenanceState(false), true);
  assert.deepEqual(m.getMaintenanceState().extraPaths, ["/heritage"]);
});

test("V54-06 JSON corrompu", () => {
  writeFileSync(file, "{invalid");
  assert.equal(m.getMaintenanceState().enabled, true);
});

test("V54-07 type enabled invalide", () => {
  writeFileSync(file, JSON.stringify({ enabled: "false" }));
  assert.equal(m.getMaintenanceState().enabled, true);
});

test("V54-08 restauration apres corruption", () => {
  assert.equal(m.setMaintenanceState(false, []), true);
  assert.equal(m.getMaintenanceState().enabled, false);
});

test("V54-09 ecritures atomiques successives", () => {
  for (let i = 0; i < 100; i++) {
    const enabled = i % 2 === 0;
    assert.equal(m.setMaintenanceState(enabled, []), true);
    assert.equal(JSON.parse(readFileSync(file, "utf8")).enabled, enabled);
  }
  assert.deepEqual(readdirSync(dir), ["maintenance.json"]);
});

test("V54-10 compatibilite cookie historique", () => {
  assert.equal(m.encodeCookieValue(false, []), "0");
  assert.deepEqual(m.decodeCookieValue("1|/heritage"), {
    enabled: true, extraPaths: ["/heritage"]
  });
});


test("V54-11 refus des booleens invalides", () => {
  m.setMaintenanceState(false, []);
  assert.equal(m.setMaintenanceState("false", []), false);
  assert.equal(m.getMaintenanceState().enabled, false);
});

test("V54-12 refus des routes administratives", () => {
  assert.equal(m.setMaintenanceState(true, ["/admin"]), false);
});

test("V54-13 refus des chemins inconnus", () => {
  assert.equal(m.setMaintenanceState(true, ["/inconnue"]), false);
});

test("V54-14 persistance des exceptions en maintenance OFF", () => {
  assert.equal(m.setMaintenanceState(false, ["/residence"]), true);
  assert.deepEqual(m.getMaintenanceState(), {
    enabled: false,
    extraPaths: ["/residence"]
  });
});

test("V54-15 conservation apres activation", () => {
  m.setMaintenanceState(false, ["/residence"]);
  assert.equal(m.setMaintenanceState(true), true);
  assert.deepEqual(m.getMaintenanceState(), {
    enabled: true,
    extraPaths: ["/residence"]
  });
});

test("V54-16 suppression des exceptions", () => {
  assert.equal(m.setMaintenanceState(true, []), true);
  assert.deepEqual(m.getMaintenanceState().extraPaths, []);
});

test("V54-17 configuration invalide : fermeture securisee", () => {
  writeFileSync(file, JSON.stringify({
    enabled: false,
    extraPaths: ["/admin"]
  }));
  assert.deepEqual(m.getMaintenanceState(), {
    enabled: true,
    extraPaths: []
  });
});

test("V54-18 ecriture invalide sans alteration du fichier", () => {
  m.setMaintenanceState(false, ["/heritage"]);
  const before = readFileSync(file, "utf8");
  assert.equal(m.setMaintenanceState(true, [null]), false);
  assert.equal(readFileSync(file, "utf8"), before);
});
