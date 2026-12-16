"use client";

// V9-05 (§035-§038, §071-§073) — espace individuel d'un collaborateur, d'un partenaire ou d'un client.
// Six langues ; changer de langue ne ferme pas la session. Consultation : fond noir, texte blanc ;
// saisie : champs blancs, texte noir ; libellés obligatoires en gras. Le serveur vérifie tous les droits.
import { useCallback, useEffect, useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { Link, useRouter } from "@/i18n/navigation";
// Lien Admin hors routage par langue : next/link sans préfixe de locale.
import NextLink from "next/link";
import { TEXTES } from "./espaceTextes.mjs";
import CodeInput, { cleanCode, useRemaining, mmss } from "@/components/security/CodeInput";

const LANGUES = [["fr", "Français"], ["en", "English"], ["ar", "العربية"], ["zh", "中文"], ["ja", "日本語"], ["ko", "한국어"]];
const SECRET = { autoComplete: "new-password" };

/** Unités mineures → montant lisible, avec le nombre de décimales fourni par le serveur. */
function montant(minor, devise, decimals) {
  if (minor == null) return null;
  const d = decimals?.[devise] ?? 2;
  const s = String(minor).padStart(d + 1, "0");
  const entier = (d ? s.slice(0, -d) : s).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${entier}${d ? `.${s.slice(-d)}` : ""} ${devise}`;
}

const TITRES = { collaborateur: "titreCollaborateur", partenaire: "titrePartenaire", client: "titreClient" };

/** Visible seulement si une session Admin est ouverte (vérifiée par le serveur) : la Gestion lui est réservée. */
function RetourGestion() {
  return <p className="ei-retour" dir="ltr" lang="fr"><NextLink className="ei-btn" href="/admin/gestion">← Retour Gestion</NextLink></p>;
}

/** Espace fermé par Admin : page d'attente, sans formulaire de connexion. */
export function EspaceFerme({ espace, admin = false }) {
  const { currentLang } = useLanguage();
  const t = TEXTES[currentLang] || TEXTES.fr;
  return (
    <section className={`ei${espace !== "client" ? " ei-compact" : ""}`} dir={currentLang === "ar" ? "rtl" : "ltr"}>
      <style>{CSS}</style>
      {admin && <RetourGestion />}
      <h1 className="ei-titre">{t[TITRES[espace]]}</h1>
      <div className="ei-etroit">
        <p className="ei-note">{t.ferme}</p>
        <nav className="ei-barre"><Link className="ei-lien" href="/collaboration-privee">{t.retourAcces}</Link></nav>
      </div>
    </section>
  );
}

export default function EspaceIndividuel({ espace, admin = false }) {
  const { currentLang } = useLanguage();
  const lang = TEXTES[currentLang] ? currentLang : "fr";
  const t = TEXTES[lang];
  const router = useRouter();
  const [etape, setEtape] = useState("chargement");
  const [data, setData] = useState(null);
  const [defi, setDefi] = useState(null);
  const [saisie, setSaisie] = useState("");
  const restant = useRemaining(defi?.expiresAt);
  const attenteRenvoi = useRemaining(defi?.resendAt);
  const [jeton, setJeton] = useState("");
  const [info, setInfo] = useState("");
  const [erreur, setErreur] = useState("");
  const [occupe, setOccupe] = useState(false);
  const texteErreur = (code) => t.err[code] || t.err.autre;

  const charger = useCallback(async () => {
    const r = await fetch(`/api/compte?espace=${espace}`, { cache: "no-store" }).catch(() => null);
    const j = await r?.json().catch(() => null);
    if (j?.ok) { setData(j.data); setEtape("espace"); } else { setData(null); setEtape("connexion"); }
    return Boolean(j?.ok);
  }, [espace]);

  useEffect(() => {
    let actif = true;
    (async () => {
      // Lien d'activation ou de récupération : le jeton est lu puis retiré de la barre d'adresse.
      const m = /^#(?:activation|recuperation)=([\w-]{20,100})$/.exec(window.location.hash);
      await Promise.resolve();
      if (!actif) return;
      if (m) {
        window.history.replaceState(window.history.state, "", window.location.pathname);
        setJeton(m[1]); setEtape("motdepasse");
      } else await charger();
    })();
    return () => { actif = false; };
  }, [charger]);

  const aller = (e) => { setEtape(e); setErreur(""); setInfo(""); };

  async function envoyer(body) {
    setOccupe(true); setErreur(""); setInfo("");
    try {
      const r = await fetch("/api/compte", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ espace, ...body }) });
      const j = await r.json();
      if (j.ok) return j;
      setErreur(texteErreur(j.code));
      if (["CODE_EXPIRE", "NON_AUTHENTIFIE"].includes(j.code)) { setDefi(null); setData(null); setEtape("connexion"); }
    } catch { setErreur(t.err.autre); } finally { setOccupe(false); }
    return null;
  }

  const champs = (e) => { e.preventDefault(); return Object.fromEntries(new FormData(e.currentTarget)); };

  async function connexion(e) {
    const j = await envoyer({ action: "connexion", ...champs(e) });
    if (j) { setDefi(j); setEtape("code"); }
  }
  async function code(e) {
    e.preventDefault();
    if (cleanCode(saisie).length !== 16) { setErreur(t.longueur); return; }
    if (await envoyer({ action: "code", challenge: defi.challenge, code: saisie })) { setDefi(null); setSaisie(""); await charger(); }
  }
  async function renvoi() {
    const j = await envoyer({ action: "renvoi", challenge: defi.challenge });
    if (j) { setSaisie(""); setDefi((d) => ({ ...d, expiresAt: j.expiresAt, resendAt: j.resendAt })); setInfo(t.renvoye); }
  }
  async function motDePasse(e) {
    const v = champs(e);
    if (v.password !== v.confirmation) { setErreur(t.mdpDifferent); return; }
    if (await envoyer({ action: "mot-de-passe", token: jeton, password: v.password })) { setJeton(""); setEtape("connexion"); setInfo(t.mdpFait); }
  }
  async function quitter(partout) {
    await envoyer({ action: "deconnexion", partout });
    setData(null); setEtape("connexion");
  }
  async function operation(nom, payload) {
    const j = await envoyer({ action: "operation", operation: nom, payload });
    if (j) { await charger(); setInfo(t.fait); }
    return Boolean(j);
  }

  return (
    <section className={`ei${espace !== "client" ? " ei-compact" : ""}`} dir={lang === "ar" ? "rtl" : "ltr"}>
      <style>{CSS}</style>
      {admin && <RetourGestion />}
      <h1 className="ei-titre">{t[TITRES[espace]]}</h1>
      {erreur && <p className="ei-err" role="alert">{erreur}</p>}
      {info && <p className="ei-ok" role="status">{info}</p>}

      {etape === "chargement" && <p className="ei-note">{t.chargement}</p>}

      {etape === "connexion" && (
        <form className="ei-form ei-etroit" onSubmit={connexion}>
          <h2>{t.connexion}</h2>
          {espace !== "client" && (
            <label className="ei-champ">
              <select aria-label={t.connexion} value={espace} onChange={(e) => router.push(`/acces-${e.target.value}`)}>
                <option value="collaborateur">{t.titreCollaborateur}</option>
                <option value="partenaire">{t.titrePartenaire}</option>
              </select>
            </label>
          )}
          <Champ nom="email" libelle={t.email} type="email" requis autoComplete="username" dir="ltr" />
          <Champ nom="password" libelle={t.motDePasse} type="password" requis autoComplete="current-password" dir="ltr" />
          <button className="ei-btn" disabled={occupe}>{t.entrer}</button>
          <button type="button" className="ei-lien" onClick={() => aller("oubli")}>{t.oublie}</button>
          {espace !== "client" && <Link className="ei-lien" href="/collaboration-privee">{t.retourAcces}</Link>}
        </form>
      )}

      {etape === "code" && defi && (
        <form className="ei-form ei-etroit" onSubmit={code}>
          <h2>{t.codeTitre}</h2>
          <p className="ei-note">{t.codeEnvoye} <bdi dir="ltr">{defi.masked}</bdi></p>
          <CodeInput value={saisie} onChange={setSaisie} disabled={occupe} label={t.code} boxLabel={(i) => `${t.caseCode} ${i + 1}/4`} boxClassName="ei-case" />
          <p className="ei-note" aria-live="polite">{restant > 0 ? <>{t.restant} <span dir="ltr">{mmss(restant)}</span></> : t.expire}</p>
          <button className="ei-btn" disabled={occupe || restant === 0}>{t.valider}</button>
          <button type="button" className="ei-lien" disabled={occupe || attenteRenvoi > 0} onClick={renvoi}>{t.renvoyer}{attenteRenvoi > 0 && <> (<span dir="ltr">{attenteRenvoi}</span> s)</>}</button>
          <button type="button" className="ei-lien" onClick={() => { setDefi(null); setSaisie(""); aller("connexion"); }}>{t.retour}</button>
        </form>
      )}

      {etape === "oubli" && (
        <form className="ei-form ei-etroit" onSubmit={async (e) => { if (await envoyer({ action: "recuperation", ...champs(e) })) { setEtape("connexion"); setInfo(t.recFait); } }}>
          <h2>{t.oublie}</h2>
          <p className="ei-note">{t.recTexte}</p>
          <Champ nom="email" libelle={t.email} type="email" requis autoComplete="username" dir="ltr" />
          <button className="ei-btn" disabled={occupe}>{t.envoyer}</button>
          <button type="button" className="ei-lien" onClick={() => aller("connexion")}>{t.retour}</button>
        </form>
      )}

      {etape === "motdepasse" && (
        <form className="ei-form ei-etroit" onSubmit={motDePasse}>
          <h2>{t.mdpTitre}</h2>
          <p className="ei-note">{t.mdpRegle}</p>
          <Champ nom="password" libelle={t.motDePasse} type="password" requis minLength={12} maxLength={128} dir="ltr" {...SECRET} />
          <Champ nom="confirmation" libelle={t.mdpConfirme} type="password" requis minLength={12} maxLength={128} dir="ltr" {...SECRET} />
          <button className="ei-btn" disabled={occupe}>{t.enregistrer}</button>
          <button type="button" className="ei-lien" onClick={() => aller("connexion")}>{t.retour}</button>
        </form>
      )}

      {etape === "espace" && data && <Espace t={t} lang={lang} data={data} operation={operation} occupe={occupe} quitter={quitter} />}
    </section>
  );
}

function Champ({ nom, libelle, requis, zone, options, defaut, ...reste }) {
  return (
    <label className="ei-champ">
      <span className={requis ? "ei-requis" : ""}>{libelle}{requis ? " *" : ""}</span>
      {options ? (
        <select name={nom} required={requis} defaultValue={defaut ?? ""}>
          {defaut === undefined && <option value="">—</option>}
          {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      ) : zone ? <textarea name={nom} required={requis} rows={3} maxLength={600} /> : <input name={nom} required={requis} defaultValue={defaut} {...reste} />}
    </label>
  );
}

/** Bouton qui ouvre un formulaire ; se referme quand l'opération est acceptée. */
function Action({ t, libelle, champs, onValider, occupe }) {
  const [ouvert, setOuvert] = useState(false);
  if (!ouvert) return <button type="button" className="ei-btn" onClick={() => setOuvert(true)}>{libelle}</button>;
  return (
    <form className="ei-form" onSubmit={async (e) => { e.preventDefault(); if (await onValider(Object.fromEntries(new FormData(e.currentTarget)))) setOuvert(false); }}>
      {champs}
      <div className="ei-actions"><button className="ei-btn" disabled={occupe}>{libelle}</button><button type="button" className="ei-lien" onClick={() => setOuvert(false)}>{t.annuler}</button></div>
    </form>
  );
}

/** Tableau sur grand écran, cartes sur téléphone (libellé devant chaque valeur). */
function Tableau({ t, tetes, lignes }) {
  if (!lignes.length) return <p className="ei-note">{t.aucun}</p>;
  return (
    <table className="ei-table">
      <thead><tr>{tetes.map((h, i) => <th key={i} scope="col">{h}</th>)}</tr></thead>
      <tbody>{lignes.map((l, i) => <tr key={i}>{l.map((c, k) => <td key={k} data-l={tetes[k]}><span>{c}</span></td>)}</tr>)}</tbody>
    </table>
  );
}

function Espace({ t, lang, data, operation, occupe, quitter }) {
  const jour = (v) => (v ? new Date(v).toLocaleDateString(lang, { dateStyle: "medium" }) : "—");
  const prix = (m, c) => montant(m, c, data.decimals) || t.prixAbsent;
  const varietes = [...new Map(data.harvests.map((h) => [h.varietyKey, h.variety])).entries()];
  const choixClient = data.clients && <Champ nom="clientId" libelle={t.client} requis options={data.clients.map((c) => [c.id, `${c.lastName} ${c.firstName}`])} />;
  const quantite = <Champ nom="qty" libelle={t.quantite} requis type="number" min={1} step={1} inputMode="numeric" />;
  const souhait = (
    <>
      {choixClient}
      <Champ nom="varietyKey" libelle={t.variete} requis options={varietes} />
      {quantite}
      <Champ nom="period" libelle={t.periode} maxLength={60} />
      <Champ nom="notes" libelle={t.observations} zone />
    </>
  );
  const peutAgir = !data.clients || data.clients.length > 0;
  return (
    <div>
      <p className="ei-nom">{data.name}{data.vip && <span className="ei-vip"> VIP</span>}</p>
      <nav className="ei-barre">
        <Link className="ei-lien" href="/client/informations-gestion?vue=compte">{t.fiches}</Link>
        {data.role === "client" && <Link className="ei-lien" href="/client/informations-gestion">{t.coffrets}</Link>}
        <Link className="ei-lien" href="/correspondance-privee">{t.contact}</Link>
        <button type="button" className="ei-lien" onClick={() => quitter(false)}>{t.quitter}</button>
        <button type="button" className="ei-lien" onClick={() => quitter(true)}>{t.quitterPartout}</button>
      </nav>
      {!data.operationsOpen && <p className="ei-verrou">{t.verrou}</p>}

      {data.clients && (
        <>
          <h2 className="ei-h2">{t.clients}</h2>
          <Tableau t={t} tetes={[t.nom, t.email, t.telephone, t.pays.split(/\s*[（(]/)[0], t.ville]} lignes={data.clients.map((c) => [`${c.lastName} ${c.firstName}`, c.email || "—", <bdi key="t" dir="ltr">{c.phone || "—"}</bdi>, c.country || "—", c.city || "—"])} />
          <Action t={t} occupe={occupe} libelle={t.ajouterClient} onValider={(v) => operation("client.creer", v)} champs={<>
            <Champ nom="lastName" libelle={t.nom} requis maxLength={120} /><Champ nom="firstName" libelle={t.prenom} maxLength={120} />
            <Champ nom="email" libelle={t.email} type="email" dir="ltr" /><Champ nom="phone" libelle={t.telephone} type="tel" dir="ltr" placeholder="+81…" />
            <Champ nom="country" libelle={t.pays} maxLength={2} dir="ltr" placeholder="JP" /><Champ nom="city" libelle={t.ville} maxLength={120} />
            <Champ nom="address" libelle={t.adresse} zone /><Champ nom="lang" libelle={t.langue} requis options={LANGUES} defaut={lang} />
          </>} />
        </>
      )}

      <h2 className="ei-h2">{t.miels}</h2>
      <Tableau t={t} tetes={[t.variete, t.annee, t.recolte, t.poids]} lignes={data.harvests.map((h) => [<>{h.variety}{h.scientificName && <i className="ei-sci"> {h.scientificName}</i>}</>, h.year, h.harvest, h.unitWeightG ? <bdi key="p" dir="ltr">{h.unitWeightG} g</bdi> : "—"])} />

      <h2 className="ei-h2">{t.dispo}</h2>
      <Tableau t={t} tetes={[t.article, t.annee, t.composition, t.disponible, t.prix, ...(data.operationsOpen && peutAgir ? [""] : [])]} lignes={data.availability.map((a) => [
        [a.label, a.collection].filter(Boolean).join(" — "), a.vintage || "—",
        a.composition.map((c) => `${c.jars} × ${c.variety} ${c.year ?? ""}`.trim()).join(", "), a.available, prix(a.priceMinor, a.currency),
        ...(data.operationsOpen && peutAgir ? [a.available > 0 ? <Action key="r" t={t} occupe={occupe} libelle={t.reserver} onValider={(v) => operation("reserver", { ...v, stockItemId: a.id })} champs={<>{choixClient}{quantite}</>} /> : "—"] : []),
      ])} />

      <h2 className="ei-h2">{t.demandes}</h2>
      <p className="ei-note">{t.noteDemande}</p>
      <Tableau t={t} tetes={[t.nature, ...(data.clients ? [t.client] : []), t.variete, t.quantite, t.periode, t.statut, t.date]} lignes={data.requests.map((r) => [t[r.kind], ...(data.clients ? [r.client] : []), r.variety || "—", r.qty, r.period || "—", t.st[r.status] || r.status, jour(r.createdAt)])} />
      {peutAgir && varietes.length > 0 && (
        <div className="ei-actions">
          <Action t={t} occupe={occupe} libelle={t.demander} onValider={(v) => operation("demande", v)} champs={souhait} />
          <Action t={t} occupe={occupe} libelle={t.prereserver} onValider={(v) => operation("prereservation", v)} champs={souhait} />
        </div>
      )}

      <h2 className="ei-h2">{t.commandes}</h2>
      {!data.orders.length && <p className="ei-note">{t.aucun}</p>}
      {data.orders.map((o) => <Commande key={o.id} t={t} o={o} data={data} prix={prix} jour={jour} lang={lang} operation={operation} occupe={occupe} />)}
    </div>
  );
}

function Commande({ t, o, data, prix, jour, lang, operation, occupe }) {
  const i = o.instructions;
  const enAttente = o.status === "reservee" && data.operationsOpen;
  const lignesBanque = i && [
    [t.titulaire, i.bank.holder], [t.banque, i.bank.bankName], ["IBAN", i.bank.iban], [t.compte, i.bank.accountNumber], ["BIC / SWIFT", i.bank.bic], [t.codeLocal, i.bank.localCode],
    [t.intermediaire, i.bank.intermediary], [t.adresseBanque, i.bank.bankAddress], [t.consignes, i.bank.instructions],
    [t.montant, montant(i.payAmountMinor, i.payCurrency, data.decimals)], [t.reference, i.transferRef],
    [t.taux, i.payCurrency === i.refCurrency ? null : `1 ${i.refCurrency} = ${i.rate} ${i.payCurrency} (${i.rateDate})`], [t.valable, new Date(i.expiresAt).toLocaleString(lang, { dateStyle: "medium", timeStyle: "short" })],
  ].filter(([, v]) => v);
  return (
    <article className="ei-carte">
      <h3><bdi dir="ltr">{o.ref}</bdi> — {t.st[o.status]}</h3>
      <p className="ei-note">{jour(o.createdAt)}{data.clients ? ` · ${o.client}` : ""} · {t.total} : <bdi dir="ltr">{prix(o.totalMinor, o.currency)}</bdi></p>
      <ul>{o.lines.map((l, k) => <li key={k}>{l.qty} × {l.label} {l.vintage}</li>)}</ul>
      {o.shipments.map((s, k) => <p key={k} className="ei-note">{t.st[s.status]}{s.carrier && ` · ${s.carrier}`}{s.tracking && <> · {t.suivi} : <bdi dir="ltr">{s.tracking}</bdi></>}</p>)}
      {enAttente && i && i.status === "active" && (
        <>
          <h4>{t.instructions}</h4>
          <dl className="ei-dl">{lignesBanque.map(([k, v]) => <div key={k}><dt>{k}</dt><dd><bdi>{v}</bdi></dd></div>)}</dl>
        </>
      )}
      {enAttente && i?.status === "expiree" && <p className="ei-err">{t.expirees}</p>}
      {enAttente && o.declared && <p className="ei-ok">{t.signale}</p>}
      {enAttente && (
        <div className="ei-actions">
          <Action t={t} occupe={occupe} libelle={t.obtenir} onValider={(v) => operation("instructions", { orderId: o.id, ...v })} champs={<Champ nom="currency" libelle={t.devise} requis options={data.currencies.map((c) => [c, c])} />} />
          {i?.status === "active" && !o.declared && <Action t={t} occupe={occupe} libelle={t.signaler} onValider={(v) => operation("virement", { orderId: o.id, ...v })} champs={<Champ nom="note" libelle={t.observations} zone />} />}
        </div>
      )}
    </article>
  );
}

const CSS = `
.ei { max-width:1080px; margin:0 auto; padding:40px 18px 72px; color:#fff; }
.ei-titre { text-align:center; font-weight:300; font-size:clamp(24px,5.4vw,42px); letter-spacing:.08em; line-height:1.3; margin:0 0 30px; color:#fff; overflow-wrap:break-word; }
.ei:lang(ar) .ei-titre, .ei[dir=rtl] .ei-titre, .ei[dir=rtl] .ei-h2 { letter-spacing:0; }
.ei-h2 { color:#fff; font-weight:400; font-size:21px; letter-spacing:.05em; margin:42px 0 12px; padding-top:20px; border-top:1px solid rgba(217,163,95,.22); }
.ei-form { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr)); gap:16px; margin:14px 0; width:100%; }
.ei-etroit { grid-template-columns:1fr; max-width:420px; margin:0 auto; }
.ei-form h2 { color:#fff; font-weight:400; font-size:21px; margin:0; text-align:center; }
.ei-champ { display:flex; flex-direction:column; gap:6px; font-size:16px; color:#fff; min-width:0; }
.ei-requis { font-weight:700; }
.ei-champ input, .ei-champ select, .ei-champ textarea { background:#fff; color:#000; border:1px solid #d9a35f; border-radius:0; min-height:46px; padding:8px 12px; font:inherit; font-size:16px; width:100%; }
.ei-case { background:#fff; color:#000; border:1px solid #d9a35f; border-radius:0; font-family:inherit; min-width:0; flex:1 1 0; max-width:6ch; }
.ei-btn { min-height:46px; padding:8px 24px; background:transparent; color:#f4c77c; border:1.5px solid #d9a35f; border-radius:999px; font:inherit; font-size:16px; cursor:pointer; }
a.ei-btn { display:inline-flex; align-items:center; text-decoration:none; }
.ei-retour { margin:0 0 26px; }
.ei-btn:hover { background:#d9a35f; color:#000; }
.ei-btn:disabled { opacity:.5; cursor:default; }
.ei-lien { min-height:44px; display:inline-flex; align-items:center; justify-content:center; background:none; border:0; color:#f4c77c; font:inherit; font-size:16px; text-decoration:underline; text-underline-offset:4px; cursor:pointer; padding:4px 8px; }
.ei :is(a,button,input,select,textarea):focus-visible { outline:2px solid #fff; outline-offset:2px; }
.ei-actions { display:flex; flex-wrap:wrap; gap:12px; align-items:center; margin-top:16px; }
.ei-barre { display:flex; flex-wrap:wrap; justify-content:center; gap:4px 14px; }
.ei-nom { text-align:center; font-size:20px; margin:0 0 6px; }
.ei-vip { color:#f4c77c; }
.ei-note { color:rgba(255,255,255,.78); font-size:16px; line-height:1.6; margin:6px 0; }
.ei-etroit .ei-note { text-align:center; }
.ei-sci { color:rgba(255,255,255,.7); }
.ei-verrou { border:1px solid rgba(217,163,95,.45); color:#f4c77c; padding:12px 16px; margin:20px 0 0; line-height:1.6; font-size:16px; }
.ei-err { color:#f5a08c; text-align:center; font-size:16px; line-height:1.5; margin:0 0 18px; }
.ei-ok { color:#a9dca9; text-align:center; font-size:16px; line-height:1.5; margin:0 0 18px; }
.ei-table + .ei-btn { margin-top:16px; }
.ei-table { width:100%; border-collapse:collapse; font-size:16px; }
.ei-table th { text-align:start; font-weight:400; color:#f4c77c; padding:10px 8px; border-bottom:1px solid rgba(217,163,95,.35); }
.ei-table td { padding:10px 8px; border-bottom:1px solid rgba(255,255,255,.1); vertical-align:top; overflow-wrap:anywhere; }
.ei-carte { border:1px solid rgba(217,163,95,.3); padding:18px; margin:14px 0; }
.ei-carte h3 { color:#fff; font-weight:400; font-size:18px; margin:0; }
.ei-carte h4 { color:#f4c77c; font-weight:400; font-size:17px; margin:14px 0 6px; }
.ei-carte ul { margin:8px 0; padding-inline-start:20px; line-height:1.6; }
/* Correctif du 16/12 (encadrés réduits de moitié), conservé ; V10-00b : planchers de lisibilité mobile
   (texte 14 px au moins, champs à 16 px pour éviter le zoom iOS, zones tactiles de 44 px). */
.ei-compact:has(.ei-etroit) { --ech: 0.5; }
.ei-compact:has(.ei-etroit) .ei-titre { font-size: max(calc(clamp(24px,5.4vw,42px) * var(--ech)), 20px); margin-bottom: calc(30px * var(--ech)); }
.ei-compact:has(.ei-etroit) .ei-etroit { max-width: max(calc(420px * var(--ech)), 260px); gap: calc(16px * var(--ech)); margin-block: calc(14px * var(--ech)); }
.ei-compact:has(.ei-etroit) .ei-etroit:has(.ei-case) { max-width: 420px; }
.ei-compact:has(.ei-etroit) .ei-form h2 { font-size: max(calc(21px * var(--ech)), 16px); }
.ei-compact:has(.ei-etroit) .ei-champ { font-size: max(calc(16px * var(--ech)), 14px); gap: calc(6px * var(--ech)); }
.ei-compact:has(.ei-etroit) .ei-champ input, .ei-compact:has(.ei-etroit) .ei-champ select, .ei-compact:has(.ei-etroit) .ei-champ textarea { min-height: 44px; padding: calc(8px * var(--ech)) calc(12px * var(--ech)); font-size: 16px; }
.ei-compact:has(.ei-etroit) .ei-btn { min-height: 44px; padding: calc(8px * var(--ech)) calc(24px * var(--ech)); font-size: max(calc(16px * var(--ech)), 14px); }
.ei-compact:has(.ei-etroit) .ei-lien { min-height: 44px; font-size: max(calc(16px * var(--ech)), 14px); }
.ei-compact:has(.ei-etroit) :is(.ei-note,.ei-err,.ei-ok) { font-size: max(calc(16px * var(--ech)), 14px); }
.ei-dl > div { display:grid; grid-template-columns:minmax(120px,1fr) 2fr; gap:10px; padding:6px 0; border-bottom:1px solid rgba(255,255,255,.08); }
.ei-dl dt { color:rgba(255,255,255,.7); } .ei-dl dd { margin:0; overflow-wrap:anywhere; }
@media (max-width:700px) {
  .ei-table thead { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); }
  .ei-table, .ei-table tbody, .ei-table tr { display:block; }
  .ei-table tr { border:1px solid rgba(217,163,95,.25); padding:8px 12px; margin:0 0 10px; }
  .ei-table td { display:grid; grid-template-columns:minmax(96px,2fr) 3fr; gap:10px; border:0; padding:6px 0; }
  .ei-table td::before { content:attr(data-l); color:rgba(244,199,124,.85); }
  .ei-table td[data-l=""] { grid-template-columns:1fr; } .ei-table td[data-l=""]::before { content:none; }
}
`;
