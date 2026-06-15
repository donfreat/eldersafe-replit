import { useState, useEffect } from "react";
import elderSafeLogo from "@assets/ElderSafe_Big_1781443130623.png";

interface AdminStats {
  total: number;
  pending: number;
  approved: number;
  denied: number;
  checkinsToday: number;
  unprovisioned: number;
}

interface Member {
  id: string;
  membershipNumber: string;
  contact: string;
  lang: string;
  status: string;
  elderSafeEmail: string | null;
  emailProvisioned: boolean;
  lastSignalAt: string | null;
  currentStreak: number;
  totalSignals: number;
  walletSatoshis: number;
  createdAt: string;
  reviewedAt: string | null;
  lastSignalStatus: string;
  daysSinceSignal: number | null;
}

interface LifeSignal {
  id: string;
  memberId: string;
  signalAt: string;
  safetyAnswer: boolean;
  crisisTriggered: boolean;
  surveyAnswer: string | null;
  surveyBonusSat: number;
  streakDay: number;
}

const adminTranslations = {
  DK: {
    title: "Administration",
    login: "Admin adgangskode",
    loginBtn: "Log ind",
    loginError: "Forkert adgangskode",
    logout: "Log ud",
    overview: "Oversigt",
    members: "Medlemmer",
    checkins: "Livstegn",
    crisis: "Nødsignaler",
    provisioning: "E-mail",
    totalMembers: "Medlemmer",
    pending: "Afventer",
    approved: "Godkendt",
    denied: "Afvist",
    checkinsToday: "Tjek-ind i dag",
    unprovisioned: "Uproviseret e-mail",
    noMembers: "Ingen medlemmer",
    noCheckins: "Ingen livstegn i denne periode",
    noCrisis: "Ingen nødsignaler i de sidste 30 dage",
    member: "Medlem",
    contact: "Kontakt",
    email: "E-mail",
    status: "Status",
    streak: "Streak",
    signals: "Signaler",
    balance: "Saldo",
    lastSignal: "Sidste signal",
    today: "I dag",
    yesterday: "I går",
    missed: "Mangler",
    none: "Ingen",
    provisioned: "Provisioneret",
    markReady: "Marker klar",
    sent: "E-mail afsendt",
    approve: "Godkend",
    deny: "Afvist",
    reviewing: "Behandler...",
    delete: "Slet",
    deleteConfirm: "Bekræft sletning",
    deleteConfirmMsg: "Er du sikker? Dette kan ikke fortrydes.",
    deleting: "Sletter...",
    cancelDelete: "Annuller",
    error: "Noget gik galt. Prøv igen.",
    signal: "Signal",
    safety: "Sikker",
    crisisLabel: "KRISIS",
    survey: "Survey",
    bonus: "Bonus",
    empty: "Ingen medlemmer venter på e-mail-provisionering.",
  },
  EN: {
    title: "Administration",
    login: "Admin password",
    loginBtn: "Log in",
    loginError: "Wrong password",
    logout: "Log out",
    overview: "Overview",
    members: "Members",
    checkins: "Check-ins",
    crisis: "Crisis alerts",
    provisioning: "Email",
    totalMembers: "Members",
    pending: "Pending",
    approved: "Approved",
    denied: "Denied",
    checkinsToday: "Check-ins today",
    unprovisioned: "Unprovisioned email",
    noMembers: "No members",
    noCheckins: "No check-ins in this period",
    noCrisis: "No crisis alerts in the last 30 days",
    member: "Member",
    contact: "Contact",
    email: "Email",
    status: "Status",
    streak: "Streak",
    signals: "Signals",
    balance: "Balance",
    lastSignal: "Last signal",
    today: "Today",
    yesterday: "Yesterday",
    missed: "Missed",
    none: "None",
    provisioned: "Provisioned",
    markReady: "Mark ready",
    sent: "Email sent",
    approve: "Approve",
    deny: "Deny",
    reviewing: "Processing...",
    error: "Something went wrong. Try again.",
    signal: "Signal",
    safety: "Safe",
    crisisLabel: "CRISIS",
    survey: "Survey",
    bonus: "Bonus",
    empty: "No members waiting for email provisioning.",
    delete: "Delete",
    deleteConfirm: "Confirm deletion",
    deleteConfirmMsg: "Are you sure? This cannot be undone.",
    deleting: "Deleting...",
    cancelDelete: "Cancel",
  },
};

