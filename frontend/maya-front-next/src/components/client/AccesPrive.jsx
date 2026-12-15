"use client";

// V9-07 — onglet « Accès privé » de la Correspondance privée : deux entrées distinctes.
import { Link } from "@/i18n/navigation";

export const ACCES_PRIVE = {
  fr: { onglets: "Rubriques", correspondance: "Correspondance", acces: "Accès privé", intro: "Choisissez votre espace. Vous y retrouvez vos clients, leurs demandes et leurs commandes.", collaborateur: "Collaborateur", partenaire: "Partenaire", connexion: "Connexion" },
  en: { onglets: "Sections", correspondance: "Correspondence", acces: "Private access", intro: "Choose your area. You will find your clients there, with their requests and orders.", collaborateur: "Associate", partenaire: "Partner", connexion: "Sign in" },
  ar: { onglets: "الأقسام", correspondance: "المراسلة", acces: "الدخول الخاص", intro: "اختر فضاءك. ستجد فيه عملاءك وطلباتهم وطلبياتهم.", collaborateur: "متعاون", partenaire: "شريك", connexion: "تسجيل الدخول" },
  zh: { onglets: "栏目", correspondance: "私人通信", acces: "专属入口", intro: "请选择您的专区，查看您的客户及其需求和订单。", collaborateur: "协作者", partenaire: "合作伙伴", connexion: "登录" },
  ja: { onglets: "項目", correspondance: "お問い合わせ", acces: "専用アクセス", intro: "ご利用のページをお選びください。担当のお客様とそのご希望、ご注文をご覧いただけます。", collaborateur: "協力者", partenaire: "パートナー", connexion: "ログイン" },
  ko: { onglets: "메뉴", correspondance: "프라이빗 문의", acces: "전용 접속", intro: "이용하실 공간을 선택하세요. 담당 고객과 고객의 희망 사항, 주문을 확인할 수 있습니다.", collaborateur: "협력자", partenaire: "파트너", connexion: "로그인" },
};

export function OngletsCorrespondance({ lang, actif, onChange }) {
  const t = ACCES_PRIVE[lang] || ACCES_PRIVE.fr;
  const ids = ["correspondance", "acces"];
  const touche = (e) => {
    if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    const autre = ids.find((i) => i !== actif);
    onChange(autre);
    document.getElementById(`cpv-onglet-${autre}`)?.focus();
  };
  return (
    <div className="cpv-onglets" role="tablist" aria-label={t.onglets} onKeyDown={touche}>
      {ids.map((i) => (
        <button key={i} type="button" role="tab" id={`cpv-onglet-${i}`} aria-controls={`cpv-panneau-${i}`} aria-selected={actif === i} tabIndex={actif === i ? 0 : -1} className="cpv-onglet" onClick={() => onChange(i)}>{t[i]}</button>
      ))}
    </div>
  );
}

export default function AccesPrive({ lang }) {
  const t = ACCES_PRIVE[lang] || ACCES_PRIVE.fr;
  return (
    <section className="cpv-acces">
      <p className="cpv-acces-intro">{t.intro}</p>
      <div className="cpv-acces-choix">
        {["collaborateur", "partenaire"].map((r) => (
          <Link key={r} href={`/acces-${r}`} className="cpv-acces-carte">
            <span className="cpv-acces-nom">{t[r]}</span>
            <span className="cpv-acces-lien">{t.connexion}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
