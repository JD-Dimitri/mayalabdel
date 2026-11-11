# Tutoriels techniques — Maya l'Abdel®

Chaque section reprend une technique utilisée dans le projet (voir `docs/MODIFICATIONS_FRONTEND.md` pour le détail de chaque page concernée) et la démontre sur un **mini-projet générique et autonome** — un simple carré (`carre.png`, ou un `<div>` coloré si l'image n'existe pas) dans une `<div>`, indépendant de l'abeille ou de la vidéo du site. Objectif : pouvoir réutiliser la technique ailleurs sur le site sans deviner comment l'adapter.

Chaque exemple est un composant React ("use client") autonome, copiable tel quel dans `src/components/ui/` pour être testé.

---

## 1. Animer un objet (déplacement, rotation)

**Où sur le site :** le battement d'ailes de l'abeille (`beeWiggle`, rotation ±18°) et son déplacement d'un point à un autre (`transition: left/top`).

**Deux outils CSS différents, à ne pas confondre :**

- `@keyframes` + `animation` → mouvement **répétitif et autonome** (ex. un battement d'ailes en boucle). Démarre seul, tourne en continu, ne dépend pas d'un changement d'état React.
- `transition` sur `left`/`top` (ou `transform`) → mouvement **d'un point A vers un point B**, déclenché par un changement de style (donc par un changement d'état React). Une seule fois, pas de boucle.

### Exemple : un carré qui tourne sur lui-même ET se déplace au clic

```jsx
"use client";

import { useState } from "react";

export default function SpinningSquareDemo() {
  const [moved, setMoved] = useState(false);

  return (
    <div
      onClick={() => setMoved((v) => !v)}
      style={{ position: "relative", width: 300, height: 200, background: "#000", cursor: "pointer" }}
    >
      <img
        src="/images/carre.png"
        alt=""
        aria-hidden="true"
        className="spin-square"
        style={{
          position: "absolute",
          left: moved ? "70%" : "10%",
          top: "40%",
          width: 40,
          height: 40,
          transition: "left 1.2s ease-in-out", // le déplacement (A -> B)
        }}
      />

      <style>{`
        @keyframes spinSquare {
          0%, 100% { transform: rotate(-15deg); }
          50%      { transform: rotate(15deg); }
        }
        .spin-square {
          animation: spinSquare 0.8s ease-in-out infinite; /* la rotation (en boucle) */
        }
      `}</style>
    </div>
  );
}
```

### Points d'attention (bee.png → carre.png)

- **Ratio de l'image** : `bee.png` est rectangulaire (613×407, ~1,5:1) ; un carré est 1:1. Avec `object-fit: contain`, ça ne casse rien visuellement, mais si vous fixez `width` sans `height` (ou l'inverse), le rendu ne sera pas symétrique comme pour un carré. Toujours fixer `width` **et** `height`, ou une seule des deux avec `object-fit: contain`.
- **Chemin de l'image** : les assets du site vivent dans `public/images/...` et sont référencés depuis la racine (`/images/...`), jamais avec `import`. Un nouvel asset générique (`carre.png`) devrait suivre le même rangement, ex. `public/images/ui/carre.png`.
- **`animation` ne peut pas être "figée à mi-course" facilement** — voir section 3 ci-dessous si vous devez la mettre en pause exactement là où elle en est.
- **`transition` ne joue que si l'élément est déjà monté** avec un premier style, puis qu'on change ce style *après* — deux `setState` dans le même rendu ne suffisent pas, il faut un délai (`setTimeout`, même de 0-50ms) entre le montage et le changement de position pour laisser le navigateur peindre la position de départ.

---

## 2. Cycle multi-états sur un bouton (lecture / pause / stop)

**Où sur le site :** le bouton rond abeille de la page maintenance (`cycleBee`), le cadre média de la page Résidence (`InteractiveMediaFrame`).

**Principe** : un seul état numérique (ou une chaîne) qui avance d'une valeur à chaque clic, avec un `switch`/`if` qui déclenche une action différente à chaque valeur, et revient à 0 pour boucler.

