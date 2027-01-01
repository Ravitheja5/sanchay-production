import React, { useState, useEffect, useCallback } from 'react';
import { signInWithPopup, onAuthStateChanged, signOut } from 'firebase/auth';
import { auth, googleProvider } from './services/firebase';
import { authAPI, userAPI, hundiAPI, txAPI } from './services/api';
import {
  ShieldCheck,
  Clock,
  Flame,
  Plus,
  ChevronRight,
  Lock,
  Bell,
  AlertTriangle,
  CheckCircle2,
  X,
  ArrowLeft,
  Download,
  Unlock,
  FileText,
  Mail,
  Trash2,
  UserCheck,
  User,
  Camera,
  Pencil,
  LogOut,
} from 'lucide-react';

export default function App() {
const MAX_HUNDIS = 6;
const HOST_EMAIL = (import.meta.env.VITE_HOST_EMAIL || 'ravitejagoud96036@gmail.com').toLowerCase();
const SUPERPROFILE_URL = import.meta.env.VITE_SUPERPROFILE_PAYMENT_URL || '';
const TEST_UPI_ID = import.meta.env.VITE_TEST_UPI_ID || '';

  const formatExactDateTime = (dateInput = new Date()) => {
    const dateObj = dateInput instanceof Date ? dateInput : new Date(dateInput);
    if (Number.isNaN(dateObj.getTime())) return String(dateInput);
    const datePart = dateObj.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const timePart = dateObj.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    return `${datePart}, ${timePart.toUpperCase()}`;
  };

  const normalizeHundi = (raw, txList = []) => {
    const lockMonths = Number(raw.lockMonths || raw.durationMonths || 12);
    const totalDays = Number(raw.totalDays || lockMonths * 30);
    const maturityDateObj = raw.maturityDate
      ? new Date(raw.maturityDate)
      : new Date(Date.now() + totalDays * 86400000);
    const diffMs = maturityDateObj.getTime() - Date.now();
    const daysLeft =
      typeof raw.daysLeft === 'number'
        ? raw.daysLeft
        : Math.max(0, Math.ceil(diffMs / 86400000));

    const breakEndsAt = raw.breakGlassEndsAt || raw.breakEndsAt || null;
    const breakActive = Boolean(
      raw.breakActive ||
        raw.status === 'BREAK_GLASS' ||
        raw.status === 'COOLING_OFF' ||
        (breakEndsAt && new Date(breakEndsAt).getTime() > Date.now())
    );
    const breakSecondsLeft = breakEndsAt
      ? Math.max(0, Math.floor((new Date(breakEndsAt).getTime() - Date.now()) / 1000))
      : 72 * 3600;

    const rawNotes = raw.notes || raw.transactions || txList.filter((t) => t.hundiId === raw.id);
    const notes = Array.isArray(rawNotes)
      ? rawNotes.map((n, idx) => ({
          id: n.id || `${raw.id}-n-${idx}`,
          date: n.date || (n.createdAt ? formatExactDateTime(n.createdAt) : formatExactDateTime()),
          text: n.text || n.note || 'Manual UPI deposit',
          amount: Number(n.amount || 0),
        }))
      : [];

    return {
      id: raw.id,
      name: raw.name || 'My Hundi',
      lockMonths,
      daysLeft,
      totalDays,
      streakDays: Number(raw.streakDays ?? 1),
      maturityDate: Number.isNaN(maturityDateObj.getTime())
        ? String(raw.maturityDate || '')
        : maturityDateObj.toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          }),
      reminderEnabled: raw.reminderEnabled !== false,
      isMatured: Boolean(raw.isMatured || daysLeft === 0),
      breakActive,
      breakSecondsLeft,
      notes,
    };
  };

  // Start EMPTY — real data is loaded per logged-in Gmail account from Supabase
  const [hundis, setHundis] = useState([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [activeHundiId, setActiveHundiId] = useState(null);
  const [activeTab, setActiveTab] = useState('home');
  const [showConsentModal, setShowConsentModal] = useState(false);
  const [showFundDetails, setShowFundDetails] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);
  const [depositAmount, setDepositAmount] = useState('');
  const [depositNote, setDepositNote] = useState('');
  const [toast, setToast] = useState('');

  // Goal Setup State
  const [setupGoalName, setSetupGoalName] = useState('');
  const [setupLockMonths, setSetupLockMonths] = useState(6);

  // Firebase Google Auth State (Gmail Only)
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const [profileName, setProfileName] = useState('Sanchay Member');
  const [profilePhoto, setProfilePhoto] = useState(null);

  const [showEditProfileModal, setShowEditProfileModal] = useState(false);
  const [editNameInput, setEditNameInput] = useState('Sanchay Member');
  const [showBankModal, setShowBankModal] = useState(false);
  const [bankAccount, setBankAccount] = useState(null);
  const [bankHolderInput, setBankHolderInput] = useState('');
  const [bankNameInput, setBankNameInput] = useState('');
  const [bankAccInput, setBankAccInput] = useState('');
  const [bankIfscInput, setBankIfscInput] = useState('');
  const [appLockEnabled, setAppLockEnabled] = useState(true);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [activeInfoModal, setActiveInfoModal] = useState(null);

  const activeHundi = hundis.find((h) => h.id === activeHundiId) || hundis[0] || null;
const isAtMaxHundis = hundis.length >= MAX_HUNDIS;
const isHost = userEmail && userEmail.toLowerCase() === HOST_EMAIL;

  const triggerToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2800);
  };

  const loadUserData = useCallback(async () => {
    setDataLoading(true);
    try {
      const [hundiRes, txRes] = await Promise.all([
        hundiAPI.list(),
        txAPI.list().catch(() => ({ data: [] })),
      ]);

      const rawHundis = Array.isArray(hundiRes.data)
        ? hundiRes.data
        : hundiRes.data?.hundis || hundiRes.data?.data || [];
      const rawTxs = Array.isArray(txRes.data)
        ? txRes.data
        : txRes.data?.transactions || txRes.data?.data || [];

      const normalized = rawHundis.map((h) => normalizeHundi(h, rawTxs));
      setHundis(normalized);
      setActiveHundiId((prev) =>
        normalized.some((h) => h.id === prev) ? prev : normalized[0]?.id || null
      );
    } catch (err) {
      console.error('Failed to load user hundis:', err);
      setHundis([]);
      setActiveHundiId(null);
    } finally {
      setDataLoading(false);
    }
  }, []);

  // Listen for Firebase Google session
  useEffect(() => {
    if (!auth) return;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setIsAuthenticated(true);
        setUserEmail(user.email || '');
        setProfileName(user.displayName || 'Sanchay Member');
        if (user.photoURL) setProfilePhoto(user.photoURL);
        // Clear previous account's hundis immediately before loading this account's data
        setHundis([]);
        setActiveHundiId(null);
        try {
          await authAPI.syncUser(user.displayName || 'Sanchay Member');
        } catch (err) {
          console.warn('Backend sync skipped:', err.message);
        }
        await loadUserData();
      } else {
        setIsAuthenticated(false);
        setUserEmail('');
        setHundis([]);
        setActiveHundiId(null);
        setBankAccount(null);
      }
    });
    return () => unsubscribe();
  }, [loadUserData]);

  const handleGoogleSignIn = async () => {
    if (!auth || !googleProvider) {
      triggerToast('Firebase config missing in .env');
      return;
    }
    setAuthLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      setUserEmail(user.email || '');
      setProfileName(user.displayName || 'Sanchay Member');
      if (user.photoURL) setProfilePhoto(user.photoURL);
      setIsAuthenticated(true);
      setHundis([]);
      setActiveHundiId(null);
      try {
        await authAPI.syncUser(user.displayName || 'Sanchay Member');
      } catch (err) {
        console.warn('API sync warning:', err.message);
      }
      await loadUserData();
      triggerToast('Signed in with Google!');
    } catch (err) {
      console.error('Google Sign-In error:', err);
      triggerToast(err.code === 'auth/popup-closed-by-user' ? 'Sign-in cancelled' : 'Google Sign-In failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      if (auth) await signOut(auth);
    } catch (err) {
      console.error(err);
    }
    setIsAuthenticated(false);
    setHundis([]);
    setActiveHundiId(null);
    setBankAccount(null);
    setActiveTab('home');
    triggerToast('Logged out successfully');
  };

  const getHundiPrice = (months) => {
    const priceMap = { 6: 199, 12: 299, 24: 499, 36: 699, 48: 849, 60: 999, 72: 1099 };
    return priceMap[months] || 199;
  };
  const nextHundiPrice = getHundiPrice(setupLockMonths);

  useEffect(() => {
    const anyActive = hundis.some((h) => h.breakActive);
    if (!anyActive) return;
    const timer = setInterval(() => {
      setHundis((prev) =>
        prev.map((h) =>
          h.breakActive && h.breakSecondsLeft > 0
            ? { ...h, breakSecondsLeft: h.breakSecondsLeft - 1 }
            : h
        )
      );
    }, 1000);
    return () => clearInterval(timer);
  }, [hundis]);

  const toggleBreakGlass = async (id) => {
    const target = hundis.find((h) => h.id === id);
    if (!target) return;
    const starting = !target.breakActive;
    try {
      if (starting) {
        await hundiAPI.startBreakGlass(id);
      } else {
        await hundiAPI.cancelBreakGlass(id);
      }
      setHundis((prev) =>
        prev.map((h) =>
          h.id === id
            ? { ...h, breakActive: starting, breakSecondsLeft: 72 * 3600 }
            : h
        )
      );
      triggerToast(
        starting
          ? `72-hour cooling-off started for "${target.name}"`
          : `"${target.name}" cancelled — stays sealed!`
      );
    } catch (err) {
      triggerToast(err.response?.data?.message || 'Failed to update Break-Glass status');
    }
  };

  const getMaturityDate = (months) => {
    const d = new Date();
    d.setMonth(d.getMonth() + months);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const formatCountdown = (secs) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return `${String(h).padStart(2, '0')}h : ${String(m).padStart(2, '0')}m : ${String(s).padStart(2, '0')}s`;
  };

  const handleConfirmDeposit = async () => {
    if (!activeHundi) return;
    const amt = Number(depositAmount);
    if (!consentChecked || !amt || amt < 100) return;
    const noteText = depositNote.trim() || 'Manual UPI deposit completed';
    try {
  if (TEST_UPI_ID) {
    const upiUrl = "upi://pay?pa=" + encodeURIComponent(TEST_UPI_ID) + "&pn=" + encodeURIComponent("Sanchay Test") + "&am=" + amt.toFixed(2) + "&cu=INR&tn=" + encodeURIComponent(noteText);
    window.location.href = upiUrl;
  }
  await txAPI.deposit({ hundiId: activeHundi.id, amount: amt, note: noteText });
      const exactTimestamp = formatExactDateTime(new Date());
      setHundis((prev) =>
        prev.map((h) =>
          h.id === activeHundi.id
            ? {
                ...h,
                streakDays: h.streakDays + 1,
                notes: [{ id: Date.now(), date: exactTimestamp, text: noteText, amount: amt }, ...h.notes],
              }
            : h
        )
      );
      setDepositAmount('');
      setDepositNote('');
      setShowConsentModal(false);
      setConsentChecked(false);
      triggerToast('Deposit saved — streak updated!');
    } catch (err) {
      triggerToast(err.response?.data?.message || 'Deposit failed — check API');
    }
  };

  const toggleMaturityPreview = () => {
    if (!activeHundi) return;
    setHundis((prev) =>
      prev.map((h) => (h.id === activeHundi.id ? { ...h, isMatured: !h.isMatured } : h))
    );
  };

  const handleExportCSV = () => {
    if (!activeHundi) return;
    const header = 'Date & Time,Note,Amount (INR)\n';
    const rows = activeHundi.notes
      .map((n) => `"${n.date}","${(n.text || '').replace(/"/g, '""')}",${n.amount || 0}`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `sanchay_${activeHundi.name.toLowerCase().replace(/\s+/g, '_')}_transactions.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    triggerToast('Transaction report exported (CSV)!');
  };

  const toggleReminder = () => {
    if (!activeHundi) return;
    setHundis((prev) =>
      prev.map((h) =>
        h.id === activeHundi.id ? { ...h, reminderEnabled: !h.reminderEnabled } : h
      )
    );
    triggerToast(activeHundi.reminderEnabled ? 'Maturity alert muted' : 'Maturity alert enabled');
  };

  const applyNewGoal = async () => {
    if (isAtMaxHundis) return;
    const durationLabel = setupLockMonths === 6 ? "6 Months" : setupLockMonths === 12 ? "1 Year" : `${setupLockMonths / 12} Years`;
    const sameDurationCount = hundis.filter((h) => Number(h.lockMonths) === Number(setupLockMonths)).length;
    const defaultName = sameDurationCount === 0 ? `${durationLabel} Hundi` : `${durationLabel} Hundi ${sameDurationCount + 1}`;
    const cleaned = setupGoalName.trim() || defaultName;
    if (cleaned.length < 2) {
      triggerToast("Goal name must be at least 2 characters");
      return;
    }
    try {
    if (!isHost) {
      const apiBase = import.meta.env.VITE_API_URL || "https://sanchay-api-9vfn.onrender.com/api/v1";
      const orderRes = await fetch(`${apiBase}/payments/create-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lockMonths: setupLockMonths }),
      });
      const orderData = await orderRes.json();
      if (!orderData.success) {
        triggerToast(orderData.message || "Could not start payment");
        return;
      }

      const options = {
        key: orderData.key_id || import.meta.env.VITE_RAZORPAY_KEY_ID,
        amount: orderData.amount,
        currency: orderData.currency || "INR",
        name: "Sanchay",
        description: `${durationLabel} Discipline Pass`,
        order_id: orderData.order_id,
        prefill: { email: userEmail || "" },
        theme: { color: "#0F172A" },
        handler: async function (response) {
          try {
            const verifyRes = await fetch(`${apiBase}/payments/verify`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                email: userEmail,
                title: cleaned,
                lockMonths: setupLockMonths,
              }),
            });
            const verifyData = await verifyRes.json();
            if (!verifyData.success) {
              triggerToast(verifyData.message || "Payment verification failed");
              return;
            }
            const newHundi = normalizeHundi(verifyData.hundi);
            setHundis((prev) => [...prev, newHundi]);
            setActiveHundiId(newHundi.id);
            setSetupGoalName("");
            setActiveTab("home");
            triggerToast(`"${newHundi.title || cleaned}" unlocked & sealed!`);
          } catch (verifyErr) {
            triggerToast("Verification error. Contact support.");
          }
        },
      };

      if (!window.Razorpay) {
        triggerToast("Payment gateway failed to load. Please refresh.");
        return;
      }
      const rzp = new window.Razorpay(options);
      rzp.open();
      return;
    }
  const res = await hundiAPI.create({
        title: cleaned,
        lockMonths: setupLockMonths,
      });
      const created = res.data?.hundi || res.data?.data || res.data;
      const newHundi = normalizeHundi(created);
      setHundis((prev) => [...prev, newHundi]);
      setActiveHundiId(newHundi.id);
      setSetupGoalName('');
      setActiveTab('home');
      triggerToast(`"${cleaned}" created & sealed!`);
    } catch (err) {
      triggerToast(err.response?.data?.message || 'Could not create Hundi');
    }
  };

  const handleSaveBankAccount = async () => {
    if (
      !bankHolderInput.trim() ||
      !bankNameInput.trim() ||
      bankAccInput.trim().length < 6 ||
      bankIfscInput.trim().length < 8
    ) {
      triggerToast('Please fill valid bank account details');
      return;
    }
    const cleanAcc = bankAccInput.trim();
    try {
      await userAPI.saveBankAccount({
        holderName: bankHolderInput.trim(),
        bankName: bankNameInput.trim(),
        accountNumber: cleanAcc,
        ifsc: bankIfscInput.trim().toUpperCase(),
      });
      setBankAccount({
        holder: bankHolderInput.trim(),
        bankName: bankNameInput.trim(),
        accountNo: `•••• •••• ${cleanAcc.slice(-4)}`,
        ifsc: bankIfscInput.trim().toUpperCase(),
      });
      setShowBankModal(false);
      triggerToast('Bank account linked for maturity withdrawals');
    } catch (err) {
      triggerToast(err.response?.data?.message || 'Could not save bank account');
    }
  };

  const handleProfilePhotoChange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setProfilePhoto(reader.result);
      triggerToast('Profile picture updated');
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfileName = async () => {
    const cleaned = editNameInput.trim();
    if (!cleaned) {
      triggerToast('Please enter a valid name');
      return;
    }
    try {
      await userAPI.updateProfile({ name: cleaned });
      setProfileName(cleaned);
      setShowEditProfileModal(false);
      triggerToast('Profile name updated');
    } catch (err) {
      triggerToast(err.response?.data?.message || 'Could not update name');
    }
  };

  const progressPercent = activeHundi
    ? Math.max(
        4,
        Math.min(100, Math.round(((activeHundi.totalDays - activeHundi.daysLeft) / activeHundi.totalDays) * 100))
      )
    : 0;

  const lockOptions = [
    { label: '6 Mo', months: 6 },
    { label: '1 Yr', months: 12 },
    { label: '2 Yr', months: 24 },
    { label: '3 Yr', months: 36 },
    { label: '4 Yr', months: 48 },
    { label: '5 Yr', months: 60 },
    { label: '6 Yr', months: 72 },
  ];

  return (
    <div className="min-h-[100dvh] bg-[#F4F6FB] flex justify-center font-sans antialiased text-[#0F172A]">
      <div className="relative w-full max-w-md md:max-w-lg min-h-[100dvh] bg-[#F4F6FB] md:bg-white md:shadow-sm md:border-x md:border-[#E2E8F0] flex flex-col">


        {/* Toast Notification */}
        {toast && (
          <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 bg-[#0F172A] text-white text-xs font-medium px-4 py-2.5 rounded-full shadow-lg flex items-center gap-2 whitespace-nowrap border border-white/10">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#34D399]" />
            <span>{toast}</span>
          </div>
        )}

        {/* Main Scrollable Area */}
        <div className={`flex-1 overflow-y-auto px-5 ${isAuthenticated ? 'pb-24' : 'pb-6'}`}>
          {!isAuthenticated ? (
            <div className="min-h-full flex flex-col justify-between pt-6 pb-2">
              <div className="space-y-6">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] flex items-center justify-center shadow-md shadow-blue-500/25">
                    <Lock className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <p className="text-lg font-extrabold tracking-tight text-[#0F172A] leading-none">
                      Sanchay
                    </p>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#2563EB] mt-0.5">
                      Digital Matti Hundi
                    </p>
                  </div>
                </div>

                <div className="bg-gradient-to-br from-[#0F172A] to-[#1E3A8A] rounded-3xl p-6 text-white space-y-4 shadow-[0_18px_40px_rgba(30,58,138,0.28)]">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] bg-white/10 text-[#93C5FD] px-3 py-1 rounded-full">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Sanchay holds ₹0
                  </span>
                  <h1 className="text-2xl font-extrabold leading-tight">
                    Stop impulse spending before it starts.
                  </h1>
                  <p className="text-xs text-white/80 leading-relaxed">
                    Seal your goals with a hidden balance, discipline streaks, and a 72-hour Break-Glass delay. Manual one-time UPI only.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {[
                    'Hidden balance until maturity date',
                    'Up to 6 independent sealed Hundis',
                    'Full transaction history & CSV export at maturity',
                  ].map((line, idx) => (
                    <div key={idx} className="flex items-center gap-2.5 bg-white border border-[#E2E8F0] rounded-2xl px-4 py-3 text-xs font-semibold text-[#0F172A] shadow-sm">
                      <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
                      <span>{line}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3 pt-6">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={authLoading}
                  className="w-full bg-white border border-[#E2E8F0] hover:border-[#2563EB] text-[#0F172A] font-semibold py-4 rounded-2xl text-sm shadow-sm transition flex items-center justify-center gap-3 disabled:opacity-60"
                >
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                  </svg>
                  <span>{authLoading ? 'Signing in...' : 'Continue with Google'}</span>
                </button>
                <p className="text-center text-[10px] text-[#94A3B8]">
                  By continuing, you agree to Sanchay&apos;s Terms &amp; Privacy Policy.
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* HOME TAB */}
              {activeTab === 'home' && (
                <div className="space-y-4 pt-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#2563EB]">
                        Digital Matti Hundi
                      </p>
                      <h1 className="text-2xl font-extrabold tracking-tight text-[#0F172A]">
                        Sanchay
                      </h1>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold text-[#1E3A8A] bg-[#DBEAFE] px-2.5 py-1 rounded-full">
                        {hundis.length}/{MAX_HUNDIS}
                      </span>
                      {activeHundi && (
                        <button
                          onClick={toggleReminder}
                          title="Maturity Alert"
                          className={`w-9 h-9 rounded-full border flex items-center justify-center transition ${
                            activeHundi.reminderEnabled
                              ? 'bg-[#2563EB] border-[#2563EB] text-white shadow-md shadow-blue-500/20'
                              : 'bg-white border-[#E2E8F0] text-[#64748B]'
                          }`}
                        >
                          <Bell className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {dataLoading ? (
                    <div className="bg-white border border-[#E2E8F0] rounded-3xl p-8 text-center text-xs font-semibold text-[#64748B]">
                      Loading your Hundis...
                    </div>
                  ) : !activeHundi ? (
                    <div className="bg-white border border-[#E2E8F0] rounded-3xl p-7 text-center space-y-4 shadow-sm">
                      <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center mx-auto">
                        <Lock className="w-6 h-6" />
                      </div>
                      <div className="space-y-1">
                        <h2 className="text-base font-extrabold text-[#0F172A]">No Hundis yet</h2>
                        <p className="text-xs text-[#64748B] leading-relaxed">
                          Create your first sealed digital matti hundi for <strong>{userEmail}</strong> to start saving.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('goal')}
                        className="w-full bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] text-white font-semibold py-3.5 rounded-2xl text-xs shadow-md flex items-center justify-center gap-2"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Create Your First Hundi</span>
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2 overflow-x-auto pb-1">
                        {hundis.map((h) => (
                          <button
                            key={h.id}
                            onClick={() => setActiveHundiId(h.id)}
                            className={`shrink-0 px-3.5 py-2 rounded-full text-xs font-semibold border transition ${
                              h.id === activeHundi.id
                                ? 'bg-[#2563EB] text-white border-[#2563EB] shadow-sm shadow-blue-500/25'
                                : 'bg-white text-[#475569] border-[#E2E8F0] hover:border-[#2563EB]'
                            }`}
                          >
                            {h.name}
                          </button>
                        ))}
                        {!isAtMaxHundis && (
                          <button
                            onClick={() => setActiveTab('goal')}
                            className="shrink-0 px-3 py-2 rounded-full text-xs font-semibold border border-dashed border-[#2563EB] text-[#2563EB] bg-[#EFF6FF] flex items-center gap-1"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>New</span>
                          </button>
                        )}
                      </div>

                      <div className="bg-white border border-[#E2E8F0] rounded-3xl p-5 shadow-[0_12px_32px_rgba(15,23,42,0.06)] space-y-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] flex items-center justify-center shadow-sm shadow-blue-500/30">
                              <Lock className="w-4 h-4 text-white" />
                            </div>
                            <div>
                              <p className="text-xs font-bold text-[#0F172A]">{activeHundi.name}</p>
                              <p className="text-[10px] text-[#64748B]">
                                {activeHundi.lockMonths >= 12 ? `${activeHundi.lockMonths / 12}-Year Seal` : `${activeHundi.lockMonths}-Month Seal`}
                              </p>
                            </div>
                          </div>
                          <span className="inline-flex items-center gap-1 bg-[#FEF3C7] text-[#B45309] text-[10px] font-bold px-2.5 py-1 rounded-full">
                            <Flame className="w-3 h-3 text-[#D97706]" />
                            {activeHundi.streakDays} Days
                          </span>
                        </div>

                        <div className={`border rounded-2xl p-4 text-center space-y-1.5 ${
                          activeHundi.isMatured
                            ? 'bg-[#ECFDF5] border-[#A7F3D0]'
                            : 'bg-gradient-to-br from-[#0F172A] to-[#1E3A8A] border-[#1E3A8A] text-white'
                        }`}>
                          {activeHundi.isMatured ? (
                            <>
                              <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#059669]">
                                <Unlock className="w-3 h-3" />
                                <span>Matured &amp; Revealed</span>
                              </div>
                              <p className="text-2xl font-extrabold tabular-nums text-[#065F46]">
                                ₹{activeHundi.notes.reduce((sum, n) => sum + (n.amount || 0), 0).toLocaleString('en-IN')}
                              </p>
                              <p className="text-[11px] text-[#047857]">
                                All {activeHundi.notes.length} transactions unlocked below
                              </p>
                            </>
                          ) : (
                            <>
                              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#93C5FD]">
                                Balance Hidden
                              </p>
                              <p className="text-[11px] text-white/80">
                                Sealed to protect your goal — reveals at maturity
                              </p>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={toggleMaturityPreview}
                            className={`mt-1 text-[10px] font-semibold underline underline-offset-2 ${
                              activeHundi.isMatured ? 'text-[#059669]' : 'text-[#FCD34D]'
                            }`}
                          >
                            {activeHundi.isMatured ? 'Re-seal (Locked View)' : 'Preview Maturity Reveal'}
                          </button>
                        </div>

                        <div className="space-y-2">
                          <div className="flex items-end justify-between">
                            <div>
                              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                                Maturity Countdown
                              </p>
                              <p className="text-2xl font-extrabold tabular-nums text-[#0F172A]">
                                {activeHundi.daysLeft} Days Left
                              </p>
                            </div>
                            <p className="text-[11px] font-semibold text-[#2563EB]">
                              {activeHundi.maturityDate}
                            </p>
                          </div>
                          <div className="w-full h-2.5 bg-[#E2E8F0] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-[#2563EB] to-[#06B6D4] rounded-full transition-all duration-500"
                              style={{ width: `${progressPercent}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      <button
                        onClick={() => setShowConsentModal(true)}
                        className="w-full bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] hover:from-[#1D4ED8] hover:to-[#1E40AF] text-white font-semibold py-4 rounded-2xl shadow-[0_12px_28px_rgba(37,99,235,0.3)] transition flex items-center justify-center gap-2"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Add Money (Manual UPI)</span>
                      </button>

                      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 space-y-3 shadow-sm">
                        <div className="flex items-center justify-between">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                            {activeHundi.isMatured ? 'All Transactions & Notes' : 'Discipline Notes'}
                          </p>
                          {activeHundi.isMatured && (
                            <button
                              type="button"
                              onClick={handleExportCSV}
                              className="inline-flex items-center gap-1 text-[10px] font-bold text-[#059669] bg-[#ECFDF5] px-2.5 py-1 rounded-full hover:bg-[#D1FAE5] transition"
                            >
                              <Download className="w-3 h-3" />
                              <span>Export CSV</span>
                            </button>
                          )}
                        </div>
                        {activeHundi.notes.length === 0 ? (
                          <p className="text-xs text-[#94A3B8] text-center py-2">No deposits recorded yet.</p>
                        ) : (
                          <div className="space-y-2">
                            {activeHundi.notes.map((n) => (
                              <div
                                key={n.id}
                                className="flex items-center justify-between text-xs border-b border-[#F1F5F9] last:border-0 pb-2 last:pb-0"
                              >
                                <div className="min-w-0 pr-2">
                                  <p className="text-[#0F172A] font-semibold truncate">{n.text}</p>
                                  <p className="text-[10px] text-[#64748B]">{n.date}</p>
                                </div>
                                {activeHundi.isMatured ? (
                                  <span className="text-xs font-bold tabular-nums text-[#059669] shrink-0">
                                    ₹{(n.amount || 0).toLocaleString('en-IN')}
                                  </span>
                                ) : (
                                  <span className="text-[10px] font-semibold text-[#2563EB] bg-[#EFF6FF] px-2 py-0.5 rounded-full shrink-0">
                                    Sealed
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* CREATE NEW HUNDI TAB */}
              {activeTab === 'goal' && (
                <div className="space-y-5 pt-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#2563EB]">
                        30-Second Setup
                      </p>
                      <h2 className="text-xl font-extrabold text-[#0F172A]">Create New Hundi</h2>
                    </div>
                    <span className="text-[11px] font-bold bg-[#DBEAFE] px-2.5 py-1 rounded-full text-[#1E3A8A]">
                      {hundis.length} / {MAX_HUNDIS}
                    </span>
                  </div>

                  <div className="bg-white border border-[#E2E8F0] rounded-3xl p-5 space-y-5 shadow-sm">
                    <div className="space-y-2">
                      <label className="text-xs font-semibold text-[#0F172A]">Goal Name</label>
                      <input
                        type="text"
                        value={setupGoalName}
                        onChange={(e) => setSetupGoalName(e.target.value)}
                        placeholder="e.g., Bike, Wedding, Emergency"
                        className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl px-4 py-3 text-sm focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-500/15"
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-semibold text-[#0F172A]">Lock Period</label>
                      <div className="grid grid-cols-4 gap-1.5">
                        {lockOptions.map((opt) => (
                          <button
                            key={opt.months}
                            onClick={() => setSetupLockMonths(opt.months)}
                            className={`py-2.5 rounded-xl text-[11px] font-bold border transition ${
                              setupLockMonths === opt.months
                                ? 'bg-[#2563EB] text-white border-[#2563EB] shadow-sm shadow-blue-500/20'
                                : 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-2xl p-3.5 text-[11px] leading-relaxed text-[#1E3A8A]">
                      <strong className="text-[#1D4ED8]">Founding Offer:</strong> One-time pass pricing scales with lock duration (6 Mo: ₹199 • 1 Yr: ₹299 • 2 Yr: ₹499 • 3 Yr: ₹699 • 4 Yr: ₹849 • 5 Yr: ₹999 • 6 Yr: ₹1,099). Max {MAX_HUNDIS} Hundis, no AutoPay.
                    </div>
                  </div>

                  <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 flex items-center justify-between shadow-sm">
                    <div>
                      <p className="text-[11px] text-[#64748B]">Maturity Date</p>
                      <p className="text-sm font-bold text-[#0F172A]">{getMaturityDate(setupLockMonths)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] text-[#64748B]">
                        {isAtMaxHundis ? 'Limit Reached' : `${setupLockMonths >= 12 ? `${setupLockMonths / 12} Yr` : `${setupLockMonths} Mo`} Pass`}
                      </p>
                      <p className="text-sm font-extrabold text-[#2563EB]">
                        {isAtMaxHundis ? `${MAX_HUNDIS} / ${MAX_HUNDIS}` : `₹${nextHundiPrice.toLocaleString('en-IN')}`}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={applyNewGoal}
                    disabled={isAtMaxHundis}
                    className={`w-full font-semibold py-4 rounded-2xl transition ${
                      isAtMaxHundis
                        ? 'bg-[#E2E8F0] text-[#94A3B8] cursor-not-allowed'
                        : 'bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] text-white shadow-[0_12px_28px_rgba(37,99,235,0.3)]'
                    }`}
                  >
                    {isAtMaxHundis
                      ? `Max Limit Reached (${MAX_HUNDIS}/${MAX_HUNDIS})`
                      : `Unlock & Create Hundi (₹${nextHundiPrice.toLocaleString('en-IN')})`}
                  </button>
                </div>
              )}

              {/* BREAK-GLASS TAB */}
              {activeTab === 'break' && (
                <div className="space-y-4 pt-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#D97706]">
                      Impulse Protection
                    </p>
                    <h2 className="text-xl font-extrabold text-[#0F172A]">Break-Glass Delay</h2>
                    <p className="text-[11px] text-[#64748B] mt-0.5">
                      Each Hundi has an independent 72-hour cooling-off period before any early withdrawal.
                    </p>
                  </div>

                  {hundis.length === 0 ? (
                    <div className="bg-white border border-[#E2E8F0] rounded-3xl p-6 text-center text-xs text-[#64748B]">
                      No active Hundis yet. Create a Hundi first.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {hundis.map((h) => (
                        <div key={h.id} className="bg-white border border-[#E2E8F0] rounded-3xl p-4 space-y-3 shadow-sm">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                                  h.breakActive ? 'bg-[#FEF3C7] text-[#D97706]' : 'bg-[#EFF6FF] text-[#2563EB]'
                                }`}
                              >
                                {h.breakActive ? <AlertTriangle className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-[#0F172A] truncate">{h.name}</p>
                                <p className="text-[10px] text-[#64748B]">{h.daysLeft} days left • {h.maturityDate}</p>
                              </div>
                            </div>
                            <span
                              className={`text-[10px] font-bold px-2.5 py-1 rounded-full shrink-0 ${
                                h.breakActive ? 'bg-[#FEF3C7] text-[#B45309]' : 'bg-[#ECFDF5] text-[#059669]'
                              }`}
                            >
                              {h.breakActive ? 'Cooling Off' : 'Sealed'}
                            </span>
                          </div>

                          {h.breakActive && (
                            <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl p-3 text-center space-y-0.5">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-[#B45309]">Time Remaining</p>
                              <p className="text-lg font-extrabold tabular-nums text-[#92400E]">{formatCountdown(h.breakSecondsLeft)}</p>
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={() => toggleBreakGlass(h.id)}
                            className={`w-full font-semibold py-2.5 rounded-2xl text-xs transition ${
                              h.breakActive
                                ? 'bg-[#059669] text-white shadow-sm shadow-emerald-500/20'
                                : 'border-2 border-[#D97706] text-[#B45309] hover:bg-[#FEF3C7]/60'
                            }`}
                          >
                            {h.breakActive ? 'Cancel Request & Keep Saving' : 'Start 72-Hour Cooling-Off'}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* PROFILE TAB */}
              {activeTab === 'profile' && (
                <div className="space-y-4 pt-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#2563EB]">
                      Account &amp; Settings
                    </p>
                    <h2 className="text-xl font-extrabold text-[#0F172A]">Profile &amp; Settings</h2>
                  </div>

                  <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 space-y-3 shadow-sm">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3 min-w-0">
                        <label className="relative w-12 h-12 rounded-full bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0 cursor-pointer overflow-hidden border border-[#BFDBFE]">
                          {profilePhoto ? (
                            <img src={profilePhoto} alt="Profile" className="w-full h-full object-cover" />
                          ) : (
                            <UserCheck className="w-5 h-5" />
                          )}
                          <input type="file" accept="image/*" onChange={handleProfilePhotoChange} className="hidden" />
                          <span className="absolute bottom-0 inset-x-0 bg-[#0F172A]/60 text-white flex items-center justify-center py-0.5">
                            <Camera className="w-2.5 h-2.5" />
                          </span>
                        </label>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="text-sm font-bold text-[#0F172A] truncate">{profileName}</p>
                            <button
                              type="button"
                              onClick={() => {
                                setEditNameInput(profileName);
                                setShowEditProfileModal(true);
                              }}
                              title="Edit Name"
                              className="text-[#2563EB] hover:text-[#1D4ED8] transition shrink-0"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <p className="text-[11px] text-[#64748B]">{isHost ? "Host Account (Testing Mode)" : "Founding Account"}</p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-[#ECFDF5] text-[#059669] px-2.5 py-1 rounded-full shrink-0">
                        <CheckCircle2 className="w-3 h-3" />
                        Verified
                      </span>
                    </div>

                    <div className="border-t border-[#F1F5F9] pt-3 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#64748B] shrink-0">Google Account</span>
                        <span className="font-semibold text-[#0F172A] flex items-center gap-1 truncate">
                          {userEmail || 'member@gmail.com'}
                          <Lock className="w-3 h-3 text-[#94A3B8] shrink-0" />
                        </span>
                      </div>
                      <p className="text-[10px] text-[#94A3B8] pt-1">
                        Your verified Gmail is locked for account security.
                      </p>
                    </div>
                  </div>

                  <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 space-y-2.5 shadow-sm">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-bold text-[#0F172A]">Bank Account (Maturity Withdrawal)</p>
                        <p className="text-[11px] text-[#64748B]">
                          {bankAccount
                            ? `${bankAccount.bankName} • ${bankAccount.accountNo}`
                            : 'Add a verified bank account to receive funds after maturity'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowBankModal(true)}
                        className="shrink-0 text-[11px] font-bold text-[#2563EB] bg-[#EFF6FF] px-3 py-1.5 rounded-full hover:bg-[#DBEAFE] transition"
                      >
                        {bankAccount ? 'Update' : '+ Add Bank'}
                      </button>
                    </div>
                    {bankAccount && (
                      <p className="text-[10px] text-[#64748B] border-t border-[#F1F5F9] pt-2">
                        Holder: <strong className="text-[#0F172A]">{bankAccount.holder}</strong> • IFSC: <strong className="text-[#0F172A]">{bankAccount.ifsc}</strong>
                      </p>
                    )}
                  </div>

                  <div className="bg-white border border-[#E2E8F0] rounded-2xl divide-y divide-[#F1F5F9] shadow-sm">
                    <div className="w-full px-4 py-3.5 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Lock className="w-4 h-4 text-[#2563EB]" />
                        <span className="text-xs font-semibold text-[#0F172A]">Biometric / App Lock</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setAppLockEnabled((prev) => !prev);
                          triggerToast(!appLockEnabled ? 'App Lock enabled' : 'App Lock disabled');
                        }}
                        className={`w-10 h-5.5 rounded-full p-0.5 transition flex items-center ${
                          appLockEnabled ? 'bg-[#2563EB] justify-end' : 'bg-[#CBD5E1] justify-start'
                        }`}
                      >
                        <span className="w-4.5 h-4.5 rounded-full bg-white shadow-sm block" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveInfoModal('privacy')}
                      className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-[#F8FAFC] transition"
                    >
                      <div className="flex items-center gap-3">
                        <ShieldCheck className="w-4 h-4 text-[#2563EB]" />
                        <span className="text-xs font-semibold text-[#0F172A]">Privacy Policy &amp; Data Consent</span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveInfoModal('terms')}
                      className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-[#F8FAFC] transition"
                    >
                      <div className="flex items-center gap-3">
                        <FileText className="w-4 h-4 text-[#2563EB]" />
                        <span className="text-xs font-semibold text-[#0F172A]">Terms of Service &amp; Refund Policy</span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveInfoModal('help')}
                      className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-[#F8FAFC] transition"
                    >
                      <div className="flex items-center gap-3">
                        <Mail className="w-4 h-4 text-[#2563EB]" />
                        <span className="text-xs font-semibold text-[#0F172A]">Help &amp; Grievance Redressal</span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
                    </button>
                  </div>

                  <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-2xl p-3.5 text-[11px] leading-relaxed text-[#1E3A8A] space-y-1">
                    <p className="font-bold text-[#1D4ED8]">Risk &amp; Regulatory Disclosure</p>
                    <p>
                      Sanchay is a habit-building interface and holds ₹0 of user funds. Investments are in liquid mutual funds in the user&apos;s own name via regulated partners. Not a bank deposit; returns are not guaranteed.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowDeleteModal(true)}
                    className="w-full bg-white border border-red-200 text-red-600 font-semibold py-3 rounded-2xl text-xs flex items-center justify-center gap-2 hover:bg-red-50 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Delete Account &amp; Data</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full bg-[#0F172A] text-white font-semibold py-3 rounded-2xl text-xs flex items-center justify-center gap-2 hover:bg-[#1E293B] transition shadow-sm"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Log Out</span>
                  </button>

                  <p className="text-center text-[10px] text-[#94A3B8]">
                    Sanchay v1.0.0 • Support: support@sanchays.com
                  </p>
                </div>
              )}
            </>
          )}
        </div>

        {/* Bottom Navigation Bar */}
        {isAuthenticated && (
          <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md md:max-w-lg bg-white/95 backdrop-blur border-t border-[#E2E8F0] px-4 py-3 flex items-center justify-around z-30">
            {[
              { id: 'home', label: 'Home', icon: ShieldCheck },
              { id: 'goal', label: 'New', icon: Plus },
              { id: 'break', label: 'Delay', icon: Clock },
              { id: 'profile', label: 'Profile', icon: User },
            ].map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex flex-col items-center gap-1 text-[10px] font-bold transition ${
                    active ? 'text-[#2563EB]' : 'text-[#94A3B8]'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* PRE-PAYMENT INFORMED CONSENT MODAL */}
        {showConsentModal && (
          <div className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm flex items-end sm:items-center justify-center">
            <div className="w-full max-w-md md:max-w-lg bg-white rounded-t-[32px] sm:rounded-[32px] p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#143D30]">Where does your money go?</h3>
                <button
                  onClick={() => {
                    setShowConsentModal(false);
                    setConsentChecked(false);
                  }}
                  className="p-1 text-[#6B7280]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="bg-[#FAF9F6] border border-[#EAEAEA] rounded-2xl p-4 text-xs leading-relaxed text-[#4B5563] space-y-2">
                <p>Your money is invested in a <strong>liquid mutual fund in your own name</strong>.</p>
                <p>This is <strong>not a bank deposit</strong>. Returns are not guaranteed, and value may fluctuate. You can also withdraw funds outside Sanchay.</p>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold text-[#6B7280]">Enter Deposit Amount (₹)</label>
                  <span className="text-[10px] font-semibold text-[#2563EB]">Min: ₹100</span>
                </div>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-[#143D30]">₹</span>
                  <input
                    type="number"
                    min="100"
                    value={depositAmount}
                    onChange={(e) => setDepositAmount(e.target.value)}
                    placeholder="Min ₹100 (e.g., 500)"
                    className="w-full bg-[#FAF9F6] border border-[#EAEAEA] rounded-xl pl-8 pr-3.5 py-2.5 text-sm font-semibold text-[#1C1C1E] focus:outline-none focus:border-[#143D30]"
                  />
                </div>
                {depositAmount && Number(depositAmount) < 100 && (
                  <p className="text-[10px] font-semibold text-red-600">Minimum deposit amount is ₹100.</p>
                )}
                <div className="flex gap-2">
                  {[100, 500, 1000, 2000].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setDepositAmount(String(val))}
                      className={`flex-1 py-1.5 rounded-lg text-[11px] font-semibold border transition ${
                        depositAmount === String(val)
                          ? 'bg-[#143D30] text-white border-[#143D30]'
                          : 'bg-[#FAF9F6] text-[#6B7280] border-[#EAEAEA]'
                      }`}
                    >
                      ₹{val.toLocaleString('en-IN')}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-[#6B7280]">Optional Deposit Note</label>
                <input
                  type="text"
                  value={depositNote}
                  onChange={(e) => setDepositNote(e.target.value)}
                  placeholder="e.g., Skipped late-night order"
                  className="w-full bg-[#FAF9F6] border border-[#EAEAEA] rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-[#143D30]"
                />
              </div>
              <label className="flex items-start gap-2.5 text-xs text-[#1C1C1E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentChecked}
                  onChange={(e) => setConsentChecked(e.target.checked)}
                  className="mt-0.5 accent-[#143D30] w-4 h-4 rounded"
                />
                <span>I understand and agree to invest via manual UPI.</span>
              </label>
              <button
                onClick={handleConfirmDeposit}
                disabled={!consentChecked || !Number(depositAmount) || Number(depositAmount) < 100}
                className={`w-full py-3.5 rounded-2xl text-sm font-semibold transition ${
                  consentChecked && Number(depositAmount) >= 100
                    ? 'bg-[#143D30] text-white shadow-lg'
                    : 'bg-[#E5E4DF] text-[#9CA3AF] cursor-not-allowed'
                }`}
              >
                {Number(depositAmount) >= 100
                  ? `Continue to UPI (₹${Number(depositAmount).toLocaleString('en-IN')})`
                  : 'Continue to Manual UPI (Min ₹100)'}
              </button>
            </div>
          </div>
        )}

        {/* FUND DETAILS SHEET */}
        {showFundDetails && (
          <div className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm flex items-end sm:items-center justify-center">
            <div className="w-full max-w-md md:max-w-lg bg-white rounded-t-[32px] sm:rounded-[32px] p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button onClick={() => setShowFundDetails(false)} className="p-1 text-[#6B7280]">
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <h3 className="text-base font-bold text-[#143D30]">Fund Details &amp; Transparency</h3>
                </div>
                <span className="text-[10px] font-bold bg-[#143D30]/10 text-[#143D30] px-2.5 py-1 rounded-full">
                  Sanchay holds ₹0
                </span>
              </div>
              <button onClick={() => setShowFundDetails(false)} className="w-full bg-[#143D30] text-white font-semibold py-3.5 rounded-2xl text-sm">
                Close
              </button>
            </div>
          </div>
        )}

        {/* BANK ACCOUNT MODAL */}
        {showBankModal && (
          <div className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm flex items-end sm:items-center justify-center">
            <div className="w-full max-w-md md:max-w-lg bg-white rounded-t-[32px] sm:rounded-[32px] p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#143D30]">Add Withdrawal Bank Account</h3>
                <button onClick={() => setShowBankModal(false)} className="p-1 text-[#6B7280]"><X className="w-5 h-5" /></button>
              </div>
              <p className="text-[11px] text-[#6B7280] leading-relaxed">
                After maturity, funds are settled directly to this verified bank account by the regulated partner.
              </p>
              <div className="space-y-3">
                <input type="text" value={bankHolderInput} onChange={(e) => setBankHolderInput(e.target.value)} placeholder="Account Holder Name" className="w-full bg-[#FAF9F6] border border-[#EAEAEA] rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-[#143D30]" />
                <input type="text" value={bankNameInput} onChange={(e) => setBankNameInput(e.target.value)} placeholder="Bank Name (e.g., HDFC, SBI)" className="w-full bg-[#FAF9F6] border border-[#EAEAEA] rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-[#143D30]" />
                <input type="text" value={bankAccInput} onChange={(e) => setBankAccInput(e.target.value)} placeholder="Account Number" className="w-full bg-[#FAF9F6] border border-[#EAEAEA] rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-[#143D30]" />
                <input type="text" value={bankIfscInput} onChange={(e) => setBankIfscInput(e.target.value.toUpperCase())} placeholder="IFSC Code (e.g., HDFC0001234)" className="w-full bg-[#FAF9F6] border border-[#EAEAEA] rounded-xl px-3.5 py-2.5 text-xs uppercase focus:outline-none focus:border-[#143D30]" />
              </div>
              <button type="button" onClick={handleSaveBankAccount} className="w-full bg-[#143D30] text-white font-semibold py-3.5 rounded-2xl text-sm shadow-lg">
                Save Bank Account
              </button>
            </div>
          </div>
        )}

        {/* EDIT PROFILE MODAL */}
        {showEditProfileModal && (
          <div className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm flex items-end sm:items-center justify-center">
            <div className="w-full max-w-md md:max-w-lg bg-white rounded-t-[32px] sm:rounded-[32px] p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#143D30]">Edit Profile</h3>
                <button type="button" onClick={() => setShowEditProfileModal(false)} className="p-1 text-[#6B7280]"><X className="w-5 h-5" /></button>
              </div>
              <p className="text-[11px] text-[#6B7280]">You can update your profile photo and display name. Your verified Gmail cannot be changed.</p>
              <input type="text" value={editNameInput} onChange={(e) => setEditNameInput(e.target.value)} placeholder="Enter your name" className="w-full bg-[#FAF9F6] border border-[#EAEAEA] rounded-xl px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:border-[#143D30]" />
              <button type="button" onClick={handleSaveProfileName} className="w-full bg-[#143D30] text-white font-semibold py-3.5 rounded-2xl text-sm shadow-lg">Save Name</button>
            </div>
          </div>
        )}

        {/* DELETE ACCOUNT MODAL (EN / TE / HI) */}
        {showDeleteModal && (
          <div className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm flex items-end sm:items-center justify-center">
            <div className="w-full max-w-md md:max-w-lg bg-white rounded-t-[32px] sm:rounded-[32px] p-6 space-y-3.5 shadow-2xl max-h-[85%] overflow-y-auto">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-red-600">Delete Account &amp; Data?</h3>
                <button type="button" onClick={() => setShowDeleteModal(false)} className="p-1 text-[#64748B]"><X className="w-5 h-5" /></button>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 text-[11px] text-amber-900 leading-relaxed space-y-2">
                <p><strong>English:</strong> If you have active Hundis, please withdraw them to your bank account <strong>through Sanchay first</strong> before deleting your account.</p>
                <p className="border-t border-amber-200/70 pt-1.5"><strong>తెలుగు:</strong> మీకు Active Hundis ఉంటే, అకౌంట్ డిలీట్ చేసే ముందు దయచేసి <strong>Sanchay ద్వారానే మీ బ్యాంక్ అకౌంట్‌కు విత్‌డ్రా</strong> చేసుకోండి.</p>
                <p className="border-t border-amber-200/70 pt-1.5"><strong>हिन्दी:</strong> यदि आपके पास सक्रिय Hundis हैं, तो खाता हटाने से पहले कृपया उन्हें <strong>Sanchay के माध्यम से अपने बैंक खाते में निकाल लें</strong>।</p>
              </div>
              <p className="text-[11px] text-[#475569] leading-relaxed">
                This will permanently remove your Sanchay profile, streaks, and notes within 7 days. Any investments held in your own name with the regulated partner remain safe—you can email <strong>support@sanchays.com</strong> anytime for guidance.
              </p>
              <div className="flex gap-2.5">
                <button type="button" onClick={() => setShowDeleteModal(false)} className="flex-1 bg-[#F1F5F9] text-[#0F172A] font-semibold py-3 rounded-2xl text-xs">Cancel</button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await userAPI.deleteAccount(true);
                    } catch (err) {
                      console.warn('Delete API warning:', err.message);
                    }
                    setShowDeleteModal(false);
                    handleLogout();
                    triggerToast('Deletion request submitted');
                  }}
                  className="flex-1 bg-red-600 text-white font-semibold py-3 rounded-2xl text-xs"
                >
                  Confirm Delete
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PRIVACY, TERMS & HELP MODALS */}
        {activeInfoModal && (
          <div className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm flex items-end sm:items-center justify-center">
            <div className="w-full max-w-md md:max-w-lg bg-white rounded-t-[32px] sm:rounded-[32px] p-6 space-y-4 shadow-2xl max-h-[82%] flex flex-col">
              <div className="flex items-center justify-between shrink-0">
                <h3 className="text-base font-bold text-[#0F172A]">
                  {activeInfoModal === 'privacy' && 'Privacy Policy & Data Consent'}
                  {activeInfoModal === 'terms' && 'Terms of Service & Refund Policy'}
                  {activeInfoModal === 'help' && 'Help & Grievance Redressal'}
                </h3>
                <button type="button" onClick={() => setActiveInfoModal(null)} className="p-1 text-[#64748B]"><X className="w-5 h-5" /></button>
              </div>
              <div className="overflow-y-auto space-y-3 text-xs text-[#475569] leading-relaxed pr-1">
                {activeInfoModal === 'privacy' && (
                  <>
                    <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-2xl p-3 text-[#1E3A8A]">
                      <strong>DPDP Act 2023 Compliant:</strong> Sanchay collects only the minimum data needed to run your habit-building app.
                    </div>
                    <p><strong className="text-[#0F172A]">1. Data We Collect:</strong> Your display name, verified Gmail address, goal names, maturity dates, and optional discipline notes.</p>
                    <p><strong className="text-[#0F172A]">2. Your Rights:</strong> You can delete your profile and app data anytime from <strong>Delete Account &amp; Data</strong> or by emailing <strong>support@sanchays.com</strong>.</p>
                  </>
                )}
                {activeInfoModal === 'terms' && (
                  <>
                    <p><strong className="text-[#0F172A]">1. Nature of Service:</strong> Sanchay is a habit-building interface and holds ₹0 of user funds. Investments are held in your own name in liquid mutual funds via regulated partners.</p>
                    <p><strong className="text-[#0F172A]">2. Manual Deposits Only:</strong> No AutoPay or UPI mandates.</p>
                    <p><strong className="text-[#0F172A]">3. Risk Disclosure:</strong> Mutual fund investments are subject to market risks; returns are not guaranteed.</p>
                  </>
                )}
                {activeInfoModal === 'help' && (
                  <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-4 space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">Official Support Email</p>
                    <a href="mailto:support@sanchays.com" className="text-sm font-bold text-[#0F172A] underline underline-offset-2 block">support@sanchays.com</a>
                    <p className="text-[11px] text-[#64748B]">Response time: Within 24–48 business hours.</p>
                  </div>
                )}
              </div>
              <button type="button" onClick={() => setActiveInfoModal(null)} className="w-full bg-[#2563EB] text-white font-semibold py-3 rounded-2xl text-xs shrink-0">Close</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}







