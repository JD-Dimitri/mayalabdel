// V9 §042-§045, §090 — base commerciale transactionnelle (SQLite intégré à Node, `node:sqlite`).
//
// Pourquoi SQLite : les réservations, paiements et mouvements de stock exigent des opérations
// atomiques ENTRE PROCESSUS (Passenger peut en lancer plusieurs). La file d'attente JSON de la
// Gestion ne coordonne qu'un seul processus. `node:sqlite` est intégré à Node 22.24 (production
// vérifiée le 14/12/2026) : aucune dépendance native à compiler (glibc 2.28 d'o2switch).
//
// Périmètre : UNIQUEMENT les nouvelles données commerciales. Les données scientifiques de la
// Gestion restent dans leurs fichiers JSON, sans migration (§090 : pas de migration de production
// sans autorisation). Fichier : data/commerce.sqlite (jamais publié, jamais écrasé au déploiement).
//
// Intégrité garantie par la base elle-même (contraintes CHECK) : un stock disponible négatif,
// une expédition supérieure aux ventes ou une livraison supérieure aux expéditions sont IMPOSSIBLES,
// même en cas d'erreur de programmation.

import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { INITIAL_CURRENCIES, registerCurrency } from "./currencies.mjs";

export function commerceDbPath() {
  if (process.env.COMMERCE_DB_PATH) return process.env.COMMERCE_DB_PATH;
  const dir = process.env.GESTION_DATA_DIR || join(process.cwd(), "data");
  return join(dir, "commerce.sqlite");
}

