import { useNavigate } from "react-router-dom";

export default function NotFound() {
  const navigate = useNavigate();

  return (
    <div style={{
      minHeight: "100vh", background: "var(--bg)",
      display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center",
      direction: "rtl", padding: "20px", textAlign: "center",
    }}>
      <svg width="90" height="90" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg"
        style={{ marginBottom: "20px", opacity: 0.5 }}>
        <circle cx="50" cy="56" r="28" stroke="var(--gold)" strokeWidth="4.5" fill="none"/>
        <circle cx="50" cy="56" r="16" stroke="#CBAE8255" strokeWidth="2" fill="none" strokeDasharray="5 4"/>
        <path d="M37 23 Q50 15 63 23" stroke="var(--gold)" strokeWidth="4" strokeLinecap="round" fill="none"/>
        <circle cx="50" cy="15" r="5" fill="var(--gold)"/>
      </svg>

      <h1 className="font-display" style={{ color: "var(--gold)", fontSize: "clamp(64px,15vw,100px)", margin: 0, lineHeight: 1, fontWeight: "900" }}>
        404
      </h1>
      <p style={{ color: "var(--text-muted)", fontSize: "18px", margin: "12px 0 6px" }}>هذه الصفحة غير موجودة</p>
      <p style={{ color: "var(--text-muted)", fontSize: "13px", marginBottom: "36px" }}>تأكد من الرابط أو عُد للرئيسية</p>

      <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", justifyContent: "center" }}>
        <button onClick={() => navigate("/")} className="btn-3d"
          style={{ padding: "12px 28px", background: "var(--gold-gradient)", border: "none", borderRadius: "12px", fontWeight: "bold", cursor: "pointer", fontSize: "14px", color: "#000" }}>
          الرئيسية 🏠
        </button>
        <button onClick={() => navigate("/shop")} className="btn-3d"
          style={{ padding: "12px 28px", background: "transparent", border: "1px solid var(--border-strong)", borderRadius: "12px", cursor: "pointer", fontSize: "14px", color: "var(--text-dim)" }}>
          المتجر 🛍️
        </button>
      </div>
    </div>
  );
}