### Exemple générique

```jsx
"use client";

import { useState } from "react";

export default function ThreeStateButtonDemo() {
  const [stage, setStage] = useState(0); // 0 = idle · 1 = playing · 2 = paused

  function handleClick() {
    if (stage === 0) {
      setStage(1); // démarre
      return;
    }
    if (stage === 1) {
      setStage(2); // met en pause
      return;
    }
    setStage(0); // stop, prêt à redémarrer
  }

  const label = stage === 0 ? "Démarrer" : stage === 1 ? "Pause" : "Stop";

  return (
    <button type="button" onClick={handleClick}>
      {label} (état actuel : {stage})
    </button>
  );
}
```

### Points d'attention

- **Un seul état source de vérité** (`stage`), jamais plusieurs booléens séparés (`isPlaying`, `isPaused`, `isStopped`) qui pourraient se contredire entre eux.
- Toujours prévoir **ce qui doit être nettoyé** à chaque transition (timers en cours, sons, animations) — voir section 4 (minuteries en cascade) : chaque changement d'état doit couper ce que l'état précédent avait lancé.
- Si le cycle pilote un `<audio>`/`<video>`, penser à `try/catch` autour de `.play()` : les navigateurs peuvent refuser la lecture (permissions, autoplay policy) et une erreur non interceptée y casserait le reste du gestionnaire de clic.

---

## 3. Figer une animation/transition CSS en cours

**Où sur le site :** le clic 2 sur le bouton abeille de la page maintenance (`pauseBeeSequence`) — l'abeille se fige exactement là où elle est, même si elle est en plein mouvement.

