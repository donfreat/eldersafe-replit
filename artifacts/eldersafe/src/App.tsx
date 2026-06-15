import { useState, useEffect, useRef } from "react";
import elderSafeLogo from "@assets/ElderSafe_Big_1781443130623.png";
import Dashboard from "./pages/Dashboard";
import AdminPage from "./pages/Admin";

const ADMIN_NUMBER = "7777777777";

const translations = {
  DK: {
    heading: "Dit digitale\nmedlemsnummer",
    memberPlaceholder: "Ældresagen Medlemsnummer",
    contactPlaceholder: "e-mail eller +45 mobilnummer",
    adminPasswordPlaceholder: "Admin adgangskode",
    buttonText: "Tjek mit ID og send mig et link",
    adminButtonText: "Log ind som administrator",
    knowledge: "Knowledge",
    faq: "FAQ",
    policy: "Policy",
    chat: "Chat",
    copyright: "© 2025 ElderSafe",
    memberInfo:
      "Dit Ældresagen medlemsnummer finder du på dit medlemskort eller i din velkomstmail fra Ældresagen.",
    contactInfo:
      "Indtast den e-mailadresse eller det mobilnummer, du har registreret hos Ældresagen, så vi kan sende dig et link.",
    errorBothRequired: "Udfyld venligst begge felter.",
    errorMemberRequired: "Indtast dit medlemsnummer.",
    errorContactRequired: "Indtast din e-mail eller dit mobilnummer.",
    errorInvalidContact: "Indtast en gyldig e-mail eller et +45 mobilnummer.",
    errorAdminPasswordRequired: "Indtast admin adgangskode.",
    submitting: "Sender...",
    newTitle: "Tak for din registrering",
    newBody:
      "Din anmodning er sendt til validering. Forvent svar inden for 72 timer. Vi kontakter dig, når din anmodning er behandlet.",
    pendingTitle: "Anmodning under behandling",
    pendingBody:
      "Din anmodning afventer stadig godkendelse. Vi kontakter dig, når den er behandlet — forvent op til 72 timer.",
    deniedTitle: "Anmodning afvist",
    deniedBody:
      "Din anmodning er desværre ikke blevet godkendt. Kontakt os for yderligere information.",
    backButton: "Prøv igen",
    errorGeneric: "Noget gik galt. Prøv igen.",
    // Approved screen
    approvedBadge: "Bekræftet",
    approvedTitle: "Velkommen til ElderSafe",
    approvedSub: "Dit digitale ID er godkendt og aktivt.",
    approvedMemberLabel: "Medlemsnummer",
    approvedServicesTitle: "Du har nu adgang til følgende digitale tjenester",
    services: [
      { icon: "🪪", title: "Digitalt Medlemskort", desc: "Dit verificerede digitale ID" },
      { icon: "🏛️", title: "Ældresagen Portal", desc: "Adgang til dit medlemsområde" },
      { icon: "💊", title: "Sundhedstjenester", desc: "Digitale sundhedsydelser" },
      { icon: "🎁", title: "Fordele & Rabatter", desc: "Eksklusive medlemsfordele" },
      { icon: "📞", title: "ElderSafe Support", desc: "Personlig rådgivning og hjælp" },
      { icon: "🤝", title: "Fællesskab", desc: "Aktiviteter og lokale begivenheder" },
    ],
    approvedNote: "Tjenesterne åbner i din browser. Kontakt os ved spørgsmål.",
  },
  EN: {
    heading: "Your digital\nmembership number",
    memberPlaceholder: "Membership Number",
    contactPlaceholder: "e-mail or +45 mobile number",
    adminPasswordPlaceholder: "Admin password",
    buttonText: "Check my ID and send me a link",
    adminButtonText: "Log in as administrator",
    knowledge: "Knowledge",
    faq: "FAQ",
    policy: "Policy",
    chat: "Chat",
    copyright: "© 2025 ElderSafe",
    memberInfo:
      "Your Ældresagen membership number can be found on your membership card or in your welcome email from Ældresagen.",
    contactInfo:
      "Enter the email address or mobile number registered with Ældresagen so we can send you a link.",
    errorBothRequired: "Please fill in both fields.",
    errorMemberRequired: "Please enter your membership number.",
    errorContactRequired: "Please enter your email or mobile number.",
    errorInvalidContact: "Please enter a valid email or a +45 mobile number.",
    errorAdminPasswordRequired: "Please enter admin password.",
    submitting: "Sending...",
    newTitle: "Thank you for registering",
    newBody:
      "Your request has been sent for validation. Please allow up to 72 hours for a response. We will contact you once your request has been reviewed.",
    pendingTitle: "Request under review",
    pendingBody:
      "Your request is still awaiting approval. We will contact you once it has been reviewed — please allow up to 72 hours.",
    deniedTitle: "Request denied",
    deniedBody:
      "Unfortunately your request has not been approved. Please contact us for more information.",
    backButton: "Try again",
    errorGeneric: "Something went wrong. Please try again.",
    // Approved screen
    approvedBadge: "Verified",
    approvedTitle: "Welcome to ElderSafe",
    approvedSub: "Your digital ID has been confirmed and is active.",
    approvedMemberLabel: "Membership number",
    approvedServicesTitle: "You now have access to the following digital services",
    services: [
      { icon: "🪪", title: "Digital Member Card", desc: "Your verified digital ID" },
      { icon: "🏛️", title: "Ældresagen Portal", desc: "Access your member area" },
      { icon: "💊", title: "Health Services", desc: "Digital health services" },
      { icon: "🎁", title: "Benefits & Discounts", desc: "Exclusive member benefits" },
      { icon: "📞", title: "ElderSafe Support", desc: "Personal advice and help" },
      { icon: "🤝", title: "Community", desc: "Activities and local events" },
    ],
    approvedNote: "Services open in your browser. Contact us with any questions.",
  },
};

