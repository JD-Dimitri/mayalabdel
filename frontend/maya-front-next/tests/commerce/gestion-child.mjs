// Processus enfant du test de concurrence V9-03 : tente d'assembler des unités sur une ligne de récolte.
import { openCommerceDb } from "../../src/lib/commerce/db.mjs";
import { createItemFromGestion } from "../../src/lib/commerce/gestionLink.mjs";

const [path, lineId, total] = process.argv.slice(2);
process.env.COMMERCE_DB_PATH = path;
const db = openCommerceDb(path);
try {
  createItemFromGestion(db, { role: "admin", id: "admin-test" }, { label: "Concurrence (fictif)", total: Number(total), compositions: [{ lineId, jarsPerUnit: 1 }] });
  process.stdout.write("OK");
} catch (e) {
  process.stdout.write(e.code || "ERR");
}