const MIGRATIONS = [
  // 1 — socle : acteurs, clients, stock, journal, demandes, commandes, paiements, banque, change.
  `
  CREATE TABLE actors (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL CHECK (kind IN ('admin','collaborateur','partenaire')),
    last_name TEXT NOT NULL DEFAULT '', first_name TEXT NOT NULL DEFAULT '',
    email TEXT, phone TEXT, country TEXT, city TEXT, shipping_address TEXT,
    lang TEXT NOT NULL DEFAULT 'fr',
    status TEXT NOT NULL DEFAULT 'actif' CHECK (status IN ('actif','suspendu','archive')),
    created_at TEXT NOT NULL, created_by TEXT NOT NULL
  );
  CREATE UNIQUE INDEX actors_email ON actors(lower(email)) WHERE email IS NOT NULL AND email <> '';

  CREATE TABLE clients (
    id TEXT PRIMARY KEY,
    category TEXT NOT NULL CHECK (category IN ('direct','vip','collaborateur','partenaire')),
    owner_actor_id TEXT REFERENCES actors(id),
    last_name TEXT NOT NULL, first_name TEXT NOT NULL DEFAULT '',
    email TEXT, phone TEXT,
    country TEXT, city TEXT, shipping_address TEXT,
    lang TEXT NOT NULL DEFAULT 'fr',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL, created_by TEXT NOT NULL,
    CHECK ((category IN ('collaborateur','partenaire')) = (owner_actor_id IS NOT NULL))
  );
  CREATE UNIQUE INDEX clients_email ON clients(lower(email)) WHERE email IS NOT NULL AND email <> '';
  CREATE INDEX clients_owner ON clients(owner_actor_id);
  CREATE INDEX clients_country ON clients(country);

  CREATE TABLE stock_items (
    id TEXT PRIMARY KEY,
    variety_key TEXT NOT NULL, variety_label TEXT NOT NULL,
    vintage TEXT NOT NULL DEFAULT '', harvest_ref TEXT NOT NULL DEFAULT '', lot_ref TEXT NOT NULL DEFAULT '',
    collection TEXT NOT NULL DEFAULT '',
    unit TEXT NOT NULL DEFAULT 'coffret',
    produced INTEGER NOT NULL DEFAULT 0,
    total INTEGER NOT NULL,
    reserved INTEGER NOT NULL DEFAULT 0,
    sold INTEGER NOT NULL DEFAULT 0,
    shipped INTEGER NOT NULL DEFAULT 0,
    delivered INTEGER NOT NULL DEFAULT 0,
    lost INTEGER NOT NULL DEFAULT 0,
    quarantine INTEGER NOT NULL DEFAULT 0,
    unit_price_minor INTEGER,
    price_currency TEXT NOT NULL DEFAULT 'EUR',
    status TEXT NOT NULL DEFAULT 'actif' CHECK (status IN ('actif','archive')),
    created_at TEXT NOT NULL, created_by TEXT NOT NULL,
    CHECK (total >= 0 AND reserved >= 0 AND sold >= 0 AND lost >= 0 AND quarantine >= 0),
    CHECK (total >= reserved + sold),
    CHECK (shipped >= 0 AND shipped <= sold),
    CHECK (delivered >= 0 AND delivered <= shipped)
  );

  CREATE TABLE stock_movements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    at TEXT NOT NULL, actor TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('production','conditionnement','reservation','liberation','vente','expedition','livraison','retour','perte','correction')),
    stock_item_id TEXT NOT NULL REFERENCES stock_items(id),
    qty INTEGER NOT NULL, unit TEXT NOT NULL,
    reference TEXT NOT NULL DEFAULT '', reason TEXT NOT NULL DEFAULT '',
    before_json TEXT NOT NULL, after_json TEXT NOT NULL
  );
  CREATE INDEX movements_item ON stock_movements(stock_item_id);

  CREATE TABLE waitlist (
    id TEXT PRIMARY KEY,
    client_id TEXT NOT NULL REFERENCES clients(id),
    country TEXT, variety_key TEXT NOT NULL DEFAULT '', collection TEXT NOT NULL DEFAULT '',
    qty INTEGER NOT NULL CHECK (qty > 0), period TEXT NOT NULL DEFAULT '',
    via_actor_id TEXT REFERENCES actors(id), notes TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'ouvert' CHECK (status IN ('ouvert','satisfait','abandonne')),
    created_at TEXT NOT NULL, created_by TEXT NOT NULL
  );

  CREATE TABLE prereservations (
    id TEXT PRIMARY KEY,
    client_id TEXT NOT NULL REFERENCES clients(id),
    variety_key TEXT NOT NULL, collection TEXT NOT NULL DEFAULT '', vintage TEXT NOT NULL DEFAULT '',
    qty INTEGER NOT NULL CHECK (qty > 0), period TEXT NOT NULL DEFAULT '',
    via_actor_id TEXT REFERENCES actors(id), notes TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'ouverte' CHECK (status IN ('ouverte','convertie','annulee')),
    converted_order_id TEXT,
    created_at TEXT NOT NULL, created_by TEXT NOT NULL
  );

  CREATE TABLE orders (
    id TEXT PRIMARY KEY,
    ref TEXT NOT NULL UNIQUE,
    client_id TEXT NOT NULL REFERENCES clients(id),
    via_actor_id TEXT REFERENCES actors(id),
    status TEXT NOT NULL CHECK (status IN ('reservee','payee','annulee')),
    ref_currency TEXT NOT NULL DEFAULT 'EUR',
    total_ref_minor INTEGER,
    destination_country TEXT,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL, created_by TEXT NOT NULL,
    paid_at TEXT, cancelled_at TEXT
  );
  CREATE INDEX orders_client ON orders(client_id);

  CREATE TABLE order_lines (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL REFERENCES orders(id),
    stock_item_id TEXT NOT NULL REFERENCES stock_items(id),
    qty INTEGER NOT NULL CHECK (qty > 0),
    unit_price_minor INTEGER,
    shipped_qty INTEGER NOT NULL DEFAULT 0,
    delivered_qty INTEGER NOT NULL DEFAULT 0,
    returned_qty INTEGER NOT NULL DEFAULT 0,
    CHECK (shipped_qty >= 0 AND shipped_qty <= qty),
    CHECK (delivered_qty >= 0 AND delivered_qty <= shipped_qty),
    CHECK (returned_qty >= 0 AND returned_qty <= qty)
  );
  CREATE INDEX lines_order ON order_lines(order_id);

  CREATE TABLE bank_configs (
    id TEXT PRIMARY KEY,
    label TEXT NOT NULL, holder TEXT NOT NULL, bank_name TEXT NOT NULL, bank_country TEXT NOT NULL,
    iban TEXT, account_number TEXT, bic TEXT, local_code TEXT, intermediary TEXT, bank_address TEXT,
    instructions TEXT NOT NULL DEFAULT '',
    countries_json TEXT NOT NULL DEFAULT '[]',
    currencies_json TEXT NOT NULL,
    priority INTEGER NOT NULL DEFAULT 100,
    status TEXT NOT NULL DEFAULT 'inactif' CHECK (status IN ('actif','inactif')),
    updated_at TEXT NOT NULL, updated_by TEXT NOT NULL,
    CHECK (iban IS NOT NULL OR account_number IS NOT NULL)
  );

  CREATE TABLE currencies (
    code TEXT PRIMARY KEY CHECK (length(code) = 3),
    decimals INTEGER NOT NULL CHECK (decimals BETWEEN 0 AND 4),
    name TEXT NOT NULL,
    territories_json TEXT NOT NULL DEFAULT '[]',
    active INTEGER NOT NULL DEFAULT 1,
    added_at TEXT NOT NULL, added_by TEXT NOT NULL
  );

  CREATE TABLE fx_rates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    base TEXT NOT NULL, quote TEXT NOT NULL,
    rate TEXT NOT NULL,
    effective_date TEXT NOT NULL, effective_time TEXT,
    fetched_at TEXT NOT NULL, provider TEXT NOT NULL,
    UNIQUE (base, quote, effective_date, provider)
  );
  CREATE INDEX fx_quote ON fx_rates(quote, effective_date);

  CREATE TABLE fx_fetches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    at TEXT NOT NULL, provider TEXT NOT NULL, ok INTEGER NOT NULL, detail TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE payment_instructions (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL REFERENCES orders(id),
    transfer_ref TEXT NOT NULL UNIQUE,
    ref_currency TEXT NOT NULL, ref_amount_minor INTEGER NOT NULL,
    pay_currency TEXT NOT NULL, pay_amount_minor INTEGER NOT NULL,
    rate TEXT NOT NULL, rate_date TEXT NOT NULL, rate_provider TEXT NOT NULL,
    bank_config_id TEXT NOT NULL REFERENCES bank_configs(id),
    bank_snapshot_json TEXT NOT NULL,
    generated_at TEXT NOT NULL, expires_at TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','remplacee','expiree'))
  );
  CREATE INDEX instructions_order ON payment_instructions(order_id);

  CREATE TABLE payment_declarations (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL REFERENCES orders(id),
    instruction_id TEXT REFERENCES payment_instructions(id),
    declared_at TEXT NOT NULL, declared_by TEXT NOT NULL,
    amount_minor INTEGER, currency TEXT, note TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE payments (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL REFERENCES orders(id),
    method TEXT NOT NULL CHECK (method IN ('virement','especes')),
    status TEXT NOT NULL DEFAULT 'enregistre' CHECK (status IN ('enregistre','confirme','rejete')),
    instruction_id TEXT REFERENCES payment_instructions(id),
    expected_minor INTEGER NOT NULL, expected_currency TEXT NOT NULL,
    received_minor INTEGER NOT NULL, received_currency TEXT NOT NULL,
    fees_minor INTEGER NOT NULL DEFAULT 0,
    net_minor INTEGER NOT NULL,
    gap_minor INTEGER NOT NULL,
    ref_rate TEXT, ref_rate_date TEXT, bank_rate TEXT,
    eur_equivalent_minor INTEGER,
    received_at TEXT NOT NULL, bank_reference TEXT NOT NULL DEFAULT '',
    country TEXT, city TEXT, internal_ref TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '',
    override_reason TEXT,
    recorded_at TEXT NOT NULL, recorded_by TEXT NOT NULL,
    confirmed_at TEXT, confirmed_by TEXT
  );
  CREATE INDEX payments_order ON payments(order_id);

  CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL, updated_by TEXT NOT NULL);

  CREATE TABLE audit (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    at TEXT NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL,
    entity TEXT NOT NULL, entity_id TEXT NOT NULL DEFAULT '', detail_json TEXT NOT NULL DEFAULT '{}'
  );

  CREATE TABLE counters (name TEXT PRIMARY KEY, value INTEGER NOT NULL);
  `,
  // 2 — expéditions (directes ou groupées) et retours/annulations manuels (§048-§051).
  `
  CREATE TABLE shipments (
    id TEXT PRIMARY KEY,
    mode TEXT NOT NULL CHECK (mode IN ('direct','groupe')),
    recipient_client_id TEXT REFERENCES clients(id),
    recipient_actor_id TEXT REFERENCES actors(id),
    country TEXT, address TEXT,
    carrier TEXT NOT NULL DEFAULT '', tracking_ref TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'preparation' CHECK (status IN ('preparation','expedie','en_cours','livre')),
    prepared_at TEXT, shipped_at TEXT, delivered_at TEXT,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL, created_by TEXT NOT NULL,
    CHECK ((mode = 'direct' AND recipient_client_id IS NOT NULL) OR (mode = 'groupe' AND recipient_actor_id IS NOT NULL))
  );
  CREATE TABLE shipment_lines (
    id TEXT PRIMARY KEY,
    shipment_id TEXT NOT NULL REFERENCES shipments(id),
    order_line_id TEXT NOT NULL REFERENCES order_lines(id),
    qty INTEGER NOT NULL CHECK (qty > 0)
  );
  CREATE TABLE returns (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL CHECK (kind IN ('retour','annulation')),
    order_line_id TEXT NOT NULL REFERENCES order_lines(id),
    qty INTEGER NOT NULL CHECK (qty > 0),
    reason TEXT NOT NULL, product_state TEXT NOT NULL DEFAULT '',
    refund_minor INTEGER, refund_currency TEXT,
    decision TEXT NOT NULL DEFAULT 'en_attente' CHECK (decision IN ('en_attente','reintegre','non_reintegre')),
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL, created_by TEXT NOT NULL,
    decided_at TEXT, decided_by TEXT
  );
  `,
  // 3 — V9-03 : liaison Gestion → stock. La Gestion reste la source de vérité des bocaux
  // produits (lignes de récolte, identifiants stables) ; le commerce ne fait que s'y référer.
  // Un article commercial est COMPOSÉ de bocaux d'une ou plusieurs lignes (composition
  // configurée par Admin, jamais inventée) : un bocal n'est pas assimilé à un coffret.
  `
  CREATE TABLE gestion_lots (
    line_id TEXT PRIMARY KEY,
    harvest_id TEXT NOT NULL, variety_id TEXT NOT NULL,
    variety_name TEXT NOT NULL DEFAULT '', variety_code TEXT NOT NULL DEFAULT '', scientific_name TEXT NOT NULL DEFAULT '',
    year INTEGER, harvest_number INTEGER, product_type TEXT NOT NULL DEFAULT '', unit_weight_g REAL,
    jars_produced INTEGER NOT NULL CHECK (jars_produced >= 0),
    published INTEGER NOT NULL DEFAULT 0, codes_definitive INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL CHECK (status IN ('actif','non_publie','retire')),
    source_hash TEXT NOT NULL,
    first_seen_at TEXT NOT NULL, synced_at TEXT NOT NULL
  );
  CREATE TABLE stock_compositions (
    stock_item_id TEXT NOT NULL REFERENCES stock_items(id),
    line_id TEXT NOT NULL REFERENCES gestion_lots(line_id),
    jars_per_unit INTEGER NOT NULL CHECK (jars_per_unit >= 1 AND jars_per_unit <= 100),
    PRIMARY KEY (stock_item_id, line_id)
  );
  CREATE INDEX stock_compositions_line ON stock_compositions(line_id);
  CREATE TABLE sync_runs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    started_at TEXT NOT NULL, finished_at TEXT,
    status TEXT NOT NULL CHECK (status IN ('en_cours','reussie','echec','interrompue')),
    actor TEXT NOT NULL, source_hash TEXT NOT NULL DEFAULT '',
    created INTEGER NOT NULL DEFAULT 0, updated INTEGER NOT NULL DEFAULT 0, retired INTEGER NOT NULL DEFAULT 0,
    anomalies INTEGER NOT NULL DEFAULT 0, detail TEXT NOT NULL DEFAULT ''
  );
  CREATE TABLE sync_anomalies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    run_id INTEGER NOT NULL REFERENCES sync_runs(id),
    at TEXT NOT NULL, line_id TEXT NOT NULL, kind TEXT NOT NULL, detail TEXT NOT NULL,
    resolved_at TEXT
  );
  CREATE INDEX sync_anomalies_open ON sync_anomalies(line_id, kind) WHERE resolved_at IS NULL;
  ALTER TABLE stock_items ADD COLUMN source TEXT NOT NULL DEFAULT 'manuel' CHECK (source IN ('manuel','gestion'));
  `,
  // 4 — V9-05 : comptes individuels (§071-§073, §077). Ajouts seulement. Aucun secret en clair :
  // mots de passe (scrypt), liens, codes et sessions sont stockés sous forme d'empreintes.
  `
  CREATE TABLE accounts (
    id TEXT PRIMARY KEY,
    role TEXT NOT NULL CHECK (role IN ('collaborateur','partenaire','client')),
    subject_id TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE, lang TEXT NOT NULL DEFAULT 'fr',
    password_hash TEXT,
    status TEXT NOT NULL CHECK (status IN ('invite','actif','bloque')),
    failed INTEGER NOT NULL DEFAULT 0, locked_until TEXT,
    created_at TEXT NOT NULL, created_by TEXT NOT NULL,
    activated_at TEXT, password_changed_at TEXT, last_login_at TEXT,
    UNIQUE (role, subject_id),
    CHECK (status <> 'actif' OR password_hash IS NOT NULL)
  );
  CREATE TABLE account_tokens (
    token_hash TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES accounts(id),
    kind TEXT NOT NULL CHECK (kind IN ('activation','recuperation')),
    created_at TEXT NOT NULL, expires_at TEXT NOT NULL, used_at TEXT
  );
  CREATE INDEX account_tokens_account ON account_tokens(account_id);
  CREATE TABLE account_challenges (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES accounts(id),
    operation TEXT NOT NULL, channel TEXT NOT NULL CHECK (channel IN ('email','sms')),
    code_hash TEXT NOT NULL,
    created_at TEXT NOT NULL, expires_at TEXT NOT NULL, used_at TEXT,
    attempts INTEGER NOT NULL DEFAULT 0, sends INTEGER NOT NULL DEFAULT 1, last_sent_at TEXT NOT NULL
  );
  CREATE INDEX account_challenges_account ON account_challenges(account_id, created_at);
  CREATE TABLE account_sessions (
    id_hash TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES accounts(id),
    created_at TEXT NOT NULL, last_seen_at TEXT NOT NULL, expires_at TEXT NOT NULL, revoked_at TEXT
  );
  CREATE INDEX account_sessions_account ON account_sessions(account_id);
  `,
];