type Lang = "DK" | "EN";
type Popup = "member" | "contact" | null;
type SubmitStatus = "idle" | "submitting" | "new" | "pending" | "approved" | "denied" | "error";

function isAdminRoute() {
  return window.location.pathname === "/admin" || window.location.pathname.startsWith("/admin/");
}

function isValidContact(contact: string): boolean {
  // Email regex
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  // Danish mobile number: +45 followed by 8 digits (e.g., +4512345678)
  const mobileRegex = /^\+45\d{8}$/;
  return emailRegex.test(contact) || mobileRegex.test(contact);
}

export default function App() {
  const [lang, setLang] = useState<Lang>("DK");
  const [memberId, setMemberId] = useState("");
  const [contact, setContact] = useState("");
  const [openPopup, setOpenPopup] = useState<Popup>(null);
  const [memberError, setMemberError] = useState("");
  const [contactError, setContactError] = useState("");
  const [status, setStatus] = useState<SubmitStatus>("idle");
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [isAdminMode, setIsAdminMode] = useState(false);
  const popupRef = useRef<HTMLDivElement>(null);

  if (isAdminRoute()) {
    return <AdminPage />;
  }

  const t = translations[lang];

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const lt = params.get("lt");
    if (!lt) return;
    window.history.replaceState({}, "", window.location.pathname);
    fetch(`/api/login?token=${encodeURIComponent(lt)}`)
      .then((r) => r.json())
      .then((data: { status?: string; membershipNumber?: string }) => {
        if (data.status === "approved" && data.membershipNumber) {
          setMemberId(data.membershipNumber);
          setSessionToken(lt);
          setStatus("approved");
          // Notify any other open tabs (e.g. the pending screen) so they auto-update
          localStorage.setItem("eldersafe_lt", lt);
        }
      })
      .catch(() => {});
  }, []);

  // When this tab is on the pending/new screen, listen for a magic-link login
  // completed in another tab and auto-transition to the dashboard.
  useEffect(() => {
    if (status !== "new" && status !== "pending") return;
    const handler = (e: StorageEvent) => {
      if (e.key !== "eldersafe_lt" || !e.newValue) return;
      const token = e.newValue;
      localStorage.removeItem("eldersafe_lt");
      fetch(`/api/login?token=${encodeURIComponent(token)}`)
        .then((r) => r.json())
        .then((data: { status?: string; membershipNumber?: string }) => {
          if (data.status === "approved" && data.membershipNumber) {
            setMemberId(data.membershipNumber);
            setSessionToken(token);
            setStatus("approved");
          }
        })
        .catch(() => {});
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, [status]);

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

  const validate = () => {
    let valid = true;
    if (!memberId.trim()) {
      setMemberError(t.errorMemberRequired);
      valid = false;
    } else {
      setMemberError("");
    }
    if (!contact.trim()) {
      setContactError(isAdminMode ? t.errorAdminPasswordRequired : t.errorContactRequired);
      valid = false;
    } else if (!isAdminMode && !isValidContact(contact.trim())) {
      setContactError(t.errorInvalidContact);
      valid = false;
    } else {
      setContactError("");
    }
    return valid;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setStatus("submitting");
    try {
      if (isAdminMode && !isValidContact(contact.trim())) {
        // Admin login flow (contact is a password, not an email/phone)
        const res = await fetch("/api/admin/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ membershipNumber: memberId.trim(), password: contact.trim() }),
        });
        const data = (await res.json()) as { status?: string; loginToken?: string; error?: string };
        if (!res.ok || data.status !== "approved") {
          setStatus("error");
          setContactError(t.errorGeneric);
          return;
        }
        // Redirect to admin with token
        window.location.href = `/admin?lt=${encodeURIComponent(data.loginToken ?? "")}`;
        return;
      }

      const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ membershipNumber: memberId.trim(), contact: contact.trim(), lang }),
      });
      const data = (await res.json()) as { status?: string; error?: string };
      if (!res.ok) {
        setStatus("error");
        return;
      }
      setStatus((data.status as SubmitStatus) ?? "error");
    } catch {
      setStatus("error");
    }
  };

  const reset = () => {
    setStatus("idle");
    setMemberId("");
    setContact("");
    setMemberError("");
    setContactError("");
  };

  if (status === "approved" && sessionToken) {
    return <Dashboard token={sessionToken} lang={lang} onLogout={reset} />;
  }

  if (status === "approved") {
    return <ApprovedScreen lang={lang} memberId={memberId} />;
  }

  if (status !== "idle" && status !== "submitting") {
    return <StatusScreen status={status} lang={lang} onBack={reset} />;
  }

  return (
    <div style={outerStyle}>
      <div style={{ display: "flex", justifyContent: "flex-end", padding: "16px 20px 12px", gap: "2px" }}>
        {(["DK", "EN"] as Lang[]).map((l) => (
          <button
            key={l}
            onClick={() => setLang(l)}
            style={{
              padding: "4px 9px",
              fontSize: "11px",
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

      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", padding: "40px 24px 24px" }}>
        <img src={elderSafeLogo} alt="ElderSafe" style={{ width: "180px", height: "auto", marginBottom: "44px", objectFit: "contain" }} />

        <h1 style={{ fontSize: "32px", fontWeight: 800, color: "#1a1a2e", textAlign: "center", lineHeight: 1.25, marginBottom: "44px", whiteSpace: "pre-line" }}>
          {t.heading}
        </h1>

        <div ref={popupRef} style={{ width: "100%", backgroundColor: "#f0f2f5", borderRadius: "16px", padding: "24px 20px" }}>
          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "12px" }} noValidate>

            <div style={{ position: "relative" }}>
              <input
                type="text"
                placeholder={t.memberPlaceholder}
                value={memberId}
                onChange={(e) => {
                  const val = e.target.value;
                  setMemberId(val);
                  if (memberError) setMemberError("");
                  const admin = val.trim() === ADMIN_NUMBER;
                  setIsAdminMode(admin);
                  if (!admin && isAdminMode) setContact("");
                }}
                style={inputStyle(!!memberError)}
                onFocus={(e) => (e.target.style.borderColor = memberError ? "#c0392b" : "#1a1a2e")}
                onBlur={(e) => (e.target.style.borderColor = memberError ? "#c0392b" : "#e0e3e8")}
              />
              <InfoButton active={openPopup === "member"} onClick={() => togglePopup("member")} />
              {openPopup === "member" && <InfoPopup text={t.memberInfo} />}
              {memberError && <ErrorMsg text={memberError} />}
            </div>

            <div style={{ position: "relative" }}>
              <input
                type="text"
                placeholder={isAdminMode ? t.adminPasswordPlaceholder : t.contactPlaceholder}
                value={contact}
                onChange={(e) => { setContact(e.target.value); if (contactError) setContactError(""); }}
                style={inputStyle(!!contactError)}
                onFocus={(e) => (e.target.style.borderColor = contactError ? "#c0392b" : "#1a1a2e")}
                onBlur={(e) => (e.target.style.borderColor = contactError ? "#c0392b" : "#e0e3e8")}
              />
              {!isAdminMode && (
                <>
                  <InfoButton active={openPopup === "contact"} onClick={() => togglePopup("contact")} />
                  {openPopup === "contact" && <InfoPopup text={t.contactInfo} />}
                </>
              )}
              {contactError && <ErrorMsg text={contactError} />}
            </div>

            <button
              type="submit"
              disabled={status === "submitting"}
              style={{
                width: "100%",
                padding: "16px",
                fontSize: "16px",
                fontWeight: 700,
                backgroundColor: isAdminMode ? "#c0392b" : status === "submitting" ? "#3d3d5e" : "#1a1a2e",
                color: "#ffffff",
                border: "none",
                borderRadius: "8px",
                cursor: status === "submitting" ? "not-allowed" : "pointer",
                marginTop: "4px",
                transition: "background-color 0.2s",
              }}
            >
              {status === "submitting" ? t.submitting : isAdminMode ? t.adminButtonText : t.buttonText}
            </button>
          </form>
        </div>
      </div>

      <Footer t={t} />
    </div>
  );
}

function ApprovedScreen({ lang, memberId }: { lang: Lang; memberId: string }) {
  const t = translations[lang];
  return (
    <div style={{ ...outerStyle, backgroundColor: "#f7f8fa" }}>
      <div style={{ backgroundColor: "#1a1a2e", padding: "24px 24px 28px", display: "flex", flexDirection: "column", alignItems: "center", gap: "12px" }}>
        <img src={elderSafeLogo} alt="ElderSafe" style={{ width: "120px", height: "auto", objectFit: "contain", filter: "brightness(0) invert(1)" }} />
        <div style={{ display: "flex", alignItems: "center", gap: "8px", backgroundColor: "#1a7a4a", borderRadius: "20px", padding: "6px 16px" }}>
          <span style={{ fontSize: "14px" }}>✓</span>
          <span style={{ fontSize: "13px", fontWeight: 700, color: "#ffffff", letterSpacing: "0.04em" }}>{t.approvedBadge}</span>
        </div>
        <h1 style={{ fontSize: "24px", fontWeight: 800, color: "#ffffff", textAlign: "center", margin: 0 }}>{t.approvedTitle}</h1>
        <p style={{ fontSize: "14px", color: "#a0a8c0", textAlign: "center", margin: 0 }}>{t.approvedSub}</p>
        {memberId && (
          <div style={{ marginTop: "4px", backgroundColor: "rgba(255,255,255,0.08)", borderRadius: "10px", padding: "10px 20px", textAlign: "center" }}>
            <div style={{ fontSize: "11px", color: "#7a82a0", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: "4px" }}>{t.approvedMemberLabel}</div>
            <div style={{ fontSize: "18px", fontWeight: 700, color: "#ffffff", letterSpacing: "0.06em" }}>{memberId}</div>
          </div>
        )}
      </div>

      <div style={{ flex: 1, padding: "24px 20px 28px", overflowY: "auto" }}>
        <p style={{ fontSize: "13px", fontWeight: 600, color: "#666", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: "16px", textAlign: "center" }}>
          {t.approvedServicesTitle}
        </p>

        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {t.services.map((svc, i) => (
            <ServiceTile key={i} icon={svc.icon} title={svc.title} desc={svc.desc} />
          ))}
        </div>

        <p style={{ fontSize: "12px", color: "#999", textAlign: "center", marginTop: "24px", lineHeight: 1.6 }}>
          {t.approvedNote}
        </p>
      </div>
    </div>
  );
}

function ServiceTile({ icon, title, desc }: { icon: string; title: string; desc: string }) {
  const [pressed, setPressed] = useState(false);
  return (
    <button
      onMouseDown={() => setPressed(true)}
      onMouseUp={() => setPressed(false)}
      onMouseLeave={() => setPressed(false)}
      onTouchStart={() => setPressed(true)}
      onTouchEnd={() => setPressed(false)}
      style={{
        display: "flex",
        alignItems: "center",
        gap: "14px",
        backgroundColor: pressed ? "#eceef2" : "#ffffff",
        borderRadius: "12px",
        padding: "14px 16px",
        border: "1px solid #e8eaed",
        cursor: "pointer",
        textAlign: "left",
        width: "100%",
        transition: "background-color 0.12s, transform 0.1s",
        transform: pressed ? "scale(0.98)" : "scale(1)",
        boxShadow: "0 1px 4px rgba(0,0,0,0.05)",
      }}
    >
      <span style={{ fontSize: "26px", flexShrink: 0, lineHeight: 1 }}>{icon}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: "15px", fontWeight: 700, color: "#1a1a2e", marginBottom: "2px" }}>{title}</div>
        <div style={{ fontSize: "13px", color: "#777", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{desc}</div>
      </div>
      <span style={{ color: "#bbb", fontSize: "18px", flexShrink: 0 }}>›</span>
    </button>
  );
}

function StatusScreen({ status, lang, onBack }: { status: SubmitStatus; lang: Lang; onBack: () => void }) {
  const t = translations[lang];
  const config: Record<string, { icon: string; title: string; body: string; color: string }> = {
    new: { icon: "📬", title: t.newTitle, body: t.newBody, color: "#1a7a4a" },
    pending: { icon: "⏳", title: t.pendingTitle, body: t.pendingBody, color: "#d4820a" },
    denied: { icon: "✗", title: t.deniedTitle, body: t.deniedBody, color: "#c0392b" },
    error: { icon: "!", title: "Error", body: t.errorGeneric, color: "#c0392b" },
  };
  const c = config[status] ?? config.error;

  return (
    <div style={outerStyle}>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "40px 24px" }}>
        <img src={elderSafeLogo} alt="ElderSafe" style={{ width: "140px", height: "auto", marginBottom: "40px", objectFit: "contain" }} />

        <div style={{ width: "100%", backgroundColor: "#f0f2f5", borderRadius: "16px", padding: "32px 24px", textAlign: "center" }}>
          <div style={{ fontSize: "40px", marginBottom: "16px" }}>{c.icon}</div>
          <h2 style={{ fontSize: "22px", fontWeight: 800, color: "#1a1a2e", marginBottom: "16px" }}>{c.title}</h2>
          <p style={{ fontSize: "15px", color: "#444", lineHeight: 1.65, marginBottom: "28px" }}>{c.body}</p>
          <button
            onClick={onBack}
            style={{
              padding: "12px 28px",
              fontSize: "15px",
              fontWeight: 700,
              backgroundColor: "#1a1a2e",
              color: "#ffffff",
              border: "none",
              borderRadius: "8px",
              cursor: "pointer",
            }}
          >
            {t.backButton}
          </button>
        </div>
      </div>
    </div>
  );
}

