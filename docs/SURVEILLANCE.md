# Module Surveillance — `/admin/surveillance`

*Version française — English version below.*

## Objectif
Rendre visibles, dans l'espace d'administration uniquement, les images des caméras de surveillance installées dans les ruchers. Le propriétaire installe les caméras sur place (La Réunion). L'administrateur les crée et les configure à distance (Paris).

## Organisation (même structure que le module Gestion)
Onglets :
- **Vue en direct** : une tuile par caméra avec sa dernière image (actualisée toutes les 15 s), son statut et un lien vers le direct si un flux est déclaré.
- **Caméras** : ajout, modification, nouvelle clé, désactivation, suppression protégée (il faut saisir le nom exact de la caméra).
- **Images** : galerie filtrable par caméra, agrandissement, téléchargement, suppression.
- **Journal** : créations, nouvelles clés, premières images, suppressions.
- **Paramètres** : durée de conservation, nombre maximal d'images par caméra, délai avant le statut « silencieuse ».
- **Guide d'installation** : critères de choix du matériel, étapes sur place et à distance, sécurité.

Le module est accessible depuis le tableau de bord de l'administration (lien « Surveillance → »).

## Connexion des caméras (indépendante de la marque)
1. **Mode « envoi »** (recommandé). La caméra envoie une image JPEG à chaque détection ou à intervalle régulier :
   - adresse : `POST https://www.mayalabdel.com/api/surveillance/ingest/<identifiant de la caméra>` ;
   - clé secrète transmise par l'en-tête `Authorization: Bearer <clé>`, ou par `?key=<clé>` si la caméra ne sait pas envoyer d'en-tête ;
   - corps : l'image brute, ou un formulaire contenant un fichier.

   Aucun port n'est à ouvrir au rucher, donc ce mode fonctionne derrière une box 4G.
2. **Mode « flux »**. Une adresse `https://` de vidéo en direct (service du fabricant, flux HLS) est affichée dans la vue en direct.

## Sécurité
- Chaque caméra a sa propre clé. Elle est affichée une seule fois et conservée uniquement sous forme de hachage SHA-256. « Nouvelle clé » révoque l'ancienne.
- Les clés sont comparées en temps constant. Une erreur d'authentification donne toujours la même réponse, sans révéler si la caméra existe.
- Seuls les formats JPEG et PNG sont acceptés, vérifiés sur le contenu du fichier, avec 6 Mo au maximum.
- Limites d'envoi : 2 s minimum entre deux images d'une même caméra, et 120 envois par minute au maximum par adresse IP.
- Les images sont stockées dans `data/surveillance-images/`, hors du dossier public. Elles ne sont jamais publiées sur GitHub et jamais écrasées au déploiement.
- Les images ne sont servies qu'à l'administrateur connecté. Les adresses de flux doivent être en HTTPS.
- La réception des images reste ouverte pendant la maintenance, puisqu'elle passe par `/api`.

## Choix du matériel (recherche à faire)
Vérifier dans la fiche technique, avant l'achat :
- **connexion** : 4G (carte SIM) ou Wi-Fi avec un routeur 4G ;
- **alimentation** : solaire et batterie ;
- **envoi d'images** : HTTP(S) POST (« HTTP upload », « notification HTTP », « webhook »), ou à défaut FTP (évolution possible) ;
- **extérieur** : IP66/IP67, vision de nuit, détection de personne ;
- **réglages** : configurables à distance.

Un flux RTSP n'est pas lisible directement dans un navigateur. Il faut alors soit une passerelle, soit le service cloud du fabricant.

## Tests
`npm run test:surveillance` couvre :
- la clé : affichée une seule fois, mauvaises clés refusées, nouvelle clé qui révoque l'ancienne ;
- les formats refusés et l'anti-rafale ;
- les caméras désactivées et l'obligation du HTTPS pour les flux ;
- la conservation, l'absence de fichiers orphelins et la suppression protégée.

---

# Surveillance module — `/admin/surveillance` (EN)

**Purpose.** Show images from the apiary security cameras inside the admin area only. The owner installs the cameras on site (Reunion Island). The administrator creates and configures them remotely (Paris).

**Tabs** (same layout as the Gestion module):
- **Live view**: latest image per camera, refreshed every 15 s.
- **Cameras**: add, edit, new key, disable, protected delete.
- **Images**: gallery.
- **Log**.
- **Settings**: retention, maximum images per camera, delay before "silent".
- **Installation guide**.

**Camera connection** (works with any brand):
- **Push mode** (recommended): `POST https://www.mayalabdel.com/api/surveillance/ingest/<camera id>`, with `Authorization: Bearer <key>` or `?key=<key>`, and a JPEG body. No port has to be opened at the apiary, so it works behind a 4G router.
- **Stream mode**: an `https://` live URL.

**Security:**
- One key per camera, shown once and stored as a SHA-256 hash; "New key" revokes the old one.
- Keys are compared in constant time.
- Only JPEG and PNG are accepted, checked on the file content, 6 MB maximum.
- Rate limits: 2 s minimum between two images from the same camera, 120 uploads per minute per IP.
- Images are stored outside `public/` and served to the logged-in admin only. They are never pushed to GitHub and never overwritten by a deploy.

**Hardware checklist:**
- 4G or Wi-Fi with a 4G router;
- solar power and battery;
- HTTP(S) POST image upload (FTP as a fallback);
- IP66/67 rating, night vision, person detection;
- remote configuration.
