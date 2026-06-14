import { useState, useEffect, useRef } from "react";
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
    memberInfo:
      "Dit Ældresagen medlemsnummer finder du på dit medlemskort eller i din velkomstmail fra Ældresagen.",
    contactInfo:
      "Indtast den e-mailadresse eller det mobilnummer, du har registreret hos Ældresagen, så vi kan sende dig et link.",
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
    memberInfo:
      "Your Ældresagen membership number can be found on your membership card or in your welcome email from Ældresagen.",
    contactInfo:
      "Enter the email address or mobile number registered with Ældresagen so we can send you a link.",
  },
};

type Lang = "DK" | "EN";
type Popup = "member" | "contact" | null;

export default function App() {
  const [lang, setLang] = useState<Lang>("DK");
  const [memberId, setMemberId] = useState("");
  const [contact, setContact] = useState("");
  const [openPopup, setOpenPopup] = useState<Popup>(null);
  const popupRef = useRef<HTMLDivElement>(null);

  const t = translations[lang];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
  };

  const togglePopup = (id: Popup) => {
    setOpenPopup((prev) => (prev === id ? null : id));
  };

  useEffect(() => {
    if (!openPopup) return;
    const handler = (e: MouseEvent) => {
      if (popupRef.current && !popupRef.current.contains(e.target as Node)) {
        setOpenPopup(null);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [openPopup]);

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
            width: "180px",
            height: "auto",
            marginBottom: "44px",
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
            marginBottom: "44px",
            whiteSpace: "pre-line",
          }}
        >
          {t.heading}
        </h1>

        {/* Form Card */}
        <div
          ref={popupRef}
          style={{
            width: "100%",
            backgroundColor: "#f0f2f5",
            borderRadius: "16px",
            padding: "24px 20px",
          }}
        >
          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>

            {/* Member ID field */}
            <div style={{ position: "relative" }}>
              <input
                type="text"
                placeholder={t.memberPlaceholder}
                value={memberId}
                onChange={(e) => setMemberId(e.target.value)}
                style={{
                  width: "100%",
                  padding: "14px 40px 14px 16px",
                  fontSize: "15px",
                  border: "1.5px solid #e0e3e8",
                  borderRadius: "8px",
                  backgroundColor: "#ffffff",
                  color: "#1a1a2e",
                  outline: "none",
                  transition: "border-color 0.2s",
                  boxSizing: "border-box",
                }}
                onFocus={(e) => (e.target.style.borderColor = "#c0392b")}
                onBlur={(e) => (e.target.style.borderColor = "#e0e3e8")}
              />
              <InfoButton
                active={openPopup === "member"}
                onClick={() => togglePopup("member")}
              />
              {openPopup === "member" && (
                <InfoPopup text={t.memberInfo} />
              )}
            </div>

            {/* Contact field */}
            <div style={{ position: "relative" }}>
              <input
                type="text"
                placeholder={t.contactPlaceholder}
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                style={{
                  width: "100%",
                  padding: "14px 40px 14px 16px",
                  fontSize: "15px",
                  border: "1.5px solid #e0e3e8",
                  borderRadius: "8px",
                  backgroundColor: "#ffffff",
                  color: "#1a1a2e",
                  outline: "none",
                  transition: "border-color 0.2s",
                  boxSizing: "border-box",
                }}
                onFocus={(e) => (e.target.style.borderColor = "#c0392b")}
                onBlur={(e) => (e.target.style.borderColor = "#e0e3e8")}
              />
              <InfoButton
                active={openPopup === "contact"}
                onClick={() => togglePopup("contact")}
              />
              {openPopup === "contact" && (
                <InfoPopup text={t.contactInfo} />
              )}
            </div>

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

function InfoButton({ active, onClick }: { active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        position: "absolute",
        top: "50%",
        right: "12px",
        transform: "translateY(-50%)",
        width: "22px",
        height: "22px",
        borderRadius: "50%",
        border: `1.5px solid ${active ? "#c0392b" : "#b0b8c5"}`,
        backgroundColor: active ? "#c0392b" : "#ffffff",
        color: active ? "#ffffff" : "#7a8694",
        fontSize: "12px",
        fontWeight: 700,
        lineHeight: 1,
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 0,
        transition: "all 0.15s ease",
        flexShrink: 0,
      }}
      aria-label="More information"
    >
      ?
    </button>
  );
}

function InfoPopup({ text }: { text: string }) {
  return (
    <div
      style={{
        position: "absolute",
        top: "calc(100% + 8px)",
        left: 0,
        right: 0,
        backgroundColor: "#ffffff",
        color: "#2c2c3e",
        borderRadius: "8px",
        padding: "12px 14px 12px 16px",
        fontSize: "13px",
        lineHeight: 1.6,
        zIndex: 10,
        boxShadow: "0 6px 24px rgba(0,0,0,0.12)",
        borderLeft: "3px solid #c0392b",
        border: "1px solid #e8eaed",
        borderLeftWidth: "3px",
        borderLeftColor: "#c0392b",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: "-6px",
          right: "18px",
          width: "12px",
          height: "12px",
          backgroundColor: "#ffffff",
          transform: "rotate(45deg)",
          borderRadius: "2px 0 0 0",
          borderTop: "1px solid #e8eaed",
          borderLeft: "1px solid #e8eaed",
        }}
      />
      {text}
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