function inputStyle(hasError: boolean): React.CSSProperties {
  return {
    width: "100%",
    padding: "14px 40px 14px 16px",
    fontSize: "15px",
    border: `1.5px solid ${hasError ? "#c0392b" : "#e0e3e8"}`,
    borderRadius: "8px",
    backgroundColor: "#ffffff",
    color: "#1a1a2e",
    outline: "none",
    transition: "border-color 0.2s",
    boxSizing: "border-box",
  };
}

function ErrorMsg({ text }: { text: string }) {
  return (
    <p style={{ margin: "4px 0 0 4px", fontSize: "12px", color: "#c0392b", fontWeight: 500 }}>{text}</p>
  );
}

function InfoButton({ active, onClick }: { active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        position: "absolute",
        top: "8px",
        right: "8px",
        transform: "none",
        width: "18px",
        height: "18px",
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

function Footer({ t }: { t: typeof translations.DK }) {
  return (
    <footer style={{ padding: "20px 24px 28px", display: "flex", alignItems: "center", justifyContent: "center", flexWrap: "wrap", gap: "6px 12px", fontSize: "13px", color: "#555" }}>
      <span style={{ display: "flex", alignItems: "center", gap: "4px" }}><BookIcon /><span>{t.knowledge}</span></span>
      <span>{t.faq}</span>
      <span>{t.policy}</span>
      <span style={{ display: "flex", alignItems: "center", gap: "4px" }}><ChatIcon /><span>{t.chat}</span></span>
      <span style={{ color: "#888", marginLeft: "8px" }}>{t.copyright}</span>
    </footer>
  );
}

const outerStyle: React.CSSProperties = {
  minHeight: "100dvh",
  display: "flex",
  flexDirection: "column",
  backgroundColor: "#ffffff",
  maxWidth: "390px",
  margin: "0 auto",
  position: "relative",
};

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
