# Déploiement o2switch — Maya l'Abdel®

Documentation technique du déploiement, de la maintenance et du build Next.js du site Maya l'Abdel® sur l'hébergement o2switch.

> Cette documentation décrit l'état et les procédures du serveur de production o2switch. Elle ne remplace pas le code : en cas de divergence entre ce document et le code du dépôt (`src/proxy.js`, `next.config.mjs`, `server.js`), vérifier en priorité l'état réel du serveur avant toute action.

> **Révision du 9 septembre 2026.** Deux changements majeurs par rapport aux versions précédentes de ce document :
> 1. **`middleware.js` n'existe plus.** Next.js 16 a renommé la convention : le fichier actif est **`src/proxy.js`**, avec un export nommé `proxy`. Toute mention de `middleware.js` dans une procédure est obsolète (voir section 7).
> 2. **La procédure d'« extraction contrôlée » avec `rm -rf src public` a été supprimée.** Elle est remplacée par une synchronisation `rsync` avec exclusions explicites (section 2). Le `rm -rf` était dangereux : sur un patch cumulatif, il effaçait tous les fichiers que le zip ne refournit pas.

---

## 1. Structure o2switch

Le site utilise deux dossiers distincts sur le serveur o2switch :

| Dossier | Rôle |
|---|---|
| `/home/fulu7537/apps/maya-front-next` | Application Next.js **active** (code source, `node_modules`, build `.next`, `server.js`) |
| `/home/fulu7537/public_html` | Point d'entrée public, servi par **Passenger** |

Points clés :

- **Ne jamais extraire le zip de mise à jour directement dans `public_html`.** `public_html` n'est qu'un point d'entrée : il ne contient pas le code applicatif.
- Le fichier `.htaccess` de `public_html` pointe vers l'application active via la directive `PassengerAppRoot`, qui référence `/home/fulu7537/apps/maya-front-next`.
- Toute mise à jour de code se fait donc **dans `apps/maya-front-next`**, jamais dans `public_html`.

---

## 2. Procédure de mise à jour depuis un zip

### 2.1 Fichiers et dossiers à préserver impérativement

Ces éléments appartiennent au **serveur**, jamais au zip. Ils ne doivent être ni supprimés, ni écrasés, ni resynchronisés :

| Chemin | Contenu | Conséquence d'une perte |
|---|---|---|
| `.env.local` | Secrets de production (`ADMIN_SECRET`, SMTP, `EUROFINS_DOC_SECRET`…) | Sessions et jetons PDF forgeables ; envoi d'e-mails cassé |
| `server.js` | Verrou maintenance serveur + intégration Passenger | Site injoignable ou maintenance incontrôlable |
| `data/` | Fiches produit, **codes d'accès clients déjà distribués**, notes internes, identifiants admin | Codes clients perdus, irrécupérables |
| `private/` | **Rapports Eurofins authentiques** (`private/eurofins-docs/`) | Perte irréversible de documents d'analyse |
| `tmp/` | `restart.txt` de Passenger | Redémarrage applicatif à recréer |
| `public/uploads/products/` | Images produit téléversées par le client depuis le back-office | Illustrations de fiches perdues |
| `node_modules/` | Dépendances installées | Réinstallation longue et coûteuse sur mutualisé |
| `backups/` | Sauvegardes précédentes | Plus de retour arrière possible |

> ⚠️ **`public/uploads/products/` est le piège le moins évident** : il vit sous `public/`, donc une synchronisation naïve du dossier `public/` l'écrase avec le contenu du poste de développement. Il doit être exclu explicitement.

### 2.2 Étapes générales

1. Uploader le zip dans `/home/fulu7537` (jamais dans `public_html`, jamais directement dans `apps/maya-front-next`).
2. **Sauvegarder** l'application active (section 2.3).
3. Extraire le zip dans un **dossier de transit**, jamais directement sur l'application (section 2.4).
4. Synchroniser par `rsync` **en mode simulation d'abord**, puis réellement (section 2.5).
5. Rebuilder (section 4) puis redémarrer Passenger (section 5).
6. Contrôler (section 8), puis nettoyer le dossier de transit.

### 2.3 Sauvegarde (obligatoire, avant tout)

```bash
cd /home/fulu7537
mkdir -p backups
tar -czf backups/maya-front-next_AVANT_UPDATE_$(date +%Y%m%d_%H%M%S).tar.gz \
  -C apps/maya-front-next \
  --exclude='./node_modules' \
  --exclude='./.next/cache' \
  .
ls -lh backups/ | tail -3
```

