"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import LogoText from "@/components/ui/LogoText";
import { catmullRomToBezierPath, cumulativeDistances } from "@/lib/beeFlightPath";

const languages = [
  { code: "fr", label: "FR", flag: "/images/flags/fr.png" },
  { code: "en", label: "EN", flag: "/images/flags/en.png" },
  { code: "zh", label: "ZH", flag: "/images/flags/zh.png" },
  { code: "ar", label: "AR", flag: "/images/flags/ar.png" },
  { code: "ja", label: "JA", flag: "/images/flags/ja.png" },
  { code: "ko", label: "KO", flag: "/images/flags/ko.png" },
];

const texts = {
  fr: {
    dir: "ltr",
    brand: "Maya l’abdel",
    paragraph1: "La Maison se renouvelle.",
    paragraph2:
      "Chaque détail est repensé avec exigence,\ndans le respect de notre héritage.",
    thanks: "Merci de votre confiance.\nÀ très bientôt.",
    privateAccess: "Accéder à la correspondance privée.",
    residence: "Résidence",
    elegance: "Élégance\n& Origines",
  },

  en: {
    dir: "ltr",
    brand: "Maya l’abdel",
    paragraph1: "The Maison is renewing itself.",
    paragraph2:
      "Every detail is reimagined with rigor,\nin keeping with our heritage.",
    thanks: "Thank you for your trust.\nSee you very soon.",
    privateAccess: "Access private correspondence.",
    residence: "Residence",
    elegance: "Elegance\n& Origins",
  },

  ar: {
    dir: "rtl",
    brand: "Maya l’abdel",
    paragraph1: "الدار تتجدد.",
    paragraph2:
      "يُعاد التفكير في كل تفصيل بدقة،\nاحتراماً لإرثنا.",
    thanks: "شكراً لثقتكم.\nإلى اللقاء قريباً جداً.",
    privateAccess: "الدخول إلى المراسلة الخاصة.",
    residence: "الإقامة",
    elegance: "الأناقة\nوالأصول",
  },

  zh: {
    dir: "ltr",
    brand: "Maya l’abdel",
    paragraph1: "品牌之家正在焕新。",
    paragraph2:
      "每一个细节都以严谨态度重新构思，\n恪守我们的传承。",
    thanks: "感谢您的信任。\n敬候佳音，不日再会。",
    privateAccess: "进入私人通信。",
    residence: "宅邸",
    elegance: "优雅\n与本源",
  },

  ja: {
    dir: "ltr",
    brand: "Maya l’abdel",
    paragraph1: "メゾンは今、生まれ変わろうとしています。",
    paragraph2:
      "受け継がれる伝統を大切にしながら、\nすべての細部を厳密に見つめ直しています。",
    thanks: "ご信頼に感謝申し上げます。\n近日中にまたお会いできますように。",
    privateAccess: "プライベート通信へ進む。",
    residence: "レジデンス",
    elegance: "エレガンス\nと起源",
  },

  ko: {
    dir: "ltr",
    brand: "Maya l’abdel",
    paragraph1: "메종이 새롭게 거듭납니다.",
    paragraph2:
      "우리의 유산을 존중하며,\n모든 세부 사항을 엄격하게 재구성하고 있습니다.",
    thanks: "신뢰해 주셔서 감사합니다.\n곧 다시 뵙겠습니다.",
    privateAccess: "비공개 서신으로 이동.",
    residence: "레지던스",
    elegance: "우아함\n과 기원",
  },
};

function JewelSeparator({ className = "" }) {
  return (
    <div className={["relative mx-auto flex w-full max-w-[54px] items-center", className].join(" ")}>
      {/* ligne gauche */}
      <div
        style={{
          flex: 1,
          height: "1px",
          background: "linear-gradient(to right, transparent, rgba(217,163,95,0.65), #d9a35f)",
        }}
      />

      {/* étoile centrale */}
      <span
        className="mx-3 select-none font-serif text-[7.5px] leading-none text-[#d9a35f]"
        style={{
          flexShrink: 0,
          textShadow: "0 0 10px rgba(217,163,95,0.85), 0 0 22px rgba(244,199,124,0.4)",
        }}
        aria-hidden="true"
      >
        ✦
      </span>

      {/* ligne droite */}
      <div
        style={{
          flex: 1,
          height: "1px",
          background: "linear-gradient(to left, transparent, rgba(217,163,95,0.65), #d9a35f)",
        }}
      />
    </div>
  );
}

function LanguageButton({ lang, onClick, size = "normal" }) {
  const sizeClass =
    size === "small" ? "h-[22px] w-[22px]" : "h-[25px] w-[25px]";

  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "flex items-center justify-center overflow-hidden rounded-full",
        "border border-[#d9a35f]/70 bg-black/80",
        "shadow-[0_0_8px_rgba(217,163,95,0.32)]",
        "transition duration-500 hover:scale-105",
        sizeClass,
      ].join(" ")}
      aria-label={`Langue ${lang.label}`}
    >
      <img
        src={lang.flag}
        alt={lang.label}
        className="h-full w-full rounded-full object-cover"
      />
    </button>
  );
}

function ResidenceIcon({ className = "" }) {
  // FR: façade à colonnes (Résidence) / EN: columned façade
  return (
    <svg
      viewBox="0 0 48 42"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 17 L24 5 L43 17" />
      <line x1="9" y1="18" x2="9" y2="33" />
      <line x1="16.5" y1="18" x2="16.5" y2="33" />
      <line x1="24" y1="18" x2="24" y2="33" />
      <line x1="31.5" y1="18" x2="31.5" y2="33" />
      <line x1="39" y1="18" x2="39" y2="33" />
      <line x1="6" y1="33" x2="42" y2="33" />
      <line x1="3" y1="38" x2="45" y2="38" />
    </svg>
  );
}

function EleganceIcon({ className = "" }) {
  // FR: médaillon floral (Élégance & Origines) / EN: floral medallion
  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {[0, 45, 90, 135].map((deg) => (
        <ellipse
          key={deg}
          cx="24"
          cy="24"
          rx="3.6"
          ry="11"
          transform={`rotate(${deg} 24 24)`}
        />
      ))}
      <circle cx="24" cy="24" r="3.2" />
      <circle cx="24" cy="24" r="15" strokeOpacity="0.45" />
    </svg>
  );
}

function MultilineText({ text }) {
  return (
    <>
      {text.split("\n").map((line, index) => (
        <span key={`${line}-${index}`} className="block">
          {line}
        </span>
      ))}
    </>
  );
}

