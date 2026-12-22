"use client";

// V10-04 (§011-§015) — les cinq rapports de GESTION. Aucune écriture : seulement des lectures de
// l'API du Suivi de production. Tout l'état (rapport, filtres, indicateur, fiche ouverte) est dans
// l'adresse : le bouton Retour revient à l'écran précédent et un rapport filtré se met en favori.
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CSS, fmt, date, useView, Section, State, Flag, Table } from "../../suivi-production/ui";
import { REPORTS, reportHref } from "./liste";

const css = `
.rp-kpi { text-decoration:none; }
.rp-kpi.is-on { border-color:#d9a35f; background:#1a130a; }
.rp-tab { display:inline-flex; align-items:center; text-decoration:none; }
.rp-filters { margin:0 0 18px; }
.sp .rp-link { min-height:44px; min-width:32px; }
.sp h2:focus { outline:none; }
@media (max-width:760px) {
  .rp .sp-scroll { overflow:visible; border:0; }
  .rp .sp-table, .rp .sp-table tbody, .rp .sp-table tr, .rp .sp-table td { display:block; width:auto; }
  .rp .sp-table thead { display:none; }
  .rp .sp-table tr { border:1px solid rgba(217,163,95,.25); margin:0 0 12px; padding:6px 0; background:#000; }
  .rp .sp-table td { display:grid; grid-template-columns:minmax(110px,40%) minmax(0,1fr); gap:8px; padding:5px 10px; overflow-wrap:anywhere; }
  .rp .sp-table td::before { content:attr(data-label); color:#f4c77c; }
  .rp .sp-table .sp-link { white-space:normal; text-align:left; justify-content:flex-start; }
}
`;

const CATEGORY = { direct: "Client direct", vip: "Client VIP", collaborateur: "Client de collaborateur", partenaire: "Client de partenaire" };
const STATUS = { ouvert: "Demande ouverte", satisfait: "Demande satisfaite", abandonne: "Demande abandonnée", ouverte: "Pré-réservation ouverte", convertie: "Pré-réservation convertie", reservee: "Réservée (non payée)", payee: "Commandée (payée)" };
const SHIP = { preparation: "En préparation", expedie: "Expédié", en_cours: "En cours de livraison", livre: "Livré" };
const METHOD = { virement: "Virement", especes: "Espèces" };
const PAYMENT = { enregistre: "Enregistré, à confirmer", confirme: "Confirmé" };
const LANG = { fr: "Français", en: "English", ar: "العربية", zh: "中文", ja: "日本語", ko: "한국어" };
const regions = new Intl.DisplayNames(["fr"], { type: "region" });
const country = (iso) => { try { return iso ? regions.of(iso) : "—"; } catch { return iso; } };
const Country = ({ iso }) => (iso ? <span><Flag iso={iso} /> {country(iso)}</span> : "—");
const kg = (g) => `${(g / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} kg`;
const plain = (v) => (v == null || v === "" ? "—" : v);
const statusOf = (r) => (r.type === "commande" && r.status === "annulee" ? "Annulée" : r.status === "annulee" ? "Pré-réservation annulée" : STATUS[r.status] || r.status);
const day = (iso) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR") : "—");

/** Tableau lisible sur téléphone : chaque cellule porte son intitulé. `rows` : [clé, cellules]. */
function Grid({ head, rows, empty }) {
  return <Table head={head} empty={empty} rows={rows.map(([key, cells]) => <tr key={key}>{cells.map((c, i) => <td key={head[i]} data-label={head[i]}><span>{c}</span></td>)}</tr>)} />;
}
const Go = ({ to, params, children }) => <Link className="sp-link rp-link" href={reportHref(to, params)}>{children}</Link>;
const Kpi = ({ label, value, hint, href, on }) => {
  const inner = <><span className="sp-card-v">{value}</span><span className="sp-card-l">{label}</span>{hint && <span className="sp-card-h">{hint}</span>}</>;
  return href ? <Link className={`sp-card rp-kpi${on ? " is-on" : ""}`} aria-current={on ? "true" : undefined} href={href} scroll={false}>{inner}</Link> : <div className="sp-card" style={{ cursor: "default" }}>{inner}</div>;
};
const reportOf = (kind) => (kind === "partenaire" ? "partenaires" : "collaborateurs");
const Responsible = ({ r }) => (r ? <Go to={reportOf(r.kind)} params={{ fiche: r.id }}>{r.name} ({r.kind})</Go> : "Maison (direct)");

