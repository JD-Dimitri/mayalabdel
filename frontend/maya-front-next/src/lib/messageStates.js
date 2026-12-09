// V5.1 §22 — suivi des demandes « PROBLÈME D'ACCÈS CODE CLIENT » de la Correspondance privée.
// États conservés dans data/correspondance-etats.json (jamais publié), historique compris.
// Aucun nouveau code n'est émis automatiquement : l'administrateur vérifie l'identité puis agit
// depuis /admin/gestion (révocation de l'ancien moyen d'accès, nouvelle attribution sécurisée).
import { readFileSync, writeFileSync, mkdirSync, renameSync } from "fs";
import { join } from "path";

export const MESSAGE_STATES = [
  { id: "nouvelle", label: "Nouvelle demande", color: "#f4c77c" },
  { id: "en-cours", label: "En cours de traitement", color: "#7fb3e0" },
  { id: "identite", label: "Identité à vérifier", color: "#e0a060" },
  { id: "traitee", label: "Demande traitée", color: "#8fd18f" },
  { id: "close", label: "Demande clôturée", color: "#9a9a9a" },
];

const file = () => join(process.env.GESTION_DATA_DIR || join(process.cwd(), "data"), "correspondance-etats.json");

export function readMessageStates() {
  try { return JSON.parse(readFileSync(file(), "utf8")) || {}; } catch { return {}; }
}

export function messageState(states, id) {
  return states[id]?.state || "nouvelle";
}

export function setMessageState(id, state, note = "") {
  if (!/^[a-z0-9-]{3,40}$/.test(String(id)) || !MESSAGE_STATES.some((s) => s.id === state)) return false;
  const all = readMessageStates();
  const prev = all[id] || { history: [] };
  all[id] = { state, updatedAt: new Date().toISOString(), history: [...(prev.history || []), { state, at: new Date().toISOString(), note: String(note).slice(0, 300) }].slice(-30) };
  const f = file();
  mkdirSync(join(f, ".."), { recursive: true });
  writeFileSync(`${f}.tmp`, JSON.stringify(all, null, 2));
  renameSync(`${f}.tmp`, f);
  return true;
}
