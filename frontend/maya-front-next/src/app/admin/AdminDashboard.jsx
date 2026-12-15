"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import LogoText from "@/components/ui/LogoText";
import { isPublicMaintenanceRoute } from "@/data/siteRoutes";

const DEFAULT_PATHS = [];

export default function AdminDashboard({ initialMaintenance, initialPaths }) {
  const router = useRouter();
  const [maintenance, setMaintenance] = useState(initialMaintenance);
  const [paths, setPaths] = useState(initialPaths ?? DEFAULT_PATHS);
  const [newPath, setNewPath] = useState("");
  const [loading, setLoading] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [logoutConfirm, setLogoutConfirm] = useState(false);
  const [toggleError, setToggleError] = useState("");
  const [pathError, setPathError] = useState("");
  const [pathShake, setPathShake] = useState(false);

  async function sendToggle(enabled, extraPaths) {
    if (loading) return false;
    setLoading(true);
    setToggleError("");
    try {
      const res = await fetch("/api/admin/maintenance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled, extraPaths }),
      });
      if (res.ok) {
        const data = await res.json();
        setMaintenance(data.enabled);
        setPaths(data.extraPaths ?? DEFAULT_PATHS);
        return true;
      } else {
        let message = `Erreur serveur (${res.status})`;
        try {
          const data = await res.json();
          if (data?.error) message = data.error;
        } catch {
          // réponse non-JSON, on garde le message par défaut
        }
        setToggleError(
          `Échec de la bascule maintenance : ${message}. Vérifiez que le dossier "data/" est accessible en écriture sur le serveur.`
        );
      }
    } catch {
      setToggleError("Échec réseau : impossible de contacter le serveur pour basculer la maintenance.");
    } finally {
      setLoading(false);
    }
    return false;
  }

  function rejectPath(message) {
    setPathError(message);
    setPathShake(true);
    setTimeout(() => setPathShake(false), 500);
  }

  async function addPath() {
    if (loading) return;
    const raw = newPath.trim();
    if (!raw) return;
    setPathError("");

    const p = raw.startsWith("/") ? raw : "/" + raw;
    if (paths.includes(p)) { setNewPath(""); return; }

    if (!isPublicMaintenanceRoute(p)) {
      rejectPath("Cette page est inconnue ou non configurable.");
      return;
    }

    const updated = [...paths, p];
    const ok = await sendToggle(maintenance, updated);
    if (ok) setNewPath("");
  }

  async function removePath(p) {
    if (loading) return;
    const updated = paths.filter((x) => x !== p);
    await sendToggle(maintenance, updated);
  }

  async function doLogout() {
    setLogoutLoading(true);
    await fetch("/api/admin/logout", { method: "POST" });
    router.push("/admin/login");
  }

  async function handleLogout() {
    // Si maintenance active → demander confirmation avant de déconnecter
    if (maintenance) {
      setLogoutConfirm(true);
      return;
    }
    doLogout();
  }

  async function logoutAndDisable() {
    setLogoutLoading(true);
    const ok = await sendToggle(false, paths);
    if (!ok) {
      setLogoutLoading(false);
      setLogoutConfirm(false);
      return;
    }
    await fetch("/api/admin/logout", { method: "POST" });
    router.push("/admin/login");
  }

  const serif = { fontFamily: "var(--font-cormorant), serif" };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0a0a0a] py-12">
      <div
        className="w-full max-w-[300px] px-7 py-8 border border-[#d9a35f]/30"
        style={{ background: "linear-gradient(160deg, #111 0%, #0e0c08 100%)" }}
      >
        {/* Header */}
        <div className="text-center mb-7">
          <p className="text-[12px] tracking-[0.4em] uppercase text-[#f4c77c]/80 mb-1.5" style={serif}>
            Administration
          </p>
          <h1 className="text-[24px] tracking-widest text-white" style={serif}>
            <LogoText />
          </h1>
          <div className="flex items-center justify-center mt-2 gap-1.5">
            <span className="h-px w-8 bg-gradient-to-r from-transparent to-[#d9a35f]/60" />
            <span className="text-[#f4c77c] text-[8px]">✦</span>
            <span className="h-px w-8 bg-gradient-to-l from-transparent to-[#d9a35f]/60" />
          </div>
        </div>

        {/* Toggle maintenance */}
        <div className="border border-[#d9a35f]/20 px-4 py-4 mb-4">
          <div className="flex items-center justify-between mb-3.5">
            <div>
              <p className="text-white text-[13px] tracking-widest uppercase" style={serif}>
                Mode maintenance
              </p>
              <p className="text-[#f4c77c]/75 text-[11px] tracking-wide mt-1" style={serif}>
                {maintenance ? "Site en maintenance" : "Site en ligne"}
              </p>
            </div>
            <button
              onClick={() => sendToggle(!maintenance, paths)}
              disabled={loading}
              aria-label="Basculer mode maintenance"
              className="relative flex-shrink-0 w-8 h-4 rounded-full transition-colors duration-300 disabled:opacity-40 focus:outline-none"
              style={{
                backgroundColor: maintenance ? "#d9a35f" : "#2a2a2a",
                border: `1px solid ${maintenance ? "#d9a35f" : "#444"}`,
              }}
            >
              <span
                className="absolute top-0.5 h-3 w-3 rounded-full bg-[#0a0a0a] transition-all duration-300"
                style={{ left: maintenance ? "calc(100% - 15px)" : "2px" }}
              />
            </button>
          </div>

          <button
            onClick={() => sendToggle(!maintenance, paths)}
            disabled={loading}
            className="w-full py-2 rounded-full border italic text-[14px] tracking-[0.06em] transition-colors disabled:opacity-40"
            style={{
              ...serif,
              borderColor: maintenance ? "#c0392b60" : "#d9a35f70",
              color: maintenance ? "#ef9a9a" : "#f4c77c",
            }}
          >
            {loading ? "…" : maintenance ? "Désactiver la maintenance" : "Mettre en maintenance"}
          </button>

          {toggleError && (
            <p className="mt-3 text-[11px] leading-relaxed text-[#ef9a9a]" style={serif}>
              {toggleError}
            </p>
          )}
        </div>

        {/* Pages accessibles pendant la maintenance */}
        <div className="border border-[#d9a35f]/15 px-4 py-3.5 mb-5">
          <p className="text-[#f4c77c]/90 text-[12px] tracking-[0.25em] uppercase mb-3" style={serif}>
            Pages accessibles en maintenance
          </p>

          {/* Pages fixes */}
          {["/maintenance", "/admin"].map((p) => (
            <div key={p} className="flex items-center justify-between mb-1.5">
              <span className="text-white/55 text-[11px] tracking-wider" style={serif}>{p}</span>
              <span className="text-[#f4c77c]/40 text-[9px] tracking-wider uppercase" style={serif}>fixe</span>
            </div>
          ))}

          <div className="border-t border-[#d9a35f]/10 my-2" />

          {/* Pages configurables */}
          {paths.map((p) => (
            <div key={p} className="flex items-center justify-between mb-1.5 group">
              <span className="text-white/85 text-[11px] tracking-wider" style={serif}>{p}</span>
              <button
                onClick={() => removePath(p)}
                disabled={loading}
                className="text-[#f4c77c]/45 hover:text-[#ef9a9a]/80 text-[9px] tracking-wider transition-colors opacity-100 disabled:opacity-40 min-w-[44px] min-h-[44px]"
                aria-label={`Supprimer ${p}`}
              >
                ✕
              </button>
            </div>
          ))}

          {/* Ajout d'une page */}
          <div className="flex gap-1.5 mt-3">
            <input
              type="text"
              value={newPath}
              disabled={loading}
              onChange={(e) => { setNewPath(e.target.value); if (pathError) setPathError(""); }}
              onKeyDown={(e) => e.key === "Enter" && addPath()}
              placeholder="/ma-page"
              className={`flex-1 bg-transparent border-b text-white text-[11px] tracking-wider py-1 px-0 placeholder:text-white/25 focus:outline-none transition-colors ${
                pathError ? "border-[#c0392b80]" : "border-[#d9a35f]/25 focus:border-[#d9a35f]/60"
              }`}
              style={{ ...serif, animation: pathShake ? "mayaPathShake 0.5s ease" : "none" }}
            />
            <button
              onClick={addPath}
              disabled={loading}
              className="text-[#f4c77c]/65 hover:text-[#f4c77c] text-[11px] tracking-widest transition-colors px-1.5"
              style={serif}
            >
              + Ajouter
            </button>
          </div>
          {pathError ? (
            <p className="text-[#ef9a9a] text-[9px] mt-1.5" style={serif}>
              {pathError}
            </p>
          ) : (
            <p className="text-white/45 text-[9px] mt-1.5" style={serif}>
              Les modifications sont enregistrées immédiatement, même lorsque la maintenance est désactivée.
            </p>
          )}
        </div>

        <style>{`
          @keyframes mayaPathShake {
            0%, 100% { transform: translateX(0); }
            20% { transform: translateX(-6px); }
            40% { transform: translateX(5px); }
            60% { transform: translateX(-4px); }
            80% { transform: translateX(3px); }
          }
        `}</style>

        {/* Espace Gestion — codes clients/prospects Eurofins */}
        <div className="border-t border-[#d9a35f]/10 pt-3.5 pb-1.5 text-center">
          <Link
            href="/admin/gestion"
            className="italic text-[13px] tracking-[0.1em] text-[#f4c77c]/70 hover:text-[#f4c77c] transition-colors"
            style={serif}
          >
            Gestion →
          </Link>
        </div>

        {/* V9 §032 — Suivi de production : pilotage commercial et international */}
        <div className="border-t border-[#d9a35f]/10 pt-3.5 pb-1.5 text-center">
          <Link
            href="/admin/suivi-production"
            className="italic text-[13px] tracking-[0.1em] text-[#f4c77c]/70 hover:text-[#f4c77c] transition-colors"
            style={{ ...serif, display: "inline-flex", alignItems: "center", minHeight: 44, padding: "0 6px" }}
          >
            Suivi de production →
          </Link>
        </div>

        {/* Administration (V4) : sections sorties de la navigation Gestion */}
        <div className="border-t border-[#d9a35f]/10 pt-3.5 pb-1.5 text-center" style={{ display: "flex", gap: 18, justifyContent: "center", flexWrap: "wrap" }}>
          {[["/admin/historique", "Historique"], ["/admin/parametres", "Paramètres"], ["/admin/espace-client", "Espace client"], ["/admin/securite", "Sécurité et authentification"]].map(([href, label]) => (
            // Navigation complète (comme « Gestion → ») : la session administrateur est revérifiée par le proxy.
            <a key={href} href={href} className="italic text-[13px] tracking-[0.1em] text-[#f4c77c]/70 hover:text-[#f4c77c] transition-colors" style={{ ...serif, display: "inline-flex", alignItems: "center", minHeight: 44, padding: "0 6px" }}>{label} →</a>
          ))}
        </div>

        {/* Espace Surveillance — images des caméras des ruchers */}
        <div className="border-t border-[#d9a35f]/10 pt-3.5 pb-1.5 text-center">
          <Link
            href="/admin/surveillance"
            className="italic text-[13px] tracking-[0.1em] text-[#f4c77c]/70 hover:text-[#f4c77c] transition-colors"
            style={serif}
          >
            Surveillance →
          </Link>
        </div>

        {/* Documentation technique */}
        <div className="border-t border-[#d9a35f]/10 pt-3.5 pb-1.5 text-center">
          <a
            href="/docs/cours-architecture.html"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#d9a35f]/45 text-[9px] tracking-[0.3em] uppercase hover:text-[#d9a35f]/75 transition-colors"
            style={serif}
          >
            Documentation technique
          </a>
        </div>

        {/* Déconnexion */}
        <div className="border-t border-[#d9a35f]/10 pt-4 text-center">
          {logoutConfirm ? (
            <div className="space-y-3">
              <p className="text-[10px] tracking-wide leading-relaxed" style={{ ...serif, color: "rgba(244,199,124,0.85)" }}>
                La maintenance est active.<br />
                <span style={{ color: "rgba(255,255,255,0.55)", fontSize: "9px" }}>
                  Que souhaitez-vous faire ?
                </span>
              </p>

              {/* Désactiver + déconnecter */}
              <button
                onClick={logoutAndDisable}
                disabled={logoutLoading}
                className="w-full py-1.5 rounded-full border italic text-[12px] tracking-[0.04em] transition-colors disabled:opacity-30"
                style={{
                  ...serif,
                  borderColor: "rgba(217,163,95,0.55)",
                  color: "#f4c77c",
                  background: "rgba(217,163,95,0.06)",
                }}
              >
                {logoutLoading ? "…" : "Désactiver & déconnecter"}
              </button>

              {/* Déconnecter sans toucher */}
              <button
                onClick={doLogout}
                disabled={logoutLoading}
                className="w-full py-1.5 rounded-full border italic text-[12px] tracking-[0.04em] transition-colors disabled:opacity-30"
                style={{
                  ...serif,
                  borderColor: "rgba(192,57,43,0.40)",
                  color: "rgba(239,154,154,0.80)",
                }}
              >
                {logoutLoading ? "…" : "Déconnecter (maintenance active)"}
              </button>

              {/* Annuler */}
              <button
                onClick={() => setLogoutConfirm(false)}
                disabled={logoutLoading}
                className="italic text-[12px] tracking-[0.04em] transition-colors disabled:opacity-30"
                style={{ ...serif, color: "rgba(255,255,255,0.30)" }}
              >
                Annuler
              </button>
            </div>
          ) : (
            <button
              onClick={handleLogout}
              disabled={logoutLoading}
              className="text-[#f4c77c]/60 italic text-[13px] tracking-[0.04em] hover:text-white/80 transition-colors disabled:opacity-30"
              style={serif}
            >
              {logoutLoading ? "…" : "Se déconnecter"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
