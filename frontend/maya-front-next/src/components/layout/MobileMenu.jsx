"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "@/i18n/navigation";
import { navigation } from "@/data/navigation";
import { useLanguage } from "@/context/LanguageContext";
import { translations } from "@/data/translations";

// Animation burger : barres → goutte de miel → croix
// Les 3 états sont superposés au même endroit, seule l'opacité change
function BurgerDrop({ isOpen }) {
  const [phase, setPhase] = useState("bars");

  useEffect(() => {
    setPhase("drop");
    const t = setTimeout(() => setPhase(isOpen ? "x" : "bars"), 280);
    return () => clearTimeout(t);
  }, [isOpen]);

  const layer = {
    position: "absolute",
    left: "50%",
    top: "50%",
    transform: "translate(-50%, -50%)",
    transition: "opacity 0.2s ease",
  };

  return (
    <span style={{ position: "relative", display: "block", width: "9.36px", height: "9.36px" }}>
      {/* BARRES */}
      <span style={{ ...layer, opacity: phase === "bars" ? 1 : 0, width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "1.6px" }}>
        <span style={{ display: "block", width: "8px", height: "1px", background: "#d9a35f", borderRadius: "1px" }} />
        <span style={{ display: "block", width: "8px", height: "1px", background: "#d9a35f", borderRadius: "1px" }} />
        <span style={{ display: "block", width: "8px", height: "1px", background: "#d9a35f", borderRadius: "1px" }} />
      </span>

      {/* GOUTTE DE MIEL */}
      <span style={{ ...layer, opacity: phase === "drop" ? 1 : 0 }}>
        <svg width="6.64" height="8.64" viewBox="0 0 10 13" fill="none" aria-hidden="true">
          <path
            d="M5 0.5C6.5 2.5 9.5 6 9.5 8.5C9.5 11 7.5 12.5 5 12.5C2.5 12.5 0.5 11 0.5 8.5C0.5 6 3.5 2.5 5 0.5Z"
            stroke="rgba(217,163,95,0.9)" strokeWidth="1.2" fill="rgba(217,163,95,0.08)"
          />
        </svg>
      </span>

      {/* CROIX */}
      <span style={{ ...layer, opacity: phase === "x" ? 1 : 0, display: "block", width: "8px", height: "8px" }}>
        <span style={{ position: "absolute", left: "50%", top: "50%", width: "8px", height: "1px", background: "#d9a35f", borderRadius: "1px", transform: "translate(-50%, -50%) rotate(45deg)" }} />
        <span style={{ position: "absolute", left: "50%", top: "50%", width: "8px", height: "1px", background: "#d9a35f", borderRadius: "1px", transform: "translate(-50%, -50%) rotate(-45deg)" }} />
      </span>
    </span>
  );
}

