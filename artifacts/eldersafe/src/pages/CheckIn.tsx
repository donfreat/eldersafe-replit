import { useState } from "react";
import elderSafeLogo from "@assets/ElderSafe_Big_1781443130623.png";

type Lang = "DK" | "EN";

interface CheckInProps {
  token: string;
  lang: Lang;
  onComplete: () => void;
  onCancel: () => void;
}

const translations = {
  DK: {
    title: "Dit digitale\nmedlemsnummer",
    safetyTitle: "SIKKERHEDS-TJEK",
    safetyQuestion: "Er alt okay hos dig, eller er der opst\u00e5et en situation i hjemmet?",
    yes: "JA",
    yesSub: "Alt OK / Ingen fare",
    no: "NEJ",
    noSub: "Send hj\u00e6lp nu",
    placeholder: "Gennemf\u00f8r sikkerheds-tjek for at l\u00e5se op...",
    surveyTitle: "\u26a1 +25 SATOSHI",
    surveyQuestion: "Mener du, at \u00e6ldreplejen i kommunen har forbedret sig det seneste \u00e5r?",
    surveyYes: "Helt enig",
    surveyNo: "Uenig",
    back: "Tilbage",
    submitting: "Sender...",
    thankYou: "Tak for dit signal!",
    satoshiEarned: (n: number) => `+${n} Satoshi overf\u00f8rt til din konto.`,
    crisisAlert: "N\u00f8dsignal sendt! Kontakt aktiveres.",
    error: "Noget gik galt. Pr\u00f8v igen.",
  },
  EN: {
    title: "Your digital\nmembership number",
    safetyTitle: "SAFETY CHECK",
    safetyQuestion: "Are you okay, or is there a situation at home?",
    yes: "YES",
    yesSub: "All OK / No danger",
    no: "NO",
    noSub: "Send help now",
    placeholder: "Complete safety check to unlock...",
    surveyTitle: "\u26a1 +25 SATOSHI",
    surveyQuestion: "Do you think elderly care in your municipality has improved this year?",
    surveyYes: "Strongly agree",
    surveyNo: "Disagree",
    back: "Back",
    submitting: "Sending...",
    thankYou: "Thank you for your signal!",
    satoshiEarned: (n: number) => `+${n} Satoshi transferred to your account.`,
    crisisAlert: "Emergency signal sent! Contact activated.",
    error: "Something went wrong. Please try again.",
  },
};

