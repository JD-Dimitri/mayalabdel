"use client";

// V5.1 — parcours client à double vérification (e-mail + SMS), puis reconnexion par e-mail.
//
// Étapes : code gravé + adresse e-mail + téléphone → code e-mail (XXX-123-E1) et code SMS (6 chiffres)
// → « ACTIVER MON ESPACE CLIENT » (bouton actif seulement quand les deux sont vérifiés ; le serveur le
// revérifie). Connexions suivantes : code gravé + adresse déjà vérifiée → code e-mail seul.
// V5.3 §05 : l'identifiant du parcours est gardé dans le stockage de l'onglet ; changer de langue
// recharge la page sans relancer d'envoi et conserve les vérifications réussies et leur expiration.
// Les codes reçus ne sont jamais stockés côté navigateur.
import { useCallback, useEffect, useRef, useState } from "react";
import { DIAL_CODES } from "@/lib/gestion/phone.mjs";
import AccessAssistance from "@/components/AccessAssistance";

const JOURNEY_KEY = "maya-client-journey";

const V = {
  fr: {
    code: "Code client", email: "Adresse e-mail", phone: "Téléphone mobile", dial: "Indicatif",
    phoneHint: "Demandé lors de la première activation, pour la vérification par SMS.",
    start: "Recevoir mes codes de vérification", sending: "Envoi…",
    needPhone: "Pour la première activation, indiquez votre numéro de téléphone mobile.",
    invalid: "Vérifiez le code client et l’adresse e-mail saisis.", invalidPhone: "Ce numéro de téléphone n’est pas valide pour l’indicatif choisi.",
    sent: (e, p) => `Si ces informations correspondent à un coffret, un code a été envoyé à ${e}${p ? ` et un code par SMS au ${p}` : ""}.`,
    emailCode: "Code reçu par e-mail", smsCode: "Code reçu par SMS", emailPh: "ABC-123-D4", smsPh: "123456",
    verify: "Vérifier", verified: "Vérifié", resend: "Renvoyer le code", wait: (s) => `Nouvel envoi possible dans ${s} s`,
    activate: "ACTIVER MON ESPACE CLIENT", activating: "Activation…",
    activateHint: "Le bouton s’active lorsque les deux vérifications sont réussies.",
    invalidOtp: (n) => `Code incorrect.${n !== undefined ? ` Essais restants : ${n}.` : ""}`,
    locked: "Trop d’essais : demandez un nouveau code.", expiredOtp: "Ce code a expiré : demandez un nouveau code.",
    expiredJourney: "La vérification a expiré. Merci de recommencer.",
    failed: "Nous n’avons pas pu finaliser votre vérification. Nous vous invitons à réessayer ou à contacter La Maison.",
    tooMany: "Trop de demandes. Réessayez dans quelques minutes.", restart: "Recommencer",
    disabled: "Ce service est momentanément indisponible.",
    validity: "Après activation, votre espace est ouvert pour six mois.",
  },
  en: {
    code: "Client code", email: "E-mail address", phone: "Mobile phone", dial: "Country code",
    phoneHint: "Requested at first activation, for SMS verification.",
    start: "Receive my verification codes", sending: "Sending…",
    needPhone: "For the first activation, please enter your mobile phone number.",
    invalid: "Please check the client code and e-mail address entered.", invalidPhone: "This phone number is not valid for the selected country code.",
    sent: (e, p) => `If these details match a box, a code has been sent to ${e}${p ? ` and an SMS code to ${p}` : ""}.`,
    emailCode: "Code received by e-mail", smsCode: "Code received by SMS", emailPh: "ABC-123-D4", smsPh: "123456",
    verify: "Verify", verified: "Verified", resend: "Resend the code", wait: (s) => `New sending possible in ${s} s`,
    activate: "ACTIVATE MY CLIENT AREA", activating: "Activating…",
    activateHint: "The button becomes active once both verifications succeed.",
    invalidOtp: (n) => `Incorrect code.${n !== undefined ? ` Attempts left: ${n}.` : ""}`,
    locked: "Too many attempts: please request a new code.", expiredOtp: "This code has expired: please request a new code.",
    expiredJourney: "The verification has expired. Please start again.",
    failed: "We were unable to complete your verification. Please try again or contact La Maison.",
    tooMany: "Too many requests. Please try again in a few minutes.", restart: "Start again",
    disabled: "This service is temporarily unavailable.",
    validity: "Once activated, your area is open for six months.",
  },
  ar: {
    code: "رمز العميل", email: "البريد الإلكتروني", phone: "الهاتف المحمول", dial: "رمز الدولة",
    phoneHint: "مطلوب عند التفعيل الأول، للتحقق عبر الرسائل القصيرة.",
    start: "استلام رموز التحقق", sending: "جارٍ الإرسال…",
    needPhone: "للتفعيل الأول، يرجى إدخال رقم هاتفك المحمول.",
    invalid: "يرجى التحقق من رمز العميل والبريد الإلكتروني المُدخلين.", invalidPhone: "رقم الهاتف هذا غير صالح لرمز الدولة المختار.",
    sent: (e, p) => `إذا كانت هذه المعلومات مطابقة لعلبة، فقد أُرسل رمز إلى ${e}${p ? ` ورمز عبر رسالة قصيرة إلى ${p}` : ""}.`,
    emailCode: "الرمز المستلم عبر البريد الإلكتروني", smsCode: "الرمز المستلم عبر الرسالة القصيرة", emailPh: "ABC-123-D4", smsPh: "123456",
    verify: "تحقق", verified: "تم التحقق", resend: "إعادة إرسال الرمز", wait: (s) => `يمكن إعادة الإرسال بعد ${s} ثانية`,
    activate: "تفعيل فضاء العميل الخاص بي", activating: "جارٍ التفعيل…",
    activateHint: "يصبح الزر نشطًا بعد نجاح عمليتي التحقق.",
    invalidOtp: (n) => `رمز غير صحيح.${n !== undefined ? ` المحاولات المتبقية: ${n}.` : ""}`,
    locked: "محاولات كثيرة: يرجى طلب رمز جديد.", expiredOtp: "انتهت صلاحية هذا الرمز: يرجى طلب رمز جديد.",
    expiredJourney: "انتهت صلاحية التحقق. يرجى البدء من جديد.",
    failed: "لم نتمكن من إتمام عملية التحقق. ندعوكم إلى إعادة المحاولة أو التواصل مع الدار.",
    tooMany: "طلبات كثيرة. يرجى المحاولة بعد بضع دقائق.", restart: "البدء من جديد",
    disabled: "هذه الخدمة غير متاحة مؤقتًا.",
    validity: "بعد التفعيل، يبقى فضاؤك مفتوحًا لمدة ستة أشهر.",
  },
  zh: {
    code: "客户代码", email: "电子邮箱", phone: "手机号码", dial: "国际区号",
    phoneHint: "首次激活时需要，用于短信验证。",
    start: "接收验证码", sending: "发送中…",
    needPhone: "首次激活时，请输入您的手机号码。",
    invalid: "请检查所输入的客户代码和电子邮箱。", invalidPhone: "该手机号码与所选区号不符。",
    sent: (e, p) => `如果这些信息与某个礼盒相符，验证码已发送至 ${e}${p ? `，短信验证码已发送至 ${p}` : ""}。`,
    emailCode: "电子邮件验证码", smsCode: "短信验证码", emailPh: "ABC-123-D4", smsPh: "123456",
    verify: "验证", verified: "已验证", resend: "重新发送验证码", wait: (s) => `${s} 秒后可重新发送`,
    activate: "激活我的客户专区", activating: "正在激活…",
    activateHint: "两项验证均成功后，此按钮方可使用。",
    invalidOtp: (n) => `验证码错误。${n !== undefined ? `剩余次数：${n}。` : ""}`,
    locked: "尝试次数过多：请重新获取验证码。", expiredOtp: "该验证码已过期：请重新获取验证码。",
    expiredJourney: "验证已过期，请重新开始。",
    failed: "我们未能完成您的验证。请重试或联系本庄园。",
    tooMany: "请求过多，请几分钟后再试。", restart: "重新开始",
    disabled: "该服务暂时不可用。",
    validity: "激活后，您的专区开放六个月。",
  },
  ja: {
    code: "お客様コード", email: "メールアドレス", phone: "携帯電話番号", dial: "国番号",
    phoneHint: "初回の有効化時に、SMS認証のため必要です。",
    start: "認証コードを受け取る", sending: "送信中…",
    needPhone: "初回の有効化のため、携帯電話番号をご入力ください。",
    invalid: "入力したお客様コードとメールアドレスをご確認ください。", invalidPhone: "選択した国番号に対して、この電話番号は無効です。",
    sent: (e, p) => `入力内容がボックスと一致する場合、${e} にコードを${p ? `、${p} にSMSコードを` : ""}お送りしました。`,
    emailCode: "メールで受け取ったコード", smsCode: "SMSで受け取ったコード", emailPh: "ABC-123-D4", smsPh: "123456",
    verify: "確認", verified: "確認済み", resend: "コードを再送", wait: (s) => `${s}秒後に再送できます`,
    activate: "お客様専用ページを有効化", activating: "有効化中…",
    activateHint: "2つの認証が完了すると、ボタンが有効になります。",
    invalidOtp: (n) => `コードが正しくありません。${n !== undefined ? `残り${n}回。` : ""}`,
    locked: "試行回数が多すぎます。新しいコードをご請求ください。", expiredOtp: "このコードは有効期限切れです。新しいコードをご請求ください。",
    expiredJourney: "認証の有効期限が切れました。最初からやり直してください。",
    failed: "認証を完了できませんでした。もう一度お試しいただくか、メゾンへお問い合わせください。",
    tooMany: "リクエストが多すぎます。数分後に再度お試しください。", restart: "やり直す",
    disabled: "このサービスは現在ご利用いただけません。",
    validity: "有効化後、6か月間ご利用いただけます。",
  },
  ko: {
    code: "고객 코드", email: "이메일 주소", phone: "휴대전화 번호", dial: "국가 번호",
    phoneHint: "최초 활성화 시 SMS 인증을 위해 필요합니다.",
    start: "인증 코드 받기", sending: "보내는 중…",
    needPhone: "최초 활성화를 위해 휴대전화 번호를 입력해 주세요.",
    invalid: "입력하신 고객 코드와 이메일 주소를 확인해 주세요.", invalidPhone: "선택한 국가 번호에 맞지 않는 전화번호입니다.",
    sent: (e, p) => `입력하신 정보가 상자와 일치하면 ${e}(으)로 코드가${p ? `, ${p}(으)로 SMS 코드가` : ""} 발송되었습니다.`,
    emailCode: "이메일로 받은 코드", smsCode: "SMS로 받은 코드", emailPh: "ABC-123-D4", smsPh: "123456",
    verify: "확인", verified: "확인됨", resend: "코드 다시 보내기", wait: (s) => `${s}초 후 다시 보낼 수 있습니다`,
    activate: "고객 전용 공간 활성화", activating: "활성화 중…",
    activateHint: "두 가지 인증이 모두 완료되면 버튼이 활성화됩니다.",
    invalidOtp: (n) => `코드가 올바르지 않습니다.${n !== undefined ? ` 남은 횟수: ${n}.` : ""}`,
    locked: "시도 횟수가 너무 많습니다. 새 코드를 요청하세요.", expiredOtp: "코드가 만료되었습니다. 새 코드를 요청하세요.",
    expiredJourney: "인증이 만료되었습니다. 처음부터 다시 시작해 주세요.",
    failed: "인증을 완료하지 못했습니다. 다시 시도하시거나 메종에 문의해 주세요.",
    tooMany: "요청이 너무 많습니다. 몇 분 후 다시 시도하세요.", restart: "다시 시작",
    disabled: "이 서비스는 일시적으로 이용할 수 없습니다.",
    validity: "활성화 후 6개월 동안 이용하실 수 있습니다.",
  },
};

