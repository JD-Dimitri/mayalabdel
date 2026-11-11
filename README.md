# Maya l'abdel® — Luxury Honey

Site vitrine multilingue de **Maya l'abdel®**, miels d'exception de l'île de la Réunion.
Production : [www.mayalabdel.com](https://www.mayalabdel.com)

*[English version below](#english)*

---

## Stack

| Partie | Technologie |
|---|---|
| Frontend | Next.js 16 (App Router, Turbopack), React 19, Tailwind CSS 4, next-intl |
| Langues | FR · EN · AR (RTL) · ZH · JA · KO |
| Backoffice | `/admin` — gestion produits, codes d'accès, documents Eurofins |
| E-mails | Nodemailer (SMTP o2switch) |
| Backend API | Symfony 8.1 (PHP ≥ 8.4), Symfony Mailer, NelmioCors |
| Hébergement | o2switch (Node.js via cPanel) |

## Structure

```
frontend/maya-front-next/   Application Next.js (site + admin + routes API)
  src/app/[locale]/         Pages publiques localisées
  src/app/admin/            Backoffice
  src/app/api/              Routes API (contact, admin, produits…)
  src/data/translations.js  Textes des 6 langues
  public/                   Images, vidéos, polices
backend/maya-back-symfony/  API Symfony (formulaire de contact)
docs/                       Documentation technique et déploiement
```

## Installation locale

### Frontend

```bash
cd frontend/maya-front-next
npm install
cp .env.local.example .env.local   # puis renseigner les valeurs
npm run dev                         # http://localhost:3000
```

> `npm run dev` doit être lancé **dans `frontend/maya-front-next`**, pas dans `frontend/` ni à la racine.

### Backend Symfony

```bash
cd backend/maya-back-symfony
composer install
php -S 127.0.0.1:8000 -t public     # PHP 8.4 minimum
```

## Formulaire de contact

- Adresse publique affichée partout : **contact@mayalabdel.com**
- Les messages sont livrés dans la boîte **mayalabdel@gmail.com**
- L'expéditeur technique est toujours `contact@mayalabdel.com` (compte SMTP o2switch) ; l'adresse du visiteur est placée en `Reply-To`. On n'envoie jamais avec un `From` Gmail depuis o2switch (sinon SPF/DMARC échouent et le message est traité comme usurpation).
- Sans `SMTP_HOST` en local, les messages sont seulement écrits dans `data/sent-emails.log`.

### Tester avec Postman

`POST http://localhost:3000/api/contact` (Next.js) ou `POST http://127.0.0.1:8000/api/contact` (Symfony)
Body → **form-data** :

| Clé | Exemple | Requis |
|---|---|---|
| `prenom` | Jean | oui |
| `nom` | Dupont | oui |
| `email` | jean@example.com | oui |
| `message` | Bonjour… | oui |
| `profil` | Particulier | non |
| `contexte` | Commande | non |
| `lang` | fr | non (Next uniquement) |

Réponse attendue : `200 {"ok":true}`.

## Scripts

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm run build` | Build de production |
| `npm run start` | Lance le build |
| `npm run lint` | ESLint |

## Variables d'environnement

Voir [`frontend/maya-front-next/.env.local.example`](frontend/maya-front-next/.env.local.example). Les fichiers `.env*` réels, identifiants admin, codes d'accès et documents Eurofins ne sont **jamais** versionnés.

---

<a id="english"></a>

## English

Multilingual showcase website for **Maya l'abdel®**, premium honeys from Réunion Island.

- **Frontend**: Next.js 16, React 19, Tailwind CSS 4, next-intl, 6 languages (FR, EN, AR, ZH, JA, KO)
- **Backend**: Symfony 8.1 API (PHP ≥ 8.4) for the contact form
- **Hosting**: o2switch

**Run locally**

```bash
cd frontend/maya-front-next && npm install && npm run dev      # http://localhost:3000
cd backend/maya-back-symfony && composer install && php -S 127.0.0.1:8000 -t public
```

**Contact form**: public address `contact@mayalabdel.com`, delivered to `mayalabdel@gmail.com`. Mail is always sent *from* `contact@mayalabdel.com` through o2switch SMTP, with the visitor in `Reply-To`. Test it with a `POST /api/contact` request using `form-data` fields `prenom`, `nom`, `email`, `message` (see table above).

---

© Maya l'abdel® — Tous droits réservés / All rights reserved.