**Ne pas continuer** tant que l'archive n'apparaît pas avec une taille plausible.

### 2.4 Extraction dans un dossier de transit

Le zip n'est **jamais** extrait directement sur l'application : il est d'abord ouvert à côté, ce qui permet de l'inspecter avant qu'il ne touche quoi que ce soit.

```bash
cd /home/fulu7537
rm -rf staging-update && mkdir -p staging-update
unzip -q -o update-mayalabdel-vXX.zip -d staging-update

# Contrôle de sécurité — doit ne RIEN retourner :
find staging-update \( -name '.env*' -o -name 'server.js' -o -name '*.zip' \) -print
find staging-update -type d \( -name 'data' -o -name 'private' -o -name 'tmp' \
  -o -name 'node_modules' -o -name '.next' -o -name '.git' -o -name '_deploy_*' \) -print
find staging-update -path '*/public/uploads/*' -print

# Aperçu de ce que le zip apporte réellement :
find staging-update -type f | wc -l
du -sh staging-update
```

Si l'un de ces contrôles retourne quelque chose, **arrêter** : le zip a été mal fabriqué. Ne pas le corriger à la main sur le serveur — le refaire côté poste de développement.

### 2.5 Synchronisation par `rsync`

```bash
cd /home/fulu7537

RSYNC_EXCLUDES=(
  --exclude='.env.local'
  --exclude='.env*'
  --exclude='server.js'
  --exclude='data/'
  --exclude='private/'
  --exclude='tmp/'
  --exclude='backups/'
  --exclude='node_modules/'
  --exclude='.next/'
  --exclude='.git/'
  --exclude='public/uploads/'
  --exclude='_deploy_*/'
  --exclude='*.zip'
)

# 1) SIMULATION — obligatoire, à lire ligne par ligne avant d'aller plus loin
rsync -av --dry-run "${RSYNC_EXCLUDES[@]}" \
  staging-update/ apps/maya-front-next/

# 2) APPLICATION RÉELLE — seulement si la simulation ne montre que des fichiers attendus
rsync -av "${RSYNC_EXCLUDES[@]}" \
  staging-update/ apps/maya-front-next/
```

Notes importantes :

- **La barre oblique finale de `staging-update/` est significative.** Sans elle, rsync créerait un sous-dossier `apps/maya-front-next/staging-update/` au lieu de fusionner le contenu.
- **Pas de `--delete` sur un patch cumulatif.** Un patch ne contient que les fichiers modifiés ; `--delete` supprimerait tout le reste de l'application. Voir 2.6.
- Les exclusions font double emploi avec un zip correctement fabriqué (qui ne contient déjà aucun de ces chemins). C'est voulu : deux protections indépendantes valent mieux qu'une.

### 2.6 Le cas particulier de `--delete`

