import React, { useState } from "react";
import { ChevronRight, LogOut, Trash2 } from "lucide-react";
import { PageHead, Sheet } from "../components/ui.jsx";
import { LANGUAGES } from "../lib/i18n.js";

export default function SettingsPage({ t, lang, setLang, dark, setDark, onLogout, onDelete }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <PageHead t={t} title={t("settings")} />
      <div className="card stack">
        <div className="row between">
          <b>{t("darkMode")}</b>
          <button className={`switch ${dark ? "on" : ""}`} role="switch" aria-checked={dark} aria-label={t("darkMode")} onClick={() => setDark(!dark)}><i /></button>
        </div>
        <b>{t("language")}</b>
        <div className="options three">
          {LANGUAGES.map((l) => (
            <button key={l.code} className={`option ${lang === l.code ? "on" : ""}`} aria-pressed={lang === l.code} onClick={() => setLang(l.code)}>{l.label}</button>
          ))}
        </div>
      </div>
      <details className="card">
        <summary>{t("policies")}</summary>
        <ul className="list">
          {[["pricing", "/pricing.html"], ["shipping", "/shipping.html"], ["terms", "/terms.html"], ["privacy", "/privacy.html"], ["refunds", "/refund.html"], ["contact", "/contact.html"], ["help", "mailto:support@sanchays.com"]].map(([k, href]) => (
            <li key={k}><a className="menu" href={href}>{t(k)} <ChevronRight size={24} /></a></li>
          ))}
        </ul>
      </details>
      <p className="muted small">{t("noMoney")}</p>
      <button className="btn" onClick={onLogout}><LogOut size={24} /> {t("logout")}</button>
      <button className="btn danger" onClick={() => setAsking(true)}><Trash2 size={24} /> {t("delete")}</button>
      {asking && (
        <Sheet title={t("deleteAsk")} onClose={() => setAsking(false)}>
          <p>{t("deleteText")}</p>
          <button className="btn danger" disabled={busy} onClick={async () => { setBusy(true); await onDelete(); setBusy(false); setAsking(false); }}>{t("deleteYes")}</button>
          <button className="btn primary" onClick={() => setAsking(false)}>{t("cancel")}</button>
        </Sheet>
      )}
    </>
  );
}