**Le piège** : l'état React (`left`/`top` stockés dans un `useState`) ne reflète que la **dernière valeur demandée**, pas la position réelle affichée à l'écran si une transition CSS est en cours (elle peut mettre 1 à 2 secondes à l'atteindre). Pour figer "là où c'est visuellement", il faut lire la position **réelle** du DOM.

### Exemple générique

```jsx
"use client";

import { useRef, useState } from "react";

export default function FreezeInPlaceDemo() {
  const squareRef = useRef(null);
  const [pos, setPos] = useState({ left: "10%", top: "40%", durationMs: 3000 });
  const [running, setRunning] = useState(false);

  function start() {
    setRunning(true);
    setPos({ left: "80%", top: "40%", durationMs: 3000 }); // lance une longue transition
  }

  function freeze() {
    const rect = squareRef.current?.getBoundingClientRect();
    if (!rect) return;
    // Position RÉELLE à l'instant T, pas la position cible théorique.
    setPos({ left: `${rect.left}px`, top: `${rect.top}px`, durationMs: 0 });
    setRunning(false);
  }

  return (
    <div style={{ position: "relative", width: "100%", height: 200, background: "#000" }}>
      <img
        ref={squareRef}
        src="/images/carre.png"
        alt=""
        style={{
          position: "absolute",
          width: 30,
          height: 30,
          left: pos.left,
          top: pos.top,
          transition: `left ${pos.durationMs}ms linear`,
        }}
      />
      <button type="button" onClick={start} disabled={running}>Lancer</button>
      <button type="button" onClick={freeze} disabled={!running}>Figer ici</button>
    </div>
  );
}
```

### Points d'attention

- `getBoundingClientRect()` renvoie des coordonnées **relatives à la fenêtre** (viewport), pas au parent. Si votre élément est positionné en `absolute` par rapport à un parent, il faut soustraire la position du parent (`parentRect.left`) — sur le site, l'abeille utilise `position: fixed`, donc les coordonnées viewport sont directement utilisables sans conversion.
- `durationMs: 0` est indispensable au moment du gel : sans ça, le navigateur **retransitionnerait** vers la position "figée" au lieu d'y être instantanément (petit à-coup visible).
- Cette technique ne fonctionne que pour des `transition` (interpolation A→B). Une `animation` en boucle (`@keyframes ... infinite`) se met en pause bien plus simplement avec `animation-play-state: paused` — inutile de lire le DOM dans ce cas.

---

## 4. Chorégraphie à étapes (minuteries en cascade)

**Où sur le site :** `runBeeSequence` (maintenance) et la séquence à 6 positions de la page Résidence.

**Principe** : chaque étape se termine par un `setTimeout` qui déclenche l'étape suivante, avec une durée qui correspond à **la durée de la transition CSS qu'elle vient de déclencher** (jamais une durée arbitraire — sinon l'étape suivante démarre soit trop tôt, en interrompant visuellement la précédente, soit trop tard, avec un temps mort).

### Exemple générique : un carré qui visite 3 points puis s'arrête

```jsx
"use client";

import { useRef, useState } from "react";

const WAYPOINTS = [
  { left: "10%", top: "20%", holdMs: 1200 },
  { left: "70%", top: "20%", holdMs: 1200 },
  { left: "40%", top: "70%", holdMs: 1200 },
];

export default function StepSequenceDemo() {
  const [index, setIndex] = useState(0);
  const [running, setRunning] = useState(false);
  const timerRef = useRef(null);

  function step(i) {
    setIndex(i);
    if (i < WAYPOINTS.length - 1) {
      timerRef.current = setTimeout(() => step(i + 1), WAYPOINTS[i].holdMs);
    } else {
      setRunning(false); // dernière étape atteinte, séquence terminée
    }
  }

  function start() {
    clearTimeout(timerRef.current);
    setRunning(true);
    step(0);
  }

  const point = WAYPOINTS[index];

  return (
    <div style={{ position: "relative", width: "100%", height: 220, background: "#000" }}>
      <img
        src="/images/carre.png"
        alt=""
        style={{
          position: "absolute",
          width: 26,
          height: 26,
          left: point.left,
          top: point.top,
          transition: "left 1s ease-in-out, top 1s ease-in-out",
        }}
      />
      <button type="button" onClick={start} disabled={running}>Lancer la séquence</button>
    </div>
  );
}
```

### Points d'attention

- **Toujours nettoyer les timers** à chaque redémarrage (`clearTimeout` avant de relancer) et au démontage du composant (`useEffect(() => () => clearTimeout(timerRef.current), [])`) — sinon une séquence précédente peut continuer à s'exécuter en fond et entrer en conflit avec la nouvelle.
- Si la séquence dépend de la position d'**autres éléments** de la page (comme l'abeille qui vise la rosace Élégance ou le logo), lire leur position **au moment de l'étape** (`ref.current.getBoundingClientRect()`), jamais à l'avance : sur mobile, un changement d'orientation ou un scroll peut invalider une position calculée trop tôt.
- Chaque étape doit vérifier que sa cible existe avant de continuer (`if (!rect) return;`) — un composant démonté en cours de route (changement de page) ne doit pas planter.

---

## 5. Cycle avec verrou temporel (séquence + fenêtre disponible)

**Où sur le site :** la page Résidence — 6 positions (5s/10 min selon la position) puis 20 minutes où la vidéo devient cliquable, puis retour à la séquence.

**Principe** : deux minuteries qui s'enchaînent, avec un booléen "verrouillé" qui change entre les deux, et un `useEffect` qui notifie un composant parent du changement (pour afficher un indicateur ailleurs sur la page).

### Exemple générique : un bouton verrouillé 5s, disponible 10s, en boucle

```jsx
"use client";

import { useEffect, useRef, useState } from "react";

export default function LockCycleDemo({ onLockedChange }) {
  const LOCK_MS = 5000;
  const AVAILABLE_MS = 10000;
  const [locked, setLocked] = useState(true);
  const timerRef = useRef(null);

  function startCycle() {
    clearTimeout(timerRef.current);
    setLocked(true);
    timerRef.current = setTimeout(() => {
      setLocked(false);
      timerRef.current = setTimeout(startCycle, AVAILABLE_MS);
    }, LOCK_MS);
  }

  useEffect(() => {
    startCycle();
    return () => clearTimeout(timerRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    onLockedChange?.(locked);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locked]);

  return (
    <button type="button" disabled={locked} onClick={() => alert("action !")}>
      {locked ? "Verrouillé" : "Disponible"}
    </button>
  );
}
```

### Points d'attention

- Le composant qui affiche l'indicateur (le petit point après « luxe » sur la page Résidence) **n'est pas forcément le même composant** que celui qui gère le verrou — d'où le callback `onLockedChange`, qui remonte l'information au parent (`src/app/residence/page.js`) via un `useState` miroir.
- Une action utilisateur (ex. un clic qui déclenche autre chose pendant la fenêtre "disponible") doit **réinitialiser le cycle immédiatement** (relancer `startCycle()`), pas attendre la fin naturelle du minuteur en cours — sinon deux minuteries tournent en parallèle et se marchent dessus.

---

## 6. Cadre média interactif (image/vidéo superposées)

**Où sur le site :** `src/components/ui/InteractiveMediaFrame.jsx`.

**Principe** : image et vidéo occupent **exactement le même espace** (`position: absolute; inset: 0`) dans un conteneur `position: relative`, et on bascule leur opacité (jamais leur présence dans le DOM) pour éviter tout saut de mise en page.

### Exemple générique minimal

```jsx
"use client";

import { useRef, useState } from "react";

export default function MediaFrameDemo({ imageSrc, videoSrc }) {
  const [playing, setPlaying] = useState(false);
  const videoRef = useRef(null);

  function toggle() {
    const video = videoRef.current;
    if (!playing) {
      video?.play()?.catch(() => {});
      setPlaying(true);
    } else {
      video?.pause();
      setPlaying(false);
    }
  }

  return (
    <div
      onClick={toggle}
      style={{ position: "relative", width: 300, height: 300, background: "#000", cursor: "pointer" }}
    >
      <img
        src={imageSrc}
        alt=""
        style={{
          position: "absolute", inset: 0, width: "100%", height: "100%",
          objectFit: "contain", opacity: playing ? 0 : 1, transition: "opacity 0.5s",
        }}
      />
      <video
        ref={videoRef}
        src={videoSrc}
        muted
        playsInline
        style={{
          position: "absolute", inset: 0, width: "100%", height: "100%",
          objectFit: "contain", opacity: playing ? 1 : 0, transition: "opacity 0.5s",
        }}
      />
    </div>
  );
}
```

### Points d'attention

- **Jamais `autoPlay`** sur la vidéo — sur mobile, les navigateurs bloquent la lecture automatique avec son ; la lecture doit toujours démarrer sur une interaction utilisateur (clic/tap).
- `object-fit: contain` préserve les proportions sans rogner (ajoute des bandes) ; `object-fit: cover` remplit tout l'espace en rognant l'excédent (voir section 7 pour un usage : zoomer une vidéo pour qu'elle "remplisse" mieux un cadre carré).
- Si l'image et la vidéo n'ont **pas le même ratio** (ex. une image carrée et une vidéo au format portrait 9:16), `object-fit: contain` peut laisser voir des bandes différentes selon l'état — c'est normal, mais à anticiper visuellement (fond de la même couleur des deux côtés, comme le fond noir ici).

---

## 7. Fondre un rectangle (image/vidéo) dans le fond de la page

**Où sur le site :** le cadre vidéo de la page Résidence (`.rf-media-video-mask` + `.rf-media-video-glow`).

**Principe** : deux effets combinés, tous deux en CSS pur, sans dupliquer le média :

1. Un **masque en dégradé radial** (`mask-image`) sur le média lui-même, qui rend ses propres pixels progressivement transparents vers les bords.
2. Un **halo flou** positionné juste derrière (un `<div>` avec un `background: radial-gradient(...)` et `filter: blur(...)`), plus grand que le cadre, pour adoucir encore la transition avec le fond.

### Exemple générique

```jsx
"use client";

export default function MeltIntoBackgroundDemo({ src }) {
  return (
    <div style={{ position: "relative", width: 260, height: 260, background: "#000" }}>
      <div
        aria-hidden="true"
        style={{
          position: "absolute", inset: "-25%",
          background: "radial-gradient(circle, rgba(217,163,95,0.14) 0%, transparent 60%)",
          filter: "blur(48px)",
        }}
      />
      <img
        src={src}
        alt=""
        style={{
          position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover",
          WebkitMaskImage: "radial-gradient(circle at center, #000 30%, transparent 86%)",
          maskImage: "radial-gradient(circle at center, #000 30%, transparent 86%)",
        }}
      />
    </div>
  );
}
```

### Points d'attention

- Le **fond du conteneur doit être de la même couleur** que la page environnante (ici noir des deux côtés) — le masque ne fait que révéler ce fond, il ne "crée" pas de fondu par magie.
- `mask-image` nécessite le préfixe `-webkit-` pour Safari (`WebkitMaskImage` en React/JS, ou `-webkit-mask-image` en CSS) — toujours dupliquer la propriété avec et sans préfixe.
- Plus le pourcentage de la zone "nette" (`#000 30%` dans l'exemple) est petit, plus l'effet de fondu est marqué, mais plus le sujet principal du média (ex. le centre d'une vidéo) risque d'être lui-même partiellement transparent — à équilibrer visuellement selon le cadrage du média.

---

## 8. Déclencher un événement après un temps de lecture estimé

**Où sur le site :** l'abeille qui apparaît dans la modale « Trésor de Bourbon » de la page Recherches Apicoles, une fois le texte "lu" (`LuxuryTextModal.jsx`).

**Principe** : pas de détection réelle du scroll ni de la position de l'œil du lecteur — une simple estimation : nombre de mots du texte ÷ vitesse de lecture moyenne (~200 mots/minute) = délai en millisecondes avant de déclencher l'événement.

### Exemple générique

```jsx
"use client";

import { useEffect, useMemo, useState } from "react";

const WORDS_PER_MINUTE = 200;

export default function ReadingTriggerDemo({ text }) {
  const [triggered, setTriggered] = useState(false);

  const delayMs = useMemo(() => {
    const wordCount = text.trim().split(/\s+/).filter(Boolean).length;
    return Math.round((wordCount / WORDS_PER_MINUTE) * 60000);
  }, [text]);

  useEffect(() => {
    const timer = setTimeout(() => setTriggered(true), delayMs);
    return () => clearTimeout(timer);
  }, [delayMs]);

  return (
    <div>
      <p>{text}</p>
      {triggered && <img src="/images/carre.png" alt="" style={{ width: 24 }} />}
    </div>
  );
}
```

### Points d'attention

- Cette estimation suppose que **le texte est déjà entièrement affiché** dès le montage (pas de "charger plus" progressif) — sinon le calcul du nombre de mots doit se refaire à chaque ajout de contenu.
- 200 mots/minute est une moyenne pour de la lecture silencieuse en français ; à ajuster si le texte est technique/dense (plus lent) ou très court (l'estimation devient peu fiable sur de très courts textes — mieux vaut alors un délai fixe minimum).
- Toujours nettoyer le `setTimeout` (`clearTimeout` dans le retour du `useEffect`) — si l'utilisateur ferme la modale avant la fin du délai estimé, l'événement ne doit pas se déclencher sur un composant démonté.

---

## 9. Texte de marque uniforme partout sur le site

**Où sur le site :** `src/components/ui/LogoText.jsx` (rendu du nom) + `src/components/ui/withBrand.jsx` (repérage dans une phrase).

**Principe** : au lieu de retaper "Maya l'abdel®" en dur à chaque endroit (avec le risque d'un style différent à chaque fois), un seul composant centralise le rendu, et un utilitaire le fait apparaître automatiquement partout où le texte source contient le marqueur exact — **peu importe sa position dans la phrase**.

### Exemple générique (marque quelconque dans un paragraphe)

```jsx
// src/components/ui/BrandName.jsx
export default function BrandName() {
  return <strong style={{ fontWeight: 700, fontStyle: "normal" }}>MaMarque™</strong>;
}
```

```jsx
// src/components/ui/withBrandName.jsx
import BrandName from "@/components/ui/BrandName";

const MARKER = "MaMarque™";

export default function withBrandName(text) {
  if (!text.includes(MARKER)) return text;
  const parts = text.split(MARKER);
  const result = [];
  parts.forEach((part, i) => {
    if (part) result.push(part);
    if (i < parts.length - 1) result.push(<BrandName key={i} />);
  });
  return result;
}
```

```jsx
// usage dans une page
{withBrandName("Bienvenue chez MaMarque™, votre partenaire de confiance.")}
```

### Points d'attention

- Le marqueur (`MARKER`) doit correspondre **au caractère près** (apostrophe simple `'` vs typographique `’`, espace insécable, etc.) au texte source dans les traductions — un bug rencontré sur le site venait justement d'une incohérence d'apostrophe entre `LogoText.jsx` et `translations.js`.
- Cette technique ne remplace **que le texte de marque affiché comme logo/titre** — jamais les mentions dans les textes juridiques (CGV, mentions légales) ni les métadonnées de page (`<title>`), qui doivent rester du texte brut.
- `withBrandName` retourne un **tableau de morceaux de texte + composants** : en React, les chaînes de caractères n'ont pas besoin de `key`, seuls les éléments (`<BrandName />`) en ont besoin — d'où le `key={i}` uniquement sur le composant, pas sur les fragments de texte.

---

## 10. Positionner un élément par rapport à un autre élément du DOM

**Où sur le site :** l'abeille qui vise la rosace Élégance, le logo, ou le bloc de texte (pour l'éviter) — partout où `getBoundingClientRect()` est utilisé sur une `ref`.

**Principe** : `getBoundingClientRect()` donne la position et la taille **réelles à l'instant présent** d'un élément, en coordonnées viewport — la seule façon fiable de positionner un élément `fixed`/`absolute` par rapport à un autre élément dont la position peut changer (responsive, langue, contenu dynamique).

### Exemple générique : un carré qui se positionne au-dessus d'un titre, sans jamais le recouvrir

```jsx
"use client";

import { useRef, useState } from "react";

export default function RelativePositionDemo() {
  const titleRef = useRef(null);
  const [pos, setPos] = useState(null);

  function moveAboveTitle() {
    const rect = titleRef.current?.getBoundingClientRect();
    if (!rect) return;
    setPos({ left: rect.left + rect.width / 2, top: rect.top - 20 }); // 20px de marge au-dessus
  }

  return (
    <div style={{ position: "relative" }}>
      <h2 ref={titleRef}>Un titre quelconque</h2>
      <button type="button" onClick={moveAboveTitle}>Positionner le carré</button>

      {pos && (
        <img
          src="/images/carre.png"
          alt=""
          style={{
            position: "fixed",
            left: pos.left,
            top: pos.top,
            width: 20,
            height: 20,
            transform: "translate(-50%, -50%)",
          }}
        />
      )}
    </div>
  );
}
```

### Points d'attention

- `position: fixed` + coordonnées de `getBoundingClientRect()` fonctionnent directement sans conversion (les deux sont en repère viewport). Avec `position: absolute`, il faut soustraire la position du parent positionné le plus proche.
- Toujours prévoir une **marge de sécurité** (ici 20px) plutôt que de coller exactement au bord d'un élément — les mesures de police peuvent légèrement varier entre navigateurs/OS.
- Recalculer la position **à chaque fois qu'elle est utilisée**, jamais une seule fois au montage : un changement de langue (texte plus long/court), de taille d'écran, ou un simple redimensionnement de fenêtre invalide un calcul figé.