export default function Rapports() {
  const params = Object.fromEntries(useSearchParams());
  const current = REPORTS.find(([id]) => id === params.rapport) || REPORTS[0];
  const id = current[0];
  return (
    <div className="sp rp">
      <style>{CSS + css}</style>
      <header className="sp-head">
        <p className="sp-kicker">Gestion</p>
        <h1 className="sp-title">Rapports</h1>
        <p className="sp-sub">Supervision commerciale — consultation seule</p>
      </header>
      <p className="sp-retour sp-actions" style={{ justifyContent: "center" }}>
        <Link className="sp-btn" href="/admin/gestion">← Retour Gestion</Link>
        <Link className="sp-btn" href="/admin/suivi-production">Suivi de production</Link>
      </p>
      <nav className="sp-tabs" aria-label="Rapports">
        {REPORTS.map(([key, , , title]) => <Link key={key} className={`sp-tab rp-tab${key === id ? " is-on" : ""}`} aria-current={key === id ? "page" : undefined} href={reportHref(key)}>{title}</Link>)}
      </nav>
      <main className="sp-main">
        {id === "recoltes" && <Recoltes />}
        {id === "commercial" && <Commercial params={params} />}
        {(id === "collaborateurs" || id === "partenaires") && (params.fiche ? <FicheActeur key={params.fiche} id={params.fiche} /> : <Acteurs key={id} kind={id === "partenaires" ? "partenaire" : "collaborateur"} title={current[3]} />)}
        {id === "clients" && (params.fiche ? <FicheClient key={params.fiche} id={params.fiche} /> : <Clients params={params} />)}
      </main>
    </div>
  );
}

// ── § 011 — Récoltes ───────────────────────────────────────────────────────────────────

function Recoltes() {
  const [s] = useView("rapport-recoltes");
  const d = s.data;
  if (!d) return <State s={s} />;
  const t = d.totals;
  return (
    <>
      <Section title="Rapport des récoltes" note="Kilogrammes, bocaux et coffrets sont trois grandeurs différentes : elles ne s'additionnent jamais. Un article composé de plusieurs miels apparaît sur chaque miel, mais n'est compté qu'une fois ici.">
        <div className="sp-cards">
          <Kpi label="Récoltes" value={t.harvests} />
          <Kpi label="Miel récolté" value={t.rawHoneyKg == null ? "—" : kg(t.rawHoneyKg * 1000)} hint={t.rawMissing ? `${t.rawMissing} récolte(s) sans quantité saisie` : ""} />
          <Kpi label="Bocaux produits" value={t.jars} />
          <Kpi label="Miel conditionné" value={kg(t.packagedG)} />
          <Kpi label="Coffrets composés" value={t.boxes} hint={[t.collections && `${t.collections} collection(s)`, t.singleJars && `${t.singleJars} bocal(aux) vendu(s) seul(s)`].filter(Boolean).join(", ")} />
          <Kpi label="Unités commercialisables" value={t.sellable} hint="coffrets, collections, bocaux seuls" />
          <Kpi label="Unités disponibles" value={t.available} href={reportHref("commercial", { indicateur: "disponibles" })} />
        </div>
        {!t.sellable && <p className="sp-lock" style={{ marginTop: 14 }}>Aucun article commercial n&apos;est encore composé : les quantités commercialisables et disponibles restent à 0. Les articles se créent dans Suivi de production, rubrique Stocks.</p>}
      </Section>
      {d.harvests.map((h) => (
        <Section key={h.id} title={`${h.year ?? "Année ?"} — récolte ${h.number ?? "?"}${h.title ? ` — ${h.title}` : ""}`}
          note={[h.date && `Date : ${day(h.date)}`, h.period && `Période : ${h.period}`, `Miel récolté : ${h.rawHoneyKg == null ? "non saisi" : kg(h.rawHoneyKg * 1000)}`, `${h.jars} bocaux (${kg(h.packagedG)} conditionnés)`, h.boxesDeclared != null && `Coffrets notés dans la Gestion : ${h.boxesDeclared}`].filter(Boolean).join(" · ")}>
          <Grid head={["Variété", "Millésime", "Récolté", "Bocaux", "Conditionnement", "Bocaux engagés", "Bocaux libres", "Articles composés", "Commercialisable", "Disponible", "État"]} empty="Aucune variété saisie pour cette récolte."
            rows={h.lines.map((l) => [l.id, [
              <>{l.variety}{l.scientificName && <><br /><em className="sp-small">{l.scientificName}</em></>}</>, plain(l.vintage), l.rawHoneyKg == null ? "—" : kg(l.rawHoneyKg * 1000), l.jars,
              l.unitWeightG ? `bocal de ${l.unitWeightG} g (${kg(l.packagedG)})` : "—", l.jarsCommitted, l.jarsFree,
              l.articles.length ? l.articles.map((a) => <span key={a.id} style={{ display: "block" }}>{a.label} : {a.jarsPerUnit} bocal(aux) par {a.unit}</span>) : "—",
              l.articles.length ? l.articles.map((a) => <span key={a.id} style={{ display: "block" }}>{a.total} {a.unit}(s)</span>) : 0,
              l.articles.length ? l.articles.map((a) => <span key={a.id} style={{ display: "block" }}>{a.available} {a.unit}(s)</span>) : 0,
              `${l.published ? "Fiche publiée" : "Fiche non publiée"}, ${l.codesDefinitive ? "codes définitifs" : "codes non définitifs"}`,
            ]])} />
        </Section>
      ))}
      <Section title="Récoltes à venir" note="Récoltes enregistrées dans la Gestion sans aucun bocal, à une date future ou non fixée. Aucune quantité n'est garantie.">
        <Grid head={["Année", "Récolte", "Date", "Période", "Variétés prévues"]} empty="Aucune récolte à venir n'est enregistrée dans la Gestion."
          rows={d.upcoming.map((h) => [h.id, [plain(h.year), `${h.number ?? "?"}${h.title ? ` — ${h.title}` : ""}`, day(h.date), plain(h.period), h.lines.map((l) => l.variety).join(", ") || "—"]])} />
      </Section>
    </>
  );
}