export default function CheckIn({ token, lang, onComplete, onCancel }: CheckInProps) {
  const t = translations[lang];
  const dk = lang === "DK";

  const [step, setStep] = useState<"safety" | "survey" | "done" | "crisis">("safety");
  const [safetyAnswer, setSafetyAnswer] = useState<boolean | null>(null);
  const [surveyAnswer, setSurveyAnswer] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ streak: number; bonus: number; totalSat: number } | null>(null);
  const [error, setError] = useState("");

  async function submit(safety: boolean, survey?: string) {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, safetyAnswer: safety, surveyAnswer: survey }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || t.error);
        setLoading(false);
        return;
      }
      if (data.crisisTriggered) {
        setStep("crisis");
      } else {
        setResult({ streak: data.streak, bonus: data.bonusSat, totalSat: data.totalSatoshis });
        setStep("done");
      }
    } catch {
      setError(t.error);
    } finally {
      setLoading(false);
    }
  }

  function handleSafety(yes: boolean) {
    setSafetyAnswer(yes);
    if (yes) {
      setStep("survey");
    } else {
      // Crisis: submit immediately without survey
      submit(false);
    }
  }

  function handleSurvey(answer: string) {
    setSurveyAnswer(answer);
    submit(true, answer);
  }

  if (step === "crisis") {
    return (
      <div style={{ minHeight: "100dvh", background: "#1a1a2e", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 24, fontFamily: "-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif", color: "#fff", textAlign: "center" }}>
        <div style={{ fontSize: 64, marginBottom: 24 }}>&#128680;</div>
        <h1 style={{ fontSize: 22, fontWeight: 800, marginBottom: 12 }}>{t.crisisAlert}</h1>
        <button onClick={onComplete} style={{ marginTop: 32, padding: "14px 28px", background: "#c0392b", color: "#fff", border: "none", borderRadius: 10, fontSize: 16, fontWeight: 700, cursor: "pointer" }}>
          {dk ? "Luk" : "Close"}
        </button>
      </div>
    );
  }

  if (step === "done") {
    return (
      <div style={{ minHeight: "100dvh", background: "#f7f8fa", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 24, fontFamily: "-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif", textAlign: "center" }}>
        <div style={{ fontSize: 64, marginBottom: 16 }}>&#9989;</div>
        <h1 style={{ fontSize: 22, fontWeight: 800, color: "#1a1a2e", marginBottom: 8 }}>{t.thankYou}</h1>
        {result && (
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 16, color: "#555", marginBottom: 4 }}>
              {dk ? `Streak: ${result.streak} dag${result.streak > 1 ? "e" : ""}` : `Streak: ${result.streak} day${result.streak > 1 ? "s" : ""}`}
            </div>
            {result.bonus > 0 && (
              <div style={{ fontSize: 18, fontWeight: 700, color: "#d97706" }}>
                {t.satoshiEarned(result.bonus)}
              </div>
            )}
          </div>
        )}
        <button onClick={onComplete} style={{ marginTop: 16, padding: "14px 28px", background: "#1a1a2e", color: "#fff", border: "none", borderRadius: 10, fontSize: 16, fontWeight: 700, cursor: "pointer" }}>
          {dk ? "Tilbage til dashboard" : "Back to dashboard"}
        </button>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100dvh", background: "#fff", display: "flex", flexDirection: "column", fontFamily: "-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif", maxWidth: 390, margin: "0 auto" }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "flex-end", padding: "16px 20px 12px", gap: 2 }}>
        {(["DK", "EN"] as Lang[]).map(l => (
          <span key={l} style={{ padding: "4px 9px", fontSize: 11, fontWeight: 600, border: `1.5px solid ${lang === l ? "#c0392b" : "#d0d0d0"}`, borderRadius: l === "DK" ? "4px 0 0 4px" : "0 4px 4px 0", color: lang === l ? "#c0392b" : "#888", background: "#fff" }}>{l}</span>
        ))}
      </div>

      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", padding: "20px 20px 28px" }}>
        <img src={elderSafeLogo} alt="ElderSafe" style={{ width: 140, height: "auto", marginBottom: 20, objectFit: "contain" }} />
        <h1 style={{ fontSize: 26, fontWeight: 700, color: "#1e293b", textAlign: "center", lineHeight: 1.3, marginBottom: 28, whiteSpace: "pre-line" }}>{t.title}</h1>

        <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 20 }}>
          {/* Safety Check Card */}
          <div style={{ background: "linear-gradient(135deg, #f5f7fa 0%, #e9ecef 100%)", border: "1px solid #e5e7eb", borderRadius: 16, padding: "24px 20px", boxShadow: "0 10px 40px rgba(0,0,0,0.06)", minHeight: 160, display: "flex", flexDirection: "column", justifyContent: "center" }}>
            <div style={{ fontSize: "1.15rem", fontWeight: 800, textAlign: "center", marginBottom: "0.5rem", letterSpacing: "0.03em", color: "#0f172a" }}>{t.safetyTitle}</div>
            <div style={{ fontSize: "0.95rem", color: "#374151", textAlign: "center", marginBottom: "1.25rem", lineHeight: 1.4 }}>{t.safetyQuestion}</div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
              <button
                disabled={loading || step !== "safety"}
                onClick={() => handleSafety(true)}
                style={{
                  display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                  padding: "16px 10px", border: "none", borderRadius: 12, fontSize: "1.25rem", fontWeight: 700,
                  cursor: loading || step !== "safety" ? "not-allowed" : "pointer",
                  backgroundColor: "#059669", color: "#fff", opacity: step !== "safety" ? 0.5 : 1,
                  transition: "all 250ms ease-in-out",
                }}
              >
                <span>{t.yes}</span>
                <span style={{ fontSize: "0.75rem", fontWeight: 500, marginTop: 4, opacity: 0.9 }}>{t.yesSub}</span>
              </button>
              <button
                disabled={loading || step !== "safety"}
                onClick={() => handleSafety(false)}
                style={{
                  display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                  padding: "16px 10px", border: "none", borderRadius: 12, fontSize: "1.25rem", fontWeight: 700,
                  cursor: loading || step !== "safety" ? "not-allowed" : "pointer",
                  backgroundColor: "#dc2626", color: "#fff", opacity: step !== "safety" ? 0.5 : 1,
                  transition: "all 250ms ease-in-out",
                }}
              >
                <span>{t.no}</span>
                <span style={{ fontSize: "0.75rem", fontWeight: 500, marginTop: 4, opacity: 0.9 }}>{t.noSub}</span>
              </button>
            </div>
          </div>

          {/* Survey Card */}
          <div style={{ background: "linear-gradient(135deg, #f5f7fa 0%, #e9ecef 100%)", border: "1px solid #e5e7eb", borderRadius: 16, padding: "24px 20px", boxShadow: "0 10px 40px rgba(0,0,0,0.06)", minHeight: 160, display: "flex", flexDirection: "column", justifyContent: "center" }}>
            {step === "safety" && (
              <div style={{ textAlign: "center", color: "#6b7280", fontSize: "0.95rem", fontStyle: "italic", fontWeight: 500 }}>
                {t.placeholder}
              </div>
            )}
            {step === "survey" && (
              <>
                <div style={{ fontSize: "1.15rem", fontWeight: 800, textAlign: "center", marginBottom: "0.5rem", color: "#d97706", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                  <span>&#9889;</span> +25 SATOSHI
                </div>
                <div style={{ fontSize: "0.95rem", color: "#374151", textAlign: "center", marginBottom: "1.25rem", lineHeight: 1.4 }}>{t.surveyQuestion}</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                  <button
                    disabled={loading}
                    onClick={() => handleSurvey("enig")}
                    style={{
                      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                      padding: "16px 10px", border: "2px solid #1e293b", borderRadius: 12, fontSize: "1.25rem", fontWeight: 700,
                      cursor: loading ? "not-allowed" : "pointer", backgroundColor: "#1e293b", color: "#fff",
                    }}
                  >
                    <span>JA</span>
                    <span style={{ fontSize: "0.75rem", fontWeight: 500, marginTop: 4, opacity: 0.9 }}>{t.surveyYes}</span>
                  </button>
                  <button
                    disabled={loading}
                    onClick={() => handleSurvey("uenig")}
                    style={{
                      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                      padding: "16px 10px", border: "2px solid #9ca3af", borderRadius: 12, fontSize: "1.25rem", fontWeight: 700,
                      cursor: loading ? "not-allowed" : "pointer", backgroundColor: "transparent", color: "#374151",
                    }}
                  >
                    <span>NEJ</span>
                    <span style={{ fontSize: "0.75rem", fontWeight: 500, marginTop: 4, opacity: 0.9 }}>{t.surveyNo}</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {error && (
          <p style={{ fontSize: 13, color: "#c0392b", textAlign: "center", marginTop: 16 }}>{error}</p>
        )}
      </div>

      <div style={{ display: "flex", justifyContent: "center", padding: "16px 20px 28px", borderTop: "1px solid #e5e7eb" }}>
        <div style={{ display: "flex", gap: 32 }}>
          <button onClick={onCancel} style={{ color: "#64748b", textDecoration: "none", fontSize: 14, fontWeight: 500, background: "none", border: "none", cursor: "pointer" }}>{t.back}</button>
        </div>
      </div>
    </div>
  );
}
