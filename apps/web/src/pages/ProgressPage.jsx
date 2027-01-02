import React from "react";
import { PageHead } from "../components/ui.jsx";
import { rupees, streakOf } from "../lib/hundi.js";
import { localeOf } from "../lib/i18n.js";

export default function ProgressPage({ t, lang, go, hundis: every, selected }) {
  // One Hundi when selected from the tabs, otherwise all of them together
  const hundis = selected ? [selected] : every;
  const all = hundis.flatMap((h) => h.deposits);
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - (5 - i));
    const count = all.filter((x) => {
      const c = new Date(x.createdAt);
      return c.getMonth() === d.getMonth() && c.getFullYear() === d.getFullYear();
    }).length;
    return { label: d.toLocaleDateString(localeOf(lang), { month: "short" }), count };
  });
  const max = Math.max(1, ...months.map((m) => m.count));
  const matured = hundis.filter((h) => h.matured && h.deposits.every((d) => d.amount != null));
  const sums = matured.map((h) => ({ title: h.title, sum: h.deposits.reduce((s, d) => s + d.amount, 0) }));
  const top = Math.max(1, ...sums.map((s) => s.sum));
  return (
    <>
      <PageHead t={t} title={t("progress")} sub={t("sealedNote")} />
      {every.length > 0 && (
        <div className="tabs">
          <button className={`chip ${selected ? "" : "on"}`} aria-pressed={!selected} onClick={() => go("progress")}>{t("all")}</button>
          {every.map((h) => (
            <button key={h.id} className={`chip ${selected?.id === h.id ? "on" : ""}`} aria-pressed={selected?.id === h.id} onClick={() => go("progress", h.id)}>{h.title}</button>
          ))}
        </div>
      )}
      {selected && (
        <div className="stats">
          <div className="card stat"><b>{streakOf(all)}</b><span>{t("streak")}</span></div>
          <div className="card stat"><b>{all.length}</b><span>{t("savings")}</span></div>
          <div className="card stat"><b>{selected.daysLeft}</b><span>{t("daysLeft")}</span></div>
          <div className="card stat"><b>{selected.progress}%</b><span>{t("timeDone")}</span></div>
        </div>
      )}
      <div className="card">
        <h2>{t("perMonth")}</h2>
        <div className="columns">
          {months.map((m, i) => (
            <div key={i}><b>{m.count}</b><i style={{ height: `${(m.count / max) * 130 + 4}px` }} /><span>{m.label}</span></div>
          ))}
        </div>
      </div>
      {hundis.length > 0 && (
        <div className="card stack">
          <h2>{t("timeDone")}</h2>
          {hundis.map((h) => (
            <div key={h.id}>
              <div className="row between"><span>{h.title}</span><b>{h.progress}%</b></div>
              <div className="bar"><i style={{ width: `${h.progress}%` }} /></div>
            </div>
          ))}
        </div>
      )}
      {sums.length > 0 && (
        <div className="card stack">
          <h2>{t("maturedTotals")}</h2>
          {sums.map((s, i) => (
            <div key={i}>
              <div className="row between"><span>{s.title}</span><b>{rupees(s.sum)}</b></div>
              <div className="bar gold"><i style={{ width: `${(s.sum / top) * 100}%` }} /></div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
