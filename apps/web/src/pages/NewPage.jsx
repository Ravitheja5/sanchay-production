import React, { useState } from "react";
import { Pot, PageHead } from "../components/ui.jsx";
import { PLANS, MAX_HUNDIS, rupees, formatDate } from "../lib/hundi.js";
import { planLabel } from "../lib/i18n.js";

export default function NewPage({ t, lang, count, isHost, go, onCreate }) {
  const [step, setStep] = useState(1);
  const [title, setTitle] = useState("");
  const [months, setMonths] = useState(6);
  const [busy, setBusy] = useState(false);
  const plan = PLANS.find((p) => p.months === months);
  const maturity = new Date();
  maturity.setMonth(maturity.getMonth() + months);
  const finalTitle = title.trim().length >= 2 ? title.trim() : `${planLabel(months, t)} Hundi`;

  if (count >= MAX_HUNDIS) {
    return (
      <>
        <PageHead t={t} title={t("new")} onBack={() => go("home")} />
        <div className="card center stack"><Pot fill={100} size={150} /><p className="lead">{t("limit")}</p></div>
      </>
    );
  }

  const create = async () => {
    setBusy(true);
    await onCreate(finalTitle, months);
    setBusy(false);
  };

  return (
    <>
      <PageHead t={t} title={t(`q${step}`)} sub={`${t("step")} ${step} / 3`}
        onBack={() => (step === 1 ? go("home") : setStep(step - 1))} />
      <div className="steps">{[1, 2, 3].map((n) => <i key={n} className={n <= step ? "on" : ""} />)}</div>
      <div className="step" key={step}>
        {step === 1 && (
          <form className="stack" onSubmit={(e) => { e.preventDefault(); setStep(2); }}>
            <div className="center"><Pot fill={30} size={150} /></div>
            <input className="input big" value={title} maxLength={60} placeholder={t("namePh")} aria-label={t("name")} onChange={(e) => setTitle(e.target.value)} />
            <button className="btn primary">{t("next")}</button>
          </form>
        )}
        {step === 2 && (
          <div className="stack">
            <div className="options">
              {PLANS.map((p) => (
                <button key={p.months} className={`option plan ${months === p.months ? "on" : ""}`} aria-pressed={months === p.months} onClick={() => setMonths(p.months)}>
                  <b>{planLabel(p.months, t)}</b><span>{rupees(p.price)}</span>
                </button>
              ))}
            </div>
            <button className="btn primary" onClick={() => setStep(3)}>{t("next")}</button>
          </div>
        )}
        {step === 3 && (
          <div className="stack">
            <dl className="card summary">
              <div><dt>{t("name")}</dt><dd>{finalTitle}</dd></div>
              <div><dt>{t("duration")}</dt><dd>{planLabel(months, t)}</dd></div>
              <div><dt>{t("opensOn")}</dt><dd>{formatDate(maturity, lang)}</dd></div>
              <div><dt>{t("fee")}</dt><dd>{isHost ? rupees(0) : rupees(plan.price)}</dd></div>
            </dl>
            <p className="muted small">{t("feeNote")}</p>
            <button className="btn primary" disabled={busy} onClick={create}>
              {busy ? t("wait") : isHost ? t("createFree") : `${t("pay")} ${rupees(plan.price)}`}
            </button>
            <p className="links center"><a href="/terms.html">{t("terms")}</a><a href="/refund.html">{t("refunds")}</a></p>
          </div>
        )}
      </div>
    </>
  );
}
