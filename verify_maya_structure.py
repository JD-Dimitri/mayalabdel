from pathlib import Path

# ============================================================
# VÉRIFICATION DE STRUCTURE
# Projet : Maya l'Abdel® — Refonte V1
# Fichier généré : verification_arborescence.txt
# À exécuter depuis la racine du projet
# ============================================================

ROOT = Path.cwd()
OUTPUT_FILE = ROOT / "verification_arborescence.txt"

EXPECTED_PATHS = [
    # Racine projet
    "frontend",
    "backend",
    "docs",
    "assets-reference",
    "sauvegardes",
    ".gitignore",

    # Références visuelles
    "assets-reference/captures-site-initial",
    "assets-reference/images-originales",
    "assets-reference/logos",
    "assets-reference/videos-originales",

    # Frontend Next.js
    "frontend/maya-front-next",
    "frontend/maya-front-next/package.json",
    "frontend/maya-front-next/src",
    "frontend/maya-front-next/src/app",
    "frontend/maya-front-next/src/app/page.js",
    "frontend/maya-front-next/src/app/layout.js",
    "frontend/maya-front-next/src/app/globals.css",
    "frontend/maya-front-next/public",

    # Dossiers frontend Maya à créer ensuite
    "frontend/maya-front-next/src/components",
    "frontend/maya-front-next/src/components/layout",
    "frontend/maya-front-next/src/components/pages",
    "frontend/maya-front-next/src/components/forms",
    "frontend/maya-front-next/src/data",
    "frontend/maya-front-next/src/services",
    "frontend/maya-front-next/src/app/correspondance-privee",
    "frontend/maya-front-next/src/app/elegance-origines",
    "frontend/maya-front-next/src/app/maintenance",

    # Backend Symfony
    "backend/maya-back-symfony",
    "backend/maya-back-symfony/composer.json",
    "backend/maya-back-symfony/src",
    "backend/maya-back-symfony/config",
    "backend/maya-back-symfony/public",
    "backend/maya-back-symfony/public/index.php",
]


def check_path(relative_path: str) -> str:
    path = ROOT / relative_path

    if path.exists():
        return f"[OK]      {relative_path}"
    else:
        return f"[MANQUE]  {relative_path}"


def main():
    lines = []
    lines.append(f"VÉRIFICATION DE L'ARBORESCENCE : {ROOT.name}")
    lines.append("=" * 70)
    lines.append("")
    lines.append(f"Racine vérifiée : {ROOT}")
    lines.append("")

    missing = []

    for relative_path in EXPECTED_PATHS:
        result = check_path(relative_path)
        lines.append(result)

        if result.startswith("[MANQUE]"):
            missing.append(relative_path)

    lines.append("")
    lines.append("=" * 70)

    if missing:
        lines.append("RÉSULTAT : STRUCTURE INCOMPLÈTE")
        lines.append("")
        lines.append("Éléments manquants :")
        for item in missing:
            lines.append(f"- {item}")
    else:
        lines.append("RÉSULTAT : STRUCTURE COMPLÈTE")
        lines.append("")
        lines.append("Tous les dossiers et fichiers attendus sont présents.")

    OUTPUT_FILE.write_text("\n".join(lines), encoding="utf-8")

    print("Vérification terminée.")
    print(f"Fichier créé : {OUTPUT_FILE}")

    if missing:
        print("")
        print("Des éléments sont encore manquants.")
        print("Ouvre verification_arborescence.txt pour voir le détail.")
    else:
        print("")
        print("Structure complète.")


if __name__ == "__main__":
    main()