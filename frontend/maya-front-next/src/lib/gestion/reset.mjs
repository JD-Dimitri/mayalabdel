import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { dataDir, emptyStore, readStore } from "./store.mjs";

export const RESET_PHRASE = "supprimer les informations";
const labels = { years: "Années", harvests: "Récoltes", varieties: "Variétés", lines: "Lignes de production", series: "Séries", instances: "Codes produit", clientCodes: "Codes d’accès", documents: "Analyses référencées", documentLinks: "Liens d’analyses", harvestSites: "Points GPSGM", weatherReadings: "Relevés météo", observations: "Observations météo", fiches: "Fiches de miel", journeys: "Vérifications client en cours" };
function plan(store) {
  const items = Object.entries(labels).map(([key,label]) => ({key,label,count:(store[key] || []).length}));
  items.push({key:"clientSpace",label:"Blocs et images de l’espace client",count:(store.clientSpace?.blocks?.length || 0)+(store.clientSpace?.images?.length || 0)+(Object.values(store.clientSpace?.welcome || {}).some(Boolean)?1:0)});
  const content = Object.fromEntries([...Object.keys(labels),"clientSpace"].map(key=>[key,store[key] || null]));
  return {items,total:items.reduce((n,i)=>n+i.count,0),revision:createHash("sha256").update(JSON.stringify(content)).digest("hex")};
}
export function planReset(dataset) { return plan(readStore(dataset)); }
export function resetInformation(store, actor, payload, dataset) {
  if(payload.phrase !== RESET_PHRASE) throw new Error("Phrase de confirmation incorrecte.");
  const before=plan(store);
  if(payload.revision !== before.revision) throw new Error("Les informations ont changé. Fermez puis rouvrez la confirmation.");
  const dir=join(dataDir(),"archives-remise-a-zero");
  mkdirSync(dir,{recursive:true});
  const at=new Date().toISOString();
  const backup=`${dataset}-${at.replace(/[:.]/g,"-")}-${randomUUID()}.json`;
  // Archive durable et exclusive : si sa création échoue, aucune donnée n'est supprimée.
  writeFileSync(join(dir,backup),JSON.stringify(store,null,2),{flag:"wx",mode:0o600});
  const fresh=emptyStore();
  for(const key of Object.keys(labels)) store[key]=fresh[key] || [];
  delete store.clientSpace;
  // Paramètres, plafonds OTP et historique restent en place. Les PDF et images
  // physiques ne sont jamais effacés par une remise à zéro des informations.
  store.audit.push({id:randomUUID(),at,actor,action:"gestion.remise-a-zero",target:dataset,result:"ok",details:`${before.total} informations retirées ; archive ${backup}`});
  return {deleted:before.total,backup};
}
