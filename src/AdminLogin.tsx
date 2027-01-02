import { useState } from "react";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "./firebase";
import { useToast } from "./Toast";

function AdminLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const { showToast } = useToast();

  const handleLogin = async () => {
    if (!email || !password) {
      showToast("أدخل الإيميل وكلمة المرور", "warning");
      return;
    }
    try {
      setLoading(true);
      await signInWithEmailAndPassword(auth, email, password);
      showToast("تم تسجيل الدخول ✅", "success");
    } catch (err: any) {
      // ✅ فايربيس يوقف المحاولات تلقائياً من السيرفر بعد عدة محاولات فاشلة متتالية — حماية جاهزة ضد
      // تخمين كلمة مرور الأدمن، ما تحتاج كود إضافي (وأي عداد محاولات بالمتصفح نفسه يُلتف عليه بسهولة)
      if (String(err?.code || "").includes("too-many-requests")) {
        showToast("محاولات كثيرة جداً، انتظري شوي وحاولي مرة ثانية ⏳", "warning");
      } else {
        showToast("إيميل أو كلمة مرور خاطئة ❌", "error");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "var(--bg)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "20px",
      }}
    >
      <div
        style={{
          background: "var(--bg-card)",
          border: "1px solid var(--border)",
          borderRadius: "20px",
          padding: "40px",
          width: "100%",
          maxWidth: "380px",
          textAlign: "center",
          direction: "rtl",
        }}
      >
        <h2 style={{ color: "var(--gold)", marginBottom: "8px" }}>🔐 لوحة الأدمن</h2>
        <p style={{ color: "var(--text-muted)", marginBottom: "30px", fontSize: "14px" }}>
          تسجيل الدخول مطلوب
        </p>

        <input
          type="email"
          placeholder="الإيميل"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleLogin()}
          style={inputStyle}
        />
        <input
          type="password"
          placeholder="كلمة المرور"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleLogin()}
          style={inputStyle}
        />
        <button
          onClick={handleLogin}
          disabled={loading}
          className="btn-3d"
          style={{
            width: "100%",
            padding: "14px",
            background: loading ? "#555" : "var(--gold)",
            color: "#000",
            border: "none",
            borderRadius: "12px",
            fontWeight: "bold",
            fontSize: "16px",
            cursor: loading ? "not-allowed" : "pointer",
            transition: "0.2s",
          }}
        >
          {loading ? "جاري الدخول..." : "دخول"}
        </button>
      </div>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "12px",
  marginBottom: "15px",
  borderRadius: "10px",
  border: "1px solid var(--border-strong)",
  background: "var(--bg)",
  color: "white",
  fontSize: "14px",
  boxSizing: "border-box",
  direction: "ltr",
  textAlign: "left",
  boxShadow: "inset 0 2px 6px rgba(0,0,0,0.4), inset 0 1px 1px rgba(0,0,0,0.25)",
};

export default AdminLogin;
