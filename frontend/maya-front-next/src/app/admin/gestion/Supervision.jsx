import Link from "next/link";
import { REPORTS, reportHref } from "./rapports/liste";

// V10-04 (§016) — zone de supervision commerciale du tableau de bord GESTION (consultation seule).
const css = `
  .gm-sup { border:1px solid rgba(217,163,95,.45); padding:16px; margin:0 0 24px; }
  .gm-sup-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr)); gap:12px; margin:12px 0; }
  .gm-sup-link { display:flex; flex-direction:column; gap:6px; min-height:44px; padding:14px; border:1px solid rgba(217,163,95,.35); text-decoration:none; }
  .gm-sup-link:hover, .gm-sup-link:focus-visible { border-color:#d9a35f; background:rgba(217,163,95,.08); }
  .gm-sup-link b { color:#f4c77c; font-weight:400; font-size:17px; line-height:1.3; }
  .gm-sup-link span { color:#fff; font-size:14px; }
`;

export default function Supervision() {
  return (
    <nav className="gm-sup" aria-label="Supervision commerciale">
      <style>{css}</style>
      <p className="pcms-section-title" style={{ marginTop: 0 }}>Supervision commerciale</p>
      <div className="gm-sup-grid">
        {REPORTS.map(([id, label, hint]) => <Link key={id} className="gm-sup-link" href={reportHref(id)}><b>{label}</b><span>{hint}</span></Link>)}
      </div>
      <p className="pcms-hint" style={{ margin: 0 }}>Les rapports se consultent sans rien modifier. Les opérations se font dans le <Link href="/admin/suivi-production" style={{ color: "#f4c77c" }}>Suivi de production</Link>.</p>
    </nav>
  );
}
