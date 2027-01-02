import React, { useCallback, useEffect, useMemo, useState } from "react";
import { signInWithPopup, onAuthStateChanged, signOut } from "firebase/auth";
import { auth, googleProvider } from "./services/firebase";
import api, { authAPI, userAPI, hundiAPI, txAPI } from "./services/api";
import { Nav } from "./components/ui.jsx";
import Login from "./pages/Login.jsx";
import HomePage from "./pages/HomePage.jsx";
import HundiPage from "./pages/HundiPage.jsx";
import NewPage from "./pages/NewPage.jsx";
import ProgressPage from "./pages/ProgressPage.jsx";
import SettingsPage from "./pages/SettingsPage.jsx";
import ProfilePage from "./pages/ProfilePage.jsx";
import { toHundi, unwrap } from "./lib/hundi.js";
import { translator } from "./lib/i18n.js";

const HOST_EMAIL = (import.meta.env.VITE_HOST_EMAIL || "").toLowerCase();

function stored(key, fallback) {
  try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
}
function store(key, value) {
  try { localStorage.setItem(key, value); } catch { /* private window */ }
}
// The address bar holds the page, so the phone's back button works
function readRoute() {
  const [page, id] = window.location.hash.replace(/^#\/?/, "").split("/");
  return { page: ["home", "hundi", "new", "progress", "profile", "settings"].includes(page) ? page : "home", id };
}

export default function App() {
  const [lang, setLang] = useState(() => stored("sanchay-lang", "en"));
  const [dark, setDark] = useState(() => stored("sanchay-theme", window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") === "dark");
  const [route, setRoute] = useState(readRoute);
  const [user, setUser] = useState(undefined); // undefined while Firebase is checking
  const [name, setName] = useState("");
  const [hundis, setHundis] = useState([]);
  const [status, setStatus] = useState("loading");
  const [signingIn, setSigningIn] = useState(false);
  const [toast, setToast] = useState(null);
  const [coinKey, setCoinKey] = useState(0);
  const t = useMemo(() => translator(lang), [lang]);

  const say = useCallback((text) => setToast({ text, id: Date.now() }), []);
  const fail = useCallback((err) => say(err.response?.data?.message || translator(lang)("error")), [say, lang]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(id);
  }, [toast]);

  useEffect(() => { store("sanchay-lang", lang); document.documentElement.lang = lang; }, [lang]);
  useEffect(() => {
    store("sanchay-theme", dark ? "dark" : "light");
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#1d120d" : "#fbf3e4");
  }, [dark]);

  useEffect(() => {
    const onHash = () => { setRoute(readRoute()); setCoinKey(0); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const go = useCallback((page, id) => { window.location.hash = id ? `/${page}/${id}` : `/${page}`; }, []);

  const load = useCallback(async () => {
    setStatus("loading");
    try {
      const [h, tx] = await Promise.all([hundiAPI.list(), txAPI.list()]);
      setHundis((unwrap(h) || []).map((x) => toHundi(x, unwrap(tx) || [])));
      setStatus("ready");
    } catch (err) {
      console.error(err);
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    if (!auth) { setUser(null); return; }
    return onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setHundis([]);
      if (!u) return;
      setName(u.displayName || "Sanchay Member");
      setStatus("loading");
      try {
        const saved = unwrap(await authAPI.syncUser(u.displayName || "Sanchay Member"));
        if (saved?.name) setName(saved.name);
      } catch (err) {
        console.warn("Sync failed:", err.message);
      }
      await load();
    });
  }, [load]);

  const isHost = Boolean(HOST_EMAIL && user?.email?.toLowerCase() === HOST_EMAIL);

  const signIn = async () => {
    if (!auth || !googleProvider) return say("Firebase config missing");
    setSigningIn(true);
    try { await signInWithPopup(auth, googleProvider); }
    catch (err) { if (err.code !== "auth/popup-closed-by-user") say(t("error")); }
    finally { setSigningIn(false); }
  };

  const logout = async () => {
    await signOut(auth);
    go("home");
  };

  const addHundi = (raw) => {
    const hundi = toHundi(raw);
    setHundis((prev) => (prev.some((h) => h.id === hundi.id) ? prev : [hundi, ...prev]));
    say(t("created"));
    go("hundi", hundi.id);
  };

  // Resolves when the payment window closes, so the button stays busy until then
  const create = async (title, lockMonths) => {
    try {
      if (isHost) return addHundi(unwrap(await hundiAPI.create({ title, lockMonths })));
      const { data: order } = await api.post("/payments/create-order", { lockMonths, title });
      if (!window.Razorpay) return say(t("error"));
      await new Promise((resolve) => {
        const rzp = new window.Razorpay({
          key: order.key_id,
          amount: order.amount,
          currency: order.currency,
          name: "Sanchay",
          description: title,
          order_id: order.order_id,
          prefill: { email: user.email || "" },
          theme: { color: "#b4532a" },
          modal: { ondismiss: resolve },
          handler: async (response) => {
            try {
              const { data } = await api.post("/payments/verify", response);
              addHundi(data.hundi);
            } catch (err) {
              say(err.response?.data?.message || t("payFail"));
            }
            resolve();
          },
        });
        rzp.open();
      });
    } catch (err) {
      fail(err);
    }
  };

  const saveDeposit = async (hundiId, amount, note) => {
    try {
      const tx = unwrap(await txAPI.deposit({ hundiId, amount, note: note || undefined }));
      setHundis((prev) => prev.map((h) => (h.id === hundiId
        ? { ...h, deposits: [{ id: tx.id, amount: tx.amount == null ? null : Number(tx.amount), note, createdAt: tx.createdAt }, ...h.deposits] }
        : h)));
      setCoinKey((k) => k + 1);
      say(t("saved"));
      return true;
    } catch (err) {
      fail(err);
      return false;
    }
  };

  const breakGlass = async (id, start) => {
    try {
      const raw = unwrap(await (start ? hundiAPI.startBreakGlass(id) : hundiAPI.cancelBreakGlass(id)));
      const ends = toHundi(raw).coolingEndsAt;
      setHundis((prev) => prev.map((h) => (h.id === id ? { ...h, coolingEndsAt: ends } : h)));
    } catch (err) {
      fail(err);
    }
  };

  const rename = async (id, title) => {
    try {
      await hundiAPI.rename(id, title);
      setHundis((prev) => prev.map((h) => (h.id === id ? { ...h, title } : h)));
      say(t("save") + " ✓");
      return true;
    } catch (err) {
      fail(err);
      return false;
    }
  };

  const saveName = async (value) => {
    try {
      await userAPI.updateProfile({ name: value.trim() });
      setName(value.trim());
      say(t("save") + " ✓");
    } catch (err) {
      fail(err);
    }
  };

  const deleteAccount = async () => {
    try {
      await userAPI.deleteAccount(true);
      await logout();
    } catch (err) {
      fail(err);
    }
  };

  const shared = { t, lang, go };
  const hundi = hundis.find((h) => h.id === route.id);
  let content;
  if (route.page === "settings") {
    content = <SettingsPage {...shared} setLang={setLang} dark={dark} setDark={setDark} onLogout={logout} onDelete={deleteAccount} />;
  } else if (status === "loading") {
    content = <div className="loading"><div className="spinner" />{t("loading")}</div>;
  } else if (status === "error") {
    content = <div className="card center stack"><p>{t("loadError")}</p><button className="btn primary" onClick={load}>{t("retry")}</button></div>;
  } else if (route.page === "new") {
    content = <NewPage {...shared} count={hundis.length} isHost={isHost} onCreate={create} />;
  } else if (route.page === "progress") {
    content = <ProgressPage {...shared} hundis={hundis} selected={hundi} />;
  } else if (route.page === "profile") {
    content = <ProfilePage {...shared} key={name} name={name} email={user?.email} photo={user?.photoURL} hundis={hundis} onName={saveName} />;
  } else if (route.page === "hundi" && hundi) {
    content = <HundiPage {...shared} key={hundi.id} hundi={hundi} isHost={isHost} onSave={saveDeposit} onBreak={breakGlass} onRename={rename} coinKey={coinKey} />;
  } else {
    content = <HomePage {...shared} name={name} hundis={hundis} />;
  }

  return (
    <>
      {user === undefined ? <div className="loading"><div className="spinner" /></div>
        : !user ? <Login t={t} lang={lang} setLang={setLang} dark={dark} setDark={setDark} busy={signingIn} onSignIn={signIn} />
          : (
            <div className="shell">
              <Nav page={route.page} go={go} t={t} />
              <main className="page" key={route.page + (route.id || "")}>{content}</main>
            </div>
          )}
      {toast && <div className="toast" role="status" key={toast.id}>{toast.text}</div>}
    </>
  );
}