// ── § 012 — Commandes et réservations ──────────────────────────────────────────────────

const FILTERS = ["du", "au", "pays", "variete", "millesime", "collection", "collaborateur", "partenaire", "client", "statut", "paiement"];
// Bornes du jour choisi, à l'heure de l'écran (celle des dates affichées) ; la fin est exclue.
const bound = (d, plus = 0) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d || "")) return "";
  const [y, m, n] = d.split("-").map(Number);
  return new Date(y, m - 1, n + plus).toISOString();
};

function Commercial({ params }) {
  const router = useRouter();
  const filters = Object.fromEntries(FILTERS.map((k) => [k, params[k] || ""]));
  const [s] = useView("rapport-commercial", { ...filters, du: bound(filters.du), au: bound(filters.au, 1), indicateur: params.indicateur || "" });
  const d = s.data;
  if (!d) return <State s={s} />;
  const active = FILTERS.some((k) => filters[k]);
  const link = (indicateur) => reportHref("commercial", { ...filters, indicateur: params.indicateur === indicateur ? "" : indicateur });
  const chosen = d.indicators.find((i) => i.key === params.indicateur);
  const select = (name, label, options, all = "Tous") => (
    <label className="sp-field" key={name}><span>{label}</span>
      <select name={name} defaultValue={filters[name]}><option value="">{all}</option>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
    </label>
  );
  const submit = (e) => {
    e.preventDefault();
    router.push(reportHref("commercial", { ...Object.fromEntries(new FormData(e.currentTarget)), indicateur: params.indicateur }), { scroll: false });
  };
  const o = d.options;
  return (
    <>
      <Section title="Rapport des commandes et réservations" note="Chaque chiffre est cliquable et ouvre exactement les lignes qu'il compte. À préparer, à expédier et expédiées font partie des quantités vendues ; livrées fait partie des expédiées : ces chiffres ne s'additionnent pas.">
        <form className="sp-form rp-filters" key={JSON.stringify(filters)} onSubmit={submit}>
          <label className="sp-field"><span>Du</span><input type="date" name="du" defaultValue={filters.du} /></label>
          <label className="sp-field"><span>Au (inclus)</span><input type="date" name="au" defaultValue={filters.au} /></label>
          {select("pays", "Pays", o.countries.map(([v]) => [v, country(v)]))}
          {select("variete", "Variété", o.varieties, "Toutes")}
          {select("millesime", "Millésime", o.vintages)}
          {select("collection", "Collection", o.collections, "Toutes")}
          {select("collaborateur", "Collaborateur", o.collaborators)}
          {select("partenaire", "Partenaire", o.partners)}
          {select("client", "Client", o.clients)}
          {select("statut", "Statut", [["demande", "Demande"], ["prereservation", "Pré-réservation"], ["reservee", "Réservée (non payée)"], ["payee", "Payée"], ["annulee", "Annulée"]])}
          {select("paiement", "Mode de paiement", Object.entries(METHOD))}
          <div className="sp-actions is-wide">
            <button type="submit" className="sp-btn sp-btn--main">Filtrer</button>
            {active && <Link className="sp-btn rp-tab" href={reportHref("commercial", { indicateur: params.indicateur })} scroll={false}>Effacer les filtres</Link>}
            <span className="sp-small">La période porte sur la date de la demande ou de la réservation.</span>
          </div>
        </form>
        {s.error && <State s={s} />}
        <div className="sp-cards">
          {d.indicators.map((i) => <Kpi key={i.key} label={i.label} value={i.value} hint={i.unit === "commandes" ? `${i.units} unité(s)${i.hint ? `, ${i.hint}` : ""}` : i.hint} href={link(i.key)} on={params.indicateur === i.key} />)}
          <Kpi label="Quantités disponibles" value={d.available.value} hint="stock actuel ; filtres sur le miel seulement" href={link("disponibles")} on={params.indicateur === "disponibles"} />
        </div>
      </Section>
      {params.indicateur === "disponibles" ? (
        <Section title="Détail — Quantités disponibles">
          <Grid head={["Article", "Millésime", "Collection", "Unité", "Commercialisable", "Réservés", "Vendus", "Disponibles"]} empty="Aucun article en stock."
            rows={d.available.items.map((i) => [i.id, [i.label, plain(i.vintage), plain(i.collection), i.unit, i.total, i.reserved, i.sold, i.available]])} />
        </Section>
      ) : (
        <Section title={chosen ? `Détail — ${chosen.label}` : "Toutes les lignes"}>
          <Lignes rows={d.rows} total={d.totalRows} measure={chosen ? "Quantité comptée" : ""} />
        </Section>
      )}
    </>
  );
}