export default function MaintenancePage() {
  const [currentLang, setCurrentLang] = useState("fr");
  const [langOpen, setLangOpen] = useState(false);
  const [animationPaused, setAnimationPaused] = useState(false);
  // Cycle à 3 clics sur le bouton rond abeille (voir cycleBee) :
  // 0 = abeille cerclée, prête à partir · 1 = séquence en cours (lecture)
  // 2 = séquence en pause (figée, rivière audible) · clic suivant -> stop -> retour à 0
  const [beeStage, setBeeStage] = useState(0);

  // Zone secrète admin — 2 clics/taps en moins de 1,5 s → /admin/login
  const secretCount = useRef(0);
  const secretTimer = useRef(null);
  function handleSecretAccess() {
    secretCount.current += 1;
    clearTimeout(secretTimer.current);
    secretTimer.current = setTimeout(() => { secretCount.current = 0; }, 1500);
    if (secretCount.current >= 2) {
      secretCount.current = 0;
      window.location.href = "/admin/login";
    }
  }

  const current =
    languages.find((lang) => lang.code === currentLang) || languages[0];

  const t = texts[currentLang] || texts.fr;

  // FR: ferme le menu des langues automatiquement après 10 s sans choix
  // EN: auto-close the language menu after 10s without a selection
  useEffect(() => {
    if (!langOpen) return undefined;
    const id = setTimeout(() => setLangOpen(false), 10000);
    return () => clearTimeout(id);
  }, [langOpen]);

  useEffect(() => {
    document.body.classList.add("maya-maintenance-active");

    return () => {
      document.body.classList.remove("maya-maintenance-active");
    };
  }, []);

  // Ambiance forêt/oiseaux — fond continu, indépendant du pulsing du faisceau
  // (contrairement au bourdonnement, elle ne coupe pas entre les passages du faisceau).
  const FOREST_VOLUME = 0.2;
  const forestAudioRef = useRef(null);

  function playForestAudio() {
    const audio = forestAudioRef.current;
    if (!audio) return;
    audio.volume = FOREST_VOLUME;
    audio.play().catch(() => {});
  }

  function pauseForestAudio() {
    const audio = forestAudioRef.current;
    if (audio) audio.pause();
  }

  // Rivière — calée sur le cycle du faisceau, avec 5s de marge avant/après.
  const RIVER_VOLUME = 0.18;
  const RIVER_LEAD_MS = 5000;
  const RIVER_TRAIL_MS = 5000;
  const riverAudioRef = useRef(null);

  function playRiverAudio() {
    const audio = riverAudioRef.current;
    if (!audio) return;
    audio.volume = RIVER_VOLUME;
    audio.play().catch(() => {});
  }

  function pauseRiverAudio() {
    const audio = riverAudioRef.current;
    if (audio) audio.pause();
  }

  // Lonely bee — bouclée dès le clic, dure jusqu'à la fin de la chorégraphie
  // (elle s'atténue en même temps que la rivière/forêt au départ définitif de
  // l'abeille, voir fadeOutNaturalAmbiance) plutôt que de s'arrêter après ses
  // 4,4s naturelles.
  const LONELY_BEE_VOLUME = 0.6;
  const lonelyBeeAudioRef = useRef(null);

  function playLonelyBee() {
    const audio = lonelyBeeAudioRef.current;
    if (!audio) return;
    try {
      audio.volume = LONELY_BEE_VOLUME;
      audio.currentTime = 0;
      audio.play()?.catch(() => {});
    } catch {
      // Lecture audio indisponible (permissions navigateur, etc.) — ne bloque jamais l'animation.
    }
  }

  // Fondu de sortie des ambiances (rivière + forêt) au moment où l'abeille
  // s'éloigne définitivement — jamais une coupure nette : elles s'atténuent
  // sur BEE_FADE_MS, pile la durée avant l'ouverture de /recherches-apicoles (voir
  // runBeeSequence). lonely-bee n'en fait PAS partie : elle est coupée net
  // dès l'instant où l'abeille atteint sa position de sortie (voir l'appel
  // direct à lonelyBeeAudioRef.pause() dans runBeeSequence) — elle doit
  // rester strictement synchronisée avec l'image visible, pas s'estomper
  // en fondu après que l'image a quitté la scène.
  const NATURAL_FADE_STEP_MS = 40;
  const naturalFadeTimerRef = useRef(null);

  function fadeOutNaturalAmbiance(durationMs) {
    if (naturalFadeTimerRef.current) clearInterval(naturalFadeTimerRef.current);
    const steps = Math.round(durationMs / NATURAL_FADE_STEP_MS);
    let step = 0;

    naturalFadeTimerRef.current = setInterval(() => {
      step += 1;
      const factor = Math.max(0, 1 - step / steps);

      if (riverAudioRef.current) riverAudioRef.current.volume = RIVER_VOLUME * factor;
      if (forestAudioRef.current) forestAudioRef.current.volume = FOREST_VOLUME * factor;

      if (step >= steps) {
        clearInterval(naturalFadeTimerRef.current);
        naturalFadeTimerRef.current = null;
        if (riverAudioRef.current) {
          riverAudioRef.current.pause();
          riverAudioRef.current.volume = RIVER_VOLUME;
        }
        if (forestAudioRef.current) {
          forestAudioRef.current.pause();
          forestAudioRef.current.volume = FOREST_VOLUME;
        }
      }
    }, NATURAL_FADE_STEP_MS);
  }

  function toggleAnimation() {
    setAnimationPaused((value) => !value);
  }

  // Cycle à 3 clics sur le bouton rond abeille :
  // Clic 1 (0->1) : lonely-bee.mp3 démarre en boucle,
  //   l'abeille survole le panneau — même mécanisme que l'abeille du
  //   panneau "Abeille Sauvage ~ Endémique" (recherches-apicoles), inversé
  //   verticalement (part du bas vers le haut plutôt que du haut vers le
  //   bas, voir BEE_UPWARD_STEPS_FRAC / runBeeSequence) : une seule courbe
  //   continue (Catmull-Rom), parcourue en UNE SEULE transition CSS
  //   (linear, offset-distance 0%->100%) — jamais de tronçons enchaînés,
  //   donc jamais de redémarrage de transition en cours de vol. Fondu de
  //   sortie une fois la dernière station atteinte, moment où les
  //   ambiances s'atténuent et où /recherches-apicoles s'ouvre silencieusement (jamais
  //   montrée/nommée sur le panneau).
  // Clic 2 (1->2) : met en PAUSE — l'abeille se fige exactement là où elle en
  //   est (position live lue via beeImgRef), lonely-bee et forêt se taisent,
  //   seule la rivière (river-flowing) reste audible — voir pauseBeeSequence.
  // Clic 3 (2->0) : STOP — l'abeille disparaît, toute ambiance s'arrête,
  //   retour à l'état initial — voir stopBeeSequence. Un clic suivant relance
  //   la chorégraphie depuis le tout début (clic 1).
  const heritageTimerRef = useRef(null);
  const beeImgRef = useRef(null);
  const textBlockRef = useRef(null);

  function cycleBee(event) {
    event.stopPropagation();

    if (beeStage === 0) {
      setBeeStage(1);
      runBeeSequence();
      return;
    }

    if (beeStage === 1) {
      pauseBeeSequence();
      setBeeStage(2);
      return;
    }

    // beeStage === 2 (en pause) -> stop complet.
    stopBeeSequence();
    setBeeStage(0);
  }

  // Clic 2 : fige l'abeille à sa position exacte à l'instant du clic (lue en
  // direct sur le DOM, car une transition CSS peut être en cours), coupe les
  // timers de la chorégraphie et bascule l'ambiance sur la seule rivière.
  function pauseBeeSequence() {
    clearLandingTimers();
    clearTimeout(heritageTimerRef.current);

    const rect = beeImgRef.current?.getBoundingClientRect();
    if (rect) {
      let left = rect.left + rect.width / 2;
      let top = rect.top + rect.height / 2;

      // Ne jamais figer l'abeille par-dessus le bloc de texte (paragraphes +
      // lien "correspondance privée") : si le point de gel tombe dedans, on
      // la repousse juste au-dessus, hors du texte.
      const textRect = textBlockRef.current?.getBoundingClientRect();
      if (
        textRect &&
        left > textRect.left - 12 &&
        left < textRect.right + 12 &&
        top > textRect.top - 12 &&
        top < textRect.bottom + 12
      ) {
        top = textRect.top - 16;
      }

      // Gel = on quitte le mode `offset-path` pour revenir à un positionnement
      // left/top classique, figé exactement là où le vol continu en était.
      setLandingBee((bee) => ({
        ...bee,
        usePath: false,
        pathD: "",
        left: `${left}px`,
        top: `${top}px`,
        durationMs: 0,
      }));
    }

    // lonely-bee n'est PAS coupé ici : elle reste audible tant que l'abeille
    // est affichée (même figée, voir l'effet sur landingBee.visible) — seule
    // la forêt se tait pendant la pause.
    pauseForestAudio();
    playRiverAudio();
  }

  // Clic 3 : arrêt complet — l'abeille disparaît, toute ambiance se coupe.
  function stopBeeSequence() {
    clearLandingTimers();
    clearTimeout(heritageTimerRef.current);

    setLandingBee({
      visible: false,
      usePath: false,
      pathD: "",
      offsetDistance: "0%",
      fleeing: false,
      rising: false,
      left: "18%",
      top: "94%",
      durationMs: 0,
    });

    // lonely-bee s'arrête via l'effet lié à landingBee.visible (passé à
    // false ci-dessus) — pas besoin de l'arrêter ici en double.
    pauseForestAudio();
    pauseRiverAudio();
  }

  const ambiancePresent = beeStage >= 1;

  // Abeille messagère — même mécanisme que l'abeille du panneau "Abeille
  // Sauvage ~ Endémique" (recherches-apicoles/LuxuryTextModal.jsx), inversé
  // verticalement : part du bas vers le haut plutôt que du haut vers le bas
  // (voir BEE_UPWARD_STEPS_FRAC / runBeeSequence). Un seul trajet courbe
  // (Catmull-Rom -> Béziers) parcouru en UNE SEULE transition CSS continue
  // (offset-path, offset-distance 0%->100%, linear) — jamais de tronçons
  // enchaînés, donc jamais de redémarrage de transition en cours de vol
  // (c'est ce qui causait les micro-à-coups des approches précédentes).
  // Une fois la dernière station atteinte, fondu de sortie (.bee-departing)
  // — les ambiances (rivière, forêt, lonely bee) s'atténuent au même
  // moment — puis /recherches-apicoles s'ouvre (jamais montrée/nommée sur le panneau).
  const logoRef = useRef(null);
  const panelRef = useRef(null);
  const [landingBee, setLandingBee] = useState({
    visible: false,
    usePath: false,
    pathD: "",
    offsetDistance: "0%",
    fleeing: false,
    rising: false,
    left: "18%",
    top: "94%",
    durationMs: 0,
  });
  const landingTimersRef = useRef([]);

  const BEE_KICK_MS = 50; // délai technique pour amorcer la 1ère transition (laisse peindre la position de départ)
  const BEE_SPEED_PX_PER_MS = 0.2 / 1.5; // même vitesse que le panneau "Abeille Sauvage ~ Endémique"
  const BEE_FADE_MS = 600; // fondu de sortie une fois la dernière station atteinte (déjà hors panneau)

  // Étapes du trajet en décalages CUMULÉS (fractions du PANNEAU) ajoutés à
  // la position de départ — reprises telles quelles du panneau "Abeille
  // Sauvage ~ Endémique" (BEE_RIGHTWARD_STEPS_FRAC), à un détail près : dy
  // est NÉGATIF ici (au lieu de positif) pour inverser le sens vertical —
  // l'abeille monte au lieu de descendre. dx reste positif (toujours vers
  // la droite, inchangé).
  const BEE_UPWARD_STEPS_FRAC = [
    { dx: 0.18, dy: -0.1 },
    { dx: 0.3, dy: -0.16 },
    { dx: 0.55, dy: -0.14 },
  ];

  function clearLandingTimers() {
    landingTimersRef.current.forEach(clearTimeout);
    landingTimersRef.current = [];
  }

  function runBeeSequence() {
    clearLandingTimers();

    const panelRect = panelRef.current?.getBoundingClientRect();
    if (!panelRect) return;

    // Départ hors écran, à l'extrême gauche, près du BAS du panneau
    // (inversion verticale du panneau "Abeille Sauvage ~ Endémique", dont
    // le départ était près du HAUT).
    const startPoint = {
      x: panelRect.left - panelRect.width * 0.1,
      y: panelRect.top + panelRect.height * 0.85,
    };

    // Stations construites en ADDITIONNANT des décalages à la position de
    // départ (voir BEE_UPWARD_STEPS_FRAC) : dx positif (toujours vers la
    // droite), dy négatif (toujours vers le haut, contrairement au panneau
    // "Abeille Sauvage ~ Endémique" où dy est positif).
    let cursorX = startPoint.x;
    let cursorY = startPoint.y;
    const stations = BEE_UPWARD_STEPS_FRAC.map(({ dx, dy }) => {
      cursorX += dx * panelRect.width;
      cursorY += dy * panelRect.height;
      return { x: cursorX, y: cursorY };
    });
    // Entrée depuis le bas gauche, puis le trajet vers le haut, en une
    // seule courbe continue (Catmull-Rom) — même virage final incurvé,
    // jamais anguleux.
    const points = [startPoint, ...stations];
    const pathD = catmullRomToBezierPath(points);
    const cumulative = cumulativeDistances(points);
    const travelMs = Math.round(cumulative[cumulative.length - 1] / BEE_SPEED_PX_PER_MS);

    setLandingBee({
      visible: true,
      usePath: true,
      pathD,
      offsetDistance: "0%",
      fleeing: false,
      rising: false,
      left: "0px",
      top: "0px",
      durationMs: 0,
    });

    const kickTimer = setTimeout(() => {
      // Vol continu bas->haut, vitesse constante (linear) — la courbe
      // elle-même absorbe les virages.
      setLandingBee((bee) => ({ ...bee, offsetDistance: "100%", durationMs: travelMs }));

      // Dernière station atteinte (déjà hors panneau) : fondu de sortie
      // (.bee-departing), rivière/forêt en fondu, puis /recherches-apicoles.
      // lonely-bee coupée net ici (pas de fondu) : elle doit rester
      // strictement synchronisée avec l'image visible de l'abeille.
      const travelTimer = setTimeout(() => {
        setLandingBee((bee) => ({ ...bee, rising: true, durationMs: BEE_FADE_MS }));
        fadeOutNaturalAmbiance(BEE_FADE_MS);
        lonelyBeeAudioRef.current?.pause();

        heritageTimerRef.current = setTimeout(() => {
          window.location.href = "/recherches-apicoles";
        }, BEE_FADE_MS);
      }, travelMs);
      landingTimersRef.current.push(travelTimer);
    }, BEE_KICK_MS);
    landingTimersRef.current.push(kickTimer);
  }

  // Clic direct sur l'abeille (à tout moment où elle est visible et pas encore
  // en train de disparaître) : elle s'enfuit — tourne rapidement dans le plan
  // horizontal, d'avant en arrière (boucle plate + scale pour l'effet de
  // profondeur), puis se pose sur le logo Maya l'abdel.
  function fleeLandingBee(event) {
    event.stopPropagation();
    if (landingBee.rising || beeStage !== 1) return;
    clearLandingTimers();

    // Fige la position live (le vol peut être en plein `offset-path`) avant
    // de quitter ce mode, pour ne jamais provoquer de saut visuel.
    const rect = beeImgRef.current?.getBoundingClientRect();
    const left = rect ? `${rect.left + rect.width / 2}px` : landingBee.left;
    const top = rect ? `${rect.top + rect.height / 2}px` : landingBee.top;

    setLandingBee((bee) => ({
      ...bee,
      visible: true,
      fleeing: true,
      usePath: false,
      left,
      top,
      durationMs: 0,
    }));

    const landOnLogoTimer = setTimeout(() => {
      const logoRect = logoRef.current?.getBoundingClientRect();
      if (!logoRect) return;

      setLandingBee({
        visible: true,
        usePath: false,
        pathD: "",
        offsetDistance: "0%",
        fleeing: false,
        rising: false,
        left: `${logoRect.left + logoRect.width / 2}px`,
        top: `${logoRect.top + logoRect.height / 2}px`,
        durationMs: 900,
      });
    }, 1400);
    landingTimersRef.current.push(landOnLogoTimer);
  }

  useEffect(() => {
    return () => {
      clearLandingTimers();
      clearTimeout(heritageTimerRef.current);
    };
  }, []);

  // Repère t=0 des animations CSS (solarBeamOne etc. démarrent au montage, sans délai).
  const pageStartRef = useRef(0);
  useEffect(() => { pageStartRef.current = Date.now(); }, []);

  // Le faisceau (solarBeamOne, cycle de 13s) commence à apparaître à 12% (1.56s)
  // et a fini de disparaître à 60% (7.8s). Le son doit démarrer 3s avant son
  // apparition et s'arrêter 3s après sa disparition.
  const BEAM_CYCLE_MS = 13000;
  const BEAM_APPEAR_MS = 0.12 * BEAM_CYCLE_MS;
  const BEAM_DISAPPEAR_MS = 0.6 * BEAM_CYCLE_MS;

  // Rivière — même principe qu'un bourdonnement calé sur le faisceau, mais avec 5s de marge
  // (au lieu de 3s) : elle démarre donc avant lui et s'arrête après lui.
  // Forcée en lecture continue (pas de pulsing) pendant la pause (animationPaused)
  // ou à l'état 2 (essaim en veille) — c'est elle (+ la forêt) qui remplace le
  // bourdonnement complet dans le mix une fois celui-ci arrêté.
  useEffect(() => {
    if (!ambiancePresent) {
      pauseRiverAudio();
      return undefined;
    }

    if (animationPaused || beeStage === 1 || beeStage === 2) {
      playRiverAudio();
      return undefined;
    }

    const cycleMs = BEAM_CYCLE_MS;
    const stopOffsetMs = BEAM_DISAPPEAR_MS + RIVER_TRAIL_MS;
    const startOffsetMs =
      (((BEAM_APPEAR_MS - RIVER_LEAD_MS) % cycleMs) + cycleMs) % cycleMs;

    let timerId = null;

    function scheduleNext(elapsedMs) {
      const phase = ((elapsedMs % cycleMs) + cycleMs) % cycleMs;
      const isOn = phase >= startOffsetMs || phase < stopOffsetMs;

      if (isOn) playRiverAudio();
      else pauseRiverAudio();

      const nextBoundary = isOn
        ? (phase < stopOffsetMs ? stopOffsetMs : stopOffsetMs + cycleMs)
        : startOffsetMs;
      const delay = nextBoundary - phase;

      timerId = setTimeout(() => scheduleNext(elapsedMs + delay), delay);
    }

    scheduleNext(Date.now() - pageStartRef.current);

    return () => {
      clearTimeout(timerId);
      pauseRiverAudio();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ambiancePresent, animationPaused, beeStage]);

  // Ambiance forêt/oiseaux — joue en continu (états 1 et 2), superposée à tous
  // les autres fichiers audio (bourdonnement compris), sans coupure liée au faisceau.
  useEffect(() => {
    if (ambiancePresent) {
      playForestAudio();
    } else {
      pauseForestAudio();
    }

    return () => pauseForestAudio();
  }, [ambiancePresent]);

  // lonely-bee — audible exactement tant que l'image de l'abeille est
  // affichée (landingBee.visible), qu'elle soit en vol ou figée en pause ;
  // silence dès qu'elle disparaît (stop, ou fondu de sortie via
  // fadeOutNaturalAmbiance en fin de séquence naturelle). Seule source de
  // vérité pour ce son — pas d'appel play/pause dispersé ailleurs.
  useEffect(() => {
    if (landingBee.visible) {
      playLonelyBee();
    } else {
      lonelyBeeAudioRef.current?.pause();
    }
  }, [landingBee.visible]);

  return (
    <>
      <style>{`
        body.maya-maintenance-active header,
        body.maya-maintenance-active footer {
          display: none !important;
        }

        body.maya-maintenance-active main {
          padding-top: 0 !important;
        }

        /* ===== FAISCEAUX : apparaissent, balayent ---> puis disparaissent ===== */
        /* EN: beams fade in, sweep left->right revealing the comb, then fade out */
        /* même cadence (13s) pour les 3 : ils passent ensemble puis le fond redevient noir */
        @keyframes solarBeamOne {
          0%   { transform: translateX(-20vw)  rotate(18deg); opacity: 0; }
          12%  { opacity: 0; }
          24%  { opacity: 0.95; }
          44%  { opacity: 0.95; }
          60%  { opacity: 0; }
          100% { transform: translateX(120vw) rotate(18deg); opacity: 0; }
        }

        @keyframes solarBeamTwo {
          0%   { transform: translateX(-16vw) rotate(18deg); opacity: 0; }
          14%  { opacity: 0; }
          26%  { opacity: 0.78; }
          46%  { opacity: 0.78; }
          62%  { opacity: 0; }
          100% { transform: translateX(30vw)  rotate(18deg); opacity: 0; }
        }

        @keyframes solarBeamThree {
          0%   { transform: translateX(-16vw) rotate(18deg); opacity: 0; }
          16%  { opacity: 0; }
          28%  { opacity: 0.68; }
          48%  { opacity: 0.68; }
          64%  { opacity: 0; }
          100% { transform: translateX(30vw)  rotate(18deg); opacity: 0; }
        }

        /* ===== ALVÉOLES : synchronisées exactement sur les % d'opacité de solarBeamOne ===== */
        /* EN: comb illumination keyframes mirror solarBeamOne's opacity stops 1:1 */
        @keyframes honeyBackLight {
          0%   { opacity: 0;    filter: brightness(0.15); }
          12%  { opacity: 0;    filter: brightness(0.15); }
          24%  { opacity: 0.45; filter: brightness(0.8); }
          44%  { opacity: 0.45; filter: brightness(0.8); }
          60%  { opacity: 0;    filter: brightness(0.15); }
          100% { opacity: 0;    filter: brightness(0.15); }
        }

        /* ===== LOGO MAYA : lueur pulsée plus brillante ===== */
        /* EN: brighter pulsing glow on the wordmark */
        @keyframes mayaLogoGlow {
          0%, 100% {
            filter: drop-shadow(0 0 8px rgba(244,199,124,0.3))
                    drop-shadow(0 0 20px rgba(217,163,95,0.2));
          }
          50% {
            filter: drop-shadow(0 0 16px rgba(255,244,214,0.5))
                    drop-shadow(0 0 38px rgba(244,199,124,0.43));
          }
        }

        /* ===== HALO DU BADGE : pulsation propre (échelle + opacité), plus visible que le simple drop-shadow ===== */
        /* EN: badge halo — own scale + opacity pulse, more noticeably animated than a plain drop-shadow */
        @keyframes mayaLogoHaloPulse {
          0%, 100% { opacity: 0.55; transform: scale(0.88); }
          50%      { opacity: 1;    transform: scale(1.18); }
        }

        /* ===== LOGO MAYA : reflet lumineux qui glisse sur les lettres ===== */
        /* EN: luminous shine sliding across the letters */
        @keyframes mayaLogoShine {
          0%   { background-position: 220% 0; }
          100% { background-position: -120% 0; }
        }

        /* ===== PANNEAU : lueur lumineuse qui glisse en diagonale ===== */
        /* EN: luminous sheen gliding diagonally across the panel */
        @keyframes mayaPanelSheen {
          0%   { transform: translateX(-40%) rotate(18deg); opacity: 0; }
          14%  { opacity: 0.6; }
          50%  { opacity: 0.28; }
          86%  { opacity: 0.08; }
          100% { transform: translateX(460%) rotate(18deg); opacity: 0; }
        }

        /* ===== BADGE LOGO : reflet subtil qui balaie le badge en diagonale ===== */
        /* EN: subtle sheen sweeping diagonally across the logo badge */
        @keyframes mayaBadgeSheen {
          0%   { transform: translateX(-100%) rotate(14deg); opacity: 0; }
          10%  { opacity: 0.5; }
          30%  { opacity: 0.2; }
          50%  { opacity: 0; }
          100% { transform: translateX(700%) rotate(14deg); opacity: 0; }
        }

        /* ===== PANNEAU FLOTTANT : légère lévitation verticale ===== */
        /* EN: subtle vertical levitation so the panel appears to float */
        @keyframes mayaPanelFloat {
          0%, 100% { transform: translateY(-3px); }
          50%      { transform: translateY(3px); }
        }

        /* ===== ICÔNE ABEILLE DU BOUTON : éclat "bijou" doré, subtil et continu ===== */
        /* EN: jewel-like glint on the idle bee button icon */
        /* brightness(0) invert(1) : recolore l'abeille (dorée à la base) en blanc plein,
           quelle que soit sa teinte d'origine — puis le halo blanc pulse pour l'effet "brillant". */
        @keyframes beeIconJewel {
          0%, 100% { filter: brightness(0) invert(1) drop-shadow(0 0 1.5px rgba(255,255,255,0.5)) drop-shadow(0 0 0px rgba(255,255,255,0)); }
          45%      { filter: brightness(0) invert(1) drop-shadow(0 0 2px rgba(255,255,255,0.65)) drop-shadow(0 0 0px rgba(255,255,255,0)); }
          52%      { filter: brightness(0) invert(1) drop-shadow(0 0 6px rgba(255,255,255,1)) drop-shadow(0 0 10px rgba(255,255,255,0.9)); }
          60%      { filter: brightness(0) invert(1) drop-shadow(0 0 2px rgba(255,255,255,0.65)) drop-shadow(0 0 0px rgba(255,255,255,0)); }
        }
        .bee-icon-jewel { animation: beeIconJewel 3.2s ease-in-out infinite; }

        /* Vol fluide (offset-path) réutilisé par la fuite de l'abeille
           (.bee-fleeing-loop ci-dessous) : déplacement le long d'une courbe
           avec un timing linéaire → vitesse constante, sans à-coups. La
           légère bascule des ailes (beeWiggle) est une animation indépendante
           du déplacement. */
        @keyframes beeGlide {
          0%   { offset-distance: 0%; }
          100% { offset-distance: 100%; }
        }
        /* Bascule des ailes — battement visible mais subtil (±9°), superposé
           à la rotation directionnelle (offset-rotate: auto) dans le repère
           local de l'abeille : reste cohérent quelle que soit l'orientation
           du moment. */
        @keyframes beeWiggle {
          0%, 100% { transform: rotate(-9deg); }
          50%      { transform: rotate(9deg); }
        }

        /* Vol fluide (transition CSS left/top) de l'abeille messagère, utilisé
           pour les états ponctuels hors trajet courbe — gel en pause, pose
           finale sur le logo après une fuite (durée fixée au cas par cas via
           transitionDuration en style inline) — avec légère vibration
           d'ailes + léger vol sur place (beeHoverIdle, propriété translate
           indépendante de transform : se superpose sans conflit à la
           bascule beeWiggle) une fois arrivée — jamais parfaitement
           statique, jamais brutal. */
        .bee-fly {
          transition-property: left, top;
          transition-timing-function: ease-in-out;
          animation: beeWiggle 0.7s ease-in-out infinite, beeIconJewel 3.2s ease-in-out infinite, beeHoverIdle 3.4s ease-in-out infinite;
        }

        /* Vol principal (voir runBeeSequence) : même mécanisme que le
           panneau "Abeille Sauvage ~ Endémique" (.ltm-bee-move) — la
           position suit une courbe lissée (offset-path calculé en JS,
           Catmull-Rom -> Béziers) parcourue en UNE SEULE transition
           continue (offset-distance 0%->100%, linear) : c'est la courbe
           elle-même qui absorbe les virages, sans à-coup, et l'absence de
           tronçons enchaînés qui évite tout redémarrage de transition en
           cours de vol. offset-rotate reste à 0deg : le trajet ne va
           jamais vers la gauche (dx toujours positif), donc l'orientation
           naturelle du sprite (tête vers la droite) reste correcte sans
           rotation ni miroir. */
        .bee-fly-path {
          transition-property: offset-distance;
          transition-timing-function: linear;
          offset-rotate: 0deg;
          animation: beeWiggle 0.7s ease-in-out infinite, beeIconJewel 3.2s ease-in-out infinite, beeHoverIdle 3.4s ease-in-out infinite;
        }

        /* Léger vol sur place (idle) : petite dérive translate, pour que
           l'abeille posée ne paraisse jamais figée. */
        @keyframes beeHoverIdle {
          0%, 100% { translate: 0 0; }
          25%      { translate: 3px -4px; }
          50%      { translate: -2px -7px; }
          75%      { translate: -4px -2px; }
        }

        /* Clic direct sur l'abeille : fuite — tourne rapidement dans le plan
           horizontal, d'avant en arrière (boucle plate locale, jamais derrière
           le panneau : offset-path en ellipse aplatie autour de sa position
           actuelle + scale qui pulse pour l'effet de profondeur avant/arrière),
           avant de se poser sur le logo (bee-fly, voir fleeLandingBee). */
        .bee-fleeing-loop {
          offset-path: path('M0,0 C14,-4 14,4 0,0 C-14,-4 -14,4 0,0 Z');
          offset-rotate: 0deg;
          animation: beeGlide 0.9s linear infinite, beeFleeDepth 0.9s ease-in-out infinite, beeWiggle 0.3s ease-in-out infinite;
        }
        @keyframes beeFleeDepth {
          0%, 100% { scale: 1; }
          50%      { scale: 1.4; }
        }

        /* Sortie finale (après l'attente près du logo) : l'abeille monte
           au-dessus du panneau et s'éloigne en un seul geste continu — léger
           rétrécissement + fondu, une trajectoire naturelle et élégante,
           jamais un effet cartoon. Durée fixée en style inline (BEE_EXIT_MS). */
        .bee-departing {
          transition-property: left, top, scale, opacity;
          transition-timing-function: ease-in-out;
          scale: 0.55;
          opacity: 0;
          animation: beeWiggle 0.7s ease-in-out infinite, beeIconJewel 3.2s ease-in-out infinite;
        }

        .solar-beam-one   { animation: solarBeamOne   13s ease-in-out infinite; }
        .solar-beam-two   { animation: solarBeamTwo   13s ease-in-out infinite; }
        .solar-beam-three { animation: solarBeamThree 13s ease-in-out infinite; }

        .honey-back-light { animation: honeyBackLight 13s ease-in-out infinite; }

        .maya-logo { animation: mayaLogoGlow 4.5s ease-in-out infinite; }

        .maya-logo-halo { animation: mayaLogoHaloPulse 3.5s ease-in-out infinite; }

        .maya-logo-text {
          background: linear-gradient(
            110deg,
            #b98a4e 0%, #d9a35f 16%,
            #f4c77c 30%, #e8e8e8 44%, #ffffff 50%, #e8e8e8 56%,
            #f4c77c 70%, #d9a35f 84%, #b98a4e 100%
          );
          background-size: 250% 100%;
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
          -webkit-text-fill-color: transparent;
          /* relief : liseré clair au-dessus, ombre sombre en dessous */
          filter: drop-shadow(0 1px 0 rgba(255,255,255,0.5))
                  drop-shadow(0 -1px 0.5px rgba(0,0,0,0.55));
          animation: mayaLogoShine 7s ease-in-out infinite;
        }

        /* Le ® hérite de -webkit-text-fill-color:transparent du parent mais
           n'a pas son propre background-clip:text (pas de gradient qui lui
           est propre) : sur certains navigateurs, il devient invisible.
           Couleur pleine et explicite pour qu'il reste toujours visible. */
        .maya-logo-text sup {
          background: none;
          -webkit-background-clip: initial;
          background-clip: initial;
          -webkit-text-fill-color: #f4c77c;
          color: #f4c77c;
        }

        .maya-panel-sheen { animation: mayaPanelSheen 9s ease-in-out infinite; }

        .maya-badge-sheen { animation: mayaBadgeSheen 6s ease-in-out infinite; }

        .maya-float { animation: mayaPanelFloat 10s ease-in-out infinite; }

        .maya-animation-paused .solar-beam-one,
        .maya-animation-paused .solar-beam-two,
        .maya-animation-paused .solar-beam-three,
        .maya-animation-paused .maya-logo,
        .maya-animation-paused .maya-logo-halo,
        .maya-animation-paused .maya-logo-text,
        .maya-animation-paused .maya-panel-sheen,
        .maya-animation-paused .maya-badge-sheen,
        .maya-animation-paused .maya-float,
        .maya-animation-paused .bee-icon-jewel {
          animation-play-state: paused;
        }


        /* ===== BOUTON ROND ABEILLE : "..." clignotants tant que l'abeille est en
           vol (beeStage 1), remplacés par un carré "[ ]" le temps de l'attente
           avant l'ouverture de /recherches-apicoles (beeStage 2), puis retour à l'abeille. ===== */
        @keyframes dotBlink {
          0%, 80%, 100% { opacity: 0.25; }
          40%           { opacity: 1; }
        }
        .dot-blink {
          animation: dotBlink 1.4s ease-in-out infinite;
        }

        /* Scroll de secours sans barre visible (si jamais le contenu dépasse) */
        .maya-panel-scroll {
          scrollbar-width: none;
          -ms-overflow-style: none;
        }
        .maya-panel-scroll::-webkit-scrollbar {
          display: none;
        }
      `}</style>

      <main
        dir="ltr"
        onClick={toggleAnimation}
        className={[
          "fixed inset-0 z-[9999] overflow-hidden bg-black text-white",
          animationPaused ? "maya-animation-paused" : "",
        ].join(" ")}
      >
        {/* AMBIANCE FORÊT/OISEAUX — continue tant que l'abeille est en vol ou que la fin est engagée (beeStage 1 et 2) */}
        <audio ref={forestAudioRef} src="/audio/birds-forest.mp3" loop preload="none" />

        {/* RIVIÈRE — démarre avant et finit après le bourdonnement ; continue en beeStage 2 */}
        <audio ref={riverAudioRef} src="/audio/river-flowing.mp3" loop preload="none" />

        {/* LONELY BEE — bouclée dès le clic, dure jusqu'à la fin de la chorégraphie (fondu au départ définitif) */}
        <audio ref={lonelyBeeAudioRef} src="/audio/lonely-bee.mp3" loop preload="none" />

        {/* ARRIÈRE-PLAN NOIR */}
        <div className="pointer-events-none absolute inset-0 bg-black" />

        {/* ALVÉOLES ARRIÈRE : TAILLE RÉELLE (non étirée), répétées, identiques PC/mobile */}
        {/* EN: honeycomb at real/natural size, tiled, same cell size on desktop & mobile */}
        <div className="honey-back-light pointer-events-none absolute inset-0 bg-[url('/images/honey-comb/honey-web.png')] bg-size-[768px_512px] bg-center bg-repeat" />

        {/* VOILE SOMBRE GLOBAL */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(0,0,0,0.22),rgba(0,0,0,0.72)_58%,rgba(0,0,0,0.98)_100%)]" />

        {/* === 1 SEUL FAISCEAU LUMINEUX, traversant le panneau === */}
        {/* EN: a single light beam crossing the panel */}
        <div className="solar-beam-one pointer-events-none absolute left-0 top-[-50%] z-[2] h-[200%] w-[6.4%] rotate-[18deg] bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.43),rgba(244,199,124,0.44),rgba(255,255,255,0.33),transparent)] blur-xl mix-blend-screen" />

        {/* HALOS ARRIÈRE */}
        <div className="pointer-events-none absolute left-[-24%] top-[8%] z-[1] h-[92%] w-[58%] rounded-full bg-[radial-gradient(circle_at_center,rgba(217,163,95,0.18),transparent_68%)] blur-2xl" />
        <div className="pointer-events-none absolute right-[-20%] top-[12%] z-[1] h-[80%] w-[48%] rounded-full bg-[radial-gradient(circle_at_center,rgba(244,199,124,0.12),transparent_68%)] blur-2xl" />

        {/* ABEILLE MESSAGÈRE — au clic : survole le panneau le long d'un vol
            courbe continu (voir runBeeSequence — même mécanisme que le
            panneau "Abeille Sauvage ~ Endémique", inversé verticalement),
            puis s'éloigne d'un geste continu et élégant (.bee-departing).
            Position fixed, z-index au-dessus du panneau (coordonnées
            calculées via getBoundingClientRect, donc indépendantes du layout
            responsive). Clic direct sur l'abeille : fuite courte puis pose
            sur le logo (fleeLandingBee), purement décoratif, aucune
            navigation déclenchée. */}
        {landingBee.visible && (
          <img
            ref={beeImgRef}
            src="/images/bee/golden-bee.png"
            alt=""
            aria-hidden="true"
            onClick={fleeLandingBee}
            className={[
              "fixed h-5.5 w-5.5 -translate-x-1/2 -translate-y-1/2 object-contain",
              landingBee.rising ? "pointer-events-none" : "cursor-pointer",
              landingBee.rising
                ? "bee-departing z-40"
                : landingBee.fleeing
                  ? "bee-fleeing-loop z-40"
                  : landingBee.usePath
                    ? "bee-fly-path z-40"
                    : "bee-fly z-40",
            ].join(" ")}
            style={
              landingBee.usePath
                ? {
                    left: landingBee.left,
                    top: landingBee.top,
                    offsetPath: `path("${landingBee.pathD}")`,
                    offsetDistance: landingBee.offsetDistance,
                    transitionDuration: `${landingBee.durationMs}ms`,
                  }
                : {
                    left: landingBee.left,
                    top: landingBee.top,
                    transitionDuration: `${landingBee.durationMs}ms`,
                  }
            }
          />
        )}

        {/* CONTENEUR PLEIN ÉCRAN */}
        <section className="relative z-10 flex h-full w-full items-center justify-center px-2 py-4 sm:px-6 sm:py-6">
          <article
            ref={panelRef}
            onClick={(event) => event.stopPropagation()}
            className={[
              "maya-float maya-panel-scroll",
              // -5mm de chaque côté (test) : largeur réduite de 10mm au total
              "relative w-[calc(90vw-10mm)] max-w-[calc(300px-10mm)] overflow-x-hidden overflow-y-auto rounded-[24px]",
              "border border-[#d9a35f]/48",

              // panneau opaque : les faisceaux restent derrière
              "bg-[linear-gradient(180deg,rgba(6,6,5,0.985),rgba(3,3,3,0.992),rgba(0,0,0,0.998))]",

              "flex flex-col px-5 py-6 text-center",
              "shadow-[0_0_36px_rgba(217,163,95,0.34),inset_0_0_42px_rgba(217,163,95,0.10)]",

              // hauteur fixe identique pour toutes les langues (la plus longue = FR ~534px) ;
              // min() avec svh en secours pour ne jamais dépasser un très petit écran
              "h-[min(560px,88svh)]",
              "sm:w-[calc(300px-10mm)] sm:rounded-[22px] sm:px-6 sm:py-7 sm:h-[560px]",
              "md:w-[calc(320px-10mm)] md:h-[560px]",
            ].join(" ")}
          >
            {/* EFFET GLACÉ DU PANNEAU, MAIS PAS TRANSPARENT */}
            <span className="pointer-events-none absolute inset-0 z-[1] rounded-[26px] bg-[linear-gradient(135deg,rgba(255,255,255,0.08),rgba(255,255,255,0.012)_34%,rgba(255,255,255,0.038)_72%,rgba(255,255,255,0.008))]" />

            <span className="pointer-events-none absolute left-8 right-8 top-0 z-[2] h-px bg-gradient-to-r from-transparent via-white/65 to-transparent" />
            <span className="pointer-events-none absolute left-10 right-10 bottom-0 z-[2] h-px bg-gradient-to-r from-transparent via-[#f4c77c]/70 to-transparent" />

            {/* LUEUR LUMINEUSE QUI GLISSE SUR LE PANNEAU */}
            <span className="maya-panel-sheen pointer-events-none absolute -left-24 top-0 z-[2] h-full w-28 bg-gradient-to-r from-transparent via-white/22 to-transparent blur-xl" />

            {/* BOUTON ROND ABEILLE : cycle à 3 clics — lecture / pause / stop */}
            {/* EN: 3-click cycle — play / pause / stop the bee sequence */}
            <button
              type="button"
              onClick={cycleBee}
              aria-label={
                beeStage === 0
                  ? "Faire venir l'abeille"
                  : beeStage === 1
                    ? "Mettre l'abeille en pause"
                    : "Arrêter l'abeille"
              }
              title={
                beeStage === 0
                  ? "Faire venir l'abeille"
                  : beeStage === 1
                    ? "Mettre l'abeille en pause"
                    : "Arrêter l'abeille"
              }
              className="absolute left-2.25 top-2.25 z-30 flex h-[16.6px] w-[16.6px] items-center justify-center rounded-full border-[0.5px] border-[#f4c77c]/80 bg-black/80 text-[#f4c77c] shadow-[0_0_8px_rgba(217,163,95,0.4)] ring-[0.5px] ring-[#f4c77c]/50 transition duration-300 hover:scale-110"
            >
              {beeStage === 0 ? (
                <img
                  src="/images/bee/golden-bee-crisp.png"
                  alt=""
                  aria-hidden="true"
                  className="bee-icon-jewel h-3.5 w-3.5 object-contain"
                />
              ) : beeStage === 1 ? (
                <span aria-hidden="true" className="flex items-center gap-[2px]">
                  <span className="dot-blink block h-[3px] w-[3px] rounded-full bg-current" style={{ animationDelay: "0s" }} />
                  <span className="dot-blink block h-[3px] w-[3px] rounded-full bg-current" style={{ animationDelay: "0.2s" }} />
                  <span className="dot-blink block h-[3px] w-[3px] rounded-full bg-current" style={{ animationDelay: "0.4s" }} />
                </span>
              ) : (
                <span aria-hidden="true" className="flex items-center gap-[1.5px]">
                  <span className="block h-2.5 w-[1.6px] bg-current" />
                  <span className="block h-2.5 w-[1.6px] bg-current" />
                </span>
              )}
            </button>

            {/* SÉLECTEUR : drapeau courant, liste déployable au clic (auto-close 10s) */}
            {/* EN: current flag, click to expand, no letters, auto-close after 10s */}
            <div className="absolute right-2.25 top-2.25 z-30">
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  setLangOpen((value) => !value);
                }}
                aria-label={`Langue ${current.label}`}
                title={current.label}
                className="flex h-[16.6px] w-[16.6px] items-center justify-center overflow-hidden rounded-full border border-[#f4c77c]/80 bg-black/80 shadow-[0_0_8px_rgba(217,163,95,0.4)] ring-1 ring-[#f4c77c]/50 transition duration-300 hover:scale-110"
              >
                <img
                  src={current.flag}
                  alt={current.label}
                  className="h-full w-full rounded-full object-cover"
                />
              </button>

              <div
                className={[
                  "absolute right-0 top-6 flex flex-col gap-2 transition-all duration-500",
                  langOpen
                    ? "translate-y-0 opacity-100"
                    : "pointer-events-none -translate-y-2 opacity-0",
                ].join(" ")}
              >
                {languages
                  .filter((lang) => lang.code !== currentLang)
                  .map((lang) => (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        setCurrentLang(lang.code);
                        setLangOpen(false);
                      }}
                      aria-label={`Langue ${lang.label}`}
                      title={lang.label}
                      className="flex h-[14.9px] w-[14.9px] items-center justify-center overflow-hidden rounded-full border border-[#d9a35f]/70 bg-black/80 opacity-85 shadow-[0_0_8px_rgba(217,163,95,0.32)] transition duration-300 hover:scale-110 hover:opacity-100"
                    >
                      <img
                        src={lang.flag}
                        alt={lang.label}
                        className="h-full w-full rounded-full object-cover"
                      />
                    </button>
                  ))}
              </div>
            </div>

            <div className="relative z-10 flex flex-1 flex-col">
              {/* LOGO MAYA : badge pointillé + halo + lueur pulsée + reflet glissant */}
              <div ref={logoRef} className="relative mx-auto mt-3 flex items-center justify-center sm:mt-4">
                {/* HALO derrière le logo : discret, avec sa propre pulsation (opacité + échelle) */}
                <span
                  className="maya-logo-halo pointer-events-none absolute inset-0 -z-10 rounded-full blur-xl"
                  style={{
                    background:
                      "radial-gradient(circle, rgba(244,199,124,0.14) 0%, rgba(217,163,95,0.06) 55%, transparent 78%)",
                  }}
                  aria-hidden="true"
                />

                {/* BADGE : fin, transparent, contour pointillé doré discret */}
                <h1 className="maya-logo relative overflow-hidden rounded-full border border-dotted border-[#d9a35f]/25 bg-transparent px-1.5 py-0.5 font-serif text-[23px] leading-tight sm:px-2 sm:py-1 sm:text-[20px]">
                  {/* REFLET SUBTIL qui balaie le badge en diagonale */}
                  <span
                    className="maya-badge-sheen pointer-events-none absolute -left-8 top-0 z-10 h-full w-8 bg-gradient-to-r from-transparent via-white/35 to-transparent blur-[2px]"
                    aria-hidden="true"
                  />
                  <span className="maya-logo-text">
                    <LogoText />
                  </span>
                </h1>
              </div>

              {/* espace logo <-> texte : le séparateur se centre dans l'espace restant */}
              <div className="flex flex-1 items-center justify-center">
                <JewelSeparator />
              </div>

              {/* TEXTES — flex centre le bloc et pousse les icônes en bas quelle que soit la langue */}
              <div ref={textBlockRef} className="flex flex-6 flex-col justify-center min-h-0">
                <div
                  dir={t.dir}
                  className={[
                    "mx-auto max-w-[270px] space-y-3 font-serif leading-[1.75] text-white/86",
                    "sm:max-w-[310px] sm:space-y-3 sm:leading-[1.7]",
                    "text-[14px] sm:text-[13.5px]",
                  ].join(" ")}
                >
                  <p>
                    <MultilineText text={t.paragraph1} />
                  </p>

                  <p>
                    <MultilineText text={t.paragraph2} />
                  </p>

                  <p className="font-semibold leading-[1.7] text-[#d9a35f]">
                    <MultilineText text={t.thanks} />
                  </p>
                </div>

                <Link
                  href="/correspondance-privee"
                  dir={t.dir}
                  onClick={(event) => event.stopPropagation()}
                  className={[
                    "relative mx-auto mt-0.5 inline-block max-w-[270px] font-serif italic leading-[1.75] text-[#e7cd9c] underline decoration-[#d9a35f]/60 decoration-1 underline-offset-[5px] transition duration-700 hover:text-[#f4c77c] hover:decoration-[#f4c77c]/80",
                    "sm:mt-0.5 sm:max-w-[310px] sm:leading-[1.7]",
                    "text-[14px] sm:text-[13.5px]",
                  ].join(" ")}
                >
                  <MultilineText text={t.privateAccess} />
                </Link>
              </div>

              {/* espace lien privé <-> icônes : le séparateur se centre dans l'espace restant */}
              <div className="flex flex-1 items-center justify-center">
                <JewelSeparator />
              </div>

              {/* ===== NAVIGATION : pages accessibles pendant la maintenance ===== */}
              {/* EN: pages reachable while the site is in maintenance */}
              <nav className="grid grid-cols-2 items-start">
                <Link
                  href="/residence"
                  onClick={(event) => event.stopPropagation()}
                  className="group flex flex-col items-center gap-2.5 px-2 text-[#d9a35f] transition duration-500"
                >
                  <ResidenceIcon className="h-[28px] w-[28px] drop-shadow-[0_0_6px_rgba(217,163,95,0.45)] transition duration-500 group-hover:scale-105 group-hover:text-[#f4c77c] sm:h-[24px] sm:w-[24px]" />
                  <span className="whitespace-nowrap font-serif text-[8px] uppercase tracking-[0.08em] text-white/82 transition duration-500 group-hover:text-[#f4c77c] sm:text-[6.7px]">
                    {t.residence}
                  </span>
                </Link>

                <Link
                  href="/elegance-origines"
                  onClick={(event) => event.stopPropagation()}
                  className="group flex flex-col items-center gap-2.5 px-2 text-[#d9a35f] transition duration-500"
                >
                  <EleganceIcon className="h-[28px] w-[28px] drop-shadow-[0_0_6px_rgba(217,163,95,0.45)] transition duration-500 group-hover:scale-105 group-hover:text-[#f4c77c] sm:h-[24px] sm:w-[24px]" />
                  <span className="whitespace-nowrap font-serif text-[8px] uppercase tracking-[0.02em] text-white/82 transition duration-500 group-hover:text-[#f4c77c] sm:text-[6.7px]">
                    <MultilineText text={t.elegance} />
                  </span>
                </Link>
              </nav>

              {/* SÉPARATEUR BAS SUPPRIMÉ ( -- ◆ -- retiré sous "correspondance privée" ) */}
            </div>
          </article>
        </section>

        {/* Zone secrète — coin bas-droite, 30×30 px invisible, 2 clics/taps → admin */}
        <button
          type="button"
          onClick={handleSecretAccess}
          onTouchEnd={(e) => { e.preventDefault(); handleSecretAccess(); }}
          aria-hidden="true"
          tabIndex={-1}
          style={{
            position: "fixed", bottom: 0, right: 0,
            width: "30px", height: "30px",
            padding: 0, margin: 0, border: "none",
            background: "transparent", cursor: "default",
            outline: "none", WebkitTapHighlightColor: "transparent",
            zIndex: 99999,
          }}
        />
      </main>
    </>
  );
}