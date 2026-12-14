// Processus enfant du test de concurrence : tente de réserver 1 coffret et écrit le résultat.
import { openCommerceDb } from "../../src/lib/commerce/db.mjs";
import { reserve } from "../../src/lib/commerce/orders.mjs";

const [path, clientId, itemId] = process.argv.slice(2);
process.env.COMMERCE_DB_PATH = path;
const db = openCommerceDb(path);
try {
  reserve(db, { role: "admin", id: "admin-test" }, { clientId, lines: [{ stockItemId: itemId, qty: 1 }] });
  process.stdout.write("OK");
} catch (e) {
  process.stdout.write(e.code || "ERR");
}
