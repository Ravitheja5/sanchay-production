import React from "react";
import { CheckCircle2, Moon, Sun } from "lucide-react";
import { Pot } from "../components/ui.jsx";
import { LANGUAGES } from "../lib/i18n.js";

export default function Login({ t, lang, setLang, dark, setDark, busy, onSignIn }) {
  return (
    <main className="login page">
      <div className="row end">
        {LANGUAGES.map((l) => (
          <button key={l.code} className={`chip ${lang === l.code ? "on" : ""}`} aria-pressed={lang === l.code} onClick={() => setLang(l.code)}>{l.label}</button>
        ))}
        <button className="chip" onClick={() => setDark(!dark)} aria-label={t("darkMode")}>{dark ? <Sun size={22} /> : <Moon size={22} />}</button>
      </div>
      <div className="center stack">
        <Pot fill={55} size={190} coin />
        <h1 className="brand">Sanchay</h1>
        <p className="lead">{t("tagline")}</p>
      </div>
      <ul className="card points">
        {["point1", "point2", "point3"].map((k) => (
          <li key={k}><CheckCircle2 size={24} /> {t(k)}</li>
        ))}
      </ul>
      <button className="btn primary" onClick={onSignIn} disabled={busy}>{busy ? t("signingIn") : t("signIn")}</button>
      <p className="muted center small">{t("noMoney")}</p>
      <p className="muted center small">{t("agree")}</p>
      <p className="links center">
        <a href="/pricing.html">{t("pricing")}</a><a href="/shipping.html">{t("shipping")}</a>
        <a href="/terms.html">{t("terms")}</a><a href="/privacy.html">{t("privacy")}</a>
        <a href="/refund.html">{t("refunds")}</a><a href="/contact.html">{t("contact")}</a>
      </p>
    </main>
  );
}