export const SCHEMA_VERSION = MIGRATIONS.length;

function migrate(db) {
  const current = db.prepare("PRAGMA user_version").get().user_version;
  if (current > MIGRATIONS.length) throw new Error("Base commerciale plus récente que le code : mise à jour requise.");
  for (let v = current; v < MIGRATIONS.length; v++) {
    db.exec("BEGIN IMMEDIATE");
    try {
      db.exec(MIGRATIONS[v]);
      if (v === 0) seedCurrencies(db);
      db.exec(`PRAGMA user_version = ${v + 1}`);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
}

function seedCurrencies(db) {
  const ins = db.prepare("INSERT INTO currencies (code, decimals, name, territories_json, active, added_at, added_by) VALUES (?, ?, ?, ?, 1, ?, 'systeme')");
  const at = new Date().toISOString();
  for (const c of INITIAL_CURRENCIES) ins.run(c.code, c.decimals, c.name, JSON.stringify(c.territories), at);
}

const handles = new Map();

/** Ouvre (une fois par chemin et par processus) la base commerciale, migrée et configurée. */
export function openCommerceDb(path = commerceDbPath()) {
  if (handles.has(path)) return handles.get(path);
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec("PRAGMA busy_timeout = 8000");
  if (path !== ":memory:") db.exec("PRAGMA journal_mode = WAL");
  db.exec("PRAGMA foreign_keys = ON");
  db.exec("PRAGMA synchronous = FULL");
  migrate(db);
  for (const c of db.prepare("SELECT code, decimals FROM currencies").all()) {
    try { registerCurrency(c.code, c.decimals); } catch { /* devise initiale déjà connue */ }
  }
  handles.set(path, db);
  return db;
}

export function closeCommerceDb(path = commerceDbPath()) {
  const db = handles.get(path);
  if (db) { db.close(); handles.delete(path); }
}

const depth = new WeakMap();

/**
 * Transaction : BEGIN IMMEDIATE prend le verrou d'écriture tout de suite, y compris contre les
 * autres processus. Les appels imbriqués deviennent des points de sauvegarde. Toute exception
 * annule l'ensemble : aucune opération n'est jamais appliquée à moitié.
 */
export function tx(db, fn) {
  const d = depth.get(db) || 0;
  const sp = `sp${d}`;
  db.exec(d === 0 ? "BEGIN IMMEDIATE" : `SAVEPOINT ${sp}`);
  depth.set(db, d + 1);
  try {
    const result = fn();
    db.exec(d === 0 ? "COMMIT" : `RELEASE ${sp}`);
    return result;
  } catch (e) {
    try { db.exec(d === 0 ? "ROLLBACK" : `ROLLBACK TO ${sp}; RELEASE ${sp}`); } catch { /* déjà annulée */ }
    throw e;
  } finally {
    depth.set(db, d);
  }
}

export function nowIso() {
  return new Date().toISOString();
}

export function audit(db, actor, action, entity, entityId = "", detail = {}) {
  db.prepare("INSERT INTO audit (at, actor, action, entity, entity_id, detail_json) VALUES (?, ?, ?, ?, ?, ?)")
    .run(nowIso(), String(actor), action, entity, String(entityId), JSON.stringify(detail));
}

/** Compteur séquentiel atomique (références de commande). */
export function nextCounter(db, name) {
  db.prepare("INSERT INTO counters (name, value) VALUES (?, 1) ON CONFLICT(name) DO UPDATE SET value = value + 1").run(name);
  return db.prepare("SELECT value FROM counters WHERE name = ?").get(name).value;
}

export function getSetting(db, key, fallback) {
  const row = db.prepare("SELECT value FROM settings WHERE key = ?").get(key);
  return row ? JSON.parse(row.value) : fallback;
}

export function setSetting(db, key, value, actor) {
  db.prepare("INSERT INTO settings (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by")
    .run(key, JSON.stringify(value), nowIso(), String(actor));
}

/**
 * Variété : le stock et la Gestion la désignent par un identifiant, une personne par son nom. Un nom
 * connu de la Gestion est ramené à son identifiant ; une variété future reste telle que saisie.
 */
export function varietyKeyOf(db, value) {
  const v = String(value ?? "").trim();
  if (!v) return "";
  const lots = db.prepare("SELECT variety_id, variety_name FROM gestion_lots ORDER BY synced_at DESC").all();
  if (lots.some((l) => l.variety_id === v)) return v;
  const name = v.toLocaleLowerCase("fr");
  return lots.find((l) => l.variety_name.trim().toLocaleLowerCase("fr") === name)?.variety_id ?? v;
}
export function varietyLabelOf(db, key) {
  return db.prepare("SELECT variety_name n FROM gestion_lots WHERE variety_id = ? ORDER BY synced_at DESC LIMIT 1").get(String(key ?? ""))?.n || key;
}

export class CommerceError extends Error {
  constructor(code, message, status = 400) { super(message); this.code = code; this.status = status; }
}
