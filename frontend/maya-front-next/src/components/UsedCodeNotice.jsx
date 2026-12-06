"use client";

// Cadre « Code déjà utilisé ! » (décision du 06/12/2026, révisée : un code est
// utilisable 6 mois après sa première utilisation, puis « Code expiré ! »). Quand un code déjà utilisé est saisi de nouveau
// (/acces-analyses-eurofins, /client/informations-gestion), ce petit cadre
// propose :
//   [Veuillez contacter La Maison]  -> formulaire, objet « Contacter La Maison »
//   Déjà client ? Oui (o) -> Correspondance privée · Non (n) -> formulaire
// Les touches o / n fonctionnent aussi (hors saisie dans un champ).

import { useEffect, useState } from "react";

const T = {
  fr: { expiredTitle: "Code expiré !", title: "Code déjà utilisé !", contact: "Veuillez contacter La Maison", already: "Déjà client ?", yes: "Oui", no: "Non", subject: "Objet", subjectValue: "Contacter La Maison", firstName: "Prénom", lastName: "Nom", email: "E-mail", message: "Message", send: "Envoyer", sending: "Envoi…", sent: "La Maison a bien reçu votre message.", error: "Envoi impossible. Réessayez plus tard.", close: "Fermer" },
  en: { expiredTitle: "Code expired!", title: "Code already used!", contact: "Please contact La Maison", already: "Already a client?", yes: "Yes", no: "No", subject: "Subject", subjectValue: "Contact La Maison", firstName: "First name", lastName: "Last name", email: "E-mail", message: "Message", send: "Send", sending: "Sending…", sent: "La Maison has received your message.", error: "Unable to send. Please try again later.", close: "Close" },
  ar: { expiredTitle: "انتهت صلاحية الرمز!", title: "تم استخدام الرمز من قبل!", contact: "يرجى التواصل مع الدار", already: "هل أنت عميل بالفعل؟", yes: "نعم", no: "لا", subject: "الموضوع", subjectValue: "التواصل مع الدار", firstName: "الاسم", lastName: "اللقب", email: "البريد الإلكتروني", message: "الرسالة", send: "إرسال", sending: "جارٍ الإرسال…", sent: "تلقّت الدار رسالتك.", error: "تعذّر الإرسال. حاول لاحقًا.", close: "إغلاق" },
  zh: { expiredTitle: "代码已过期！", title: "代码已被使用！", contact: "请联系本庄园", already: "已是客户？", yes: "是", no: "否", subject: "主题", subjectValue: "联系本庄园", firstName: "名", lastName: "姓", email: "电子邮箱", message: "留言", send: "发送", sending: "发送中…", sent: "本庄园已收到您的留言。", error: "发送失败，请稍后再试。", close: "关闭" },
  ja: { expiredTitle: "このコードは有効期限切れです", title: "このコードは使用済みです", contact: "メゾンへお問い合わせください", already: "すでにお客様ですか？", yes: "はい", no: "いいえ", subject: "件名", subjectValue: "メゾンへのお問い合わせ", firstName: "名", lastName: "姓", email: "メールアドレス", message: "メッセージ", send: "送信", sending: "送信中…", sent: "メゾンはメッセージを受け取りました。", error: "送信できませんでした。後ほどお試しください。", close: "閉じる" },
  ko: { expiredTitle: "만료된 코드입니다!", title: "이미 사용된 코드입니다!", contact: "메종에 문의해 주세요", already: "이미 고객이신가요?", yes: "예", no: "아니요", subject: "제목", subjectValue: "메종에 문의하기", firstName: "이름", lastName: "성", email: "이메일", message: "메시지", send: "보내기", sending: "보내는 중…", sent: "메종이 메시지를 받았습니다.", error: "보낼 수 없습니다. 나중에 다시 시도하세요.", close: "닫기" },
};