`--delete` ne se justifie **que** pour une livraison **complète** (le zip contient l'intégralité de `src/` et `public/`), jamais pour un patch. Même dans ce cas :

```bash
# À n'utiliser QUE sur une livraison complète, et TOUJOURS après un dry-run relu
rsync -av --delete --dry-run "${RSYNC_EXCLUDES[@]}" \
  staging-update/ apps/maya-front-next/
```

Relire la liste des `deleting …` **une par une**. Si `data/`, `private/`, `public/uploads/`, `.env.local` ou `server.js` y apparaissent, les exclusions sont mal écrites : **ne pas exécuter la commande réelle.**

En cas de doute, se passer de `--delete` : quelques fichiers orphelins sont un problème mineur, une suppression de `data/` ne l'est pas.

### 2.7 Nettoyage

```bash
cd /home/fulu7537 && rm -rf staging-update
```

À faire seulement après validation complète (section 8) — le dossier de transit permet de comparer en cas d'anomalie.

---

## 3. Configuration spéciale o2switch pour Next.js

Sur o2switch, le build Next.js peut échouer si trop de workers sont lancés en parallèle (ressources CPU/mémoire limitées côté hébergement mutualisé).

`next.config.mjs` **doit** contenir la configuration suivante :

```js
const nextConfig = {
  experimental: {
    cpus: 1,
    workerThreads: false,
  },
};
```

Cette configuration limite le build à un seul worker et évite les erreurs suivantes, observées sans cette limitation :

- `pthread_create: Resource temporarily unavailable`
- `SIGABRT`
- Blocage ou lenteur excessive sur l'étape « Collecting page data »

**Important** : `next.config.mjs` fait partie des fichiers remplacés à chaque mise à jour — vérifier après chaque déploiement que cette configuration est bien présente (section 11) :

```bash
grep -n "cpus" /home/fulu7537/apps/maya-front-next/next.config.mjs
```

---

## 4. Build production sur o2switch

Commande officielle de build, à exécuter dans `apps/maya-front-next` :

```bash
cd /home/fulu7537/apps/maya-front-next
source /home/fulu7537/nodevenv/apps/maya-front-next/22/bin/activate
npm install --omit=dev
rm -rf .next/cache
NEXT_TELEMETRY_DISABLED=1 npm run build -- --webpack
```

Règles à respecter :

- **Ne pas utiliser Turbopack** pour le build de production sur o2switch — utiliser explicitement `--webpack`.
- **Ne pas lancer `npm audit fix --force`** (risque de casser des dépendances/versions validées).
- **Ne pas supprimer `node_modules`** sans raison précise.

### Ce que doit afficher un build réussi

```
▲ Next.js 16.2.7 (webpack)
- Experiments (use with caution):
  · cpus: 1
✓ Compiled successfully
✓ Generating static pages using 1 worker (132/132)
ƒ Proxy (Middleware)
```

> ⚠️ **La ligne `ƒ Proxy (Middleware)` est un contrôle obligatoire.** Si elle est absente, `src/proxy.js` n'a pas été pris en compte : l'authentification admin et le mode maintenance ne fonctionneront pas, **sans aucun message d'erreur**. Voir section 7.

---

## 5. Redémarrage Passenger

Passenger redémarre l'application dès qu'il détecte un fichier `tmp/restart.txt` mis à jour :

```bash
cd /home/fulu7537/apps/maya-front-next
mkdir -p tmp
touch tmp/restart.txt
```

À exécuter après tout build (section 4) ou toute modification de `server.js`.

---

## 6. Mode maintenance

Il existe **deux niveaux** de maintenance sur le serveur, indépendants l'un de l'autre :

### A. `data/maintenance.json`

```json
{
  "enabled": true,
  "extraPaths": []
}
```

Contrôle la maintenance côté application Next.js. L'état est lu **à chaque requête** par `src/proxy.js`, via la route `/api/maintenance-state` (le proxy tourne en Edge Runtime et n'a pas accès à `fs`). Il vaut donc pour **tous** les visiteurs, pas seulement pour le navigateur de l'administrateur.

Comportement :

- visiteur non connecté + maintenance active → redirection vers `/maintenance`, sauf chemins autorisés ;
- **administrateur connecté → accès complet à tout le site**, la porte est court-circuitée ;
- maintenance inactive → site normal.

### B. `server.js`

```js
const MAINTENANCE_ENABLED = true;
```

**Point important** : tant que `MAINTENANCE_ENABLED` vaut `true` dans `server.js`, le site reste protégé **même si `data/maintenance.json` est modifié**. `server.js` a la priorité — c'est un verrou de niveau serveur, au-dessus de la logique applicative.

### ⚠️ Les deux listes de chemins autorisés doivent rester cohérentes

`src/proxy.js` (constante `ALWAYS_ALLOWED`) et `server.js` (constante `ALLOWED_PATHS`) maintiennent **chacun leur propre liste** de chemins accessibles pendant la maintenance. Elles ont divergé.

`ALWAYS_ALLOWED` dans `src/proxy.js` contient aujourd'hui :

```
/maintenance  /admin  /api/  /  /residence  /elegance-origines
/correspondance-privee  /reception-mails-correspondance-privee  /heritage
/sitemap.xml  /robots.txt
```

`ALLOWED_PATHS` dans `server.js`, d'après la dernière version documentée, ne contient **ni** `/heritage`, **ni** `/sitemap.xml`, **ni** `/robots.txt`, **ni** `/videos`, `/docs`, `/sound-design`.

Conséquence : **tant que `MAINTENANCE_ENABLED = false`, aucun effet.** Mais si la maintenance serveur est réactivée, ces routes tomberont alors même que le proxy les autorise — et les moteurs de recherche perdront l'accès au sitemap et au robots.txt.

**À faire lors de la prochaine intervention serveur** : relire `server.js` et aligner `ALLOWED_PATHS` sur `ALWAYS_ALLOWED`.

