// Style partagé par tout le CMS Produits (ProduitsGestion, ProductForm,
// ProductList, AccessCodeManager) — même thème premium (Cormorant, doré sur
// fond sombre) que l'ancien EurofinsGestion.jsx (classes .eg-*), porté ici
// en .pcms-* pour ne pas entrer en collision si l'ancien fichier existe
// encore ailleurs pendant la transition.

export const serif = { fontFamily: "var(--font-cormorant), serif" };

export const pcmsStyleSheet = `
  .pcms-container { max-width: 1040px; margin: 0 auto; text-align: left; padding: 0 16px; }
  .pcms-panel { border: 1px solid rgba(217,163,95,0.2); padding: 28px; margin-bottom: 32px; background: rgba(255,255,255,0.015); }
  .pcms-panel-title { font-size: 22px; letter-spacing: 0.15em; text-transform: uppercase; color: #f4c77c; margin-bottom: 20px; }
  .pcms-section-title { font-size: 16px; letter-spacing: 0.1em; text-transform: uppercase; color: rgba(244,199,124,0.85); margin: 0 0 16px; }
  .pcms-item { padding: 14px 0; border-top: 1px solid rgba(217,163,95,0.1); }
  .pcms-item-line { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; }
  .pcms-item-text { color: #fff; font-size: 19px; line-height: 1.5; }
  .pcms-item-sub { color: rgba(255,255,255,0.4); font-size: 15px; }
  .pcms-badge-group { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .pcms-badge { font-size: 13px; letter-spacing: 0.06em; text-transform: uppercase; padding: 4px 11px; border: 1px solid; white-space: nowrap; }
  .pcms-actions { display: flex; gap: 10px; margin-top: 10px; flex-wrap: wrap; }
  .pcms-btn { border: 1px solid rgba(217,163,95,0.5); color: #f4c77c; background: transparent; font-size: 16px; font-style: italic; letter-spacing: 0.04em; padding: 9px 18px; cursor: pointer; }
  .pcms-btn:disabled { opacity: 0.4; cursor: default; }
  .pcms-btn-danger { border-color: rgba(192,57,43,0.5); color: rgba(239,154,154,0.85); }
  .pcms-btn-primary { border-color: #d9a35f; color: #0a0a0a; background: #d9a35f; }
  .pcms-form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; margin-bottom: 18px; }
  .pcms-field { display: flex; flex-direction: column; gap: 6px; }
  .pcms-label { font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; color: rgba(217,163,95,0.7); }
  .pcms-input, .pcms-select, .pcms-textarea {
    background: transparent; border: 1px solid rgba(217,163,95,0.3); color: #fff;
    font-size: 16px; padding: 10px 12px; outline: none; font-family: inherit; width: 100%;
  }
  .pcms-textarea { resize: vertical; min-height: 90px; }
  .pcms-checkbox-label { display: flex; align-items: center; gap: 8px; color: rgba(255,255,255,0.75); font-size: 15px; }
  .pcms-checkbox-label input { width: 16px; height: 16px; }
  .pcms-error { color: rgba(239,154,154,0.85); font-size: 16px; margin-bottom: 20px; }
  .pcms-notice { color: rgba(168,216,168,0.90); font-size: 16px; margin-bottom: 20px; }
  .pcms-hint { color: rgba(255,255,255,0.4); font-size: 13px; margin-top: 4px; }
  .pcms-code-pill { font-family: monospace; letter-spacing: 0.04em; color: #f4c77c; background: rgba(217,163,95,0.08); border: 1px solid rgba(217,163,95,0.25); padding: 3px 9px; }
  .pcms-modal-backdrop { position: fixed; inset: 0; z-index: 300; display: flex; align-items: center; justify-content: center; padding: 24px; background: rgba(0,0,0,0.86); backdrop-filter: blur(4px); }
  .pcms-modal { width: min(980px, 100%); max-height: min(82vh, 820px); display: flex; flex-direction: column; overflow: hidden; border: 1px solid rgba(217,163,95,0.38); background: linear-gradient(160deg,#111 0%,#090806 100%); box-shadow: 0 24px 80px rgba(0,0,0,0.85), 0 0 35px rgba(217,163,95,0.10); }
  .pcms-modal-head { display: flex; align-items: center; justify-content: space-between; gap: 20px; flex: 0 0 auto; padding: 22px 26px; border-bottom: 1px solid rgba(217,163,95,0.18); }
  .pcms-modal-close { width: 40px; height: 40px; flex: 0 0 auto; border: 1px solid rgba(217,163,95,0.4); border-radius: 50%; color: #f4c77c; background: transparent; cursor: pointer; font-size: 27px; line-height: 1; }
  .pcms-code-scroll { min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 8px 26px 24px; scrollbar-color: rgba(217,163,95,0.45) rgba(255,255,255,0.03); }
  .pcms-code-row { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 18px 0; border-bottom: 1px solid rgba(217,163,95,0.12); content-visibility: auto; contain-intrinsic-size: 112px; }
  .pcms-code-details { min-width: 0; display: grid; gap: 10px; }
  .pcms-code-field { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
  .pcms-code-label { min-width: 205px; color: #fff; font-size: 17px; }
  .pcms-code-actions { flex: 0 0 auto; display: grid; gap: 9px; min-width: 148px; }
  .pcms-mail-btn { flex: 0 0 auto; text-decoration: none; white-space: nowrap; }
  .pcms-delete-code-btn { width: 100%; border-color: rgba(192,57,43,0.58); color: rgba(239,154,154,0.92); white-space: nowrap; }
  .pcms-analysis-section { display: grid; gap: 28px; }
  .pcms-analysis-subsection { padding-top: 24px; border-top: 1px solid rgba(217,163,95,0.14); }
  .pcms-analysis-subtitle { margin: 0 0 14px; color: rgba(244,199,124,0.9); font-size: 17px; letter-spacing: 0.08em; text-transform: uppercase; }
  .pcms-analysis-toolbar { display: flex; align-items: flex-start; justify-content: space-between; gap: 18px; margin-bottom: 16px; flex-wrap: wrap; }
  .pcms-analysis-toolbar .pcms-actions { margin-top: 0; }
  .pcms-analysis-empty { margin: 0; padding: 24px; border: 1px dashed rgba(217,163,95,0.25); color: rgba(255,255,255,0.55); text-align: center; }
  .pcms-analysis-table-wrap { width: 100%; max-height: 620px; overflow: auto; overscroll-behavior: contain; border: 1px solid rgba(217,163,95,0.22); scrollbar-color: rgba(217,163,95,0.45) rgba(255,255,255,0.03); }
  .pcms-analysis-table { min-width: 1580px; }
  .pcms-analysis-head, .pcms-analysis-row { display: grid; grid-template-columns: 220px 110px 120px 100px 230px 160px 150px 150px 260px 120px; }
  .pcms-analysis-head { position: sticky; top: 0; z-index: 2; background: #161109; border-bottom: 1px solid rgba(217,163,95,0.3); }
  .pcms-analysis-head span { padding: 11px 9px; color: rgba(244,199,124,0.8); font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase; }
  .pcms-analysis-row { border-bottom: 1px solid rgba(217,163,95,0.1); content-visibility: auto; contain-intrinsic-size: 58px; }
  .pcms-analysis-row:last-child { border-bottom: 0; }
  .pcms-analysis-cell { min-width: 0; padding: 8px 5px; }
  .pcms-analysis-input, .pcms-analysis-select { width: 100%; min-width: 0; box-sizing: border-box; border: 1px solid rgba(217,163,95,0.24); background: rgba(255,255,255,0.02); color: #fff; padding: 9px 8px; font: inherit; outline: none; }
  .pcms-analysis-input:focus, .pcms-analysis-select:focus { border-color: rgba(244,199,124,0.75); }
  .pcms-analysis-select option { background: #111; color: #fff; }
  .pcms-analysis-mobile-label { display: none; }
  .pcms-analysis-remove-cell { display: flex; align-items: center; padding: 8px 5px; }
  .pcms-analysis-remove-cell .pcms-btn { width: 100%; padding-inline: 10px; }
  .pcms-mail-modal, .pcms-confirm-modal { width: min(640px, 100%); border: 1px solid rgba(254,145,0,0.48); background: #0d0d0d; box-shadow: 0 24px 80px rgba(0,0,0,0.9); }
  .pcms-mail-form { display: grid; gap: 22px; padding: 26px; }
  .pcms-mail-languages { margin: 0; padding: 0; border: 0; }
  .pcms-mail-language-row { display: flex; gap: 8px; margin-top: 10px; flex-wrap: wrap; }
  .pcms-mail-language { border: 1px solid rgba(254,145,0,0.35); border-radius: 999px; padding: 7px 12px; background: transparent; color: rgba(255,255,255,0.72); cursor: pointer; }
  .pcms-mail-language.is-active { border-color: #fe9100; background: rgba(254,145,0,0.12); color: #fff; }
  .pcms-mail-preview { display: grid; gap: 10px; padding: 18px; border: 1px solid rgba(254,145,0,0.22); background: rgba(254,145,0,0.035); color: #fff; }
  .pcms-view-modal { width: min(1040px, 100%); }
  .pcms-view-scroll { min-height: 0; overflow-y: auto; padding: 8px 26px 28px; scrollbar-color: rgba(217,163,95,0.45) rgba(255,255,255,0.03); }
  .pcms-view-section { padding: 22px 0; border-bottom: 1px solid rgba(217,163,95,0.13); }
  .pcms-view-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 30px; margin: 0; }
  .pcms-view-grid div { min-width: 0; }
  .pcms-view-grid dt { color: rgba(217,163,95,0.7); font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase; }
  .pcms-view-grid dd { margin: 4px 0 0; color: #fff; font-size: 16px; line-height: 1.45; white-space: pre-wrap; overflow-wrap: anywhere; }
  .pcms-view-parameters { max-width: 100%; margin-top: 20px; overflow-x: auto; }
  .pcms-view-parameters table { width: 100%; min-width: 720px; border-collapse: collapse; color: #fff; }
  .pcms-view-parameters th, .pcms-view-parameters td { padding: 9px; border-bottom: 1px solid rgba(217,163,95,0.13); text-align: left; }
  .pcms-view-parameters th { color: rgba(217,163,95,0.8); font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; }
  .pcms-view-send { padding: 24px 0 8px; }
  .pcms-view-send .pcms-input { flex: 1 1 280px; }
  .pcms-confirm-modal { padding: 28px; }
  .pcms-confirm-count { padding: 14px; border: 1px solid rgba(217,163,95,0.22); color: #f4c77c; font-size: 18px; }
  .pcms-product-note { margin-top: 14px; padding: 14px; border-left: 1px solid rgba(217,163,95,0.28); background: rgba(255,255,255,0.012); }
  .pcms-product-note-row { display: flex; align-items: flex-end; gap: 12px; margin-top: 7px; }
  .pcms-product-note-input { flex: 1 1 auto; min-height: 64px; max-height: 180px; }
  .pcms-product-note-row .pcms-btn { flex: 0 0 auto; }

  @media (max-width: 640px) {
    .pcms-panel { padding: 18px; }
    .pcms-panel-title { font-size: 19px; }
    .pcms-btn { font-size: 15px; padding: 8px 14px; flex: 1 1 auto; text-align: center; }
    .pcms-form-grid { grid-template-columns: 1fr; }
    .pcms-modal-backdrop { padding: 10px; }
    .pcms-modal { max-height: 90vh; }
    .pcms-modal-head { padding: 18px 16px; }
    .pcms-code-scroll { padding: 4px 16px 18px; }
    .pcms-code-row { align-items: stretch; flex-direction: column; }
    .pcms-code-label { min-width: 100%; font-size: 16px; }
    .pcms-code-actions { width: 100%; grid-template-columns: 1fr 1fr; }
    .pcms-mail-btn { width: 100%; box-sizing: border-box; }
    .pcms-analysis-section { gap: 22px; }
    .pcms-analysis-subsection { padding-top: 20px; }
    .pcms-analysis-toolbar .pcms-actions { width: 100%; }
    .pcms-analysis-table-wrap { max-height: none; overflow: visible; border: 0; }
    .pcms-analysis-table { min-width: 0; }
    .pcms-analysis-head { display: none; }
    .pcms-analysis-row { display: grid; grid-template-columns: 1fr; gap: 11px; margin-bottom: 16px; padding: 16px; border: 1px solid rgba(217,163,95,0.22); }
    .pcms-analysis-cell { display: grid; gap: 5px; padding: 0; }
    .pcms-analysis-mobile-label { display: block; color: rgba(217,163,95,0.7); font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase; }
    .pcms-analysis-remove-cell { padding: 0; }
    .pcms-mail-form, .pcms-confirm-modal { padding: 18px; }
    .pcms-view-scroll { padding: 4px 16px 20px; }
    .pcms-view-grid { grid-template-columns: 1fr; }
    .pcms-product-note-row { align-items: stretch; flex-direction: column; }
  }
`;
