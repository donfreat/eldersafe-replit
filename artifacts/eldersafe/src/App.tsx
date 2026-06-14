import { useState } from "react";
import elderSafeLogo from "@assets/ElderSafe_Big_1781443130623.png";

const translations = {
  DK: {
    heading: "Dit digitale\nmedlemsnummer",
    memberPlaceholder: "Ældresagen Medlemsnummer",
    contactPlaceholder: "e-mail eller +45 mobilnummer",
    buttonText: "Tjek mit ID og send mig et link",
    knowledge: "Knowledge",
    faq: "FAQ",
    policy: "Policy",
    chat: "Chat",
    copyright: "© 2025 ElderSafe",
  },
  EN: {
    heading: "Your digital\nmembership number",
    memberPlaceholder: "Membership Number",
    contactPlaceholder: "e-mail or +45 mobile number",
    buttonText: "Check my ID and send me a link",
    knowledge: "Knowledge",
    faq: "FAQ",
    policy: "Policy",
    chat: "Chat",
    copyright: "© 2025 ElderSafe",
  },
};

type Lang = "DK" | "EN";

export default function App() {
  const [lang, setLang] = useState<Lang>("DK");
  const [memberId, setMemberId] = useState("");
  const [contact, setContact] = useState("");

  const t = translations[lang];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
  };

  return (
    <div
      style={{
        minHeight: "100dvh",
        display: "flex",
        flexDirection: "column",
        backgroundColor: "#ffffff",
        maxWidth: "420px",
        margin: "0 auto",
        position: "relative",
      }}
    >
      {/* Language Toggle */}
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          padding: "16px 20px 0",
          gap: "2px",
        }}
      >
        {(["DK", "EN"] as Lang[]).map((l) => (
          <button
            key={l}
            onClick={() => setLang(l)}
            style={{
              padding: "6px 12px",
              fontSize: "14px",
              fontWeight: 500,
              border: lang === l ? "1.5px solid #c0392b" : "1.5px solid #d0d0d0",
              borderRadius: l === "DK" ? "4px 0 0 4px" : "0 4px 4px 0",
              background: "#ffffff",
              color: lang === l ? "#c0392b" : "#555",
              cursor: "pointer",
              transition: "all 0.15s ease",
            }}
          >
            {l}
          </button>
        ))}
      </div>

      {/* Main Content */}
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          padding: "40px 24px 24px",
        }}
      >
        {/* Logo */}
        <img
          src={elderSafeLogo}
          alt="ElderSafe"
          style={{
            width: "200px",
            height: "auto",
            marginBottom: "32px",
            objectFit: "contain",
          }}
        />

        {/* Heading */}
        <h1
          style={{
            fontSize: "32px",
            fontWeight: 800,
            color: "#1a1a2e",
            textAlign: "center",
            lineHeight: 1.25,
            marginBottom: "32px",
            whiteSpace: "pre-line",
          }}
        >
          {t.heading}
        </h1>

        {/* Form Card */}
        <div
          style={{
            width: "100%",
            backgroundColor: "#f0f2f5",
            borderRadius: "16px",
            padding: "24px 20px",
          }}
        >
          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <input
              type="text"
              placeholder={t.memberPlaceholder}
              value={memberId}
              onChange={(e) => setMemberId(e.target.value)}
              style={{
                width: "100%",
                padding: "14px 16px",
                fontSize: "15px",
                border: "1.5px solid #e0e3e8",
                borderRadius: "8px",
                backgroundColor: "#ffffff",
                color: "#1a1a2e",
                outline: "none",
                transition: "border-color 0.2s",
              }}
              onFocus={(e) => (e.target.style.borderColor = "#c0392b")}
              onBlur={(e) => (e.target.style.borderColor = "#e0e3e8")}
            />

            <input
              type="text"
              placeholder={t.contactPlaceholder}
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              style={{
                width: "100%",
                padding: "14px 16px",
                fontSize: "15px",
                border: "1.5px solid #e0e3e8",
                borderRadius: "8px",
                backgroundColor: "#ffffff",
                color: "#1a1a2e",
                outline: "none",
                transition: "border-color 0.2s",
              }}
              onFocus={(e) => (e.target.style.borderColor = "#c0392b")}
              onBlur={(e) => (e.target.style.borderColor = "#e0e3e8")}
            />

            <button
              type="submit"
              style={{
                width: "100%",
                padding: "16px",
                fontSize: "16px",
                fontWeight: 700,
                backgroundColor: "#1a1a2e",
                color: "#ffffff",
                border: "none",
                borderRadius: "8px",
                cursor: "pointer",
                marginTop: "4px",
                transition: "background-color 0.2s",
              }}
              onMouseEnter={(e) => ((e.target as HTMLButtonElement).style.backgroundColor = "#2d2d4e")}
              onMouseLeave={(e) => ((e.target as HTMLButtonElement).style.backgroundColor = "#1a1a2e")}
            >
              {t.buttonText}
            </button>
          </form>
        </div>
      </div>

      {/* Footer */}
      <footer
        style={{
          padding: "20px 24px 28px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexWrap: "wrap",
          gap: "6px 12px",
          fontSize: "13px",
          color: "#555",
        }}
      >
        <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
          <BookIcon />
          <span>{t.knowledge}</span>
        </span>
        <span>{t.faq}</span>
        <span>{t.policy}</span>
        <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
          <ChatIcon />
          <span>{t.chat}</span>
        </span>
        <span style={{ color: "#888", marginLeft: "8px" }}>{t.copyright}</span>
      </footer>
    </div>
  );
}

function BookIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </svg>
  );
}

function ChatIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}