---

## 7. Le proxy Next.js 16 — anciennement `middleware.js`

### Ce qui a changé

Next.js 16 a renommé la convention « middleware » en « proxy » (voir <https://nextjs.org/docs/messages/middleware-to-proxy>) :

| Avant (Next ≤ 15) | Maintenant (Next 16) |
|---|---|
| `middleware.js` à la racine du projet | **`src/proxy.js`** (même niveau que `src/app`) |
| `export function middleware(request)` | `export async function proxy(request)` |

**Ce renommage n'est pas cosmétique.** Tant que le fichier s'appelait `middleware.js`, Next 16 ne l'exécutait **jamais** — sans erreur, sans avertissement, silencieusement ignoré. L'authentification admin et le mode maintenance étaient donc inertes. Le bug a été découvert pendant la mise en place du routing par locale.

### Conséquences pratiques

- Toute procédure de ce document ou d'un LISEZMOI qui mentionne `middleware.js` est **périmée**. En particulier, l'ancienne ligne `rm -f middleware.js` de la procédure d'extraction contrôlée n'a plus d'objet.
- Un fichier `middleware.js` peut subsister à la racine de l'application sur le serveur, hérité d'un déploiement pré-Next-16. Il est **inerte** (Next 16 l'ignore), donc sans danger, mais trompeur. Vérification :
  ```bash
  ls -la /home/fulu7537/apps/maya-front-next/middleware.js 2>/dev/null && \
    echo "ATTENTION : fichier hérité et inerte — ne pas l'éditer, c'est src/proxy.js qui compte"
  ls -la /home/fulu7537/apps/maya-front-next/src/proxy.js
  ```
- Après chaque build, contrôler la présence de la ligne `ƒ Proxy (Middleware)` dans la sortie (section 4).

### Le matcher et les assets statiques

`src/proxy.js` se termine par :

```js
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|images|fonts|audio|videos|docs|sound-design).*)"],
};
```

**Tous les sous-dossiers d'assets servis depuis `public/` doivent figurer dans cette exclusion**, sous peine d'être interceptés par next-intl et réécrits avec un préfixe de locale (`/audio/lonely-bee.mp3` → `/fr/audio/lonely-bee.mp3`, qui n'existe pas). Le symptôme est un **404 silencieux** côté `<audio>`/`<video>` : aucune erreur visible, juste un son ou une vidéo qui ne joue pas.

C'était la cause du son de l'abeille inaudible sur la page maintenance et de la vidéo fleur/abeille invisible sur la page résidence — un seul et même bug, pas deux.

> **Règle à retenir : si `public/` gagne un nouveau sous-dossier d'assets, il doit être ajouté au matcher.** Vérifier aussi `ALWAYS_ALLOWED` et `ALLOWED_PATHS` (section 6) si ces assets doivent rester accessibles en maintenance.

Test de validation après déploiement :

```bash
curl -I https://www.mayalabdel.com/audio/bee-hive.mp3   # doit répondre 200, content-type: audio/mpeg
curl -I https://www.mayalabdel.com/videos/endemic-black-bee.mp4
```

---

## 8. Tests après déploiement

```bash
curl -I https://www.mayalabdel.com/
curl -I https://www.mayalabdel.com/residence
curl -I https://www.mayalabdel.com/heritage
curl -I https://www.mayalabdel.com/admin/login
curl -I https://www.mayalabdel.com/robots.txt
curl -I https://www.mayalabdel.com/sitemap.xml
curl -I https://www.mayalabdel.com/audio/bee-hive.mp3
curl -I https://www.mayalabdel.com/api/admin/products      # doit répondre 401
curl -I https://www.mayalabdel.com/admin/gestion           # doit rediriger vers /admin/login
```

### Attention aux URL de langue

Le routing par locale utilise `localePrefix: "as-needed"` : **la langue par défaut (français) n'a pas de préfixe**.

- ✅ `https://www.mayalabdel.com/residence` — français
- ✅ `https://www.mayalabdel.com/en/residence` — anglais
- ❌ `https://www.mayalabdel.com/fr/residence` — **n'existe pas**

Le domaine canonique est **`www.mayalabdel.com`** (constante `SITE_URL` dans `src/lib/seo.js`). Vérifier que `mayalabdel.com` redirige bien vers `www` et `http` vers `https`, sinon les URL sont dupliquées pour les moteurs de recherche.

### État attendu pendant maintenance

| Route | Code attendu |
|---|---|
| `/` | `302` vers `/maintenance` (visiteur non connecté) |
| `/maintenance` | `200` |
| `/residence`, `/heritage`, `/elegance-origines` | `200` (dans `ALWAYS_ALLOWED`) |
| `/robots.txt`, `/sitemap.xml` | `200` |
| `/admin/login` | `200` |
| `/audio/bee-hive.mp3` | `200` |
| tout le site, **admin connecté** | `200` |

---

## 9. Retirer la maintenance

Pour ouvrir le site au public, désactiver la maintenance aux **deux niveaux** (section 6) puis redémarrer Passenger :

```bash
cd /home/fulu7537/apps/maya-front-next

cat > data/maintenance.json <<'EOF'
{
  "enabled": false,
  "extraPaths": []
}
EOF

python3 - <<'PY'
from pathlib import Path
p = Path("server.js")
s = p.read_text()
s = s.replace("const MAINTENANCE_ENABLED = true;", "const MAINTENANCE_ENABLED = false;")
p.write_text(s)
print("Maintenance serveur désactivée dans server.js")
PY

mkdir -p tmp
touch tmp/restart.txt
```

Puis tester (section 8).

---

## 10. Email contact@mayalabdel.com

### À faire

- Configurer dans cPanel o2switch un **redirecteur** :
  `contact@mayalabdel.com` → `mayalabdel@gmail.com`
- **Objectif** : tout message envoyé à `contact@mayalabdel.com` doit arriver sur `mayalabdel@gmail.com`.
- **Raison** : `contact@mayalabdel.com` est affiché publiquement, notamment sur LinkedIn.

### Variables d'envoi — contrôle sans exposer les valeurs

```bash
grep -oE '^[A-Z_0-9]+=' /home/fulu7537/apps/maya-front-next/.env.local | tr -d '='
```

Cette commande liste **les noms** des variables présentes, jamais leurs valeurs. Doivent y figurer : `ADMIN_EMAIL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `NEXT_PUBLIC_BASE_URL`, `ADMIN_SECRET`, `EUROFINS_DOC_SECRET`.

Sans `ADMIN_EMAIL` ni `SMTP_*`, la réinitialisation de mot de passe affiche « envoyé » **sans rien envoyer**. C'est aussi pour cette raison que la double authentification admin ne doit pas être livrée avant preuve d'un envoi réel abouti en production : elle repose sur les mêmes variables, et l'activer sans envoi opérationnel verrouille le client hors de son back-office sans recours.

---

## 11. Checklist après chaque mise à jour

- [ ] Sauvegarde `tar.gz` créée et de taille plausible (2.3)
- [ ] Contrôles du dossier de transit tous vides (2.4)
- [ ] `rsync --dry-run` relu ligne par ligne (2.5)
- [ ] `.env.local`, `server.js`, `data/`, `private/`, `tmp/`, `public/uploads/products/` intacts :
      ```bash
      cd /home/fulu7537/apps/maya-front-next
      ls -la .env.local server.js
      ls data/ && ls private/eurofins-docs/ | wc -l && ls public/uploads/products/ | wc -l
      ```
- [ ] `next.config.mjs` contient toujours `cpus: 1` et `workerThreads: false` (section 3)
- [ ] `src/proxy.js` présent (section 7)
- [ ] Build webpack `exit 0`, 132/132 pages, ligne `ƒ Proxy (Middleware)` présente (section 4)
- [ ] Passenger redémarré (section 5)
- [ ] Tests HTTP de la section 8 conformes
- [ ] Audio et vidéo servis en 200 (section 7)
- [ ] Dossier de transit supprimé (2.7)

---

## 12. Notes importantes

- Ne jamais mettre de mot de passe réel dans la documentation.
- Ne jamais committer `.env.local`.
- `server.js` est un fichier **critique** o2switch (verrou de maintenance, Passenger) — toute modification doit être suivie d'un redémarrage Passenger (section 5).
- **Ne jamais fabriquer un zip en archivant la racine du projet.** Le dossier `public/` pèse à lui seul environ 1,2 Go (dont ~700 Mo de vidéos jamais référencées), et la racine contient d'anciennes archives de livraison et les dossiers `_deploy_v15` à `_deploy_v18`. Une archive V23 fabriquée ainsi a atteint **7,98 Go** et n'a jamais pu être téléversée. Un patch cumulatif correct pèse une dizaine de mégaoctets.
- Contrôler systématiquement la taille d'un zip avant envoi : au-delà de 50 Mo pour un patch, le périmètre a dérapé.
- Ne jamais supprimer les rapports Eurofins authentiques de `private/eurofins-docs/`.

---

## 13. Déploiement depuis Windows (PowerShell 7 + SSH) — procédure V5.4 (11/12/2026)

Elle reprend la méthode sécurisée du déploiement Termux du 10/12/2026.

**Accès** : alias SSH local `mayalabdel`, défini dans `~/.ssh/config` sur le poste et jamais dans le dépôt.
- La clé est dédiée et protégée ; son contenu ne doit jamais être affiché.
- `StrictHostKeyChecking` n'est jamais désactivé.
- L'adresse IP publique du poste doit être autorisée côté o2switch.

Test de connexion :

```powershell
ssh -o BatchMode=yes -o ConnectTimeout=10 mayalabdel "whoami; hostname; pwd"
```

**Node sur le serveur** : il n'est pas dans le PATH. Utiliser le `bin/` de l'environnement Node de l'application (version 22).

**État vérifié le 11/12/2026** (audit en lecture seule) :
- connexion SSH par clé : OK ;
- Node v22.24.0 / npm 10.9.9 ;
- BUILD_ID en ligne : `2C-lo4MzJBYiEzl7i4REK` (V5.4, 10/12 23:25) ;
- maintenance : `enabled: false` ;
- sauvegardes `AVANT_TERMUX_V53` et `AVANT_V54` présentes, empreintes SHA-256 conformes ;
- environ 16 Go de sauvegardes et 1,1 Go de livraisons ;
- `/admin/gestion` non authentifié : HTTP 307 vers la connexion.

### Étapes de chaque déploiement

1. Vérifier la branche autorisée et `git status` : arbre propre, sauf les fichiers locaux connus.
2. Lancer les tests fonctionnels et de régression (`test:gestion`, `gpsgm`, `auth`, maintenance, surveillance).
3. Faire un build local complet : `npm run build -- --webpack`.
4. Faire les commits et le push incrémentaux sur la branche autorisée.
5. Sauvegarder le serveur dans `~/backups/`, avec horodatage : `maya-front-next_AVANT_<VERSION>_<AAAAMMJJ-HHMMSS>.tar.gz`. Exclure `node_modules/` et `.next/cache/`.
6. Calculer la somme SHA-256 de la sauvegarde (fichier `.sha256`) et la contrôler avec `sha256sum -c`.
7. Créer un ZIP différentiel depuis Git : `git diff --name-only --diff-filter=ACMR <commit en ligne>..HEAD -- frontend/maya-front-next`. Ne jamais archiver la racine (voir § 12).
8. Vérifier le contenu du ZIP. Il ne doit contenir aucun `.env*`, `data/`, `private/`, `public/uploads/`, `server.js`, `node_modules/` ni sauvegarde. La taille doit être plausible (moins de 50 Mo).
9. Transférer le ZIP avec `scp` vers `~/deployments/<version>/`, avec son `.sha256` contrôlé à l'arrivée.
10. Extraire le ZIP dans un dossier temporaire de `~/deployments/`.
11. Lancer une simulation `rsync -av --dry-run` **sans `--delete`**, puis la relire ligne par ligne.
12. Vérifier les fichiers protégés : avant et après, `.env.local`, `data/`, `private/`, `public/uploads/`, `server.js`, `node_modules/` et la configuration Passenger doivent être inchangés.
13. **S'arrêter et attendre l'autorisation explicite du propriétaire.**
14. Installer le correctif (`rsync` réel, sans `--delete`).
15. Lancer le build Next.js sur o2switch (webpack, `NODE_OPTIONS=--max-old-space-size=4096`) et noter le nouveau BUILD_ID.
16. Redémarrer Passenger : `touch tmp/restart.txt`.
17. Faire les tests HTTP et fonctionnels en ligne, en espaçant les requêtes (limite 429).
18. Vérifier les six langues (FR, EN, AR, ZH, JA, KO).
19. Rédiger le bilan et le journal de déploiement (version, commits, BUILD_ID, sauvegarde, contrôles).

**Mise à jour du 14/12/2026 (V9)** :
- **Adresse IP du poste** : quand le port 22 ne répond plus alors que HTTPS fonctionne, l'adresse IP publique du poste a changé. Dimitri l'autorise de nouveau dans le pare-feu SSH de cPanel. On ne régénère pas la clé, et on ne désactive jamais la vérification de l'identité du serveur.
- **Build sans activer l'environnement** : `export PATH=~/nodevenv/apps/maya-front-next/22/bin:$PATH`, puis `npm run build`. Aucun `npm install` si `package*.json` sont inchangés.
- **Copie de `.next`** avant le build (`cp -a .next ~/deployments/<version>/next_avant`), pour un retour arrière immédiat si le build échoue.
- **Base commerciale `data/commerce.sqlite`** (mode WAL, droits 600) :
  - elle est protégée comme le reste de `data/` : jamais transférée, jamais écrasée ;
  - sauvegarde cohérente : `VACUUM INTO '~/backups/commerce/commerce_<horodatage>.sqlite'` depuis `node:sqlite`, puis `sha256sum` et `chmod 600` ;
  - ne jamais copier le seul fichier `.sqlite` pendant que l'application écrit, car le WAL ne serait pas inclus ;
  - restauration : application arrêtée ou opérations verrouillées, copie de la sauvegarde vers `data/commerce.sqlite`, suppression des fichiers `-wal` et `-shm` périmés, `touch tmp/restart.txt`.

**Mise à jour du 16/12/2026 (V10-00)** :
- Nouvelle adresse IP du poste autorisée par Dimitri dans cPanel (port 22, connexions entrante et sortante). Vérification : `ssh mayalabdel 'echo test_connexion'` → `test_connexion`, par clé, avec la vérification de l'identité du serveur toujours active. Aucune clé régénérée.
- L'autorisation IP s'ajoute aux protections existantes sans en remplacer aucune : authentification par clé, mots de passe, codes temporaires, limitations, verrou commercial et protections applicatives restent en place.
- Contrôle à faire au début de chaque reprise : comparer les sources en ligne avec le dernier commit déployé (empreintes de fichiers). Le 16/12, un correctif installé directement sur le serveur à 17 h 18 (hors Git) a été détecté de cette façon ; voir `docs/REGISTRE_V10.md` § 1.

**Point d'attention** : le `.htaccess` du dossier racine du domaine contient des directives Passenger en double. Deux lignes rassemblent plusieurs directives sur une seule ligne. Le site fonctionne : ne rien modifier sans accord. Il faudra les examiner lors d'une intervention autorisée sur la configuration.

**Images** : après déploiement, contrôler l'image servie (taille et SHA-256) pour détecter une ancienne copie dans le dossier racine du domaine ou un cache (voir § 49 du registre V5, image Endemic Cinnamon Honey).

---

## 13. Deployment from Windows (PowerShell 7 + SSH) — English summary

- Uses the local SSH alias `mayalabdel` (key-based; host-key checking always on). It was verified read-only on 11/12/2026:
  - Node v22.24.0;
  - live BUILD_ID `2C-lo4MzJBYiEzl7i4REK`;
  - maintenance off;
  - V5.3 and V5.4 backups present, with matching SHA-256.
- The 19 steps are:
  - checks, tests, local build, commit and push;
  - a timestamped server backup with its SHA-256;
  - a Git-based differential ZIP, inspected, then sent by scp and extracted to a temporary folder;
  - an `rsync --dry-run` **without `--delete`** and a check of the protected files;
  - **then wait for the owner's approval**;
  - then install, build on the server, restart Passenger, run the online and six-language checks, and write the deployment log.
- **Update (14 Dec 2026, V9):**
  - When SSH times out but HTTPS works, the PC's public IP has changed: the owner re-authorizes it in cPanel. Never regenerate keys or turn off host-key checking.
  - Build with the app's Node on the PATH, without activating the environment.
  - Copy `.next` aside before building.
  - Back up the commerce SQLite database with `VACUUM INTO` (WAL-safe), never by copying the file while the app writes.
- **Update (16 Dec 2026, V10-00):**
  - The PC's new public IP was authorized in cPanel (port 22, inbound and outbound); `ssh mayalabdel 'echo test_connexion'` works with key auth and host-key checking on. No key was regenerated.
  - The IP rule adds to the existing protections and replaces none of them.
  - At every restart of work, compare the live sources with the last deployed commit (file hashes). On 16 Dec this revealed a patch installed directly on the server at 17:18, outside Git (see `docs/REGISTRE_V10.md` § 1).

