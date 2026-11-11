from pathlib import Path

# ============================================================
# GÉNÉRATEUR D'ARBORESCENCE
# Projet : Maya l'Abdel® refonte V1
# Fichier généré : arborescence.txt
# À exécuter depuis la racine du projet
# Exemple :
# C:\laragon\www\maya-labdel-refonte-v1
# ============================================================

ROOT = Path.cwd()
OUTPUT_FILE = ROOT / "arborescence.txt"

IGNORED_DIRS = {
    ".git",
    "node_modules",
    ".next",
    "out",
    "vendor",
    "var",
    "cache",
    "__pycache__",
}

IGNORED_FILES = {
    "package-lock.json",
    "yarn.lock",
    "pnpm-lock.yaml",
}


def should_ignore(path: Path) -> bool:
    if path.name in IGNORED_DIRS:
        return True

    if path.name in IGNORED_FILES:
        return True

    return False


def generate_tree(directory: Path, prefix: str = "") -> list[str]:
    entries = sorted(
        [entry for entry in directory.iterdir() if not should_ignore(entry)],
        key=lambda item: (item.is_file(), item.name.lower())
    )

    lines = []

    for index, entry in enumerate(entries):
        is_last = index == len(entries) - 1
        connector = "└── " if is_last else "├── "

        lines.append(f"{prefix}{connector}{entry.name}")

        if entry.is_dir():
            extension = "    " if is_last else "│   "
            lines.extend(generate_tree(entry, prefix + extension))

    return lines


def main():
    lines = [
        f"ARBORESCENCE DU PROJET : {ROOT.name}",
        "=" * 70,
        "",
        f"{ROOT.name}/",
    ]

    lines.extend(generate_tree(ROOT))

    OUTPUT_FILE.write_text("\n".join(lines), encoding="utf-8")

    print("Arborescence générée avec succès.")
    print(f"Fichier créé : {OUTPUT_FILE}")


if __name__ == "__main__":
    main()