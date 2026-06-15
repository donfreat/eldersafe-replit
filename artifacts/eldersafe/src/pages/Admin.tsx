import { useState, useEffect } from "react";
import elderSafeLogo from "@assets/ElderSafe_Big_1781443130623.png";

interface Member {
  id: string;
  membershipNumber: string;
  contact: string;
  lang: string;
  elderSafeEmail: string | null;
  emailPassword: string | null;
  emailProvisioned: boolean;
  status: string;
  createdAt: string;
  reviewedAt: string | null;
}

const adminTranslations = {
  DK: {
    title: "Administration",
    heading: "Medlemmer med udestående e-mail",
    empty: "Ingen medlemmer venter på e-mail-provisionering.",
    provisioned: "E-mail provisioneret",
    member: "Medlem",
    contact: "Kontakt",
    email: "E-mail",
    password: "Adgangskode",
    created: "Oprettet",
    markReady: "Marker e-mail klar",
    sent: "E-mail afsendt",
    error: "Noget gik galt. Prøv igen.",
  },
  EN: {
    title: "Administration",
    heading: "Members with pending email",
    empty: "No members waiting for email provisioning.",
    provisioned: "Email provisioned",
    member: "Member",
    contact: "Contact",
    email: "Email",
    password: "Password",
    created: "Created",
    markReady: "Mark email ready",
    sent: "Email sent",
    error: "Something went wrong. Try again.",
  },
};

type Lang = "DK" | "EN";

export default function AdminPage() {
  const [lang, setLang] = useState<Lang>("DK");
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [provisioning, setProvisioning] = useState<string | null>(null);
  const [successId, setSuccessId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const t = adminTranslations[lang];

  useEffect(() => {
    fetch("/api/admin/unprovisioned")
      .then((r) => r.json())
      .then((data: Member[]) => {
        setMembers(data);
        setLoading(false);
      })
      .catch(() => {
        setError(t.error);
        setLoading(false);
      });
  }, [t.error]);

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
        setMembers((prev) => prev.filter((m) => m.membershipNumber !== membershipNumber));
        setTimeout(() => setSuccessId(null), 2000);
      }
    } catch {
      setError(t.error);
    } finally {
      setProvisioning(null);
    }
  }

  return (
    <div style={{ minHeight: "100dvh", background: "#f0f2f5", maxWidth: 390, margin: "0 auto", display: "flex", flexDirection: "column", fontFamily: "-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" }}>
      {/* Header */}
      <div style={{ background: "#1a1a2e", padding: "16px 20px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <img src={elderSafeLogo} alt="ElderSafe" style={{ height: 28, objectFit: "contain", filter: "brightness(0) invert(1)" }} />
        <div style={{ display: "flex", gap: 2 }}>
          {(["DK", "EN"] as Lang[]).map((l) => (
            <button key={l} onClick={() => setLang(l)} style={{ padding: "4px 9px", fontSize: 11, fontWeight: 600, border: `1.5px solid ${lang === l ? "#c0392b" : "#d0d0d0"}`, borderRadius: l === "DK" ? "4px 0 0 4px" : "0 4px 4px 0", color: lang === l ? "#c0392b" : "#888", background: "#fff", cursor: "pointer" }}>
              {l}
            </button>
          ))}
        </div>
      </div>

      <div style={{ flex: 1, padding: "16px 14px 24px" }}>
        <h1 style={{ fontSize: 18, fontWeight: 800, color: "#1a1a2e", margin: "0 0 16px" }}>{t.heading}</h1>

        {loading && (
          <div style={{ display: "flex", justifyContent: "center", padding: 40 }}>
            <div style={{ width: 32, height: 32, border: "3px solid #e0e3e8", borderTopColor: "#1a1a2e", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          </div>
        )}

        {!loading && members.length === 0 && (
          <div style={{ background: "#fff", borderRadius: 12, padding: "28px 20px", textAlign: "center", border: "1px solid #e8eaed" }}>
            <div style={{ fontSize: 32, marginBottom: 12 }}>&#128230;</div>
            <p style={{ fontSize: 14, color: "#666", margin: 0 }}>{t.empty}</p>
          </div>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {members.map((m) => (
            <div key={m.id} style={{ background: "#fff", borderRadius: 12, padding: "14px 16px", border: "1px solid #e8eaed" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <span style={{ fontSize: 16, fontWeight: 800, color: "#1a1a2e" }}>{m.membershipNumber}</span>
                <span style={{ fontSize: 11, fontWeight: 600, color: "#888", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                  {t.member}
                </span>
              </div>

              <div style={{ fontSize: 13, color: "#555", marginBottom: 4 }}>
                <strong style={{ color: "#888", fontWeight: 600 }}>{t.contact}:</strong> {m.contact}
              </div>
              {m.elderSafeEmail && (
                <div style={{ fontSize: 13, color: "#555", marginBottom: 4 }}>
                  <strong style={{ color: "#888", fontWeight: 600 }}>{t.email}:</strong> {m.elderSafeEmail}
                </div>
              )}
              {m.emailPassword && (
                <div style={{ fontSize: 13, color: "#555", marginBottom: 4, fontFamily: "monospace" }}>
                  <strong style={{ color: "#888", fontWeight: 600, fontFamily: "sans-serif" }}>{t.password}:</strong> {m.emailPassword}
                </div>
              )}
              <div style={{ fontSize: 12, color: "#aaa", marginBottom: 12 }}>
                {t.created}: {new Date(m.createdAt).toLocaleDateString(lang === "DK" ? "da-DK" : "en-US")}
              </div>

              <button
                onClick={() => markReady(m.membershipNumber)}
                disabled={provisioning === m.membershipNumber}
                style={{
                  width: "100%",
                  padding: "10px 16px",
                  background: provisioning === m.membershipNumber ? "#3d3d5e" : "#1a1a2e",
                  color: "#fff",
                  border: "none",
                  borderRadius: 8,
                  fontWeight: 700,
                  fontSize: 14,
                  cursor: provisioning === m.membershipNumber ? "not-allowed" : "pointer",
                  transition: "background-color 0.15s",
                }}
              >
                {provisioning === m.membershipNumber
                  ? "..."
                  : successId === m.membershipNumber
                  ? t.sent
                  : t.markReady}
              </button>
            </div>
          ))}
        </div>

        {error && (
          <p style={{ fontSize: 13, color: "#c0392b", textAlign: "center", marginTop: 12 }}>{error}</p>
        )}
      </div>
    </div>
  );
}