export default function UsedCodeNotice({ code = "", lang = "fr", expired = false }) {
  const t = T[lang] || T.fr;
  const [form, setForm] = useState(false);
  const [state, setState] = useState("idle"); // idle | sending | sent | error
  const correspondance = lang === "fr" ? "/correspondance-privee" : `/${lang}/correspondance-privee`;

  useEffect(() => {
    const onKey = (e) => {
      const tag = (e.target?.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "o" || e.key === "O") window.location.assign(correspondance);
      if (e.key === "n" || e.key === "N") setForm(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [correspondance]);

  async function submit(e) {
    e.preventDefault();
    const el = e.currentTarget;
    if (!el.checkValidity()) { el.reportValidity(); return; }
    setState("sending");
    try {
      const fd = new FormData(el);
      const res = await fetch("/api/contact", { method: "POST", body: fd, headers: { "X-Requested-With": "XMLHttpRequest" } });
      const d = await res.json().catch(() => ({}));
      setState(d.ok ? "sent" : "error");
    } catch {
      setState("error");
    }
  }

  return (
    <div className="ucn" role="alert" dir={lang === "ar" ? "rtl" : "ltr"}>
      <style>{`
        .ucn { max-width:420px; margin:22px auto 0; padding:18px 22px 16px; border:1px solid rgba(217,163,95,.45); background:linear-gradient(180deg,rgba(217,163,95,.07),rgba(217,163,95,.02)); text-align:center; font-family:var(--font-cormorant, Georgia, serif); color:#f5f0e8; animation:ucn-in .35s ease-out; }
        @keyframes ucn-in { from { opacity:0; transform:translateY(-4px); } to { opacity:1; transform:none; } }
        .ucn-title { margin:0 0 10px; color:#e7b46a; font-size:18px; letter-spacing:.14em; text-transform:uppercase; }
        .ucn-rule { width:42px; height:1px; margin:0 auto 12px; background:rgba(217,163,95,.6); }
        .ucn-link { background:none; border:0; border-bottom:1px solid rgba(217,163,95,.55); padding:0 0 2px; color:#d9a35f; font:inherit; font-size:17px; font-style:italic; cursor:pointer; }
        .ucn-link:hover, .ucn-link:focus-visible { color:#f4c77c; border-color:#f4c77c; outline:none; }
        .ucn-ask { margin:14px 0 0; font-size:15px; color:rgba(245,240,232,.75); display:flex; gap:10px; justify-content:center; align-items:center; flex-wrap:wrap; }
        .ucn-choice { border:1px solid rgba(217,163,95,.55); border-radius:9999px; padding:3px 14px; color:#d9a35f; background:transparent; font:inherit; font-size:14px; font-style:italic; cursor:pointer; text-decoration:none; }
        .ucn-choice:hover, .ucn-choice:focus-visible { background:rgba(217,163,95,.12); outline:none; }
        .ucn-choice kbd { font-family:inherit; font-style:normal; opacity:.6; margin-inline-start:4px; }
        .ucn-form { margin-top:14px; display:grid; gap:8px; text-align:start; }
        .ucn-form label { font-size:11px; letter-spacing:.18em; text-transform:uppercase; color:rgba(217,163,95,.8); }
        .ucn-form input, .ucn-form textarea { width:100%; box-sizing:border-box; background:transparent; border:1px solid rgba(217,163,95,.3); border-radius:3px; padding:7px 9px; color:#f5f0e8; font:inherit; font-size:15px; }
        .ucn-form input:focus, .ucn-form textarea:focus { border-color:rgba(217,163,95,.85); outline:none; }
        .ucn-subject { padding:6px 9px; border:1px dashed rgba(217,163,95,.35); color:#f4c77c; font-style:italic; }
        .ucn-two { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
        .ucn-hp { position:absolute; left:-9999px; width:1px; height:1px; overflow:hidden; }
        .ucn-ok { margin:12px 0 0; color:#f4c77c; font-style:italic; }
        .ucn-err { margin:8px 0 0; color:rgba(217,130,95,.95); }
      `}</style>
      <p className="ucn-title">{expired ? t.expiredTitle : t.title}</p>
      <div className="ucn-rule" aria-hidden="true" />
      <button type="button" className="ucn-link" onClick={() => setForm(true)}>{t.contact}</button>
      <p className="ucn-ask">
        <span>{t.already}</span>
        <a className="ucn-choice" href={correspondance}>{t.yes}<kbd>o</kbd></a>
        <button type="button" className="ucn-choice" onClick={() => setForm(true)}>{t.no}<kbd>n</kbd></button>
      </p>
      {form && state === "sent" && <p className="ucn-ok">{t.sent}</p>}
      {form && state !== "sent" && (
        <form className="ucn-form" onSubmit={submit} noValidate>
          <input type="hidden" name="objet" value="Contacter La Maison" />
          <input type="hidden" name="profil" value="Code déjà utilisé" />
          <input type="hidden" name="contexte" value={`Code déjà utilisé : ${code}`.slice(0, 120)} />
          <input type="hidden" name="lang" value={lang} />
          <div className="ucn-hp" aria-hidden="true"><input name="company" tabIndex={-1} autoComplete="off" /></div>
          <label>{t.subject}</label>
          <div className="ucn-subject">{t.subjectValue}</div>
          <div className="ucn-two">
            <div><label htmlFor="ucn-prenom">{t.firstName}</label><input id="ucn-prenom" name="prenom" required autoComplete="given-name" /></div>
            <div><label htmlFor="ucn-nom">{t.lastName}</label><input id="ucn-nom" name="nom" required autoComplete="family-name" /></div>
          </div>
          <label htmlFor="ucn-email">{t.email}</label>
          <input id="ucn-email" name="email" type="email" required autoComplete="email" dir="ltr" />
          <label htmlFor="ucn-message">{t.message}</label>
          <textarea id="ucn-message" name="message" rows={4} required />
          <p style={{ textAlign: "center", margin: "6px 0 0" }}>
            <button type="submit" className="ucn-choice" disabled={state === "sending"}>{state === "sending" ? t.sending : t.send}</button>
          </p>
          {state === "error" && <p className="ucn-err">{t.error}</p>}
        </form>
      )}
    </div>
  );
}
