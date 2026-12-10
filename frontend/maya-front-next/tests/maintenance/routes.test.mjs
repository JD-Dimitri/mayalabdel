import test from "node:test";
import assert from "node:assert/strict";
import {
  isPublicMaintenanceRoute as valid,
  areValidMaintenancePaths as validList
} from "../../src/data/siteRoutes.js";

const cases = [
  ["/", true],
  ["/residence", true],
  ["/heritage", true],
  ["/elegance-origines", true],
  ["/admin", false],
  ["/admin/gestion", false],
  ["/maintenance", false],
  ["/api/admin/products", false],
  ["/reception-mails-correspondance-privee", false],
  ["/page-inexistante", false],
  ["https://example.com", false],
  ["//example.com", false],
  ["/../admin", false],
  [null, false],
  [123, false],
  [{}, false]
];

for (const [path, expected] of cases) {
  test("Route maintenance : " + JSON.stringify(path), () => {
    assert.equal(valid(path), expected);
  });
}

const lists = [
  [[], true],
  [["/", "/residence"], true],
  [["/residence", "/residence"], false],
  [["/admin"], false],
  ["false", false],
  [null, false]
];

for (const [paths, expected] of lists) {
  test("Liste maintenance : " + JSON.stringify(paths), () => {
    assert.equal(validList(paths), expected);
  });
}
