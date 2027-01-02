import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Home, Plus, BarChart3, Settings, ArrowLeft, User } from "lucide-react";

// The matti hundi: fills up with the share of lock time completed
export function Pot({ fill = 0, size = 120, coin = false, sealed = true }) {
  const id = React.useId().replace(/:/g, "");
  const y = 112 - (Math.min(100, Math.max(0, fill)) / 100) * 78;
  const body = "M60 30C30 30 12 52 12 74c0 26 20 40 48 40s48-14 48-40c0-22-18-44-48-44Z";
  return (
    <svg className="pot" width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
      <defs><clipPath id={id}><path d={body} /></clipPath></defs>
      {coin && <circle className="coin" cx="60" cy="10" r="9" />}
      <path d={body} className="pot-clay" />
      <g clipPath={`url(#${id})`}><rect className="pot-fill" x="0" y={y} width="120" height="120" /></g>
      <path d="M18 66c20 10 64 10 84 0" className="pot-line" />
      <path d="M22 80l8 8 8-8 8 8 8-8 8 8 8-8 8 8 8-8 8 8" className="pot-line" />
      <rect x="38" y="22" width="44" height="12" rx="6" className="pot-rim" />
      <rect x="49" y="25" width="22" height="5" rx="2.5" className="pot-slot" />
      {sealed && <circle cx="60" cy="52" r="6" className="pot-seal" />}
    </svg>
  );
}

export function PageHead({ title, sub, onBack, t }) {
  return (
    <header className="page-head">
      {onBack && (
        <button className="back" onClick={onBack}><ArrowLeft size={24} /> {t("back")}</button>
      )}
      <h1>{title}</h1>
      {sub && <p className="muted">{sub}</p>}
    </header>
  );
}

export function Sheet({ title, onClose, children }) {
  useEffect(() => {
    const key = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  // Rendered on <body>: the animated page would otherwise trap position: fixed
  return createPortal(
    <div className="overlay" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>,
    document.body
  );
}

export function Nav({ page, go, t }) {
  const items = [
    ["home", Home, "home"],
    ["progress", BarChart3, "progress"],
    ["new", Plus, "new"],
    ["profile", User, "profile"],
    ["settings", Settings, "settings"],
  ];
  const current = page === "hundi" ? "home" : page;
  return (
    <nav className="nav">
      <div className="nav-brand">Sanchay</div>
      {items.map(([id, Icon, label]) => (
        <button key={id} className={`nav-item ${id === "new" ? "nav-new" : ""} ${current === id ? "on" : ""}`}
          aria-current={current === id ? "page" : undefined} onClick={() => go(id)}>
          <span className="nav-icon"><Icon size={26} /></span>
          <span>{t(label)}</span>
        </button>
      ))}
    </nav>
  );
}

export function Countdown({ until }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const s = Math.max(0, Math.floor((until - now) / 1000));
  const two = (n) => String(n).padStart(2, "0");
  return <strong className="countdown">{two(Math.floor(s / 3600))}:{two(Math.floor((s % 3600) / 60))}:{two(s % 60)}</strong>;
}
