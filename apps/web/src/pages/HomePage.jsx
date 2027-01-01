import React from "react";
import { ChevronRight, Flame } from "lucide-react";
import { Pot, PageHead } from "../components/ui.jsx";
import { streakOf, MAX_HUNDIS } from "../lib/hundi.js";
import { planLabel } from "../lib/i18n.js";

export default function HomePage({ t, name, hundis, go }) {
  const all = hundis.flatMap((h) => h.deposits);
  return (
    <>
      <PageHead t={t} title={`${t("hello")}, ${name.split(" ")[0]}`} sub={t("tagline")} />
      <div className="stats">
        <div className="card stat"><Flame size={28} /><b>{streakOf(all)}</b><span>{t("streak")}</span></div>
        <div className="card stat"><b>{all.length}</b><span>{t("savings")}</span></div>
      </div>
      <h2 className="section">{t("yourHundis")} <span className="muted">{hundis.length}/{MAX_HUNDIS}</span></h2>
      {hundis.length === 0 ? (
        <div className="card center stack">
          <Pot fill={0} size={150} />
          <h2>{t("emptyTitle")}</h2>
          <p className="muted">{t("emptyText")}</p>
          <button className="btn primary" onClick={() => go("new")}>{t("create")}</button>
        </div>
      ) : (
        <div className="grid">
          {hundis.map((h) => (
            <button key={h.id} className="card hundi" onClick={() => go("hundi", h.id)}>
              <Pot fill={h.progress} size={84} sealed={!h.matured} />
              <span className="grow">
                <b>{h.title}</b>
                <span className="muted">{planLabel(h.lockMonths, t)}</span>
                <span className={`badge ${h.matured ? "good" : h.coolingEndsAt ? "warn" : ""}`}>
                  {h.matured ? t("matured") : h.coolingEndsAt ? t("cooling") : `${h.daysLeft} ${t("daysLeft")}`}
                </span>
              </span>
              <ChevronRight size={26} />
            </button>
          ))}
        </div>
      )}
    </>
  );
}