/** Qui, quel miel, combien, quel millésime, quel pays, par qui, payé, expédié, livré ? (§015) */
function Lignes({ rows, total, measure = "", client = true, responsible = true }) {
  const cols = [
    ["Date", (r) => date(r.at)], client && ["Client", (r) => <Go to="clients" params={{ fiche: r.client.id }}>{r.client.name}</Go>], ["Pays", (r) => <Country iso={r.country} />],
    ["Miel", (r) => plain(r.label)], ["Millésime", (r) => plain(r.vintage)], ["Collection", (r) => plain(r.collection)], ["Quantité", (r) => `${r.qty} ${r.unit}(s)`], measure && [measure, (r) => r.measure],
    ["Statut", statusOf], responsible && ["Responsable", (r) => <Responsible r={r.responsible} />],
    ["Paiement confirmé", (r) => (r.type !== "commande" || r.status === "annulee" ? "—" : r.paymentConfirmed ? `Oui (${r.methods.map((m) => METHOD[m]).join(", ")})` : r.paymentRequested ? "Non, virement attendu" : "Non")],
    ["Expédié", (r) => (r.status === "payee" ? `${r.shipped} sur ${r.net}` : "—")], ["Livré", (r) => (r.status === "payee" ? `${r.delivered} sur ${r.net}` : "—")],
    ["Retours et annulations", (r) => (r.returned || r.cancelled ? `${r.returned} retour(s), ${r.cancelled} annulation(s)` : "—")], ["Référence", (r) => plain(r.ref)],
  ].filter(Boolean);
  return (
    <>
      {total > rows.length && <p className="sp-lock" role="status">{rows.length} lignes affichées sur {total}, les plus récentes. Les chiffres portent sur la totalité : filtrez pour voir les autres lignes.</p>}
      <Grid head={cols.map(([h]) => h)} empty="Aucune ligne pour cette sélection." rows={rows.map((r) => [r.id, cols.map(([, f]) => f(r))])} />
    </>
  );
}

// ── § 013 et § 014 — Collaborateurs, partenaires ───────────────────────────────────────

