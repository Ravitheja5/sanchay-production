import React, { useState } from "react";
import { PageHead } from "../components/ui.jsx";
import { streakOf } from "../lib/hundi.js";

export default function ProfilePage({ t, name, email, photo, hundis, onName }) {
  const [value, setValue] = useState(name);
  const stats = [
    [hundis.length, "yourHundis"],
    [hundis.filter((h) => h.matured).length, "matured"],
    [streakOf(hundis.flatMap((h) => h.deposits)), "streak"],
    [hundis.reduce((n, h) => n + h.deposits.length, 0), "savings"],
  ];
  return (
    <>
      <PageHead t={t} title={t("profile")} />
      <div className="card center stack">
        {photo ? <img className="avatar" src={photo} alt="" referrerPolicy="no-referrer" /> : <span className="avatar">{name[0]}</span>}
        <h2>{name}</h2>
        <span className="muted">{email}</span>
      </div>
      <div className="stats">
        {stats.map(([n, key]) => (
          <div key={key} className="card stat"><b>{n}</b><span>{t(key)}</span></div>
        ))}
      </div>
      <form className="card stack" onSubmit={(e) => { e.preventDefault(); onName(value); }}>
        <label>{t("editName")}
          <input className="input" value={value} maxLength={60} onChange={(e) => setValue(e.target.value)} />
        </label>
        <button className="btn" disabled={value.trim().length < 2 || value.trim() === name}>{t("save")}</button>
      </form>
    </>
  );
}