export default function MobileMenu({ translatedNav }) {
  const { currentLang } = useLanguage();
  const tui = translations[currentLang]?.ui || translations.fr.ui;
  const router = useRouter();
  const pathname = usePathname();

  const items = translatedNav || navigation.map((item) => ({
    ...item,
    label: item.key,
    children: item.children?.map((child) => ({ ...child, label: child.key })),
  }));

  const [isOpen, setIsOpen] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [animLock, setAnimLock] = useState(false);
  const [openIndex, setOpenIndex] = useState(null);

  const panelRef = useRef(null);
  const closeTimerRef = useRef(null);
  const unlockTimerRef = useRef(null);
  const lastBurgerActivationRef = useRef(0);
  const openingBlockedUntilRef = useRef(0);

  // Ouverture/fermeture réactives au tap. Le verrou d'animation stabilise la
  // transition interne ; la protection anti-taps ci-dessous ne bloque que les
  // réouvertures après plusieurs activations espacées de moins de 500 ms.
  const OPEN_CLOSE_DURATION = 280;
  const CLICK_LOCK_DURATION = 280;
  const RAPID_ACTIVATION_INTERVAL = 500;
  const OPENING_BLOCK_DURATION = 1000;

  const openMenu = () => {
    if (animLock || isOpen) return;
    setAnimLock(true);
    setIsClosing(false);
    setIsOpen(true);
    clearTimeout(unlockTimerRef.current);
    unlockTimerRef.current = setTimeout(() => setAnimLock(false), CLICK_LOCK_DURATION);
  };

  const closeMenu = () => {
    if (!isOpen) return;
    setAnimLock(true);
    setIsClosing(true);
    clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      setIsOpen(false);
      setIsClosing(false);
      setOpenIndex(null);
    }, OPEN_CLOSE_DURATION);
    clearTimeout(unlockTimerRef.current);
    unlockTimerRef.current = setTimeout(() => setAnimLock(false), CLICK_LOCK_DURATION);
  };

  const handleBurgerClick = () => {
    const now = Date.now();
    const isRapidActivation =
      lastBurgerActivationRef.current > 0 &&
      now - lastBurgerActivationRef.current < RAPID_ACTIVATION_INTERVAL;

    lastBurgerActivationRef.current = now;

    if (isRapidActivation) {
      openingBlockedUntilRef.current = now + OPENING_BLOCK_DURATION;
    }

    // Une fermeture reste toujours disponible. En revanche, après des taps
    // rapprochés, aucune réouverture n'est acceptée pendant une seconde.
    if (isOpen) {
      closeMenu();
      return;
    }

    if (now < openingBlockedUntilRef.current) return;
    openMenu();
  };

  const toggleSubmenu = (index) => {
    if (animLock) return;
    setOpenIndex((current) => (current === index ? null : index));
  };

  const handleOverlayMouseDown = (event) => {
    if (!panelRef.current) return;
    if (!panelRef.current.contains(event.target)) closeMenu();
  };

  // Voile noir de transition entre pages : couvre l'écran avant de
  // naviguer, puis se dissipe une fois la page cible affichée.
  const [veilVisible, setVeilVisible] = useState(false);
  const [veilOut, setVeilOut] = useState(false);
  const pendingHrefRef = useRef(null);
  const veilTimerRef = useRef(null);

  const VEIL_IN_DURATION = 420;
  const VEIL_HOLD_DURATION = 180;
  const VEIL_OUT_DURATION = 7000;

  const navigateWithVeil = (href) => {
    closeMenu();
    if (href === pathname) return;
    pendingHrefRef.current = href;
    setVeilOut(false);
    setVeilVisible(true);
    clearTimeout(veilTimerRef.current);
    veilTimerRef.current = setTimeout(() => {
      router.push(href);
    }, VEIL_IN_DURATION);
  };

  useEffect(() => {
    if (!veilVisible || !pendingHrefRef.current || pathname !== pendingHrefRef.current) return;
    const holdTimer = setTimeout(() => {
      setVeilOut(true);
      veilTimerRef.current = setTimeout(() => {
        setVeilVisible(false);
        setVeilOut(false);
        pendingHrefRef.current = null;
      }, VEIL_OUT_DURATION);
    }, VEIL_HOLD_DURATION);
    return () => clearTimeout(holdTimer);
  }, [pathname, veilVisible]);

  useEffect(() => () => clearTimeout(veilTimerRef.current), []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && isOpen) closeMenu();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, animLock]);

  useEffect(() => {
    if (!isOpen && !isClosing) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = originalOverflow; };
  }, [isOpen, isClosing]);

  useEffect(() => {
    return () => {
      clearTimeout(closeTimerRef.current);
      clearTimeout(unlockTimerRef.current);
    };
  }, []);

  return (
    <>
      {/* BOUTON BURGER — même taille que le rond drapeau (17.5px) */}
      <button
        type="button"
        aria-label={isOpen ? tui.closeMenu : tui.openMenu}
        aria-expanded={isOpen}
        onClick={handleBurgerClick}
        dir="ltr"
        className="fixed right-[5.67px] top-[14.67px] z-[120] flex h-[14px] w-[14px] touch-manipulation items-center justify-center rounded-full border border-[#d9a35f]/80 bg-black/85 text-[#d9a35f] shadow-[0_0_10px_rgba(217,163,95,0.45)] transition duration-[1200ms] hover:border-[#f4c77c] min-[857px]:hidden"
      >
        <BurgerDrop isOpen={isOpen} />
      </button>

      {(isOpen || isClosing) && (
        <div
          onMouseDown={handleOverlayMouseDown}
          className={`fixed inset-0 z-[110] min-[857px]:hidden transition-all ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isClosing
              ? "pointer-events-none opacity-0 duration-[280ms]"
              : "opacity-100 duration-[280ms]"
          }`}
        >
          {/* VOILE SOMBRE — fond noir luxueux uni, sans motif alvéolé */}
          <div className="absolute inset-0 bg-black/80 backdrop-blur-[1.5px]" />
          <div className="pointer-events-none absolute inset-0" style={{ backgroundColor: "#0a0805" }} />

          {/* FOND SUBTIL */}
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_25%,rgba(217,163,95,0.10),transparent_34%),linear-gradient(90deg,rgba(0,0,0,0.85)_0%,rgba(16,11,6,0.55)_50%,rgba(0,0,0,0.85)_100%)]" />

          {/* FAISCEAUX LUMINEUX */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div
              className="absolute -left-[10%] top-[-8%] h-[145%] w-[28%] rounded-full blur-[30px]"
              style={{
                background: "linear-gradient(180deg, rgba(217,163,95,0.00) 0%, rgba(217,163,95,0.10) 34%, rgba(255,220,160,0.18) 50%, rgba(217,163,95,0.07) 74%, rgba(217,163,95,0.00) 100%)",
                animation: "mayaBeamFloat 14s ease-in-out infinite",
              }}
            />
            <div
              className="absolute left-[27%] top-[-12%] h-[150%] w-[18%] rounded-full blur-[32px]"
              style={{
                background: "linear-gradient(180deg, rgba(184,137,77,0.00) 0%, rgba(184,137,77,0.08) 36%, rgba(255,225,170,0.14) 52%, rgba(184,137,77,0.05) 76%, rgba(184,137,77,0.00) 100%)",
                animation: "mayaBeamFloat2 18s ease-in-out infinite",
              }}
            />
            <div
              className="absolute right-[5%] top-[-10%] h-[145%] w-[23%] rounded-full blur-[32px]"
              style={{
                background: "linear-gradient(180deg, rgba(217,163,95,0.00) 0%, rgba(217,163,95,0.07) 32%, rgba(255,228,170,0.13) 54%, rgba(217,163,95,0.05) 76%, rgba(217,163,95,0.00) 100%)",
                animation: "mayaBeamFloat 16s ease-in-out infinite reverse",
              }}
            />
          </div>

          {/* FILIGRANE PAGE */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
            <span className="select-none font-serif text-[32px] font-bold uppercase tracking-[0.18em] text-white/[0.035]">
              {items[0]?.label || "RÉSIDENCE"}
            </span>
          </div>

          {/* PANNEAU — hauteur épouse le contenu, ne coupe jamais les menus ;
              plafonnée par la hauteur d'écran disponible (scroll interne en dernier recours) */}
          <div className="absolute left-1/2 top-[46.67px] w-[61vw] max-w-[383px] -translate-x-1/2">
            <div
              ref={panelRef}
              className={`maya-panel-scroll relative max-h-[calc(100dvh-110px)] overflow-y-auto overflow-x-hidden rounded-[13.3px] border border-[#d9a35f]/18 bg-[linear-gradient(180deg,rgba(8,6,3,0.98)_0%,rgba(12,9,5,0.97)_42%,rgba(18,13,7,0.96)_100%)] shadow-[0_0_40px_rgba(0,0,0,0.85),0_0_24px_rgba(217,163,95,0.22),inset_0_1px_0_rgba(244,199,124,0.08)] transition-all ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isClosing
                  ? "translate-y-5 scale-[0.985] opacity-0 duration-[280ms]"
                  : "translate-y-0 scale-100 opacity-100 duration-[280ms]"
              }`}
              style={{
                animation: isClosing ? "none" : "mayaPanelEnter 0.32s ease both",
              }}
            >
              {/* RAYON — faisceau diagonal traversant le panneau, discret et lent */}
              <div
                className="pointer-events-none absolute inset-y-0 left-[-38%] w-[40%] blur-[14px]"
                style={{
                  background: "linear-gradient(90deg, rgba(217,163,95,0) 0%, rgba(217,163,95,0.06) 30%, rgba(255,232,185,0.22) 50%, rgba(217,163,95,0.06) 70%, rgba(217,163,95,0) 100%)",
                  animation: isClosing ? "none" : "mayaPanelSoftShine 11s ease-in-out infinite",
                }}
              />

              {/* GLOW COIN */}
              <div className="pointer-events-none absolute left-0 top-0 h-[42.4px] w-[70.9px] bg-[radial-gradient(circle_at_10%_0%,rgba(244,199,124,0.12),transparent_62%)]" />

              <nav className="relative z-10 px-[12.6px] py-[85.5px]">
                <ul className="space-y-[3px]">
                  {items.map((item, index) => {
                    const hasChildren = Array.isArray(item.children) && item.children.length > 0;
                    const isSubmenuOpen = openIndex === index;
                    const showFirstGroupLine = index === 0;
                    const showLastGroupLine = index === 4;

                    return (
                      <li key={`${item.key}-${index}`} className="relative">
                        {showFirstGroupLine && (
                          <span className="pointer-events-none absolute left-0 top-[8.25px] h-[45.88px] w-[1.33px] rounded-full bg-gradient-to-b from-[#f7d98f] via-[#d9a35f] to-[#9d6a2d] shadow-[0_0_6px_rgba(217,163,95,0.45)]" />
                        )}
                        {showLastGroupLine && (
                          <span className="pointer-events-none absolute left-0 top-[8.25px] h-[45.88px] w-[1.33px] rounded-full bg-gradient-to-b from-[#f7d98f] via-[#d9a35f] to-[#9d6a2d] shadow-[0_0_6px_rgba(217,163,95,0.45)]" />
                        )}

                        <div className="flex items-center justify-between gap-[5.3px] py-[8.25px] pl-[10.6px]">
                          {hasChildren ? (
                            <button
                              type="button"
                              onClick={() => toggleSubmenu(index)}
                              className="group flex w-full items-center justify-between text-left"
                            >
                              <span className={`inline-block text-[8.8px] font-semibold uppercase tracking-[0.14em] transition-all duration-[1800ms] group-hover:text-[#f1cd8d] ${index % 2 === 0 ? "text-white" : "text-[#d9a35f]"}`}>
                                {item.label}
                              </span>
                            </button>
                          ) : (
                            <Link
                              href={item.href}
                              onClick={(event) => {
                                event.preventDefault();
                                navigateWithVeil(item.href);
                              }}
                              className="group flex w-full items-center"
                            >
                              <span className={`inline-block text-[8.8px] font-semibold uppercase tracking-[0.14em] transition-all duration-[1800ms] group-hover:text-[#f1cd8d] ${index % 2 === 0 ? "text-white" : "text-[#d9a35f]"}`}>
                                {item.label}
                              </span>
                            </Link>
                          )}
                        </div>

                        {hasChildren && (
                          <div
                            className={`overflow-hidden transition-all ease-[cubic-bezier(0.22,1,0.36,1)] ${
                              isSubmenuOpen
                                ? "max-h-[213px] pb-[13px] opacity-100 duration-[1600ms]"
                                : "max-h-0 opacity-0 duration-[1600ms]"
                            }`}
                          >
                            <div className="ml-[13.3px] border-l border-[#d9a35f]/70 pl-[8.6px]">
                              <ul className="space-y-2 pt-1">
                                {item.children.map((child, childIndex) => (
                                  <li key={`${child.key}-${childIndex}`}>
                                    <Link
                                      href={child.href}
                                      onClick={(event) => {
                                        event.preventDefault();
                                        navigateWithVeil(child.href);
                                      }}
                                      className="block text-[7.2px] italic text-white/92 transition duration-[1600ms] hover:text-[#f1cd8d]"
                                    >
                                      {child.label}
                                    </Link>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </nav>
            </div>
          </div>
        </div>
      )}

      {/* VOILE NOIR DE TRANSITION — recouvre la page puis se dissipe en flou */}
      {veilVisible && (
        <div
          aria-hidden="true"
          className={`fixed inset-0 z-300 min-[857px]:hidden transition-[opacity,filter] ease-[cubic-bezier(0.22,1,0.36,1)] ${
            veilOut
              ? `opacity-0 blur-2xl duration-[${VEIL_OUT_DURATION}ms]`
              : `opacity-100 blur-none duration-[${VEIL_IN_DURATION}ms]`
          }`}
        >
          <div className="absolute inset-0 bg-black/85 backdrop-blur-[1.5px]" />
        </div>
      )}
    </>
  );
}
