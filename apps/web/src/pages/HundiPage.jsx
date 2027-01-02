import React, { useState } from "react";
import { Plus, Download, Eye, EyeOff, Lock, Pencil, BarChart3, IndianRupee } from "lucide-react";
import { Pot, PageHead, Sheet, Countdown } from "../components/ui.jsx";
import { rupees, formatDate, downloadCSV } from "../lib/hundi.js";
import { planLabel } from "../lib/i18n.js";

function AddSaving({ t, onClose, onSave }) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const ok = Number(amount) >= 100;
  const submit = async (e) => {
    e.preventDefault();
    if (!ok || busy) return;
    setBusy(true);
    if (await onSave(Number(amount), note.trim())) onClose();
    else setBusy(false);
  };
  return (
    <Sheet title={t("addSaving")} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <label>{t("amount")}
          <input className="input big" type="number" inputMode="numeric" min="100" value={amount} autoFocus
            onChange={(e) => setAmount(e.target.value)} />
        </label>
        <span className="muted small">{t("minAmount")}</span>
        <div className="options four">
          {[100, 500, 1000, 2000].map((v) => (
            <button type="button" key={v} className={`option ${amount === String(v) ? "on" : ""}`} onClick={() => setAmount(String(v))}>{rupees(v)}</button>
          ))}
        </div>
        <label>{t("note")}
          <input className="input" value={note} maxLength={180} placeholder={t("notePh")} onChange={(e) => setNote(e.target.value)} />
        </label>
        <div className="notes">
          {["note1", "note2", "note3", "note4", "note5"].map((k) => (
            <button type="button" key={k} className={`chip ${note === t(k) ? "on" : ""}`} aria-pressed={note === t(k)} onClick={() => setNote(note === t(k) ? "" : t(k))}>{t(k)}</button>
          ))}
        </div>
        <p className="muted small">{t("noMoney")}</p>
        <button className="btn primary" disabled={!ok || busy}>{busy ? t("wait") : t("save")}</button>
        <button type="button" className="btn" onClick={onClose}>{t("cancel")}</button>
      </form>
    </Sheet>
  );
}

function Rename({ t, current, onClose, onSave }) {
  const [title, setTitle] = useState(current);
  const [busy, setBusy] = useState(false);
  const ok = title.trim().length >= 2;
  const submit = async (e) => {
    e.preventDefault();
    if (!ok || busy) return;
    setBusy(true);
    if (await onSave(title.trim())) onClose();
    else setBusy(false);
  };
  return (
    <Sheet title={t("rename")} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <input className="input" value={title} maxLength={60} autoFocus aria-label={t("name")} onChange={(e) => setTitle(e.target.value)} />
        <button className="btn primary" disabled={!ok || busy}>{busy ? t("wait") : t("save")}</button>
        <button type="button" className="btn" onClick={onClose}>{t("cancel")}</button>
      </form>
    </Sheet>
  );
}

export default function HundiPage({ t, lang, hundi, isHost, go, onSave, onBreak, onRename, coinKey }) {
  const [renaming, setRenaming] = useState(false);
  const [money, setMoney] = useState(false);
  const [adding, setAdding] = useState(false);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  // The server sends no amounts for a sealed Hundi
  const open = (hundi.matured || preview) && hundi.deposits.every((d) => d.amount != null);
  const coolingDone = hundi.coolingEndsAt && hundi.coolingEndsAt <= Date.now();
  const breakGlass = async (start) => {
    setBusy(true);
    await onBreak(hundi.id, start);
    setBusy(false);
  };
  return (
    <>
      <PageHead t={t} title={hundi.title} sub={planLabel(hundi.lockMonths, t)} onBack={() => go("home")} />
      <div className="options two">
        <button className="btn" onClick={() => setRenaming(true)}><Pencil size={22} /> {t("rename")}</button>
        <button className="btn" onClick={() => go("progress", hundi.id)}><BarChart3 size={22} /> {t("progress")}</button>
      </div>
      <div className="card center stack hero">
        <Pot key={coinKey} fill={hundi.progress} size={200} coin={coinKey > 0} sealed={!hundi.matured} />
        {open ? (
          <><span className="muted">{t("total")}</span>
            <b className="huge">{rupees(hundi.deposits.reduce((s, d) => s + d.amount, 0))}</b></>
        ) : (
          <b className="lead"><Lock size={22} /> {t("hidden")}</b>
        )}
        <div className="bar" role="progressbar" aria-valuenow={hundi.progress} aria-valuemin="0" aria-valuemax="100"><i style={{ width: `${hundi.progress}%` }} /></div>
        <p>{hundi.matured ? t("matured") : `${hundi.daysLeft} ${t("daysLeft")}`}</p>
        <p className="muted">{t("opensOn")}: {formatDate(hundi.maturityDate, lang)}</p>
        {isHost && !hundi.matured && (
          <button className="chip" onClick={() => setPreview(!preview)}>
            {preview ? <EyeOff size={20} /> : <Eye size={20} />} {preview ? t("previewOff") : t("previewOn")}
          </button>
        )}
      </div>
      {!hundi.matured && (
        <button className="btn primary" onClick={() => setAdding(true)}><Plus size={26} /> {t("addSaving")}</button>
      )}
      {!hundi.matured && (
        <button className="btn" onClick={() => setMoney(true)}><IndianRupee size={24} /> {t("addMoney")}</button>
      )}
      <h2 className="section">{t("history")}</h2>
      <div className="card">
        {hundi.deposits.length === 0 ? <p className="muted center">{t("noHistory")}</p> : (
          <ul className="list">
            {hundi.deposits.map((d) => (
              <li key={d.id}>
                <span className="grow"><b>{d.note || t("addSaving")}</b><span className="muted small">{formatDate(d.createdAt, lang)}</span></span>
                {open ? <b>{rupees(d.amount)}</b> : <span className="badge">{t("sealed")}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
      {hundi.matured && open && hundi.deposits.length > 0 && (
        <button className="btn" onClick={() => downloadCSV(hundi)}><Download size={24} /> {t("download")}</button>
      )}
      {!hundi.matured && (
        <div className="card stack danger-zone">
          <h2>{t("breakTitle")}</h2>
          {hundi.coolingEndsAt ? (
            <>
              {coolingDone ? <p>{t("breakDone")}</p> : <p>{t("timeLeft")}: <Countdown until={hundi.coolingEndsAt} /></p>}
              <button className="btn good" disabled={busy} onClick={() => breakGlass(false)}>{t("breakCancel")}</button>
            </>
          ) : (
            <>
              <p className="muted">{t("breakText")}</p>
              <button className="btn" disabled={busy} onClick={() => breakGlass(true)}>{t("breakStart")}</button>
            </>
          )}
        </div>
      )}
      {renaming && <Rename t={t} current={hundi.title} onClose={() => setRenaming(false)} onSave={(title) => onRename(hundi.id, title)} />}
      {money && (
        <Sheet title={t("addMoney")} onClose={() => setMoney(false)}>
          <p className="lead">{t("moneyNotYet")}</p>
          <button className="btn primary" onClick={() => { setMoney(false); setAdding(true); }}>{t("addSaving")}</button>
          <button className="btn" onClick={() => setMoney(false)}>{t("close")}</button>
        </Sheet>
      )}
      {adding && <AddSaving t={t} onClose={() => setAdding(false)} onSave={(a, n) => onSave(hundi.id, a, n)} />}
    </>
  );
}
