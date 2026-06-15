import { useState, useEffect, useCallback } from "react";
import elderSafeLogo from "@assets/ElderSafe_Big_1781443130623.png";
import CheckIn from "./CheckIn";

type Lang = "DK" | "EN";

interface DashboardData {
  membershipNumber: string;
  elderSafeEmail: string;
  walletSatoshis: number;
  walletEvents: number;
  mentalAnchorDkk: number;
  invitationsLeft: number;
  toggleSmsEscalation: boolean;
  toggleNeighborAlert: boolean;
  hasCheckedIn: boolean;
  currentStreak: number;
  totalSignals: number;
  stats: {
    aktive: number;
    frivillige: number;
    distrikter: number;
    fetchedAt: string | null;
  };
}

const BSV_DKK_FALLBACK = 75.0;
const SATOSHIS_PER_BSV = 100_000_000;

function formatNum(n: number) {
  return n.toLocaleString("da-DK");
}

function satoshisToDkk(sats: number, bsvDkk: number) {
  return ((sats / SATOSHIS_PER_BSV) * bsvDkk).toFixed(2);
}

export default function Dashboard({ token, lang: initialLang, onLogout }: { token: string; lang: Lang; onLogout: () => void }) {
  const [lang, setLang] = useState<Lang>(initialLang);
  const [data, setData] = useState<DashboardData | null>(null);
  const [bsvDkk, setBsvDkk] = useState(BSV_DKK_FALLBACK);
  const [bsvUsd, setBsvUsd] = useState(11.55);
  const [clock, setClock] = useState(() => new Date().toLocaleTimeString("da-DK", { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
  const [togglingKey, setTogglingKey] = useState<string | null>(null);
  const [showCheckIn, setShowCheckIn] = useState(false);

  const dk = lang === "DK";

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch(`/api/dashboard?token=${encodeURIComponent(token)}`);
      if (!res.ok) { onLogout(); return; }
      setData(await res.json() as DashboardData);
    } catch { /* silent */ }
  }, [token, onLogout]);

  useEffect(() => { fetchData(); }, [fetchData]);

  useEffect(() => {
    fetch("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin-sv&vs_currencies=dkk,usd")
      .then(r => r.json())
      .then((d: { "bitcoin-sv"?: { dkk?: number; usd?: number } }) => {
        if (d["bitcoin-sv"]?.dkk) setBsvDkk(d["bitcoin-sv"].dkk);
        if (d["bitcoin-sv"]?.usd) setBsvUsd(d["bitcoin-sv"].usd);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      setClock(new Date().toLocaleTimeString("da-DK", { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  async function toggle(key: "toggleSmsEscalation" | "toggleNeighborAlert") {
    if (!data) return;
    const newVal = !data[key];
    setTogglingKey(key);
    setData(prev => prev ? { ...prev, [key]: newVal } : prev);
    try {
      await fetch("/api/dashboard/toggles", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, [key]: newVal }),
      });
    } catch { /* revert on error */ setData(prev => prev ? { ...prev, [key]: !newVal } : prev); }
    finally { setTogglingKey(null); }
  }

  if (!data) {
    return (
      <div style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", background: "#fff" }}>
        <div style={{ width: 32, height: 32, border: "3px solid #e0e3e8", borderTopColor: "#1a1a2e", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  const dkkValue = satoshisToDkk(data.walletSatoshis, bsvDkk);

  return (
    <div style={{ minHeight: "100dvh", background: "#f0f2f5", maxWidth: 390, margin: "0 auto", display: "flex", flexDirection: "column", fontFamily: "-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" }}>

      {/* Header */}
      <div style={{ background: "#fff", padding: "12px 16px", display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "1px solid #e8eaed" }}>
        <img src={elderSafeLogo} alt="ElderSafe" style={{ height: 32, objectFit: "contain" }} />
        <div style={{ display: "flex", gap: 2 }}>
          {(["DK", "EN"] as Lang[]).map(l => (
            <button key={l} onClick={() => setLang(l)} style={{ padding: "3px 8px", fontSize: 11, fontWeight: 600, border: `1.5px solid ${lang === l ? "#c0392b" : "#d0d0d0"}`, borderRadius: l === "DK" ? "4px 0 0 4px" : "0 4px 4px 0", color: lang === l ? "#c0392b" : "#888", background: "#fff", cursor: "pointer" }}>{l}</button>
          ))}
        </div>
      </div>

      {/* Check-in overlay */}
      {showCheckIn && (
        <div style={{ position: "fixed", inset: 0, zIndex: 50, background: "#fff" }}>
          <CheckIn
            token={token}
            lang={lang}
            onComplete={() => { setShowCheckIn(false); fetchData(); }}
            onCancel={() => setShowCheckIn(false)}
          />
        </div>
      )}

      <div style={{ flex: 1, padding: "12px 12px 24px", display: "flex", flexDirection: "column", gap: 10 }}>

        {/* Life Signal banner */}
        <div style={{
          background: data?.hasCheckedIn ? "#ecfdf5" : "#fefce8",
          border: `1px solid ${data?.hasCheckedIn ? "#a7f3d0" : "#fde68a"}`,
          borderRadius: 10, padding: "12px 14px", display: "flex", alignItems: "center", gap: 10
        }}>
          <span style={{ fontSize: 20 }}>{data?.hasCheckedIn ? "✅" : "⚠️"}</span>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 14, color: data?.hasCheckedIn ? "#065f46" : "#92400e" }}>
              {data?.hasCheckedIn
                ? (dk ? "Livstegn modtaget" : "Life signal received")
                : (dk ? "Mangler livstegn" : "Missing life signal")}
            </div>
            <div style={{ fontSize: 12, color: data?.hasCheckedIn ? "#059669" : "#a16207" }}>
              {data?.hasCheckedIn
                ? (dk ? `Streak: ${data.currentStreak} dag${data.currentStreak > 1 ? "e" : ""}` : `Streak: ${data.currentStreak} day${data.currentStreak > 1 ? "s" : ""}`)
                : (dk ? "Afgiv dit daglige signal nu." : "Submit your daily signal now.")}
            </div>
          </div>
          <button
            onClick={() => setShowCheckIn(true)}
            disabled={data?.hasCheckedIn}
            style={{
              background: data?.hasCheckedIn ? "#d1fae5" : "#1a1a2e",
              color: data?.hasCheckedIn ? "#065f46" : "#fff",
              border: "none",
              borderRadius: 6,
              padding: "8px 14px",
              fontWeight: 700,
              fontSize: 13,
              cursor: data?.hasCheckedIn ? "default" : "pointer",
            }}
          >
            {data?.hasCheckedIn ? (dk ? "Done" : "Done") : (dk ? "Start" : "Start")}
          </button>
        </div>

        {/* Member identity card */}
        <div style={{ background: "#1a1a2e", borderRadius: 12, padding: "14px 16px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
            <span style={{ fontSize: 10, fontWeight: 700, color: "#7a82a0", letterSpacing: "0.1em", textTransform: "uppercase" }}>{dk ? "Logget ind som" : "Logged in as"}</span>
            <span style={{ fontSize: 10, fontWeight: 700, color: "#7a82a0", letterSpacing: "0.1em", textTransform: "uppercase" }}>{dk ? "Sikker post" : "Secure mail"}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 22, fontWeight: 800, color: "#fff", letterSpacing: "0.04em" }}>{data.membershipNumber}</span>
            <span style={{ fontSize: 13, color: "#60a5fa", fontWeight: 600 }}>{data.elderSafeEmail}</span>
          </div>
        </div>

        {/* Ældresagen stats */}
        <div style={{ background: "#1a1a2e", borderRadius: 12, padding: "14px 16px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: "#c0392b", display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ fontSize: 14 }}>🔵</span>
              {dk ? "Styrke i fællesskabet" : "Strength in community"}
            </span>
            <span style={{ fontSize: 11, color: "#7a82a0" }}>KL. {clock}</span>
          </div>
          <div style={{ display: "flex", gap: 0, justifyContent: "space-between" }}>
            {[
              { val: data.stats.aktive, label: dk ? "Aktive" : "Active" },
              { val: data.stats.frivillige, label: dk ? "Frivillige" : "Volunteers" },
              { val: data.stats.distrikter, label: dk ? "Distrikter" : "Districts" },
            ].map(({ val, label }) => (
              <div key={label} style={{ flex: 1 }}>
                <div style={{ fontSize: 22, fontWeight: 800, color: "#fff" }}>{formatNum(val)}</div>
                <div style={{ fontSize: 10, color: "#7a82a0", textTransform: "uppercase", letterSpacing: "0.08em", marginTop: 2 }}>{label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Wallet 2x2 grid */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <WalletCard
            label={dk ? "Optjent værdi" : "Earned value"}
            value={`${parseFloat(dkkValue).toLocaleString("da-DK", { minimumFractionDigits: 2 })} DKK`}
            sub={<><span style={{ color: "#f59e0b" }}>⚡</span> {formatNum(data.walletSatoshis)} Satoshis</>}
          />
          <WalletCard
            label={dk ? "Events på kæden" : "On-chain events"}
            value={formatNum(data.walletEvents)}
            sub={dk ? "immutable logs" : "immutable logs"}
          />
          <WalletCard
            label={dk ? "Mental anker" : "Mental anchor"}
            value={`${data.mentalAnchorDkk} DKK`}
            sub={`Target 1 BSV`}
          />
          <WalletCard
            label={dk ? "BSV Markedskurs" : "BSV market rate"}
            value={`${bsvDkk.toLocaleString("da-DK", { minimumFractionDigits: 2 })} DKK`}
            sub={`Live: $${bsvUsd.toFixed(2)} USD`}
          />
        </div>

        {/* Invite */}
        <div style={{ background: "#fff", borderRadius: 12, padding: "14px 16px", border: "1px solid #e8eaed" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#888", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10 }}>
            {dk ? "Inviter nye medlemmer" : "Invite new members"}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <select style={{ flex: 1, padding: "10px 12px", borderRadius: 8, border: "1.5px solid #e0e3e8", fontSize: 14, color: "#1a1a2e", background: "#fff", cursor: "pointer" }}>
              {Array.from({ length: data.invitationsLeft }, (_, i) => (
                <option key={i}>{i + 1} {dk ? "ledig invitation" : "invitation available"}</option>
              ))}
              {data.invitationsLeft === 0 && <option>{dk ? "Ingen invitationer" : "No invitations"}</option>}
            </select>
            <button
              disabled={data.invitationsLeft === 0}
              style={{ background: data.invitationsLeft > 0 ? "#1a1a2e" : "#ccc", color: "#fff", border: "none", borderRadius: 8, padding: "10px 18px", fontWeight: 700, fontSize: 14, cursor: data.invitationsLeft > 0 ? "pointer" : "not-allowed" }}
            >
              {dk ? "Send" : "Send"}
            </button>
          </div>
        </div>

        {/* Smart contract toggles */}
        <div style={{ background: "#fff", borderRadius: 12, padding: "14px 16px", border: "1px solid #e8eaed" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#888", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 12 }}>
            {dk ? "Smart Contract Trigger Shop" : "Smart Contract Trigger Shop"}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <ToggleRow
              title={dk ? "SMS Eskalering til pårørende" : "SMS Escalation to relatives"}
              desc={dk ? "Udløses efter 2 timer uden livstegn" : "Triggered after 2 hours without life signal"}
              active={data.toggleSmsEscalation}
              loading={togglingKey === "toggleSmsEscalation"}
              onToggle={() => toggle("toggleSmsEscalation")}
            />
            <div style={{ height: 1, background: "#f0f2f5" }} />
            <ToggleRow
              title={dk ? "Nabo-Varsling Netværk" : "Neighbor Alert Network"}
              desc={dk ? "Send krypteret alarm ud i nærområdet" : "Send encrypted alert in local area"}
              active={data.toggleNeighborAlert}
              loading={togglingKey === "toggleNeighborAlert"}
              onToggle={() => toggle("toggleNeighborAlert")}
            />
          </div>
        </div>

        {/* Footer */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "4px 2px" }}>
          <div style={{ display: "flex", gap: 16 }}>
            <a href="/knowledge" style={{ fontSize: 13, color: "#aaa", textDecoration: "none" }}>
              {dk ? "Viden" : "Knowledge"}
            </a>
            <a href="/faq" style={{ fontSize: 13, color: "#aaa", textDecoration: "none" }}>FAQ</a>
          </div>
          <button onClick={onLogout} style={{ background: "none", border: "none", fontSize: 13, fontWeight: 700, color: "#c0392b", cursor: "pointer" }}>
            {dk ? "Log ud fra ID" : "Sign out"}
          </button>
        </div>

      </div>
    </div>
  );
}

function WalletCard({ label, value, sub }: { label: string; value: string; sub: React.ReactNode }) {
  return (
    <div style={{ background: "#fff", borderRadius: 12, padding: "12px 14px", border: "1px solid #e8eaed" }}>
      <div style={{ fontSize: 10, fontWeight: 700, color: "#888", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>{label}</div>
      <div style={{ fontSize: 18, fontWeight: 800, color: "#1a1a2e", marginBottom: 4 }}>{value}</div>
      <div style={{ fontSize: 12, color: "#888" }}>{sub}</div>
    </div>
  );
}

function ToggleRow({ title, desc, active, loading, onToggle }: { title: string; desc: string; active: boolean; loading: boolean; onToggle: () => void }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: "#1a1a2e", marginBottom: 2 }}>{title}</div>
        <div style={{ fontSize: 12, color: "#888" }}>{desc}</div>
      </div>
      <button
        onClick={onToggle}
        disabled={loading}
        style={{
          width: 48, height: 28, borderRadius: 14, border: "none", cursor: loading ? "wait" : "pointer",
          background: active ? "#1a7a4a" : "#d1d5db", transition: "background 0.2s", flexShrink: 0,
          position: "relative", padding: 0,
        }}
      >
        <span style={{
          position: "absolute", top: 3, left: active ? 23 : 3, width: 22, height: 22,
          borderRadius: "50%", background: "#fff", transition: "left 0.2s",
          boxShadow: "0 1px 4px rgba(0,0,0,0.2)",
        }} />
      </button>
    </div>
  );
}