function Acteurs({ kind, title }) {
  const [s] = useView("rapport-acteurs", { categorie: kind });
  const d = s.data;
  const open = (a, indicateur) => ({ [kind]: a.id, indicateur });
  return (
    <Section title={title} note={`Portefeuilles des ${kind}s uniquement. Les chiffres sont cliquables : clients rattachés, demandes, réservations, commandes.`}>
      <State s={s} />
      {d && <Grid head={["Nom", "Pays", "Ville", "E-mail", "Téléphone", "Statut", "Clients", "Clients en attente", "Demandes", "Pré-réservations", "Réservations", "Commandes payées", "Expédiées", "Livrées"]} empty={`Aucun ${kind} enregistré.`}
        rows={d.actors.map((a) => [a.id, [
          <Go key="n" to={reportOf(kind)} params={{ fiche: a.id }}>{a.lastName} {a.firstName}</Go>, <Country key="p" iso={a.country} />, plain(a.city), plain(a.email), plain(a.phone), a.status,
          <Go key="c" to="clients" params={{ responsable: a.id }}>{a.clients}</Go>, <Go key="w" to="clients" params={{ responsable: a.id, groupe: "attente" }}>{a.waitingClients}</Go>,
          ...["demandes", "prereservations", "reservations", "payees", "expediees", "livrees"].map((k) => <Go key={k} to="commercial" params={open(a, k)}>{a[k]}</Go>),
        ]])} />}
    </Section>
  );
}

function Identity({ p, extra = [] }) {
  const list = [["Nom", plain(p.lastName)], ["Prénom", plain(p.firstName)], ["Pays", <Country key="c" iso={p.country} />], ["Ville", plain(p.city)], ["E-mail", plain(p.email)], ["Téléphone", plain(p.phone)], ["Adresse d'expédition", plain(p.address)], ["Langue préférée", LANG[p.lang] || plain(p.lang)], ...extra];
  return <dl className="sp-dl">{list.map(([t, v]) => [<dt key={`t${t}`}>{t}</dt>, <dd key={`d${t}`}>{v}</dd>])}</dl>;
}

function Honeys({ rows }) {
  return (
    <Section title="Quantités par miel" note="Une composition de plusieurs miels compte pour une seule unité.">
      <Grid head={["Miel ou composition", "Millésime", "Unité", "Demandés et pré-réservés", "Réservés (non payés)", "Vendus (payés)"]} empty="Aucune quantité."
        rows={rows.map((h) => [`${h.label}|${h.vintage}|${h.unit}`, [plain(h.label), plain(h.vintage), h.unit, h.future, h.reserved, h.sold]])} />
    </Section>
  );
}

function PaymentsAndShipments({ d }) {
  return (
    <>
      <Section title="Paiements" note="Une déclaration de virement n'est pas un paiement confirmé. Aucun total entre devises différentes.">
        <Grid head={["Commande", "Mode", "Montant reçu", "Reçu le", "État"]} empty="Aucun paiement enregistré."
          rows={d.payments.map((p) => [p.id, [p.ref, METHOD[p.method], fmt(p.received_minor, p.received_currency), day(String(p.received_at).slice(0, 10)), PAYMENT[p.status] || "Rejeté"]])} />
      </Section>
      <Section title="Expéditions et livraisons">
        <Grid head={["Commandes", "Mode", "Quantité", "Transporteur", "Suivi", "État", "Expédié le", "Livré le"]} empty="Aucune expédition."
          rows={d.shipments.map((x) => [x.id, [x.refs, x.mode === "groupe" ? "Groupée" : "Directe", x.qty, plain(x.carrier), plain(x.tracking_ref), SHIP[x.status], date(x.shipped_at), date(x.delivered_at)]])} />
      </Section>
    </>
  );
}

const Figures = ({ p, params, before = null }) => (
  <div className="sp-cards">
    {before}
    {[["demandes", "Demandes"], ["prereservations", "Pré-réservations"], ["reservations", "Réservations (non payées)"], ["payees", "Commandes payées"], ["vendues", "Quantités vendues"], ["expediees", "Expédiées"], ["livrees", "Livrées"]]
      .map(([k, label]) => <Kpi key={k} label={label} value={p[k]} href={reportHref("commercial", { ...params, indicateur: k })} />)}
  </div>
);