async function call(body) {
  const res = await fetch("/api/client/acces", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (res.status === 429) return { ok: false, reason: "too_many" };
  return res.json().catch(() => ({ ok: false, reason: "error" }));
}

export default function ClientVerify({ lang = "fr", initialCode = "", onSession }) {
  const t = V[lang] || V.fr;
  const [code, setCode] = useState(initialCode);
  const [email, setEmail] = useState("");
  const [dial, setDial] = useState("+33");
  const [phone, setPhone] = useState("");
  const [needPhone, setNeedPhone] = useState(false);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [journey, setJourney] = useState(null); // { journey, kind, channels, verified, masked }
  const [otp, setOtp] = useState({ email: "", sms: "" });
  const [chMsg, setChMsg] = useState({});
  const [cool, setCool] = useState({});
  const [choices, setChoices] = useState(null);
  const tick = useRef(null);


  // Reprise du parcours après un changement de langue ou un rechargement (aucun nouvel envoi).
  useEffect(() => {
    let id = null;
    try { id = sessionStorage.getItem(JOURNEY_KEY); } catch {}
    if (!id) return;
    call({ action: "status", journey: id }).then((d) => {
      if (d.ok && d.journey) { setJourney(d); call({ action: "lang", journey: id, lang }); } else { try { sessionStorage.removeItem(JOURNEY_KEY); } catch {} }
    });
  }, [lang]);

  useEffect(() => {
    tick.current = setInterval(() => setCool((c) => {
      const n = {};
      for (const [k, v] of Object.entries(c)) if (v > 1) n[k] = v - 1;
      return n;
    }), 1000);
    return () => clearInterval(tick.current);
  }, []);

  const reset = useCallback(() => {
    try { sessionStorage.removeItem(JOURNEY_KEY); } catch {}
    setJourney(null); setOtp({ email: "", sms: "" }); setChMsg({}); setMsg(""); setChoices(null);
  }, []);

  const reasonText = (d) => ({
    invalid: t.invalid, invalid_phone: t.invalidPhone, too_many: t.tooMany, disabled: t.disabled, sms_unavailable: t.disabled,
    expired_journey: t.expiredJourney, invalid_journey: t.expiredJourney, refused: t.failed, not_verified: t.activateHint,
  }[d.reason] || t.failed);

  async function start(e, choice = null) {
    e?.preventDefault();
    setBusy("start"); setMsg(""); setChoices(null);
    const d = await call({ action: "start", code, email, dial, phone: needPhone || phone ? phone : "", lang, choice });
    setBusy("");
    if (d.ok && d.ambiguous) { setChoices(d.choices || []); return; }
    if (d.ok && d.needPhone) { setNeedPhone(true); setMsg(t.needPhone); return; }
    if (!d.ok) { setMsg(reasonText(d)); return; }
    try { sessionStorage.setItem(JOURNEY_KEY, d.journey); } catch {}
    setJourney(d);
    setCool(Object.fromEntries(d.channels.map((c) => [c, 60])));
    if (d.failed?.length) setChMsg(Object.fromEntries(d.failed.map((c) => [c, t.failed])));
  }

  async function verify(ch) {
    setBusy(`v-${ch}`); setChMsg((m) => ({ ...m, [ch]: "" }));
    const d = await call({ action: "verify", journey: journey.journey, channel: ch, otp: otp[ch] });
    setBusy("");
    if (d.ok && d.complete && journey.kind === "reconnect") { reset(); onSession?.(); return; }
    if (d.ok) { setJourney((j) => ({ ...j, verified: d.verified || j.verified })); return; }
    if (d.reason === "expired_journey") { reset(); setMsg(t.expiredJourney); return; }
    const text = d.reason === "locked" ? t.locked : d.reason === "expired_otp" ? t.expiredOtp : d.reason === "invalid_otp" ? t.invalidOtp(d.attemptsLeft) : reasonText(d);
    setChMsg((m) => ({ ...m, [ch]: text }));
  }

  async function resend(ch) {
    setBusy(`r-${ch}`);
    const d = await call({ action: "resend", journey: journey.journey, channel: ch, lang });
    setBusy("");
    if (d.ok) { setCool((c) => ({ ...c, [ch]: 60 })); setChMsg((m) => ({ ...m, [ch]: d.failed?.length ? t.failed : "" })); return; }
    if (d.reason === "wait") { setCool((c) => ({ ...c, [ch]: d.retryIn || 60 })); return; }
    if (d.reason === "expired_journey") { reset(); setMsg(t.expiredJourney); return; }
    setChMsg((m) => ({ ...m, [ch]: d.reason === "too_many" ? t.tooMany : t.failed }));
  }

  async function activate() {
    setBusy("activate");
    const d = await call({ action: "activate", journey: journey.journey });
    setBusy("");
    if (d.ok) { reset(); onSession?.(); return; }
    if (d.reason === "expired_journey" || d.reason === "invalid_journey") { reset(); setMsg(t.expiredJourney); return; }
    setMsg(reasonText(d));
  }

  const verified = new Set(journey?.verified || []);
  const allOk = journey && journey.channels.every((c) => verified.has(c));

  return (
    <div className="cv">
      <style>{`
        .cv { max-width:340px; margin:0 auto; }
        .cv-form { display:flex; flex-direction:column; gap:8px; }
        .cv-field { display:flex; flex-direction:column; gap:3px; }
        .cv-label { font-size:11px; letter-spacing:.2em; text-transform:uppercase; color:rgba(217,163,95,.8); font-weight:700; }
        .cv-input, .cv-select { width:100%; min-height:40px; background:transparent; border:1px solid rgba(217,163,95,.35); border-radius:4px; padding:6px 8px; font-size:16px; color:#f5f0e8; font-family:inherit; box-sizing:border-box; }
        .cv-input:focus, .cv-select:focus { outline:none; border-color:rgba(217,163,95,.9); }
        .cv-select option { background:#0a0a0a; }
        .cv-phone { display:grid; grid-template-columns:minmax(92px, 38%) 1fr; gap:6px; }
        .cv-hint { font-size:13px; font-style:italic; color:rgba(245,240,232,.55); margin:0; }
        .cv-code-row { display:flex; align-items:flex-end; gap:0; }
        .cv-code-row .cv-field { flex:1 1 auto; }
        .cv-row { display:flex; flex-wrap:wrap; justify-content:center; align-items:center; gap:6px; margin-top:4px; }
        .cv-row .cch-panel { flex:0 0 100%; }
        .cv-btn { min-height:44px; border:1.5px solid rgba(217,163,95,.7); border-radius:9999px; padding:0 18px; font-style:italic; color:#d9a35f; background:transparent; cursor:pointer; font-family:inherit; font-size:15px; }
        .cv-btn:disabled { opacity:.45; cursor:default; }
        .cv-btn--main { font-style:normal; letter-spacing:.12em; font-size:13px; color:#000; background:#d9a35f; border-color:#d9a35f; }
        .cv-btn--main:disabled { background:transparent; color:#d9a35f; }
        .cv-ch { border:1px solid rgba(217,163,95,.25); padding:10px 12px; margin:8px 0 0; }
        .cv-ch.is-ok { border-color:rgba(143,209,143,.6); }
        .cv-ok { color:#8fd18f; font-size:14px; margin:4px 0 0; }
        .cv-msg { text-align:center; font-size:14px; color:rgba(245,240,232,.75); margin:10px 0 0; }
        .cv-err { color:rgba(230,140,110,.95); font-size:14px; margin:6px 0 0; }
        .cv-masked { direction:ltr; unicode-bidi:isolate; }
      `}</style>

      {!journey && (
        <form className="cv-form" onSubmit={start}>
          <div className="cv-field">
            <label className="cv-label" htmlFor="cv-code">{t.code}</label>
            <div className="cv-code-row">
              <input id="cv-code" className="cv-input" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" spellCheck={false} dir="ltr" placeholder="001-049/312" required />
            </div>
          </div>
          <div className="cv-field">
            <label className="cv-label" htmlFor="cv-email">{t.email}</label>
            <input id="cv-email" className="cv-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" dir="ltr" required />
          </div>
          <div className="cv-field">
            <span className="cv-label" id="cv-phone-l">{t.phone}</span>
            <div className="cv-phone" dir="ltr">
              <select className="cv-select" aria-label={t.dial} value={dial} onChange={(e) => setDial(e.target.value)}>
                {DIAL_CODES.map((d) => <option key={d.code} value={d.code}>{d.code} {d.label}</option>)}
              </select>
              <input className="cv-input" type="tel" inputMode="tel" aria-labelledby="cv-phone-l" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel-national" required={needPhone} />
            </div>
            <p className="cv-hint">{t.phoneHint}</p>
          </div>
          <div className="cv-row">
            <button type="submit" className="cv-btn" disabled={busy === "start" || !code.trim() || !email.trim()}>{busy === "start" ? t.sending : t.start}</button>
          </div>
          {choices && choices.map((c) => (
            <button key={c.choice} type="button" className="cv-btn" onClick={() => start(null, c.choice)}>{c.variety} · {c.year}{c.harvestNumber ? ` · ${c.harvestNumber}` : ""}</button>
          ))}
          <p className="cv-hint" style={{ textAlign: "center" }}>{t.validity}</p>
        </form>
      )}

      {journey && (
        <div>
          <p className="cv-msg">{t.sent("⁨" + journey.masked.email + "⁩", journey.masked.phone ? "⁨" + journey.masked.phone + "⁩" : "")}</p>
          {journey.channels.map((ch) => (
            <div key={ch} className={`cv-ch${verified.has(ch) ? " is-ok" : ""}`}>
              <label className="cv-label" htmlFor={`cv-otp-${ch}`}>{ch === "sms" ? t.smsCode : t.emailCode}</label>
              {verified.has(ch) ? <p className="cv-ok">✓ {t.verified}</p> : (
                <>
                  <input id={`cv-otp-${ch}`} className="cv-input" dir="ltr" value={otp[ch]} onChange={(e) => setOtp((o) => ({ ...o, [ch]: e.target.value }))}
                    inputMode={ch === "sms" ? "numeric" : "text"} autoComplete="one-time-code" placeholder={ch === "sms" ? t.smsPh : t.emailPh} style={{ marginTop: 4, textAlign: "center", letterSpacing: ".12em" }} />
                  <div className="cv-row">
                    <button type="button" className="cv-btn" disabled={!otp[ch].trim() || busy === `v-${ch}`} onClick={() => verify(ch)}>{t.verify}</button>
                    <button type="button" className="cv-btn" disabled={Boolean(cool[ch]) || busy === `r-${ch}`} onClick={() => resend(ch)}>{cool[ch] ? t.wait(cool[ch]) : t.resend}</button>
                  </div>
                  {chMsg[ch] && <p className="cv-err" role="alert">{chMsg[ch]}</p>}
                </>
              )}
            </div>
          ))}
          {journey.kind === "activation" && (
            <div className="cv-row" style={{ marginTop: 12 }}>
              <button type="button" className="cv-btn cv-btn--main" disabled={!allOk || busy === "activate"} onClick={activate}>{busy === "activate" ? t.activating : t.activate}</button>
              {!allOk && <p className="cv-hint" style={{ flex: "0 0 100%", textAlign: "center" }}>{t.activateHint}</p>}
            </div>
          )}
          <div className="cv-row" style={{ marginTop: 8 }}><button type="button" className="cv-btn" onClick={reset}>{t.restart}</button></div>
        </div>
      )}
      {msg && <p className="cv-err" role="alert" style={{ textAlign: "center" }}>{msg}</p>}
      <AccessAssistance lang={lang} origine={journey ? "double-authentification" : "eurofins"} />
    </div>
  );
}
