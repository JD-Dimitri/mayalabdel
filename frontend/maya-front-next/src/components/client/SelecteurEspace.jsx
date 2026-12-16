"use client";
// Sélecteur unique « Collaborateur / Partenaire » : remplace les deux cartes affichées côte à côte.
// Le choix n'accorde aucun droit : le rôle réel du compte est vérifié côté serveur à la connexion.
import { useState } from "react";
import { useRouter } from "@/i18n/navigation";

export default function SelecteurEspace({ libelles, titre, connexion }) {
  const router = useRouter();
  const [role, setRole] = useState("collaborateur");
  const aller = (e) => { e.preventDefault(); router.push(`/acces-${role}`); };
  return (
    <form className="cpv-acces-select" onSubmit={aller} data-testid="portail-choix">
      <select aria-label={titre} className="cpv-acces-champ" value={role} onChange={(e) => setRole(e.target.value)} data-testid="portail-select">
        <option value="collaborateur">{libelles.collaborateur}</option>
        <option value="partenaire">{libelles.partenaire}</option>
      </select>
      <button type="submit" className="cpv-acces-lien cpv-acces-bouton" data-testid={`portail-${role}`}>{connexion}</button>
    </form>
  );
}