function FicheActeur({ id }) {
  const [s] = useView("rapport-acteur", { id });
  const d = s.data;
  if (!d) return <State s={s} />;
  const a = d.actor;
  return (
    <>
      <Section title={`${a.lastName} ${a.firstName}`.trim()} note={a.kind === "partenaire" ? "Partenaire" : "Collaborateur"}>
        <Identity p={a} extra={[["Statut", a.status]]} />
        <Figures p={a} params={{ [a.kind]: a.id }} before={<>
          <Kpi label="Clients" value={a.clients} href={reportHref("clients", { responsable: a.id })} />
          <Kpi label="Clients en attente" value={a.waitingClients} href={reportHref("clients", { responsable: a.id, groupe: "attente" })} />
        </>} />
      </Section>
      <Honeys rows={a.honeys} />
      <PaymentsAndShipments d={d} />
      <Section title="Historique commercial"><Lignes rows={d.history} total={d.totalRows} responsible={false} /></Section>
    </>
  );
}

// ── § 015 — Clients ────────────────────────────────────────────────────────────────────

const GROUPS = [["", "Tous les clients", "total"], ["direct", "Clients directs", "direct"], ["vip", "Clients VIP", "vip"], ["collaborateur", "Clients des collaborateurs", "collaborateur"], ["partenaire", "Clients des partenaires", "partenaire"], ["attente", "Clients en attente", "attente"]];

function Clients({ params }) {
  const [s] = useView("rapport-clients");
  const d = s.data;
  if (!d) return <State s={s} />;
  const mine = d.clients.filter((c) => !params.responsable || c.responsible?.id === params.responsable);
  const inGroup = (c, g) => !g || (g === "attente" ? c.waiting : c.category === g);
  const list = mine.filter((c) => inGroup(c, params.groupe));
  const owner = params.responsable && (mine[0]?.responsible?.name || "ce responsable");
  return (
    <Section title={owner ? `Clients de ${owner}` : "Rapport des clients"} note="« En attente » désigne un client qui a une demande ouverte pour une récolte future : il figure aussi dans sa catégorie.">
      {owner && <div className="sp-actions"><Link className="sp-btn rp-tab" href={reportHref("clients")}>Voir tous les clients</Link></div>}
      <div className="sp-cards" style={{ marginBottom: 16 }}>
        {GROUPS.map(([g, label]) => <Kpi key={label} label={label} value={mine.filter((c) => inGroup(c, g)).length} on={(params.groupe || "") === g} href={reportHref("clients", { responsable: params.responsable, groupe: g })} />)}
      </div>
      <Grid head={["Nom", "Catégorie", "Pays", "Ville", "E-mail", "Téléphone", "Responsable commercial", "Collections", "Miels souhaités", "Réservations", "Commandes payées", "Paiements confirmés", "Expédiées", "Livrées"]} empty="Aucun client pour cette sélection."
        rows={list.map((c) => [c.id, [
          <Go key="n" to="clients" params={{ fiche: c.id }}>{c.lastName} {c.firstName}</Go>, `${CATEGORY[c.category]}${c.waiting ? ", en attente" : ""}`, <Country key="p" iso={c.country} />, plain(c.city), plain(c.email), plain(c.phone),
          <Responsible key="r" r={c.responsible} />, c.collections.join(", ") || "—", c.wished.join(", ") || "—",
          <Go key="res" to="commercial" params={{ client: c.id, indicateur: "reservations" }}>{c.reservations}</Go>, <Go key="pay" to="commercial" params={{ client: c.id, indicateur: "payees" }}>{c.payees}</Go>,
          c.paymentsConfirmed, c.expediees, c.livrees,
        ]])} />
    </Section>
  );
}

function FicheClient({ id }) {
  const [s] = useView("rapport-client", { id });
  const d = s.data;
  if (!d) return <State s={s} />;
  const c = d.client;
  return (
    <>
      <Section title={`${c.lastName} ${c.firstName}`.trim()} note={`${CATEGORY[c.category]}${c.waiting ? ", en attente d'une récolte future" : ""}`}>
        <Identity p={c} extra={[["Responsable commercial", <Responsible key="r" r={c.responsible} />], ["Collections", c.collections.join(", ") || "—"], ["Miels souhaités", c.wished.join(", ") || "—"]]} />
        <Figures p={c} params={{ client: c.id }} />
      </Section>
      <Honeys rows={d.honeys} />
      <PaymentsAndShipments d={d} />
      <Section title="Demandes, réservations et commandes"><Lignes rows={d.history} total={d.totalRows} client={false} responsible={false} /></Section>
    </>
  );
}