type Lang = "DK" | "EN";
type Tab = "overview" | "members" | "checkins" | "crisis" | "provisioning";

export default function AdminPage() {
  const [lang, setLang] = useState<Lang>("DK");
  const [loggedIn, setLoggedIn] = useState(false);
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState(false);
  const [tab, setTab] = useState<Tab>("overview");
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [checkins, setCheckins] = useState<LifeSignal[]>([]);
  const [crisis, setCrisis] = useState<LifeSignal[]>([]);
  const [loading, setLoading] = useState(true);
  const [provisioning, setProvisioning] = useState<string | null>(null);
  const [successId, setSuccessId] = useState<string | null>(null);
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState("");

  const t = adminTranslations[lang];
  const dk = lang === "DK";

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const lt = params.get("lt");
    if (lt) {
      // Validate the login token via the API
      fetch(`/api/login?token=${encodeURIComponent(lt)}`)
        .then((r) => r.json())
        .then((data: { status?: string; membershipNumber?: string }) => {
          if (data.status === "approved" && data.membershipNumber === "7777777777") {
            setLoggedIn(true);
            localStorage.setItem("adminSession", "ok");
            window.history.replaceState({}, "", "/admin");
          } else {
            setLoggedIn(false);
            window.history.replaceState({}, "", "/admin");
          }
        })
        .catch(() => {
          setLoggedIn(false);
          window.history.replaceState({}, "", "/admin");
        });
      return;
    }
    const stored = localStorage.getItem("adminSession");
    if (stored === "ok") setLoggedIn(true);
  }, []);

  useEffect(() => {
    if (!loggedIn) return;
    setLoading(true);
    Promise.all([
      fetch("/api/admin/stats").then(r => r.json()),
      fetch("/api/admin/members").then(r => r.json()),
      fetch("/api/admin/checkins").then(r => r.json()),
      fetch("/api/admin/crisis").then(r => r.json()),
    ])
      .then(([s, m, c, cr]) => {
        setStats(s);
        setMembers(m);
        setCheckins(c);
        setCrisis(cr);
        setLoading(false);
      })
      .catch(() => {
        setError(t.error);
        setLoading(false);
      });
  }, [loggedIn, t.error]);

  async function doLogin() {
    setLoginError(false);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.ok) {
        setLoggedIn(true);
        localStorage.setItem("adminSession", "ok");
      } else {
        setLoginError(true);
      }
    } catch {
      setLoginError(true);
    }
  }

  function doLogout() {
    setLoggedIn(false);
    localStorage.removeItem("adminSession");
    window.location.href = "/";
    setPassword("");
    setLoginError(false);
  }

  async function reviewMember(membershipNumber: string, action: "accept" | "deny") {
    setReviewing(membershipNumber);
    setError("");
    try {
      const res = await fetch("/api/admin/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ membershipNumber, action }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || t.error);
      } else {
        setMembers(prev =>
          prev.map(m =>
            m.membershipNumber === membershipNumber ? { ...m, status: data.status } : m
          )
        );
      }
    } catch {
      setError(t.error);
    } finally {
      setReviewing(null);
    }
  }

  async function markReady(membershipNumber: string) {
    setProvisioning(membershipNumber);
    setError("");
    try {
      const res = await fetch("/api/admin/provision-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ membershipNumber }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || t.error);
      } else {
        setSuccessId(membershipNumber);
        setMembers(prev => prev.filter(m => m.membershipNumber !== membershipNumber));
        setTimeout(() => setSuccessId(null), 2000);
      }
    } catch {
      setError(t.error);
    } finally {
      setProvisioning(null);
    }
  }

  async function deleteMember(membershipNumber: string) {
    setDeleting(membershipNumber);
    setError("");
    try {
      const res = await fetch(`/api/admin/members/${encodeURIComponent(membershipNumber)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || t.error);
      } else {
        setMembers(prev => prev.filter(m => m.membershipNumber !== membershipNumber));
        setStats(prev => prev ? { ...prev, total: prev.total - 1 } : prev);
      }
    } catch {
      setError(t.error);
    } finally {
      setDeleting(null);
      setDeleteConfirm(null);
    }
  }

  if (!loggedIn) {
    return (
      <div style={{ minHeight: "100dvh", background: "#1a1a2e", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 24, fontFamily: "-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" }}>
        <img src={elderSafeLogo} alt="ElderSafe" style={{ width: 160, height: "auto", marginBottom: 40, filter: "brightness(0) invert(1)" }} />
        <div style={{ width: "100%", maxWidth: 320 }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: "#a0a8c0", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.08em" }}>{t.login}</div>
          <input
            type="password"
            value={password}
            onChange={e => { setPassword(e.target.value); setLoginError(false); }}
            onKeyDown={e => { if (e.key === "Enter") doLogin(); }}
            style={{ width: "100%", padding: "14px 16px", fontSize: 16, border: `1.5px solid ${loginError ? "#c0392b" : "#d0d0d0"}`, borderRadius: 8, background: "#fff", color: "#1a1a2e", outline: "none", marginBottom: 12, boxSizing: "border-box" }}
          />
          {loginError && <p style={{ fontSize: 13, color: "#c0392b", margin: "0 0 12px" }}>{t.loginError}</p>}
          <button onClick={doLogin} style={{ width: "100%", padding: 14, fontSize: 16, fontWeight: 700, background: "#c0392b", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer" }}>
            {t.loginBtn}
          </button>
        </div>
      </div>
    );
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: "overview", label: t.overview },
    { key: "members", label: t.members },
    { key: "checkins", label: t.checkins },
    { key: "crisis", label: t.crisis },
    { key: "provisioning", label: t.provisioning },
  ];

  return (
    <div style={{ minHeight: "100dvh", background: "#f0f2f5", maxWidth: 390, margin: "0 auto", display: "flex", flexDirection: "column", fontFamily: "-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" }}>
      {/* Header */}
      <div style={{ background: "#1a1a2e", padding: "12px 16px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <img src={elderSafeLogo} alt="ElderSafe" style={{ height: 26, objectFit: "contain", filter: "brightness(0) invert(1)" }} />
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ display: "flex", gap: 2 }}>
            {(["DK", "EN"] as Lang[]).map(l => (
              <button key={l} onClick={() => setLang(l)} style={{ padding: "3px 8px", fontSize: 11, fontWeight: 600, border: `1.5px solid ${lang === l ? "#c0392b" : "#d0d0d0"}`, borderRadius: l === "DK" ? "4px 0 0 4px" : "0 4px 4px 0", color: lang === l ? "#c0392b" : "#888", background: "#fff", cursor: "pointer" }}>
                {l}
              </button>
            ))}
          </div>
          <button onClick={doLogout} style={{ background: "none", border: "none", color: "#c0392b", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
            {t.logout}
          </button>
        </div>
      </div>

      {/* Tab bar */}
      <div style={{ display: "flex", background: "#fff", borderBottom: "1px solid #e8eaed", overflowX: "auto" }}>
        {tabs.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            style={{
              flex: 1, padding: "10px 8px", fontSize: 12, fontWeight: 600, border: "none", background: "none", color: tab === key ? "#c0392b" : "#888",
              borderBottom: `2px solid ${tab === key ? "#c0392b" : "transparent"}`, cursor: "pointer", whiteSpace: "nowrap",
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div style={{ flex: 1, padding: "12px 14px 24px" }}>
        {loading && (
          <div style={{ display: "flex", justifyContent: "center", padding: 40 }}>
            <div style={{ width: 32, height: 32, border: "3px solid #e0e3e8", borderTopColor: "#1a1a2e", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          </div>
        )}

        {!loading && tab === "overview" && stats && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <StatCard label={t.totalMembers} value={stats.total} color="#1a1a2e" />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <StatCard label={t.approved} value={stats.approved} color="#1a7a4a" />
              <StatCard label={t.pending} value={stats.pending} color="#d4820a" />
              <StatCard label={t.denied} value={stats.denied} color="#c0392b" />
              <StatCard label={t.checkinsToday} value={stats.checkinsToday} color="#4f46e5" />
            </div>
            {stats.unprovisioned > 0 && (
              <div style={{ background: "#fff8ed", border: "1px solid #fde68a", borderRadius: 10, padding: "12px 14px", display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ fontSize: 20 }}>&#9888;</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 14, color: "#92400e" }}>{stats.unprovisioned} {t.unprovisioned}</div>
                </div>
                <button onClick={() => setTab("provisioning")} style={{ background: "#1a1a2e", color: "#fff", border: "none", borderRadius: 6, padding: "6px 12px", fontWeight: 700, fontSize: 12, cursor: "pointer" }}>
                  {t.provisioning}
                </button>
              </div>
            )}
          </div>
        )}

        {!loading && tab === "members" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {members.length === 0 && (
              <div style={{ background: "#fff", borderRadius: 12, padding: "28px 20px", textAlign: "center", border: "1px solid #e8eaed" }}>
                <div style={{ fontSize: 32, marginBottom: 12 }}>&#128230;</div>
                <p style={{ fontSize: 14, color: "#666", margin: 0 }}>{t.noMembers}</p>
              </div>
            )}
            {members.map(m => (
              <div key={m.id} style={{ background: "#fff", borderRadius: 12, padding: "12px 14px", border: "1px solid #e8eaed" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <span style={{ fontSize: 16, fontWeight: 800, color: "#1a1a2e" }}>{m.membershipNumber}</span>
                  <StatusBadge status={m.status} />
                </div>
                <div style={{ fontSize: 12, color: "#555", marginBottom: 2 }}>{m.contact}</div>
                {m.elderSafeEmail && (
                  <div style={{ fontSize: 12, color: "#60a5fa", marginBottom: 4 }}>{m.elderSafeEmail}</div>
                )}
                <div style={{ display: "flex", gap: 12, marginTop: 8, fontSize: 11, color: "#888" }}>
                  <span>&#9889; {m.walletSatoshis} sats</span>
                  <span>&#128170; {m.currentStreak} streak</span>
                  <span>{m.totalSignals} signals</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 6 }}>
                  <SignalIndicator status={m.lastSignalStatus} />
                  <span style={{ fontSize: 11, color: "#888" }}>
                    {m.lastSignalStatus === "today" ? t.today
                      : m.lastSignalStatus === "yesterday" ? t.yesterday
                      : m.lastSignalStatus === "missed" ? `${m.daysSinceSignal ?? 0} dage`
                      : t.none}
                  </span>
                </div>
                {m.status === "pending" && (
                  <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                    <button
                      onClick={() => reviewMember(m.membershipNumber, "accept")}
                      disabled={reviewing === m.membershipNumber}
                      style={{ flex: 1, padding: "10px", fontSize: 14, fontWeight: 700, background: reviewing === m.membershipNumber ? "#3d5e3d" : "#1a7a4a", color: "#fff", border: "none", borderRadius: 8, cursor: reviewing === m.membershipNumber ? "not-allowed" : "pointer" }}
                    >
                      {reviewing === m.membershipNumber ? t.reviewing : t.approve}
                    </button>
                    <button
                      onClick={() => reviewMember(m.membershipNumber, "deny")}
                      disabled={reviewing === m.membershipNumber}
                      style={{ flex: 1, padding: "10px", fontSize: 14, fontWeight: 700, background: reviewing === m.membershipNumber ? "#5e3d3d" : "#c0392b", color: "#fff", border: "none", borderRadius: 8, cursor: reviewing === m.membershipNumber ? "not-allowed" : "pointer" }}
                    >
                      {reviewing === m.membershipNumber ? t.reviewing : t.deny}
                    </button>
                  </div>
                )}
                {/* Delete row */}
                {deleteConfirm === m.membershipNumber ? (
                  <div style={{ marginTop: 10, background: "#fff5f5", border: "1px solid #fca5a5", borderRadius: 8, padding: "10px 12px" }}>
                    <p style={{ margin: "0 0 8px", fontSize: 12, color: "#7f1d1d", fontWeight: 600 }}>{t.deleteConfirmMsg}</p>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button
                        onClick={() => deleteMember(m.membershipNumber)}
                        disabled={deleting === m.membershipNumber}
                        style={{ flex: 1, padding: "8px", fontSize: 13, fontWeight: 700, background: deleting === m.membershipNumber ? "#9b1c1c" : "#c0392b", color: "#fff", border: "none", borderRadius: 6, cursor: deleting === m.membershipNumber ? "not-allowed" : "pointer" }}
                      >
                        {deleting === m.membershipNumber ? t.deleting : t.deleteConfirm}
                      </button>
                      <button
                        onClick={() => setDeleteConfirm(null)}
                        disabled={deleting === m.membershipNumber}
                        style={{ flex: 1, padding: "8px", fontSize: 13, fontWeight: 600, background: "#fff", color: "#444", border: "1px solid #d1d5db", borderRadius: 6, cursor: "pointer" }}
                      >
                        {t.cancelDelete}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 8 }}>
                    <button
                      onClick={() => setDeleteConfirm(m.membershipNumber)}
                      style={{ padding: "5px 12px", fontSize: 11, fontWeight: 600, background: "none", color: "#9ca3af", border: "1px solid #e5e7eb", borderRadius: 6, cursor: "pointer" }}
                    >
                      🗑 {t.delete}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {!loading && tab === "checkins" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {checkins.length === 0 && (
              <div style={{ background: "#fff", borderRadius: 12, padding: "28px 20px", textAlign: "center", border: "1px solid #e8eaed" }}>
                <div style={{ fontSize: 32, marginBottom: 12 }}>&#128230;</div>
                <p style={{ fontSize: 14, color: "#666", margin: 0 }}>{t.noCheckins}</p>
              </div>
            )}
            {checkins.map(c => (
              <div key={c.id} style={{ background: "#fff", borderRadius: 12, padding: "12px 14px", border: "1px solid #e8eaed" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                  <span style={{ fontSize: 13, fontWeight: 700, color: "#1a1a2e" }}>{t.signal}</span>
                  <span style={{ fontSize: 11, color: "#888" }}>{new Date(c.signalAt).toLocaleString(dk ? "da-DK" : "en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
                </div>
                <div style={{ display: "flex", gap: 8, fontSize: 12, color: "#555" }}>
                  <span style={{ color: c.safetyAnswer ? "#1a7a4a" : "#c0392b", fontWeight: 600 }}>{c.safetyAnswer ? t.safety : t.crisisLabel}</span>
                  {c.surveyAnswer && (
                    <span style={{ color: "#d97706" }}>{t.survey}: {c.surveyAnswer}</span>
                  )}
                  {c.surveyBonusSat > 0 && (
                    <span style={{ color: "#4f46e5" }}>{t.bonus}: +{c.surveyBonusSat}</span>
                  )}
                  <span style={{ color: "#888" }}>Streak: {c.streakDay}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && tab === "crisis" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {crisis.length === 0 && (
              <div style={{ background: "#fff", borderRadius: 12, padding: "28px 20px", textAlign: "center", border: "1px solid #e8eaed" }}>
                <div style={{ fontSize: 32, marginBottom: 12 }}>&#128230;</div>
                <p style={{ fontSize: 14, color: "#666", margin: 0 }}>{t.noCrisis}</p>
              </div>
            )}
            {crisis.map(c => (
              <div key={c.id} style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 12, padding: "12px 14px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                  <span style={{ fontSize: 14, fontWeight: 800, color: "#c0392b" }}>&#128680; {t.crisisLabel}</span>
                  <span style={{ fontSize: 11, color: "#888" }}>{new Date(c.signalAt).toLocaleString(dk ? "da-DK" : "en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
                </div>
                <div style={{ fontSize: 12, color: "#555" }}>
                  Member ID: {c.memberId}
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && tab === "provisioning" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {members.filter(m => m.status === "approved" && !m.emailProvisioned).length === 0 && (
              <div style={{ background: "#fff", borderRadius: 12, padding: "28px 20px", textAlign: "center", border: "1px solid #e8eaed" }}>
                <div style={{ fontSize: 32, marginBottom: 12 }}>&#128230;</div>
                <p style={{ fontSize: 14, color: "#666", margin: 0 }}>{t.empty}</p>
              </div>
            )}
            {members.filter(m => m.status === "approved" && !m.emailProvisioned).map(m => (
              <div key={m.id} style={{ background: "#fff", borderRadius: 12, padding: "14px 16px", border: "1px solid #e8eaed" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                  <span style={{ fontSize: 16, fontWeight: 800, color: "#1a1a2e" }}>{m.membershipNumber}</span>
                  <span style={{ fontSize: 11, fontWeight: 600, color: "#888", textTransform: "uppercase", letterSpacing: "0.06em" }}>{t.member}</span>
                </div>
                <div style={{ fontSize: 13, color: "#555", marginBottom: 4 }}><strong style={{ color: "#888", fontWeight: 600 }}>{t.contact}:</strong> {m.contact}</div>
                {m.elderSafeEmail && (
                  <div style={{ fontSize: 13, color: "#555", marginBottom: 4 }}><strong style={{ color: "#888", fontWeight: 600 }}>{t.email}:</strong> {m.elderSafeEmail}</div>
                )}
                <button
                  onClick={() => markReady(m.membershipNumber)}
                  disabled={provisioning === m.membershipNumber}
                  style={{ width: "100%", padding: "10px 16px", background: provisioning === m.membershipNumber ? "#3d3d5e" : "#1a1a2e", color: "#fff", border: "none", borderRadius: 8, fontWeight: 700, fontSize: 14, cursor: provisioning === m.membershipNumber ? "not-allowed" : "pointer", marginTop: 8 }}
                >
                  {provisioning === m.membershipNumber ? "..." : successId === m.membershipNumber ? t.sent : t.markReady}
                </button>
              </div>
            ))}
          </div>
        )}

        {error && (
          <p style={{ fontSize: 13, color: "#c0392b", textAlign: "center", marginTop: 12 }}>{error}</p>
        )}
      </div>
    </div>
  );
}

function StatCard({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div style={{ background: "#fff", borderRadius: 12, padding: "14px 16px", border: "1px solid #e8eaed", textAlign: "center" }}>
      <div style={{ fontSize: 28, fontWeight: 800, color }}>{value}</div>
      <div style={{ fontSize: 11, color: "#888", textTransform: "uppercase", letterSpacing: "0.08em", marginTop: 2 }}>{label}</div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    pending: "#d4820a",
    approved: "#1a7a4a",
    denied: "#c0392b",
  };
  const bg: Record<string, string> = {
    pending: "#fffbeb",
    approved: "#ecfdf5",
    denied: "#fef2f2",
  };
  return (
    <span style={{ fontSize: 10, fontWeight: 700, color: colors[status] ?? "#888", background: bg[status] ?? "#f0f2f5", padding: "3px 8px", borderRadius: 4, textTransform: "uppercase", letterSpacing: "0.06em" }}>
      {status}
    </span>
  );
}

function SignalIndicator({ status }: { status: string }) {
  const colors: Record<string, string> = {
    today: "#1a7a4a",
    yesterday: "#d4820a",
    missed: "#c0392b",
    none: "#d0d0d0",
  };
  return (
    <span style={{ display: "inline-block", width: 8, height: 8, borderRadius: "50%", background: colors[status] ?? "#d0d0d0" }} />
  );
}
